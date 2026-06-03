const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

const { uploadToCloudinary } = require("../services/cloudinaryService");

// Verifica se o funcionário tem tarefas alocadas a um serviço na data atual
async function isFuncionarioAlocado(funcionarioId, servicoId) {
  const hoje = new Date().toISOString().slice(0, 10);
  const res = await db.query(
    `SELECT 1 FROM tarefa_servico
     WHERE funcionario_id = $1 AND servico_id = $2
       AND data_hora_inicio::DATE <= $3
       AND (data_hora_fim IS NULL OR data_hora_fim::DATE >= $3)`,
    [funcionarioId, servicoId, hoje],
  );
  return res.rows.length > 0;
}

// Verifica se uma tarefa pertence ao funcionário autenticado
async function isTarefaDoFuncionario(tarefaId, funcionarioId) {
  const res = await db.query(
    "SELECT id FROM tarefa_servico WHERE id = $1 AND funcionario_id = $2",
    [tarefaId, funcionarioId],
  );
  return res.rows.length > 0;
}

// POST /api/tarefas/:id/iniciar
// Funcionário inicia uma tarefa (regista timestamp real e foto opcional)
router.post("/tarefas/:id/iniciar", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const tarefaId = parseInt(req.params.id);
  if (isNaN(tarefaId)) {
    return res.status(400).json({ erro: "ID da tarefa inválido" });
  }

  const { foto_antes_base64 } = req.body; // pode ser null/undefined

  try {
    // Verificar se a tarefa existe e pertence ao funcionário autenticado
    const tarefaRes = await db.query(
      `SELECT id, servico_id, data_hora_inicio_real
       FROM tarefa_servico
       WHERE id = $1 AND funcionario_id = $2`,
      [tarefaId, req.user.id],
    );
    if (tarefaRes.rows.length === 0) {
      return res
        .status(403)
        .json({ erro: "Tarefa não encontrada ou não lhe pertence" });
    }

    const tarefa = tarefaRes.rows[0];

    // Verificar se a tarefa já foi iniciada
    if (tarefa.data_hora_inicio_real !== null) {
      return res.status(400).json({ erro: "Tarefa já foi iniciada" });
    }

    // Fazer upload da foto apenas se for fornecida
    let fotoUrl = null;
    if (foto_antes_base64) {
      try {
        const { uploadToCloudinary } = require("../services/cloudinaryService");
        fotoUrl = await uploadToCloudinary(foto_antes_base64);
      } catch (err) {
        console.error("Erro no upload da foto:", err);

        return res.status(500).json({ erro: "Falha no upload da foto" });
      }
    }

    // Atualizar a tarefa com a data/hora de início real e a foto (se existir)
    const now = new Date();
    const result = await db.query(
      `UPDATE tarefa_servico
       SET data_hora_inicio_real = $1, foto_antes_url = $2
       WHERE id = $3
       RETURNING id, servico_id, data_hora_inicio_real, foto_antes_url`,
      [now, fotoUrl, tarefaId],
    );

    // Atualizar o estado do serviço para "em execução" se ainda não estiver
    await db.query(
      `UPDATE servico
       SET estado = 'em execução'
       WHERE id = $1 AND estado = 'agendado'`,
      [tarefa.servico_id],
    );

    res.status(201).json({
      mensagem: "Tarefa iniciada com sucesso",
      tarefa: result.rows[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao iniciar tarefa" });
  }
});

// POST /api/tarefas/:tarefaId/pausas
// Funcionário inicia uma pausa (almoço, lanche, descanso) durante a execução de uma tarefa
router.post(
  "/tarefas/:tarefaId/pausas",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }

    const tarefaId = parseInt(req.params.tarefaId);
    if (isNaN(tarefaId)) {
      return res.status(400).json({ erro: "ID da tarefa inválido" });
    }

    const { tipo } = req.body;
    if (!tipo || !["almoço", "lanche", "descanso"].includes(tipo)) {
      return res.status(400).json({ erro: "Tipo de pausa inválido" });
    }

    try {
      // Verificar se a tarefa existe e pertence ao funcionário
      const tarefa = await db.query(
        `SELECT id, funcionario_id, data_hora_inicio_real, data_hora_fim_real
         FROM tarefa_servico
         WHERE id = $1 AND funcionario_id = $2`,
        [tarefaId, req.user.id],
      );
      if (tarefa.rows.length === 0) {
        return res
          .status(403)
          .json({ erro: "Tarefa não encontrada ou não lhe pertence" });
      }

      const t = tarefa.rows[0];

      // Verificar se a tarefa já foi iniciada e ainda não foi terminada
      if (!t.data_hora_inicio_real) {
        return res
          .status(400)
          .json({ erro: "A tarefa ainda não foi iniciada" });
      }
      if (t.data_hora_fim_real) {
        return res.status(400).json({ erro: "A tarefa já foi terminada" });
      }

      // Verificar se já existe uma pausa activa para esta tarefa (data_hora_fim == data_hora_inicio)
      const pausaActiva = await db.query(
        `SELECT id FROM pausa
         WHERE tarefa_servico_id = $1 AND data_hora_fim = data_hora_inicio`,
        [tarefaId],
      );
      if (pausaActiva.rows.length > 0) {
        return res
          .status(400)
          .json({ erro: "Já existe uma pausa activa para esta tarefa" });
      }

      // Criar o registo de pausa com data_hora_inicio = agora e data_hora_fim = agora (pausa activa)
      const now = new Date();
      const result = await db.query(
        `INSERT INTO pausa (tarefa_servico_id, data_hora_inicio, data_hora_fim, tipo)
         VALUES ($1, $2, $2, $3)
         RETURNING *`,
        [tarefaId, now, tipo],
      );

      res.status(201).json(result.rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao registar pausa" });
    }
  },
);

// GET /api/funcionario/horas-trabalhadas
// Retorna total de horas trabalhadas pelo funcionário numa data específica
router.get(
  "/funcionario/horas-trabalhadas",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }
    const { data } = req.query;
    if (!data) {
      return res.status(400).json({ erro: "Parâmetro data é obrigatório" });
    }
    try {
      const result = await db.query(
        `SELECT SUM(EXTRACT(EPOCH FROM (data_hora_fim - data_hora_inicio)) / 3600) AS total_horas
       FROM tarefa_servico
       WHERE funcionario_id = $1
         AND data_hora_inicio::DATE = $2
         AND data_hora_fim IS NOT NULL`,
        [req.user.id, data],
      );
      const totalHoras = parseFloat(result.rows[0].total_horas) || 0;
      res.json({ data, total_horas: totalHoras.toFixed(2) });
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao calcular horas trabalhadas" });
    }
  },
);

// POST /api/tarefas/:tarefaId/consumo
// Funcionário regista consumo de um consumível na tarefa (atualiza stock e movimentos)
router.post(
  "/tarefas/:tarefaId/consumo",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }
    const tarefaId = parseInt(req.params.tarefaId);
    if (isNaN(tarefaId)) {
      return res.status(400).json({ erro: "ID da tarefa inválido" });
    }
    const { consumivelId, quantidadeUsada } = req.body;
    if (!consumivelId || !quantidadeUsada) {
      return res
        .status(400)
        .json({ erro: "consumivelId e quantidadeUsada são obrigatórios" });
    }

    const client = await db.connect();
    try {
      const tarefaRes = await client.query(
        `SELECT id, servico_id, data_hora_inicio_real, data_hora_fim_real
         FROM tarefa_servico
         WHERE id = $1 AND funcionario_id = $2`,
        [tarefaId, req.user.id],
      );
      if (tarefaRes.rows.length === 0) {
        return res
          .status(403)
          .json({ erro: "Tarefa não encontrada ou não lhe pertence" });
      }
      const tarefa = tarefaRes.rows[0];
      if (!tarefa.data_hora_inicio_real) {
        return res.status(400).json({ erro: "Tarefa ainda não foi iniciada" });
      }
      if (tarefa.data_hora_fim_real) {
        return res.status(400).json({ erro: "Tarefa já foi terminada" });
      }

      const consumivelRes = await client.query(
        `SELECT custo_unitario, quantidade_stock, nome, unidade
         FROM consumivel WHERE id = $1`,
        [consumivelId],
      );
      if (consumivelRes.rows.length === 0) {
        return res.status(404).json({ erro: "Consumível não encontrado" });
      }
      const { custo_unitario, quantidade_stock, nome, unidade } =
        consumivelRes.rows[0];
      if (quantidadeUsada > quantidade_stock) {
        return res.status(400).json({
          erro: `Stock insuficiente para "${nome}". Disponível: ${quantidade_stock} ${unidade}, Necessário: ${quantidadeUsada}`,
        });
      }

      await client.query("BEGIN");

      await client.query(
        `INSERT INTO tarefa_consumivel (tarefa_servico_id, consumivel_id, quantidade_usada, custo_unitario, data_hora)
         VALUES ($1, $2, $3, $4, NOW())`,
        [tarefaId, consumivelId, quantidadeUsada, custo_unitario],
      );

      await client.query(
        `INSERT INTO movimento_stock (consumivel_id, tipo, quantidade, custo_unitario, tarefa_servico_id, observacao)
         VALUES ($1, 'saída', $2, $3, $4, $5)`,
        [
          consumivelId,
          quantidadeUsada,
          custo_unitario,
          tarefaId,
          `Consumo na tarefa ${tarefaId}`,
        ],
      );

      await client.query(
        `UPDATE consumivel SET quantidade_stock = quantidade_stock - $1 WHERE id = $2`,
        [quantidadeUsada, consumivelId],
      );

      await client.query("COMMIT");
      res.status(201).json({
        message: "Consumo registado com sucesso",
        consumivel: nome,
        quantidade: quantidadeUsada,
        unidade: unidade,
        stock_restante: quantidade_stock - quantidadeUsada,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(err);
      res
        .status(500)
        .json({ erro: "Erro ao registar consumo e atualizar stock" });
    } finally {
      client.release();
    }
  },
);

// GET /api/tarefas/hoje
// Lista as tarefas do funcionário para o dia atual (usado na página "Serviço do Dia")
router.get("/tarefas/hoje", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const hoje = new Date().toISOString().slice(0, 10);

  try {
    const result = await db.query(
      `SELECT ts.id, ts.descricao, ts.horas_previstas, ts.data_hora_inicio, ts.data_hora_fim,
              ts.foto_antes_url, ts.foto_depois_url,
              s.id as servico_id, s.pedido_id, s.localizacao,
              c.nome as cliente_nome
       FROM tarefa_servico ts
       JOIN servico s ON ts.servico_id = s.id
       JOIN pedido p ON s.pedido_id = p.id
       JOIN cliente c ON p.cliente_id = c.id
       WHERE ts.funcionario_id = $1
         AND (ts.data_hora_inicio::DATE = $2 OR (ts.data_hora_inicio IS NULL AND ts.data_hora_fim IS NULL))
       ORDER BY ts.data_hora_inicio ASC NULLS FIRST`,
      [req.user.id, hoje],
    );

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter tarefas do dia" });
  }
});

// GET /api/consumiveis
// Lista consumíveis (funcionário regista consumo; administrador também pode aceder)
router.get("/consumiveis", authenticateToken, async (req, res) => {
  if (
    req.user.perfil !== "funcionario" &&
    req.user.perfil !== "administrador"
  ) {
    return res.status(403).json({ erro: "Sem permissão" });
  }

  try {
    const result = await db.query(
      "SELECT id, nome, unidade, quantidade_stock, custo_unitario FROM consumivel ORDER BY nome",
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar consumíveis" });
  }
});

// GET /api/estado-tarefas
// Retorna a tarefa ativa e as concluídas para um serviço (funcionário, usado no controlo de UI)
router.get("/estado-tarefas", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const { servicoId } = req.query;
  if (!servicoId) {
    return res.status(400).json({ erro: "servicoId é obrigatório" });
  }

  try {
    const temTarefa = await db.query(
      `SELECT 1 FROM tarefa_servico
       WHERE servico_id = $1 AND funcionario_id = $2
       LIMIT 1`,
      [servicoId, req.user.id],
    );
    if (temTarefa.rows.length === 0) {
      return res.status(403).json({ erro: "Não tem acesso a este serviço" });
    }

    const tarefaAtivaRes = await db.query(
      `SELECT id AS tarefa_servico_id
       FROM tarefa_servico
       WHERE servico_id = $1
         AND funcionario_id = $2
         AND data_hora_inicio_real IS NOT NULL
         AND data_hora_fim_real IS NULL
       LIMIT 1`,
      [servicoId, req.user.id],
    );
    const tarefaAtivaId = tarefaAtivaRes.rows[0]?.tarefa_servico_id || null;

    const tarefasConcluidasRes = await db.query(
      `SELECT id AS tarefa_servico_id
       FROM tarefa_servico
       WHERE servico_id = $1
         AND funcionario_id = $2
         AND data_hora_fim_real IS NOT NULL`,
      [servicoId, req.user.id],
    );
    const tarefasConcluidas = tarefasConcluidasRes.rows.map(
      (r) => r.tarefa_servico_id,
    );

    res.json({
      tarefaAtivaId,
      tarefasConcluidas,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter estado das tarefas" });
  }
});

// GET /api/pausa-ativa
// Verifica se o funcionário tem uma pausa ativa (usado para mostrar botão "Retomar")
router.get("/pausa-ativa", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  try {
    const result = await db.query(
      `SELECT p.id, p.tipo, p.data_hora_inicio, ts.id AS tarefa_servico_id
       FROM pausa p
       JOIN tarefa_servico ts ON p.tarefa_servico_id = ts.id
       WHERE ts.funcionario_id = $1
         AND p.data_hora_fim = p.data_hora_inicio
       ORDER BY p.data_hora_inicio DESC
       LIMIT 1`,
      [req.user.id],
    );

    if (result.rows.length === 0) {
      return res.json({ ativa: false });
    }

    res.json({
      ativa: true,
      pausa_id: result.rows[0].id,
      tipo: result.rows[0].tipo,
      data_hora_inicio: result.rows[0].data_hora_inicio,
      tarefa_servico_id: result.rows[0].tarefa_servico_id,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao verificar pausa ativa" });
  }
});

// PUT /api/pausa/:id/retomar
// Termina a pausa ativa e calcula a duração (usado pelo funcionário)
router.put("/pausa/:id/retomar", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const pausaId = parseInt(req.params.id);
  if (isNaN(pausaId)) {
    return res.status(400).json({ erro: "ID inválido" });
  }

  try {
    const check = await db.query(
      `SELECT p.id, p.data_hora_inicio, p.data_hora_fim
       FROM pausa p
       JOIN tarefa_servico ts ON p.tarefa_servico_id = ts.id
       WHERE p.id = $1 AND ts.funcionario_id = $2`,
      [pausaId, req.user.id],
    );

    if (check.rows.length === 0) {
      return res.status(404).json({ erro: "Pausa não encontrada" });
    }

    const pausa = check.rows[0];

    if (pausa.data_hora_fim.getTime() !== pausa.data_hora_inicio.getTime()) {
      return res.status(400).json({ erro: "Pausa já foi terminada" });
    }

    const agora = new Date();
    const duracaoMinutos = Math.round(
      (agora - pausa.data_hora_inicio) / (1000 * 60),
    );

    const result = await db.query(
      `UPDATE pausa
       SET data_hora_fim = $1
       WHERE id = $2
       RETURNING id, data_hora_inicio, data_hora_fim`,
      [agora, pausaId],
    );

    res.json({
      message: "Pausa terminada com sucesso",
      pausa_id: result.rows[0].id,
      duracao_minutos: duracaoMinutos,
      inicio: result.rows[0].data_hora_inicio,
      fim: result.rows[0].data_hora_fim,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao terminar pausa" });
  }
});

// GET /api/tarefas/ativo
// Verifica se uma tarefa específica está ativa (iniciada mas não terminada)
router.get("/tarefas/ativo", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const { tarefaServicoId } = req.query;
  if (!tarefaServicoId) {
    return res.status(400).json({ erro: "tarefaServicoId é obrigatório" });
  }

  try {
    const result = await db.query(
      `SELECT id
       FROM tarefa_servico
       WHERE id = $1
         AND funcionario_id = $2
         AND data_hora_inicio IS NOT NULL
         AND data_hora_fim IS NULL`,
      [tarefaServicoId, req.user.id],
    );

    if (result.rows.length === 0) {
      return res.json({ ativo: false, id: null });
    }

    res.json({ ativo: true, id: result.rows[0].id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao verificar tarefa ativa" });
  }
});

// PUT /api/tarefas/:id/terminar
// Funcionário termina uma tarefa (regista timestamp real, foto opcional e atualiza estado do serviço se todas concluídas)
router.put("/tarefas/:id/terminar", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const tarefaId = parseInt(req.params.id);
  if (isNaN(tarefaId)) {
    return res.status(400).json({ erro: "ID da tarefa inválido" });
  }

  const { foto_depois_base64 } = req.body; // opcional

  try {
    const tarefaRes = await db.query(
      `SELECT id, servico_id, data_hora_inicio_real
       FROM tarefa_servico
       WHERE id = $1 AND funcionario_id = $2`,
      [tarefaId, req.user.id],
    );
    if (tarefaRes.rows.length === 0) {
      return res
        .status(403)
        .json({ erro: "Tarefa não encontrada ou não lhe pertence" });
    }

    const tarefa = tarefaRes.rows[0];

    if (tarefa.data_hora_inicio_real === null) {
      return res.status(400).json({ erro: "A tarefa ainda não foi iniciada" });
    }

    const tarefaFimRes = await db.query(
      `SELECT data_hora_fim_real FROM tarefa_servico WHERE id = $1`,
      [tarefaId],
    );
    if (tarefaFimRes.rows[0].data_hora_fim_real !== null) {
      return res.status(400).json({ erro: "Tarefa já foi terminada" });
    }

    let fotoUrl = null;
    if (foto_depois_base64) {
      try {
        const { uploadToCloudinary } = require("../services/cloudinaryService");
        fotoUrl = await uploadToCloudinary(foto_depois_base64);
      } catch (err) {
        console.error("Erro no upload da foto depois:", err);
        return res.status(500).json({ erro: "Falha no upload da foto" });
      }
    }

    const now = new Date();
    const result = await db.query(
      `UPDATE tarefa_servico
       SET data_hora_fim_real = $1, foto_depois_url = $2
       WHERE id = $3
       RETURNING id, servico_id, data_hora_inicio_real, data_hora_fim_real, foto_antes_url, foto_depois_url`,
      [now, fotoUrl, tarefaId],
    );

    const servicoId = tarefa.servico_id;
    const tarefasRestantes = await db.query(
      `SELECT COUNT(*) as total
       FROM tarefa_servico
       WHERE servico_id = $1 AND data_hora_fim_real IS NULL`,
      [servicoId],
    );
    const restantes = parseInt(tarefasRestantes.rows[0].total, 10);
    if (restantes === 0) {
      await db.query(`UPDATE servico SET estado = 'concluído' WHERE id = $1`, [
        servicoId,
      ]);
      await db.query(
        `UPDATE pedido SET estado = 'concluído'
         WHERE id = (SELECT pedido_id FROM servico WHERE id = $1)`,
        [servicoId],
      );
    }

    res.status(200).json({
      mensagem: "Tarefa terminada com sucesso",
      tarefa: result.rows[0],
      todas_tarefas_concluidas: restantes === 0,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao terminar tarefa" });
  }
});

module.exports = router;
