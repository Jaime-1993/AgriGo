const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

// Middleware de autenticação aplicado a todas as rotas deste router
router.use(authenticateToken);

// POST /api/pedidos - criar novo pedido
router.post("/", async (req, res) => {
  const cliente_id = req.user.id; // do token (perfil é cliente)
  const { observacoes, data_preferencial, localizacao, servicos } = req.body;

  // Validações básicas (removida a exigência de servicos não vazio)
  if (!data_preferencial || !localizacao) {
    return res.status(400).json({
      erro: "data_preferencial e localizacao são obrigatórios",
    });
  }

  try {
    // Inserir o pedido
    const resultPedido = await db.query(
      `INSERT INTO pedido (cliente_id, observacoes, data_preferencial, localizacao, estado)
       VALUES ($1, $2, $3, $4, 'pendente')
       RETURNING id, cliente_id, observacoes, data_preferencial, localizacao, estado, data_criacao`,
      [cliente_id, observacoes || null, data_preferencial, localizacao],
    );
    const pedido = resultPedido.rows[0];

    // Inserir os serviços do pedido (apenas se houver)
    if (servicos && Array.isArray(servicos) && servicos.length > 0) {
      for (const item of servicos) {
        const { servico_parametrizado_id, quantidade } = item;
        if (!servico_parametrizado_id || quantidade == null) {
          return res.status(400).json({
            erro: "Cada serviço deve ter servico_parametrizado_id e quantidade",
          });
        }
        await db.query(
          `INSERT INTO pedido_servico (pedido_id, servico_parametrizado_id, quantidade)
           VALUES ($1, $2, $3)`,
          [pedido.id, servico_parametrizado_id, quantidade],
        );
      }
    }

    // Procurar os serviços inseridos para devolver no response
    const servicosInseridos = await db.query(
      `SELECT ps.servico_parametrizado_id, ps.quantidade, sp.nome
       FROM pedido_servico ps
       JOIN servico_parametrizado sp ON ps.servico_parametrizado_id = sp.id
       WHERE ps.pedido_id = $1`,
      [pedido.id],
    );

    res.status(201).json({
      ...pedido,
      servicos: servicosInseridos.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro interno ao criar pedido" });
  }
});

// GET /api/pedidos/admin - listar todos os pedidos (apenas admin)
router.get("/admin", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }

  const { estado } = req.query;
  let query = `
    SELECT p.id, p.cliente_id, p.observacoes, p.data_preferencial, p.localizacao, p.estado, p.data_criacao,
           c.nome as cliente_nome, c.email as cliente_email, c.telefone as cliente_telefone
    FROM pedido p
    JOIN cliente c ON p.cliente_id = c.id
  `;
  const params = [];
  if (estado) {
    query += ` WHERE p.estado = $1`;
    params.push(estado);
  }
  query += ` ORDER BY p.data_criacao DESC`;

  try {
    const result = await db.query(query, params);
    // Buscar os serviços de cada pedido
    for (let pedido of result.rows) {
      const servicosRes = await db.query(
        `SELECT ps.servico_parametrizado_id, ps.quantidade, sp.nome
         FROM pedido_servico ps
         JOIN servico_parametrizado sp ON ps.servico_parametrizado_id = sp.id
         WHERE ps.pedido_id = $1`,
        [pedido.id],
      );
      pedido.servicos = servicosRes.rows;
    }
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar pedidos" });
  }
});

// GET /api/pedidos/admin/orcamentos-pendentes
router.get(
  "/admin/orcamentos-pendentes",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "administrador") {
      return res.status(403).json({ erro: "Apenas administradores" });
    }

    try {
      const result = await db.query(
        `SELECT p.id, p.cliente_id, p.observacoes, p.data_preferencial, p.localizacao, p.estado, p.data_criacao,
          c.nome as cliente_nome, c.email as cliente_email, c.telefone as cliente_telefone
         FROM pedido p
         JOIN cliente c ON p.cliente_id = c.id
         WHERE p.estado = 'orçamentado'
           AND EXISTS (
             SELECT 1 FROM orcamento o
             JOIN versao_orcamento vo ON o.id = vo.orcamento_id
             JOIN orcamento_estado oe ON vo.id = oe.versao_id
             WHERE o.pedido_id = p.id
               AND oe.estado = 'enviado'
               AND NOT EXISTS (
                 SELECT 1 FROM orcamento_estado oe2
                 WHERE oe2.versao_id = vo.id AND oe2.estado IN ('aprovado', 'rejeitado')
               )
           )
         ORDER BY p.data_criacao DESC`,
      );

      // Processar cada pedido
      for (let pedido of result.rows) {
        // Buscar serviços do pedido
        const servicosRes = await db.query(
          `SELECT ps.servico_parametrizado_id, ps.quantidade, sp.nome
           FROM pedido_servico ps
           JOIN servico_parametrizado sp ON ps.servico_parametrizado_id = sp.id
           WHERE ps.pedido_id = $1`,
          [pedido.id],
        );
        pedido.servicos = servicosRes.rows;

        // Buscar TODAS as versões do orçamento (histórico)
        const versoesRes = await db.query(
          `SELECT vo.id as versao_id, vo.versao, o.duracao_estimada_horas,
          (SELECT estado FROM orcamento_estado WHERE versao_id = vo.id ORDER BY data_hora DESC LIMIT 1) as estado,
          (SELECT data_hora FROM orcamento_estado WHERE versao_id = vo.id ORDER BY data_hora DESC LIMIT 1) as data_hora
   FROM versao_orcamento vo
   JOIN orcamento o ON vo.orcamento_id = o.id
   WHERE o.pedido_id = $1
   ORDER BY vo.versao ASC`,
          [pedido.id],
        );

        const versoes = [];
        for (let versao of versoesRes.rows) {
          const itensRes = await db.query(
            `SELECT os.servico_parametrizado_id, os.quantidade, os.preco_unitario, sp.nome
             FROM orcamento_servico os
             JOIN servico_parametrizado sp ON os.servico_parametrizado_id = sp.id
             WHERE os.versao_id = $1`,
            [versao.versao_id],
          );
          versoes.push({
            versao: versao.versao,
            duracao_estimada_horas: versao.duracao_estimada_horas,
            estado: versao.estado,
            data_hora: versao.data_hora,
            itens: itensRes.rows,
          });
        }
        pedido.versoes = versoes;
      }
      res.json(result.rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao listar orçamentos pendentes" });
    }
  },
);

// GET /api/pedidos/admin/orcamentos-rejeitados - pedidos com orçamento rejeitado (e sem versão posterior enviada/aprovada)
router.get(
  "/admin/orcamentos-rejeitados",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "administrador") {
      return res.status(403).json({ erro: "Apenas administradores" });
    }

    try {
      const result = await db.query(
        `SELECT p.id, p.cliente_id, p.observacoes, p.data_preferencial, p.localizacao, p.estado, p.data_criacao,
          c.nome as cliente_nome, c.email as cliente_email, c.telefone as cliente_telefone
       FROM pedido p
       JOIN cliente c ON p.cliente_id = c.id
       WHERE p.estado = 'orçamentado'
         AND EXISTS (
           SELECT 1 FROM orcamento o
           JOIN versao_orcamento vo ON o.id = vo.orcamento_id
           JOIN orcamento_estado oe ON vo.id = oe.versao_id
           WHERE o.pedido_id = p.id
             AND oe.estado = 'rejeitado'
             AND NOT EXISTS (
               SELECT 1 FROM versao_orcamento vo2
               JOIN orcamento_estado oe2 ON vo2.id = oe2.versao_id
               WHERE vo2.orcamento_id = o.id
                 AND vo2.versao > vo.versao
                 AND oe2.estado IN ('enviado', 'aprovado')
             )
         )
       ORDER BY p.data_criacao DESC`,
      );
      // Buscar serviços e orçamento rejeitado para cada pedido (igual ao pendentes)
      for (let pedido of result.rows) {
        // Serviços
        const servicosRes = await db.query(
          `SELECT ps.servico_parametrizado_id, ps.quantidade, sp.nome
         FROM pedido_servico ps
         JOIN servico_parametrizado sp ON ps.servico_parametrizado_id = sp.id
         WHERE ps.pedido_id = $1`,
          [pedido.id],
        );
        pedido.servicos = servicosRes.rows;

        // Buscar a versão rejeitada (última rejeitada)
        const orcamentoRes = await db.query(
          `SELECT o.id as orcamento_id, vo.id as versao_id, vo.versao, o.duracao_estimada_horas, oe.estado
         FROM orcamento o
         JOIN versao_orcamento vo ON o.id = vo.orcamento_id
         JOIN orcamento_estado oe ON vo.id = oe.versao_id
         WHERE o.pedido_id = $1 AND oe.estado = 'rejeitado'
         ORDER BY oe.data_hora DESC LIMIT 1`,
          [pedido.id],
        );
        if (orcamentoRes.rows.length > 0) {
          const orcamento = orcamentoRes.rows[0];
          const itensRes = await db.query(
            `SELECT os.servico_parametrizado_id, os.quantidade, os.preco_unitario, sp.nome
           FROM orcamento_servico os
           JOIN servico_parametrizado sp ON os.servico_parametrizado_id = sp.id
           WHERE os.versao_id = $1`,
            [orcamento.versao_id],
          );
          orcamento.itens = itensRes.rows;
          pedido.orcamento = orcamento;
        } else {
          pedido.orcamento = null;
        }
      }
      res.json(result.rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao listar orçamentos rejeitados" });
    }
  },
);

// GET /api/pedidos - listar pedidos do cliente
router.get("/", authenticateToken, async (req, res) => {
  const cliente_id = req.user.id;
  try {
    const result = await db.query(
      `SELECT p.id, p.observacoes, p.data_preferencial, p.localizacao, p.estado, p.data_criacao,
              (SELECT oe.estado
               FROM orcamento o
               JOIN versao_orcamento vo ON o.id = vo.orcamento_id
               JOIN orcamento_estado oe ON vo.id = oe.versao_id
               WHERE o.pedido_id = p.id
               ORDER BY oe.data_hora DESC
               LIMIT 1) as orcamento_estado,
              json_agg(json_build_object('servico_id', ps.servico_parametrizado_id, 'quantidade', ps.quantidade, 'nome', sp.nome)) AS servicos
       FROM pedido p
       LEFT JOIN pedido_servico ps ON p.id = ps.pedido_id
       LEFT JOIN servico_parametrizado sp ON ps.servico_parametrizado_id = sp.id
       WHERE p.cliente_id = $1
       GROUP BY p.id
       ORDER BY p.data_criacao DESC`,
      [cliente_id],
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar pedidos" });
  }
});

// GET /api/pedidos/admin/para-agendar - pedidos aprovados sem serviço
router.get("/admin/para-agendar", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }

  try {
    const result = await db.query(
      `SELECT p.id, p.cliente_id, p.observacoes, p.data_preferencial, p.localizacao, p.estado, p.data_criacao,
              c.nome as cliente_nome, c.email as cliente_email, c.telefone as cliente_telefone
       FROM pedido p
       JOIN cliente c ON p.cliente_id = c.id
       WHERE p.estado = 'orçamentado'
         AND EXISTS (
           SELECT 1 FROM orcamento o
           JOIN versao_orcamento vo ON o.id = vo.orcamento_id
           JOIN orcamento_estado oe ON vo.id = oe.versao_id
           WHERE o.pedido_id = p.id
             AND oe.estado = 'aprovado'
         )
         AND NOT EXISTS (SELECT 1 FROM servico s WHERE s.pedido_id = p.id)
       ORDER BY p.data_criacao DESC`,
    );
    // Buscar serviços de cada pedido (para mostrar no frontend)
    for (let pedido of result.rows) {
      const servicosRes = await db.query(
        `SELECT os.servico_parametrizado_id, os.quantidade, sp.nome
     FROM orcamento_servico os
     JOIN servico_parametrizado sp ON os.servico_parametrizado_id = sp.id
     WHERE os.versao_id = (
       SELECT vo.id
       FROM versao_orcamento vo
       JOIN orcamento_estado oe ON vo.id = oe.versao_id
       WHERE vo.orcamento_id = (SELECT id FROM orcamento WHERE pedido_id = $1)
         AND oe.estado = 'aprovado'
       ORDER BY oe.data_hora DESC
       LIMIT 1
     )`,
        [pedido.id],
      );
      pedido.servicos = servicosRes.rows;
    }
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar pedidos para agendar" });
  }
});

// GET /api/pedidos/:id - obter detalhe de um pedido específico
router.get("/:id", async (req, res) => {
  const cliente_id = req.user.id;
  const pedidoId = parseInt(req.params.id);
  if (isNaN(pedidoId)) {
    return res.status(400).json({ erro: "ID inválido" });
  }
  try {
    const result = await db.query(
      `SELECT p.id, p.cliente_id, p.observacoes, p.data_preferencial, p.localizacao, p.estado, p.data_criacao,
              COALESCE(json_agg(json_build_object('servico_id', ps.servico_parametrizado_id, 'quantidade', ps.quantidade, 'nome', sp.nome)) FILTER (WHERE ps.servico_parametrizado_id IS NOT NULL), '[]') AS servicos
       FROM pedido p
       LEFT JOIN pedido_servico ps ON p.id = ps.pedido_id
       LEFT JOIN servico_parametrizado sp ON ps.servico_parametrizado_id = sp.id
       WHERE p.id = $1 AND p.cliente_id = $2
       GROUP BY p.id`,
      [pedidoId, cliente_id],
    );
    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ erro: "Pedido não encontrado ou não pertence ao cliente" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter detalhe do pedido" });
  }
});

// PUT /api/pedidos/:id/arquivar - arquivar pedido (apenas administrador)
router.put("/:id/arquivar", authenticateToken, async (req, res) => {
  // 1. Verificar se é administrador
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }

  const pedidoId = parseInt(req.params.id);
  if (isNaN(pedidoId)) {
    return res.status(400).json({ erro: "ID inválido" });
  }

  // Receber o motivo do body
  const { motivo } = req.body; // "falta_aprovacao" ou "rejeicao"

  let observacao;
  if (motivo === "rejeicao") {
    observacao = "Pedido arquivado por rejeição do orçamento";
  } else {
    observacao = "Pedido arquivado por falta de aprovação do orçamento";
  }

  try {
    // Verificar se o pedido existe
    const pedidoRes = await db.query(
      "SELECT id, estado FROM pedido WHERE id = $1",
      [pedidoId],
    );
    if (pedidoRes.rows.length === 0) {
      return res.status(404).json({ erro: "Pedido não encontrado" });
    }

    const pedido = pedidoRes.rows[0];

    if (pedido.estado === "concluído") {
      return res.status(400).json({ erro: "Pedido já está concluído" });
    }

    // Verificar se o pedido tem orçamento
    const orcRes = await db.query(
      "SELECT id FROM orcamento WHERE pedido_id = $1",
      [pedidoId],
    );
    if (orcRes.rows.length === 0) {
      return res.status(404).json({ erro: "Pedido não tem orçamento" });
    }
    const orcamentoId = orcRes.rows[0].id;

    // Obter a versão ativa do orçamento
    const versaoRes = await db.query(
      `SELECT id FROM versao_orcamento 
       WHERE orcamento_id = $1 
       ORDER BY versao DESC 
       LIMIT 1`,
      [orcamentoId],
    );
    if (versaoRes.rows.length === 0) {
      return res.status(404).json({ erro: "Orçamento sem versões" });
    }
    const versaoId = versaoRes.rows[0].id;

    const client = await db.connect();

    try {
      await client.query("BEGIN");

      await client.query(
        "UPDATE pedido SET estado = 'concluído' WHERE id = $1",
        [pedidoId],
      );

      await client.query(
        `INSERT INTO orcamento_estado (versao_id, estado, observacao)
         VALUES ($1, $2, $3)`,
        [versaoId, "arquivado", observacao],
      );

      await client.query("COMMIT");

      res.json({
        mensagem: "Pedido arquivado com sucesso",
        pedido_id: pedidoId,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(err);
      res.status(500).json({ erro: "Erro ao arquivar pedido" });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao arquivar pedido" });
  }
});

// PUT /api/pedidos/:id/desistir - cliente desiste do pedido
router.put("/:id/desistir", authenticateToken, async (req, res) => {
  // 1. Verificar se é cliente
  if (req.user.perfil !== "cliente") {
    return res.status(403).json({ erro: "Apenas clientes podem desistir" });
  }

  const pedidoId = parseInt(req.params.id);
  if (isNaN(pedidoId)) {
    return res.status(400).json({ erro: "ID inválido" });
  }

  try {
    // 2. Verificar se o pedido existe e pertence ao cliente
    const pedidoRes = await db.query(
      "SELECT id, estado, cliente_id FROM pedido WHERE id = $1",
      [pedidoId],
    );
    if (pedidoRes.rows.length === 0) {
      return res.status(404).json({ erro: "Pedido não encontrado" });
    }

    const pedido = pedidoRes.rows[0];

    // 3. Verificar se o pedido pertence ao cliente autenticado
    if (pedido.cliente_id !== req.user.id) {
      return res.status(403).json({ erro: "Este pedido não lhe pertence" });
    }

    // 4. Verificar se o pedido está no estado correto para desistir
    if (!["pendente", "orçamentado"].includes(pedido.estado)) {
      return res.status(400).json({
        erro: "Apenas pedidos pendentes ou com orçamento podem ser cancelados",
      });
    }

    const client = await db.connect();

    try {
      await client.query("BEGIN");

      // 5. Atualizar estado do pedido para 'concluído'
      await client.query(
        "UPDATE pedido SET estado = 'concluído' WHERE id = $1",
        [pedidoId],
      );

      // 6. Verificar se o pedido tem orçamento
      const orcRes = await client.query(
        "SELECT id FROM orcamento WHERE pedido_id = $1",
        [pedidoId],
      );

      let versaoId = null;
      if (orcRes.rows.length > 0) {
        const orcamentoId = orcRes.rows[0].id;
        const versaoRes = await client.query(
          `SELECT id FROM versao_orcamento 
           WHERE orcamento_id = $1 
           ORDER BY versao DESC 
           LIMIT 1`,
          [orcamentoId],
        );
        if (versaoRes.rows.length > 0) {
          versaoId = versaoRes.rows[0].id;
        }
      }

      // 7. Se não existir versão, criar um orçamento dummy
      if (!versaoId) {
        // Buscar o primeiro administrador disponível
        const adminRes = await client.query(
          "SELECT id FROM administrador LIMIT 1",
        );

        let adminId = 1; // fallback
        if (adminRes.rows.length > 0) {
          adminId = adminRes.rows[0].id;
        }

        // Criar orçamento dummy
        const newOrcamento = await client.query(
          `INSERT INTO orcamento (pedido_id, duracao_estimada_horas)
           VALUES ($1, 0) RETURNING id`,
          [pedidoId],
        );
        const newOrcamentoId = newOrcamento.rows[0].id;

        // Criar versão 1 do orçamento dummy
        const newVersao = await client.query(
          `INSERT INTO versao_orcamento (orcamento_id, versao, criado_por)
           VALUES ($1, 1, $2) RETURNING id`,
          [newOrcamentoId, adminId],
        );
        versaoId = newVersao.rows[0].id;
      }

      // 8. Registar estado 'arquivado' no orçamento com observação
      await client.query(
        `INSERT INTO orcamento_estado (versao_id, estado, observacao)
         VALUES ($1, $2, $3)`,
        [versaoId, "arquivado", "Cliente desistiu do pedido"],
      );

      await client.query("COMMIT");

      res.json({
        mensagem: "Pedido cancelado com sucesso",
        pedido_id: pedidoId,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(err);
      res.status(500).json({ erro: "Erro ao cancelar pedido" });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao cancelar pedido" });
  }
});

module.exports = router;
