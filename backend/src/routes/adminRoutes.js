const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

// Helper: verificar se é administrador
function isAdmin(req, res, next) {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  next();
}

// Todas as rotas exigem autenticação e perfil de administrador
router.use(authenticateToken);
router.use(isAdmin);

// 3.2.10.1. CRUD serviços parametrizados
// GET /api/admin/servicos-param - listar
router.get("/servicos-param", async (req, res) => {
  try {
    const result = await db.query(
      "SELECT * FROM servico_parametrizado ORDER BY id",
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar serviços parametrizados" });
  }
});

// POST /api/admin/servicos-param - criar
router.post("/servicos-param", async (req, res) => {
  const { nome, descricao } = req.body;
  if (!nome) {
    return res.status(400).json({ erro: "Nome é obrigatório" });
  }
  try {
    const result = await db.query(
      "INSERT INTO servico_parametrizado (nome, descricao) VALUES ($1, $2) RETURNING *",
      [nome, descricao || null],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar serviço parametrizado" });
  }
});

// PUT /api/admin/servicos-param/:id - editar
router.put("/servicos-param/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });
  const { nome, descricao } = req.body;
  if (!nome) {
    return res.status(400).json({ erro: "Nome é obrigatório" });
  }
  try {
    const result = await db.query(
      "UPDATE servico_parametrizado SET nome = $1, descricao = $2 WHERE id = $3 RETURNING *",
      [nome, descricao || null, id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Serviço não encontrado" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao editar serviço parametrizado" });
  }
});

// DELETE /api/admin/servicos-param/:id - eliminar (apenas se não houver dependências)
router.delete("/servicos-param/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });

  try {
    // Verificar se existe em pedido_servico
    const pedidoCheck = await db.query(
      "SELECT 1 FROM pedido_servico WHERE servico_parametrizado_id = $1 LIMIT 1",
      [id],
    );
    if (pedidoCheck.rows.length > 0) {
      return res.status(400).json({
        erro: "Serviço está associado a pedidos e não pode ser eliminado",
      });
    }

    // Verificar se existe em orcamento_servico
    const orcamentoCheck = await db.query(
      "SELECT 1 FROM orcamento_servico WHERE servico_parametrizado_id = $1 LIMIT 1",
      [id],
    );
    if (orcamentoCheck.rows.length > 0) {
      return res.status(400).json({
        erro: "Serviço está associado a orçamentos e não pode ser eliminado",
      });
    }

    // Se não houver dependências, eliminar (as associações em servico_param_tarefa serão eliminadas em cascata)
    const result = await db.query(
      "DELETE FROM servico_parametrizado WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Serviço não encontrado" });
    }
    res.json({ mensagem: "Serviço eliminado com sucesso" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao eliminar serviço" });
  }
});

// 3.2.10.2. CRUD tarefas parametrizadas
// GET /api/admin/tarefas-param - listar
router.get("/tarefas-param", async (req, res) => {
  try {
    const result = await db.query(
      "SELECT * FROM tarefa_parametrizada ORDER BY id",
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar tarefas parametrizadas" });
  }
});

// POST /api/admin/tarefas-param - criar
router.post("/tarefas-param", async (req, res) => {
  const { nome, descricao, duracao_estimada_horas, custo_estimado } = req.body;
  if (!nome || !duracao_estimada_horas || !custo_estimado) {
    return res
      .status(400)
      .json({
        erro: "Nome, duracao_estimada_horas e custo_estimado são obrigatórios",
      });
  }
  try {
    const result = await db.query(
      "INSERT INTO tarefa_parametrizada (nome, descricao, duracao_estimada_horas, custo_estimado) VALUES ($1, $2, $3, $4) RETURNING *",
      [nome, descricao || null, duracao_estimada_horas, custo_estimado],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar tarefa parametrizada" });
  }
});

// PUT /api/admin/tarefas-param/:id - editar
router.put("/tarefas-param/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });
  const { nome, descricao, duracao_estimada_horas, custo_estimado } = req.body;
  if (!nome || !duracao_estimada_horas || !custo_estimado) {
    return res
      .status(400)
      .json({
        erro: "Nome, duracao_estimada_horas e custo_estimado são obrigatórios",
      });
  }
  try {
    const result = await db.query(
      "UPDATE tarefa_parametrizada SET nome = $1, descricao = $2, duracao_estimada_horas = $3, custo_estimado = $4 WHERE id = $5 RETURNING *",
      [nome, descricao || null, duracao_estimada_horas, custo_estimado, id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Tarefa não encontrada" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao editar tarefa parametrizada" });
  }
});

// DELETE /api/admin/tarefas-param/:id - eliminar (com verificação de dependências)
router.delete("/tarefas-param/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });

  try {
    // Verificar se existe em servico_param_tarefa (associada a serviços)
    const servicoCheck = await db.query(
      "SELECT 1 FROM servico_param_tarefa WHERE tarefa_parametrizada_id = $1 LIMIT 1",
      [id],
    );
    if (servicoCheck.rows.length > 0) {
      return res
        .status(400)
        .json({
          erro: "Tarefa está associada a serviços parametrizados e não pode ser eliminada",
        });
    }

    // Verificar se existe em tarefa_servico (usada em serviços reais)
    const tarefaServicoCheck = await db.query(
      "SELECT 1 FROM tarefa_servico WHERE tarefa_parametrizada_id = $1 LIMIT 1",
      [id],
    );
    if (tarefaServicoCheck.rows.length > 0) {
      return res
        .status(400)
        .json({
          erro: "Tarefa já foi utilizada em serviços reais e não pode ser eliminada",
        });
    }

    const result = await db.query(
      "DELETE FROM tarefa_parametrizada WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Tarefa não encontrada" });
    }
    res.json({ mensagem: "Tarefa eliminada com sucesso" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao eliminar tarefa" });
  }
});

// 3.2.10.3. Associar tarefas a serviços parametrizados
// POST /api/admin/servico-param-tarefas - criar associação
router.post("/servico-param-tarefas", async (req, res) => {
  const { servicoParametrizadoId, tarefaParametrizadaId, quantidadeNecessaria } = req.body;
  if (!servicoParametrizadoId || !tarefaParametrizadaId || quantidadeNecessaria == null) {
    return res.status(400).json({ erro: "servicoParametrizadoId, tarefaParametrizadaId e quantidadeNecessaria são obrigatórios" });
  }
  try {
    // Verificar se a associação já existe
    const existe = await db.query(
      "SELECT 1 FROM servico_param_tarefa WHERE servico_parametrizado_id = $1 AND tarefa_parametrizada_id = $2",
      [servicoParametrizadoId, tarefaParametrizadaId]
    );
    if (existe.rows.length > 0) {
      return res.status(409).json({ erro: "Associação já existe" });
    }
    const result = await db.query(
      `INSERT INTO servico_param_tarefa (servico_parametrizado_id, tarefa_parametrizada_id, quantidade_necessaria)
       VALUES ($1, $2, $3) RETURNING *`,
      [servicoParametrizadoId, tarefaParametrizadaId, quantidadeNecessaria]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar associação" });
  }
});

// PUT /api/admin/servico-param-tarefas/:servicoId/:tarefaId - atualizar quantidade
router.put("/servico-param-tarefas/:servicoId/:tarefaId", async (req, res) => {
  const servicoId = parseInt(req.params.servicoId);
  const tarefaId = parseInt(req.params.tarefaId);
  if (isNaN(servicoId) || isNaN(tarefaId)) {
    return res.status(400).json({ erro: "IDs inválidos" });
  }
  const { quantidadeNecessaria } = req.body;
  if (quantidadeNecessaria == null) {
    return res.status(400).json({ erro: "quantidadeNecessaria é obrigatória" });
  }
  try {
    const result = await db.query(
      `UPDATE servico_param_tarefa
       SET quantidade_necessaria = $1
       WHERE servico_parametrizado_id = $2 AND tarefa_parametrizada_id = $3
       RETURNING *`,
      [quantidadeNecessaria, servicoId, tarefaId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Associação não encontrada" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao atualizar associação" });
  }
});

// DELETE /api/admin/servico-param-tarefas/:servicoId/:tarefaId - remover associação
router.delete("/servico-param-tarefas/:servicoId/:tarefaId", async (req, res) => {
  const servicoId = parseInt(req.params.servicoId);
  const tarefaId = parseInt(req.params.tarefaId);
  if (isNaN(servicoId) || isNaN(tarefaId)) {
    return res.status(400).json({ erro: "IDs inválidos" });
  }
  try {
    const result = await db.query(
      `DELETE FROM servico_param_tarefa
       WHERE servico_parametrizado_id = $1 AND tarefa_parametrizada_id = $2
       RETURNING *`,
      [servicoId, tarefaId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Associação não encontrada" });
    }
    res.json({ mensagem: "Associação removida com sucesso" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao remover associação" });
  }
});

// 3.2.10.4. CRUD funcionários
// GET /api/admin/funcionarios - listar
router.get("/funcionarios", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// POST /api/admin/funcionarios - criar (gera password aleatória, devolve no response)
router.post("/funcionarios", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// PUT /api/admin/funcionarios/:id - editar
router.put("/funcionarios/:id", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// PUT /api/admin/funcionarios/:id/desativar - desativar
router.put("/funcionarios/:id/desativar", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// POST /api/admin/funcionarios/:id/reset-password - reset de password (gera nova, devolve)
router.post("/funcionarios/:id/reset-password", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});

// 3.2.10.5. CRUD equipamentos
// GET /api/admin/equipamentos - listar
router.get("/equipamentos", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// POST /api/admin/equipamentos - criar
router.post("/equipamentos", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// PUT /api/admin/equipamentos/:id - editar
router.put("/equipamentos/:id", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// PUT /api/admin/equipamentos/:id/desativar - desativar
router.put("/equipamentos/:id/desativar", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});

// 3.2.10.6. CRUD consumíveis
// GET /api/admin/consumiveis - listar
router.get("/consumiveis", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// POST /api/admin/consumiveis - criar
router.post("/consumiveis", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// PUT /api/admin/consumiveis/:id - editar
router.put("/consumiveis/:id", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// PUT /api/admin/consumiveis/:id/desativar - desativar
router.put("/consumiveis/:id/desativar", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});

// 3.2.10.7. Movimentos de stock
// POST /api/admin/movimentos-stock - registar entrada (consumivelId, quantidade, custoUnitario, observacao opcional)
router.post("/movimentos-stock", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});
// GET /api/admin/movimentos-stock/consumivel/:consumivelId - listar movimentos do consumível
router.get("/movimentos-stock/consumivel/:consumivelId", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});

module.exports = router;
