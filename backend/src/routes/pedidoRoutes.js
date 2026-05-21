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

  // Validações básicas
  if (
    !data_preferencial ||
    !localizacao ||
    !servicos ||
    !Array.isArray(servicos) ||
    servicos.length === 0
  ) {
    return res
      .status(400)
      .json({
        erro: "data_preferencial, localizacao e servicos (array não vazio) são obrigatórios",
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

    // Inserir os serviços do pedido
    for (const item of servicos) {
      const { servico_parametrizado_id, quantidade } = item;
      if (!servico_parametrizado_id || quantidade == null) {
        // Se algum item estiver mal formatado vamos rejeitar o pedido inteiro.
        return res
          .status(400)
          .json({
            erro: "Cada serviço deve ter servico_parametrizado_id e quantidade",
          });
      }
      await db.query(
        `INSERT INTO pedido_servico (pedido_id, servico_parametrizado_id, quantidade)
         VALUES ($1, $2, $3)`,
        [pedido.id, servico_parametrizado_id, quantidade],
      );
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
           c.nome as cliente_nome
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

// GET /api/pedidos - listar pedidos do cliente
router.get("/", async (req, res) => {
  const cliente_id = req.user.id;
  try {
    const result = await db.query(
      `SELECT p.id, p.observacoes, p.data_preferencial, p.localizacao, p.estado, p.data_criacao,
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

module.exports = router;
