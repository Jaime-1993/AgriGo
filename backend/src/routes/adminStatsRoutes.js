const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authenticateToken = require('../middlewares/authMiddleware');

// Middleware para verificar se é administrador
router.use(authenticateToken);
router.use((req, res, next) => {
  if (req.user.perfil !== 'administrador') {
    return res.status(403).json({ erro: 'Apenas administradores' });
  }
  next();
});

// GET /api/admin/indicadores
router.get('/indicadores', async (req, res) => {
  try {
    // 1. Pedidos pendentes de orçamento (estado = 'pendente')
    const pendentesRes = await db.query(
      "SELECT COUNT(*) FROM pedido WHERE estado = 'pendente'"
    );
    const pedidosPendentes = parseInt(pendentesRes.rows[0].count, 10);

    // 2. Orçamentos a aguardar aprovação (pedido estado = 'orçamentado')
    const aguardamRes = await db.query(
      "SELECT COUNT(*) FROM pedido WHERE estado = 'orçamentado'"
    );
    const orcamentosAguardam = parseInt(aguardamRes.rows[0].count, 10);

    // 3. Serviços por agendar (pedido com orçamento aprovado mas sem serviço)
    const servicosPorAgendarRes = await db.query(
      `SELECT COUNT(*) FROM pedido p
       LEFT JOIN servico s ON p.id = s.pedido_id
       WHERE p.estado = 'orçamentado' AND s.id IS NULL`
    );
    const servicosPorAgendar = parseInt(servicosPorAgendarRes.rows[0].count, 10);

    // 4. Serviços em execução
    const emExecucaoRes = await db.query(
      "SELECT COUNT(*) FROM servico WHERE estado = 'em execução'"
    );
    const servicosEmExecucao = parseInt(emExecucaoRes.rows[0].count, 10);

    res.json({
      pedidosPendentes,
      orcamentosAguardam,
      servicosPorAgendar,
      servicosEmExecucao
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao obter indicadores' });
  }
});

module.exports = router;