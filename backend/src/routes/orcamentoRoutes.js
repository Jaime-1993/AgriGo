const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

// Helper: obter o próximo número de versão para um orçamento
async function getProximaVersao(orcamentoId) {
  const res = await db.query(
    "SELECT COALESCE(MAX(versao), 0) + 1 as proxima FROM versao_orcamento WHERE orcamento_id = $1",
    [orcamentoId],
  );
  return res.rows[0].proxima;
}

// Helper: registar estado de uma versão
async function registarEstado(versaoId, estado, observacao = null) {
  await db.query(
    "INSERT INTO orcamento_estado (versao_id, estado, observacao) VALUES ($1, $2, $3)",
    [versaoId, estado, observacao],
  );
}

// Helper: verificar se o utilizador é dono do pedido (para clientes)
async function isDonoPedido(utilizadorId, pedidoId, perfil) {
  if (perfil === "administrador") return true;
  if (perfil === "cliente") {
    const res = await db.query(
      "SELECT id FROM pedido WHERE id = $1 AND cliente_id = $2",
      [pedidoId, utilizadorId],
    );
    return res.rows.length > 0;
  }
  return false;
}

// 3.2.6.1. POST /api/orcamentos (admin: cria nova versão de orçamento)
router.post("/", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res
      .status(403)
      .json({ erro: "Apenas administradores podem criar orçamentos" });
  }

  const { pedidoId, duracaoEstimadaHoras, itens } = req.body;
  if (
    !pedidoId ||
    !duracaoEstimadaHoras ||
    !itens ||
    !Array.isArray(itens) ||
    itens.length === 0
  ) {
    return res.status(400).json({
      erro: "pedidoId, duracaoEstimadaHoras e itens (array) são obrigatórios",
    });
  }

  // VERIFICAR DUPLICADOS NO ARRAY DE ITENS
  const servicosIds = itens.map((item) => item.servico_parametrizado_id);
  const hasDuplicates = new Set(servicosIds).size !== servicosIds.length;
  if (hasDuplicates) {
    return res.status(400).json({
      erro: "Não é possível adicionar o mesmo serviço mais que uma vez no orçamento",
    });
  }

  try {
    // Verificar se o pedido existe e está em estado pendente (ou orçamentado)
    const pedidoRes = await db.query(
      "SELECT id, estado FROM pedido WHERE id = $1",
      [pedidoId],
    );
    if (pedidoRes.rows.length === 0) {
      return res.status(404).json({ erro: "Pedido não encontrado" });
    }
    const pedido = pedidoRes.rows[0];
    if (pedido.estado !== "pendente" && pedido.estado !== "orçamentado") {
      return res.status(400).json({
        erro:
          "Pedido não pode receber orçamento (estado atual: " +
          pedido.estado +
          ")",
      });
    }

    // Verificar se já existe um orçamento para este pedido
    let orcamentoId;
    const orcamentoExistente = await db.query(
      "SELECT id FROM orcamento WHERE pedido_id = $1",
      [pedidoId],
    );
    if (orcamentoExistente.rows.length === 0) {
      // Criar novo orcamento
      const newOrc = await db.query(
        "INSERT INTO orcamento (pedido_id, duracao_estimada_horas) VALUES ($1, $2) RETURNING id",
        [pedidoId, duracaoEstimadaHoras],
      );
      orcamentoId = newOrc.rows[0].id;
    } else {
      orcamentoId = orcamentoExistente.rows[0].id;
    }

    // Calcular próximo número de versão
    const proximaVersao = await getProximaVersao(orcamentoId);

    // Inserir nova versão
    const versaoRes = await db.query(
      `INSERT INTO versao_orcamento (orcamento_id, versao, criado_por, orcamento_pai_id)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [orcamentoId, proximaVersao, req.user.id, null],
    );
    const versaoId = versaoRes.rows[0].id;

    // Inserir itens
    for (const item of itens) {
      const { servico_parametrizado_id, quantidade, preco_unitario } = item;
      if (
        !servico_parametrizado_id ||
        quantidade == null ||
        preco_unitario == null
      ) {
        return res.status(400).json({
          erro: "Cada item deve ter servico_parametrizado_id, quantidade e preco_unitario",
        });
      }
      await db.query(
        `INSERT INTO orcamento_servico (versao_id, servico_parametrizado_id, quantidade, preco_unitario)
         VALUES ($1, $2, $3, $4)`,
        [versaoId, servico_parametrizado_id, quantidade, preco_unitario],
      );
    }

    // Estado inicial: enviado
    await registarEstado(versaoId, "enviado");
    // Atualizar estado do pedido para 'orçamentado'
    await db.query("UPDATE pedido SET estado = $1 WHERE id = $2", [
      "orçamentado",
      pedidoId,
    ]);

    // Retornar a versão criada com os itens
    const itensInseridos = await db.query(
      `SELECT os.servico_parametrizado_id, os.quantidade, os.preco_unitario, sp.nome
       FROM orcamento_servico os
       JOIN servico_parametrizado sp ON os.servico_parametrizado_id = sp.id
       WHERE os.versao_id = $1`,
      [versaoId],
    );

    res.status(201).json({
      versao_id: versaoId,
      orcamento_id: orcamentoId,
      versao: proximaVersao,
      duracao_estimada_horas: duracaoEstimadaHoras,
      estado: "enviado",
      itens: itensInseridos.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar orçamento" });
  }
});

// PUT /api/orcamentos/versoes/:versaoId/enviar (admin: envia orçamento)
router.put("/versoes/:versaoId/enviar", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res
      .status(403)
      .json({ erro: "Apenas administradores podem enviar orçamentos" });
  }

  const versaoId = parseInt(req.params.versaoId);
  if (isNaN(versaoId))
    return res.status(400).json({ erro: "versaoId inválido" });

  try {
    // Verificar se a versão existe e está em rascunho
    const versaoRes = await db.query(
      `SELECT vo.id, vo.orcamento_id, o.pedido_id
       FROM versao_orcamento vo
       JOIN orcamento o ON vo.orcamento_id = o.id
       WHERE vo.id = $1`,
      [versaoId],
    );
    if (versaoRes.rows.length === 0) {
      return res.status(404).json({ erro: "Versão não encontrada" });
    }
    const { orcamento_id, pedido_id } = versaoRes.rows[0];

    // Verificar estado actual – apenas se último estado for 'rascunho'
    const estadoRes = await db.query(
      `SELECT estado FROM orcamento_estado WHERE versao_id = $1 ORDER BY data_hora DESC LIMIT 1`,
      [versaoId],
    );
    if (
      estadoRes.rows.length === 0 ||
      estadoRes.rows[0].estado !== "rascunho"
    ) {
      return res.status(400).json({ erro: "Versão não está em rascunho" });
    }

    // Mudar estado da versão para 'enviado'
    await registarEstado(versaoId, "enviado");

    // Atualizar estado do pedido para 'orçamentado'
    await db.query("UPDATE pedido SET estado = $1 WHERE id = $2", [
      "orçamentado",
      pedido_id,
    ]);

    res.json({
      mensagem: "Orçamento enviado com sucesso",
      versao_id: versaoId,
      estado: "enviado",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao enviar orçamento" });
  }
});

// GET /api/orcamentos/pedido/:pedidoId (consultar orçamento activo)
router.get("/pedido/:pedidoId", authenticateToken, async (req, res) => {
  const pedidoId = parseInt(req.params.pedidoId);
  if (isNaN(pedidoId))
    return res.status(400).json({ erro: "pedidoId inválido" });

  const temPermissao = await isDonoPedido(
    req.user.id,
    pedidoId,
    req.user.perfil,
  );
  if (!temPermissao) {
    return res
      .status(403)
      .json({ erro: "Sem permissão para aceder a este pedido" });
  }

  try {
    const orcRes = await db.query(
      "SELECT id FROM orcamento WHERE pedido_id = $1",
      [pedidoId],
    );
    if (orcRes.rows.length === 0) {
      return res.status(404).json({ erro: "Pedido não tem orçamento" });
    }
    const orcamentoId = orcRes.rows[0].id;

    // Obter duracao_estimada_horas
    const orcamentoData = await db.query(
      "SELECT duracao_estimada_horas FROM orcamento WHERE id = $1",
      [orcamentoId],
    );
    const duracaoEstimadaHoras = orcamentoData.rows[0]?.duracao_estimada_horas;

    let versaoId = null;
    let versaoNumero = null;

    const enviadaRes = await db.query(
      `SELECT vo.id, vo.versao
       FROM versao_orcamento vo
       JOIN orcamento_estado oe ON vo.id = oe.versao_id
       WHERE vo.orcamento_id = $1 AND oe.estado = 'enviado'
       ORDER BY vo.versao DESC LIMIT 1`,
      [orcamentoId],
    );
    if (enviadaRes.rows.length > 0) {
      versaoId = enviadaRes.rows[0].id;
      versaoNumero = enviadaRes.rows[0].versao;
    } else {
      const ultimaRes = await db.query(
        `SELECT id, versao FROM versao_orcamento WHERE orcamento_id = $1 ORDER BY versao DESC LIMIT 1`,
        [orcamentoId],
      );
      if (ultimaRes.rows.length === 0) {
        return res.status(404).json({ erro: "Nenhuma versão encontrada" });
      }
      versaoId = ultimaRes.rows[0].id;
      versaoNumero = ultimaRes.rows[0].versao;
    }

    const estadoActualRes = await db.query(
      `SELECT estado FROM orcamento_estado WHERE versao_id = $1 ORDER BY data_hora DESC LIMIT 1`,
      [versaoId],
    );
    const estadoActual = estadoActualRes.rows[0]?.estado || "desconhecido";

    const itensRes = await db.query(
      `SELECT os.servico_parametrizado_id, os.quantidade, os.preco_unitario, sp.nome
       FROM orcamento_servico os
       JOIN servico_parametrizado sp ON os.servico_parametrizado_id = sp.id
       WHERE os.versao_id = $1`,
      [versaoId],
    );

    const historicoRes = await db.query(
      `SELECT estado, data_hora, observacao FROM orcamento_estado WHERE versao_id = $1 ORDER BY data_hora ASC`,
      [versaoId],
    );

    res.json({
      pedido_id: pedidoId,
      orcamento_id: orcamentoId,
      versao_id: versaoId,
      versao: versaoNumero,
      estado: estadoActual,
      duracao_estimada_horas: duracaoEstimadaHoras,
      itens: itensRes.rows,
      historico_estados: historicoRes.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao consultar orçamento" });
  }
});

// PUT /api/orcamentos/versoes/:versaoId/aprovar (cliente)
router.put(
  "/versoes/:versaoId/aprovar",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "cliente") {
      return res
        .status(403)
        .json({ erro: "Apenas clientes podem aprovar orçamentos" });
    }

    const versaoId = parseInt(req.params.versaoId);
    if (isNaN(versaoId))
      return res.status(400).json({ erro: "versaoId inválido" });

    try {
      // Obter pedido associado e verificar se o cliente é o dono
      const versaoInfo = await db.query(
        `SELECT vo.id, o.pedido_id
       FROM versao_orcamento vo
       JOIN orcamento o ON vo.orcamento_id = o.id
       WHERE vo.id = $1`,
        [versaoId],
      );
      if (versaoInfo.rows.length === 0) {
        return res.status(404).json({ erro: "Versão não encontrada" });
      }
      const pedidoId = versaoInfo.rows[0].pedido_id;

      const temPermissao = await isDonoPedido(req.user.id, pedidoId, "cliente");
      if (!temPermissao) {
        return res.status(403).json({ erro: "Não é dono deste pedido" });
      }

      // Verificar se o estado actual é 'enviado'
      const estadoRes = await db.query(
        `SELECT estado FROM orcamento_estado WHERE versao_id = $1 ORDER BY data_hora DESC LIMIT 1`,
        [versaoId],
      );
      if (
        estadoRes.rows.length === 0 ||
        estadoRes.rows[0].estado !== "enviado"
      ) {
        return res
          .status(400)
          .json({ erro: 'Orçamento não está em estado "enviado"' });
      }

      // Mudar estado para 'aprovado'
      await registarEstado(versaoId, "aprovado");

      res.json({
        mensagem: "Orçamento aprovado com sucesso",
        versao_id: versaoId,
        estado: "aprovado",
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao aprovar orçamento" });
    }
  },
);

// PUT /api/orcamentos/versoes/:versaoId/rejeitar (cliente)
router.put(
  "/versoes/:versaoId/rejeitar",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "cliente") {
      return res
        .status(403)
        .json({ erro: "Apenas clientes podem rejeitar orçamentos" });
    }

    const versaoId = parseInt(req.params.versaoId);
    if (isNaN(versaoId))
      return res.status(400).json({ erro: "versaoId inválido" });

    const { observacao } = req.body || {};

    try {
      const versaoInfo = await db.query(
        `SELECT vo.id, o.pedido_id
       FROM versao_orcamento vo
       JOIN orcamento o ON vo.orcamento_id = o.id
       WHERE vo.id = $1`,
        [versaoId],
      );
      if (versaoInfo.rows.length === 0) {
        return res.status(404).json({ erro: "Versão não encontrada" });
      }
      const pedidoId = versaoInfo.rows[0].pedido_id;

      const temPermissao = await isDonoPedido(req.user.id, pedidoId, "cliente");
      if (!temPermissao) {
        return res.status(403).json({ erro: "Não é dono deste pedido" });
      }

      const estadoRes = await db.query(
        `SELECT estado FROM orcamento_estado WHERE versao_id = $1 ORDER BY data_hora DESC LIMIT 1`,
        [versaoId],
      );
      if (
        estadoRes.rows.length === 0 ||
        estadoRes.rows[0].estado !== "enviado"
      ) {
        return res
          .status(400)
          .json({ erro: 'Orçamento não está em estado "enviado"' });
      }

      await registarEstado(versaoId, "rejeitado", observacao || null);

      // O pedido mantém-se 'orçamentado' para permitir nova versão

      res.json({
        mensagem: "Orçamento rejeitado",
        versao_id: versaoId,
        estado: "rejeitado",
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao rejeitar orçamento" });
    }
  },
);

// GET /api/orcamentos/pedido/:pedidoId/versoes - obter todas as versões do orçamento
router.get("/pedido/:pedidoId/versoes", authenticateToken, async (req, res) => {
  const pedidoId = parseInt(req.params.pedidoId);
  if (isNaN(pedidoId)) {
    return res.status(400).json({ erro: "pedidoId inválido" });
  }

  // Verificar permissão: administrador ou dono do pedido
  const temPermissao = await isDonoPedido(
    req.user.id,
    pedidoId,
    req.user.perfil,
  );
  if (!temPermissao) {
    return res
      .status(403)
      .json({ erro: "Sem permissão para aceder a este pedido" });
  }

  try {
    // Buscar o orçamento associado ao pedido
    const orcRes = await db.query(
      "SELECT id FROM orcamento WHERE pedido_id = $1",
      [pedidoId],
    );
    if (orcRes.rows.length === 0) {
      return res.status(404).json({ erro: "Pedido não tem orçamento" });
    }
    const orcamentoId = orcRes.rows[0].id;

    // Buscar todas as versões do orçamento
    const versoesRes = await db.query(
      `SELECT 
        vo.id as versao_id,
        vo.versao,
        vo.data_criacao,
        o.duracao_estimada_horas
       FROM versao_orcamento vo
       JOIN orcamento o ON vo.orcamento_id = o.id
       WHERE vo.orcamento_id = $1
       ORDER BY vo.versao ASC`,
      [orcamentoId],
    );

    if (versoesRes.rows.length === 0) {
      return res.status(404).json({ erro: "Nenhuma versão encontrada" });
    }

    // Para cada versão, buscar os itens e o estado atual
    const versoes = [];
    for (const versao of versoesRes.rows) {
      // Buscar o estado atual da versão (último estado por ordem cronológica)
      const estadoRes = await db.query(
        `SELECT estado, data_hora, observacao 
         FROM orcamento_estado 
         WHERE versao_id = $1 
         ORDER BY data_hora DESC 
         LIMIT 1`,
        [versao.versao_id],
      );
      const estadoAtual = estadoRes.rows[0]?.estado || "desconhecido";
      const dataHora = estadoRes.rows[0]?.data_hora || versao.data_criacao;

      // Buscar os itens da versão
      const itensRes = await db.query(
        `SELECT 
          os.servico_parametrizado_id,
          os.quantidade,
          os.preco_unitario,
          sp.nome
         FROM orcamento_servico os
         JOIN servico_parametrizado sp ON os.servico_parametrizado_id = sp.id
         WHERE os.versao_id = $1`,
        [versao.versao_id],
      );

      // Calcular o total da versão
      let total = 0;
      const itens = itensRes.rows.map((item) => {
        const subtotal =
          parseFloat(item.quantidade) * parseFloat(item.preco_unitario);
        total += subtotal;
        return {
          servico_parametrizado_id: item.servico_parametrizado_id,
          nome: item.nome,
          quantidade: parseFloat(item.quantidade),
          preco_unitario: parseFloat(item.preco_unitario),
          subtotal: subtotal,
        };
      });

      versoes.push({
        versao: versao.versao,
        versao_id: versao.versao_id,
        estado: estadoAtual,
        data_hora: dataHora,
        duracao_estimada_horas: parseFloat(versao.duracao_estimada_horas),
        itens: itens,
        total: total,
      });
    }

    res.json({
      pedido_id: pedidoId,
      orcamento_id: orcamentoId,
      versoes: versoes,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao consultar versões do orçamento" });
  }
});

module.exports = router;
