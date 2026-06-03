const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

// Todas as rotas exigem autenticação e perfil de administrador
router.use(authenticateToken);
router.use((req, res, next) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  next();
});

// GET /api/admin/indicadores
// Retorna contagens para o dashboard do administrador (pedidos pendentes, orçamentos aguardam, rejeitados, serviços por agendar, agendados, em execução)
router.get("/indicadores", async (req, res) => {
  try {
    // Pedidos pendentes de orçamento (estado = 'pendente')
    const pendentesRes = await db.query(
      "SELECT COUNT(*) FROM pedido WHERE estado = 'pendente'",
    );
    const pedidosPendentes = parseInt(pendentesRes.rows[0].count, 10);

    // Orçamentos a aguardar aprovação (pedido orçamentado e orçamento enviado, mas não aprovado)
    const aguardamRes = await db.query(
      `SELECT COUNT(DISTINCT p.id)
   FROM pedido p
   JOIN orcamento o ON p.id = o.pedido_id
   JOIN versao_orcamento vo ON o.id = vo.orcamento_id
   JOIN orcamento_estado oe ON vo.id = oe.versao_id
   WHERE p.estado = 'orçamentado'
     AND oe.estado = 'enviado'
     AND NOT EXISTS (
       SELECT 1 FROM orcamento_estado oe2
       WHERE oe2.versao_id = vo.id AND oe2.estado IN ('aprovado', 'rejeitado')
     )`,
    );
    const orcamentosAguardam = parseInt(aguardamRes.rows[0].count, 10);

    // Serviços por agendar (pedido orçamentado, orçamento aprovado, sem serviço)
    const servicosPorAgendarRes = await db.query(
      `SELECT COUNT(DISTINCT p.id)
   FROM pedido p
   JOIN orcamento o ON p.id = o.pedido_id
   JOIN versao_orcamento vo ON o.id = vo.orcamento_id
   JOIN orcamento_estado oe ON vo.id = oe.versao_id
   WHERE p.estado = 'orçamentado'
     AND oe.estado = 'aprovado'
     AND NOT EXISTS (SELECT 1 FROM servico s WHERE s.pedido_id = p.id)`,
    );
    const servicosPorAgendar = parseInt(
      servicosPorAgendarRes.rows[0].count,
      10,
    );

    // Serviços em execução
    const emExecucaoRes = await db.query(
      "SELECT COUNT(*) FROM servico WHERE estado = 'em execução'",
    );
    const servicosEmExecucao = parseInt(emExecucaoRes.rows[0].count, 10);

    // Orçamentos rejeitados (pedido orçamentado, última versão rejeitada, sem nova versão enviada/aprovada)
    const rejeitadosRes = await db.query(
      `SELECT COUNT(DISTINCT p.id)
   FROM pedido p
   JOIN orcamento o ON p.id = o.pedido_id
   JOIN versao_orcamento vo ON o.id = vo.orcamento_id
   JOIN orcamento_estado oe ON vo.id = oe.versao_id
   WHERE p.estado = 'orçamentado'
     AND oe.estado = 'rejeitado'
     AND NOT EXISTS (
       SELECT 1 FROM versao_orcamento vo2
       JOIN orcamento_estado oe2 ON vo2.id = oe2.versao_id
       WHERE vo2.orcamento_id = o.id
         AND vo2.versao > vo.versao
         AND oe2.estado IN ('enviado', 'aprovado')
     )`,
    );
    const orcamentosRejeitados = parseInt(rejeitadosRes.rows[0].count, 10);

    // Serviços agendados (estado = 'agendado')
    const agendadosRes = await db.query(
      "SELECT COUNT(*) FROM servico WHERE estado = 'agendado'",
    );
    const servicosAgendados = parseInt(agendadosRes.rows[0].count, 10);

    res.json({
      pedidosPendentes,
      orcamentosAguardam,
      orcamentosRejeitados,
      servicosPorAgendar,
      servicosAgendados,
      servicosEmExecucao,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter indicadores" });
  }
});

module.exports = router;
