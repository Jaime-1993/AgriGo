const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

// Aplica autenticação a todas as rotas deste router
router.use(authenticateToken);

// GET /api/servicos-param/:id/tarefas
// Lista as tarefas parametrizadas associadas a um serviço (admin, usado na gestão de catálogos)
router.get("/:id/tarefas", async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  const servicoId = parseInt(req.params.id);
  if (isNaN(servicoId)) return res.status(400).json({ erro: "ID inválido" });
  try {
    const result = await db.query(
      `SELECT tp.id, tp.nome, tp.descricao, tp.duracao_estimada_horas, tp.custo_estimado,
              spt.quantidade_necessaria
       FROM servico_param_tarefa spt
       JOIN tarefa_parametrizada tp ON spt.tarefa_parametrizada_id = tp.id
       WHERE spt.servico_parametrizado_id = $1`,
      [servicoId],
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter tarefas do serviço" });
  }
});

module.exports = router;
