const express = require("express");
const router = express.Router();
const db = require("../config/db");

// GET /api/servicos-param
// Lista serviços parametrizados (público, usado no formulário de criação de pedido)
router.get("/servicos-param", async (req, res) => {
  try {
    const result = await db.query(
      "SELECT id, nome, descricao FROM servico_parametrizado ORDER BY id",
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar serviços parametrizados" });
  }
});

module.exports = router;
