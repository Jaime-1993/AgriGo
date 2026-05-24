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
    return res.status(400).json({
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
    return res.status(400).json({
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
      return res.status(400).json({
        erro: "Tarefa está associada a serviços parametrizados e não pode ser eliminada",
      });
    }

    // Verificar se existe em tarefa_servico (usada em serviços reais)
    const tarefaServicoCheck = await db.query(
      "SELECT 1 FROM tarefa_servico WHERE tarefa_parametrizada_id = $1 LIMIT 1",
      [id],
    );
    if (tarefaServicoCheck.rows.length > 0) {
      return res.status(400).json({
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
  const {
    servicoParametrizadoId,
    tarefaParametrizadaId,
    quantidadeNecessaria,
  } = req.body;

  if (!servicoParametrizadoId || !tarefaParametrizadaId) {
    return res.status(400).json({
      erro: "servicoParametrizadoId e tarefaParametrizadaId são obrigatórios",
    });
  }

  // quantidadeNecessaria é opcional, default 1
  const quantidade = quantidadeNecessaria != null ? quantidadeNecessaria : 1;

  try {
    // Verificar se a associação já existe
    const existe = await db.query(
      "SELECT 1 FROM servico_param_tarefa WHERE servico_parametrizado_id = $1 AND tarefa_parametrizada_id = $2",
      [servicoParametrizadoId, tarefaParametrizadaId],
    );
    if (existe.rows.length > 0) {
      return res.status(409).json({ erro: "Associação já existe" });
    }
    const result = await db.query(
      `INSERT INTO servico_param_tarefa (servico_parametrizado_id, tarefa_parametrizada_id, quantidade_necessaria)
       VALUES ($1, $2, $3) RETURNING *`,
      [servicoParametrizadoId, tarefaParametrizadaId, quantidade],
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

  // quantidadeNecessaria é opcional, default 1
  const quantidade = quantidadeNecessaria != null ? quantidadeNecessaria : 1;

  try {
    const result = await db.query(
      `UPDATE servico_param_tarefa
       SET quantidade_necessaria = $1
       WHERE servico_parametrizado_id = $2 AND tarefa_parametrizada_id = $3
       RETURNING *`,
      [quantidade, servicoId, tarefaId],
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
router.delete(
  "/servico-param-tarefas/:servicoId/:tarefaId",
  async (req, res) => {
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
        [servicoId, tarefaId],
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ erro: "Associação não encontrada" });
      }
      res.json({ mensagem: "Associação removida com sucesso" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao remover associação" });
    }
  },
);

// 3.2.10.4. CRUD funcionários
// GET /api/admin/funcionarios - listar
router.get("/funcionarios", async (req, res) => {
  try {
    const result = await db.query(
      "SELECT id, nome, email, telefone, custo_hora, data_registo FROM funcionario ORDER BY id",
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar funcionários" });
  }
});

// Helper: gerar password aleatória (8-10 caracteres)
const crypto = require("crypto");
function generatePassword() {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*";
  let password = "";
  for (let i = 0; i < 10; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

// POST /api/admin/funcionarios - criar
router.post("/funcionarios", async (req, res) => {
  const { nome, email, telefone, custo_hora } = req.body;
  if (!nome || !email || !telefone || !custo_hora) {
    return res
      .status(400)
      .json({ erro: "Nome, email, telefone e custo_hora são obrigatórios" });
  }
  try {
    // Verificar email único
    const existente = await db.query(
      "SELECT id FROM funcionario WHERE email = $1",
      [email],
    );
    if (existente.rows.length > 0) {
      return res.status(409).json({ erro: "Email já registado" });
    }
    const passwordPlain = generatePassword();
    const bcrypt = require("bcrypt");
    const hashedPassword = await bcrypt.hash(passwordPlain, 10);
    const result = await db.query(
      `INSERT INTO funcionario (nome, email, telefone, palavra_passe, custo_hora)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, nome, email, telefone, custo_hora, data_registo`,
      [nome, email, telefone, hashedPassword, custo_hora],
    );
    res.status(201).json({
      funcionario: result.rows[0],
      password_temporaria: passwordPlain,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar funcionário" });
  }
});

// PUT /api/admin/funcionarios/:id - editar
router.put("/funcionarios/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });
  const { nome, email, telefone, custo_hora } = req.body;
  if (!nome || !email || !telefone || !custo_hora) {
    return res
      .status(400)
      .json({ erro: "Nome, email, telefone e custo_hora são obrigatórios" });
  }
  try {
    // Verificar email único (excluindo o próprio)
    const existente = await db.query(
      "SELECT id FROM funcionario WHERE email = $1 AND id != $2",
      [email, id],
    );
    if (existente.rows.length > 0) {
      return res
        .status(409)
        .json({ erro: "Email já utilizado por outro funcionário" });
    }
    const result = await db.query(
      `UPDATE funcionario SET nome = $1, email = $2, telefone = $3, custo_hora = $4
       WHERE id = $5 RETURNING id, nome, email, telefone, custo_hora, data_registo`,
      [nome, email, telefone, custo_hora, id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Funcionário não encontrado" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao editar funcionário" });
  }
});

// POST /api/admin/funcionarios/:id/reset-password - reset de password
router.post("/funcionarios/:id/reset-password", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });
  try {
    const check = await db.query("SELECT id FROM funcionario WHERE id = $1", [
      id,
    ]);
    if (check.rows.length === 0) {
      return res.status(404).json({ erro: "Funcionário não encontrado" });
    }
    const newPassword = generatePassword();
    const bcrypt = require("bcrypt");
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.query("UPDATE funcionario SET palavra_passe = $1 WHERE id = $2", [
      hashedPassword,
      id,
    ]);
    res.json({ mensagem: "Password redefinida", nova_password: newPassword });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao redefinir password" });
  }
});

// DELETE /api/admin/funcionarios/:id - eliminar (apenas se sem dependências)
router.delete("/funcionarios/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });

  try {
    // Verificar dependências
    const checkServicoFunc = await db.query(
      "SELECT 1 FROM servico_funcionario WHERE funcionario_id = $1 LIMIT 1",
      [id],
    );
    if (checkServicoFunc.rows.length > 0) {
      return res.status(400).json({
        erro: "Funcionário está associado a serviços (histórico) e não pode ser eliminado",
      });
    }
    const checkRegistoDiario = await db.query(
      "SELECT 1 FROM registo_diario WHERE funcionario_id = $1 LIMIT 1",
      [id],
    );
    if (checkRegistoDiario.rows.length > 0) {
      return res.status(400).json({
        erro: "Funcionário possui registos diários e não pode ser eliminado",
      });
    }
    const checkAnomalia = await db.query(
      "SELECT 1 FROM anomalia WHERE funcionario_id = $1 LIMIT 1",
      [id],
    );
    if (checkAnomalia.rows.length > 0) {
      return res.status(400).json({
        erro: "Funcionário reportou anomalias e não pode ser eliminado",
      });
    }
    const checkEquipamento = await db.query(
      "SELECT 1 FROM servico_equipamento WHERE funcionario_id = $1 LIMIT 1",
      [id],
    );
    if (checkEquipamento.rows.length > 0) {
      return res.status(400).json({
        erro: "Funcionário utilizou equipamentos em serviços e não pode ser eliminado",
      });
    }
    const checkConsumivel = await db.query(
      "SELECT 1 FROM servico_consumivel WHERE funcionario_id = $1 LIMIT 1",
      [id],
    );
    if (checkConsumivel.rows.length > 0) {
      return res.status(400).json({
        erro: "Funcionário registou consumo de consumíveis e não pode ser eliminado",
      });
    }

    const result = await db.query(
      "DELETE FROM funcionario WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Funcionário não encontrado" });
    }
    res.json({ mensagem: "Funcionário eliminado com sucesso" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao eliminar funcionário" });
  }
});

// 3.2.10.5. CRUD equipamentos
// GET /api/admin/equipamentos - listar
router.get("/equipamentos", async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM equipamento ORDER BY id");
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar equipamentos" });
  }
});

// POST /api/admin/equipamentos - criar
router.post("/equipamentos", async (req, res) => {
  const { nome, descricao, estado, custo_hora } = req.body;
  if (!nome || !estado || custo_hora == null) {
    return res
      .status(400)
      .json({ erro: "Nome, estado e custo_hora são obrigatórios" });
  }
  const estadosValidos = ["operacional", "avariado", "manutenção"];
  if (!estadosValidos.includes(estado)) {
    return res.status(400).json({
      erro: "Estado inválido. Use: operacional, avariado, manutenção",
    });
  }
  try {
    const result = await db.query(
      `INSERT INTO equipamento (nome, descricao, estado, custo_hora)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [nome, descricao || null, estado, custo_hora],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar equipamento" });
  }
});

// PUT /api/admin/equipamentos/:id - editar
router.put("/equipamentos/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });
  const { nome, descricao, estado, custo_hora } = req.body;
  if (!nome || !estado || custo_hora == null) {
    return res
      .status(400)
      .json({ erro: "Nome, estado e custo_hora são obrigatórios" });
  }
  const estadosValidos = ["operacional", "avariado", "manutenção"];
  if (!estadosValidos.includes(estado)) {
    return res.status(400).json({
      erro: "Estado inválido. Use: operacional, avariado, manutenção",
    });
  }
  try {
    const result = await db.query(
      `UPDATE equipamento SET nome = $1, descricao = $2, estado = $3, custo_hora = $4
       WHERE id = $5 RETURNING *`,
      [nome, descricao || null, estado, custo_hora, id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Equipamento não encontrado" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao editar equipamento" });
  }
});

// DELETE /api/admin/equipamentos/:id - eliminar (apenas se não houver dependências)
router.delete("/equipamentos/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });

  try {
    // Verificar se existe em servico_equipamento
    const check = await db.query(
      "SELECT 1 FROM servico_equipamento WHERE equipamento_id = $1 LIMIT 1",
      [id],
    );
    if (check.rows.length > 0) {
      return res.status(400).json({
        erro: "Equipamento está associado a serviços e não pode ser eliminado",
      });
    }

    const result = await db.query(
      "DELETE FROM equipamento WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Equipamento não encontrado" });
    }
    res.json({ mensagem: "Equipamento eliminado com sucesso" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao eliminar equipamento" });
  }
});

// 3.2.10.6. CRUD consumíveis
// GET /api/admin/consumiveis - listar
router.get("/consumiveis", async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM consumivel ORDER BY id");
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar consumíveis" });
  }
});

// POST /api/admin/consumiveis - criar
router.post("/consumiveis", async (req, res) => {
  const { nome, descricao, unidade, quantidade_stock, custo_unitario } =
    req.body;
  if (!nome || !unidade) {
    return res.status(400).json({ erro: "Nome e unidade são obrigatórios" });
  }
  const unidadesValidas = ["litro", "quilograma", "metro", "unidade"];
  if (!unidadesValidas.includes(unidade)) {
    return res.status(400).json({
      erro: "Unidade inválida. Use: litro, quilograma, metro, unidade",
    });
  }
  try {
    const result = await db.query(
      `INSERT INTO consumivel (nome, descricao, unidade, quantidade_stock, custo_unitario)
       VALUES ($1, $2, $3, COALESCE($4, 0), COALESCE($5, 0)) RETURNING *`,
      [nome, descricao || null, unidade, quantidade_stock, custo_unitario],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar consumível" });
  }
});

// GET /api/admin/consumiveis/:id - obter um consumível específico
router.get("/consumiveis/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    return res.status(400).json({ erro: "ID inválido" });
  }
  try {
    const result = await db.query("SELECT * FROM consumivel WHERE id = $1", [
      id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Consumível não encontrado" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter consumível" });
  }
});

// PUT /api/admin/consumiveis/:id - editar
router.put("/consumiveis/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });
  const { nome, descricao, unidade, quantidade_stock, custo_unitario } =
    req.body;
  if (!nome || !unidade) {
    return res.status(400).json({ erro: "Nome e unidade são obrigatórios" });
  }
  const unidadesValidas = ["litro", "quilograma", "metro", "unidade"];
  if (!unidadesValidas.includes(unidade)) {
    return res.status(400).json({ erro: "Unidade inválida" });
  }
  try {
    const result = await db.query(
      `UPDATE consumivel SET nome = $1, descricao = $2, unidade = $3,
        quantidade_stock = $4, custo_unitario = $5
       WHERE id = $6 RETURNING *`,
      [nome, descricao || null, unidade, quantidade_stock, custo_unitario, id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Consumível não encontrado" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao editar consumível" });
  }
});

// DELETE /api/admin/consumiveis/:id - eliminar (apenas se não houver dependências)
router.delete("/consumiveis/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });

  try {
    // Verificar se existe em servico_consumivel (consumo em serviços)
    const checkServico = await db.query(
      "SELECT 1 FROM servico_consumivel WHERE consumivel_id = $1 LIMIT 1",
      [id],
    );
    if (checkServico.rows.length > 0) {
      return res.status(400).json({
        erro: "Consumível já foi utilizado em serviços e não pode ser eliminado",
      });
    }
    // Verificar se existe em movimento_stock
    const checkMovimento = await db.query(
      "SELECT 1 FROM movimento_stock WHERE consumivel_id = $1 LIMIT 1",
      [id],
    );
    if (checkMovimento.rows.length > 0) {
      return res.status(400).json({
        erro: "Consumível possui movimentos de stock e não pode ser eliminado",
      });
    }

    const result = await db.query(
      "DELETE FROM consumivel WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Consumível não encontrado" });
    }
    res.json({ mensagem: "Consumível eliminado com sucesso" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao eliminar consumível" });
  }
});

// 3.2.10.7. Movimentos de stock
// POST /api/admin/movimentos-stock - registar movimento (entrada ou saída)
router.post("/movimentos-stock", async (req, res) => {
  const { consumivelId, quantidade, custoUnitario, observacao } = req.body;

  // Validações básicas
  if (!consumivelId || quantidade === undefined || quantidade === 0) {
    return res.status(400).json({
      erro: "consumivelId e quantidade (diferente de zero) são obrigatórios",
    });
  }

  // Para entradas (quantidade > 0), custoUnitario é obrigatório
  if (quantidade > 0 && (!custoUnitario || custoUnitario <= 0)) {
    return res.status(400).json({
      erro: "Para entradas, custo unitário deve ser positivo",
    });
  }

  const client = await db.connect();
  try {
    // Verificar se o consumível existe
    const consumivelRes = await client.query(
      "SELECT id, quantidade_stock FROM consumivel WHERE id = $1",
      [consumivelId],
    );
    if (consumivelRes.rows.length === 0) {
      return res.status(404).json({ erro: "Consumível não encontrado" });
    }

    await client.query("BEGIN");

    // Determinar o tipo do movimento
    const tipo = quantidade > 0 ? "entrada" : "saída";
    const quantidadeAbs = Math.abs(quantidade);

    // Inserir movimento de stock
    const movimento = await client.query(
      `INSERT INTO movimento_stock (consumivel_id, tipo, quantidade, custo_unitario, observacao)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [
        consumivelId,
        tipo,
        quantidadeAbs,
        custoUnitario || null,
        observacao || null,
      ],
    );

    // Actualizar quantidade_stock e custo_unitario do consumível
    // Para saídas (quantidade negativa), custo_unitario não é atualizado
    if (quantidade > 0) {
      await client.query(
        `UPDATE consumivel
         SET quantidade_stock = quantidade_stock + $1,
             custo_unitario = $2
         WHERE id = $3`,
        [quantidade, custoUnitario, consumivelId],
      );
    } else {
      await client.query(
        `UPDATE consumivel
         SET quantidade_stock = quantidade_stock + $1
         WHERE id = $2`,
        [quantidade, consumivelId],
      );
    }

    await client.query("COMMIT");
    res.status(201).json(movimento.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ erro: "Erro ao registar movimento de stock" });
  } finally {
    client.release();
  }
});

// GET /api/admin/movimentos-stock/consumivel/:consumivelId - listar movimentos (entradas e saídas)
router.get("/movimentos-stock/consumivel/:consumivelId", async (req, res) => {
  const consumivelId = parseInt(req.params.consumivelId);
  if (isNaN(consumivelId)) {
    return res.status(400).json({ erro: "ID inválido" });
  }
  try {
    // Verificar se o consumível existe
    const check = await db.query("SELECT id FROM consumivel WHERE id = $1", [
      consumivelId,
    ]);
    if (check.rows.length === 0) {
      return res.status(404).json({ erro: "Consumível não encontrado" });
    }
    const result = await db.query(
      `SELECT * FROM movimento_stock
       WHERE consumivel_id = $1
       ORDER BY data_hora DESC`,
      [consumivelId],
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar movimentos" });
  }
});

// 3.2.12.4. CRUD itens de avaliação (admin)
// GET /api/admin/itens-avaliacao - listar
router.get("/itens-avaliacao", async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM item_avaliacao ORDER BY nome");
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar itens de avaliação" });
  }
});

// POST /api/admin/itens-avaliacao - criar
router.post("/itens-avaliacao", async (req, res) => {
  const { nome, descricao } = req.body;
  if (!nome) {
    return res.status(400).json({ erro: "Nome é obrigatório" });
  }
  try {
    const result = await db.query(
      "INSERT INTO item_avaliacao (nome, descricao) VALUES ($1, $2) RETURNING *",
      [nome, descricao || null],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar item de avaliação" });
  }
});

// PUT /api/admin/itens-avaliacao/:id - editar
router.put("/itens-avaliacao/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });
  const { nome, descricao } = req.body;
  if (!nome) {
    return res.status(400).json({ erro: "Nome é obrigatório" });
  }
  try {
    const result = await db.query(
      "UPDATE item_avaliacao SET nome = $1, descricao = $2 WHERE id = $3 RETURNING *",
      [nome, descricao || null, id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Item não encontrado" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao editar item de avaliação" });
  }
});

// DELETE /api/admin/itens-avaliacao/:id - eliminar (apenas se não tiver dependências)
router.delete("/itens-avaliacao/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ erro: "ID inválido" });

  try {
    // Verificar se já foi utilizado em alguma avaliação
    const check = await db.query(
      "SELECT 1 FROM avaliacao_item WHERE item_id = $1 LIMIT 1",
      [id],
    );
    if (check.rows.length > 0) {
      return res.status(400).json({
        erro: "Item já foi utilizado em avaliações e não pode ser eliminado",
      });
    }

    const result = await db.query(
      "DELETE FROM item_avaliacao WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erro: "Item não encontrado" });
    }
    res.json({ mensagem: "Item eliminado com sucesso" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao eliminar item de avaliação" });
  }
});

module.exports = router;
