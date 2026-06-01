const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

const { uploadToCloudinary } = require("../services/cloudinaryService");

// Helper: verificar se um serviço pertence a um cliente (para clientes)
async function isServicoDoCliente(servicoId, clienteId) {
  const res = await db.query(
    `SELECT 1 FROM servico s
     JOIN pedido p ON s.pedido_id = p.id
     WHERE s.id = $1 AND p.cliente_id = $2`,
    [servicoId, clienteId],
  );
  return res.rows.length > 0;
}

// POST /api/anomalias - registar anomalia (funcionário) v2.0
router.post("/", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res
      .status(403)
      .json({ erro: "Apenas funcionários podem registar anomalias" });
  }

  const { tarefa_servico_id, justificacao, foto_base64 } = req.body;
  if (!tarefa_servico_id || !justificacao) {
    return res
      .status(400)
      .json({ erro: "tarefa_servico_id e justificacao são obrigatórios" });
  }

  try {
    // Verificar se a tarefa existe, pertence ao funcionário e está em execução (já iniciada, não terminada)
    const tarefa = await db.query(
      `SELECT id, data_hora_inicio_real, data_hora_fim_real
       FROM tarefa_servico
       WHERE id = $1 AND funcionario_id = $2`,
      [tarefa_servico_id, req.user.id],
    );
    if (tarefa.rows.length === 0) {
      return res
        .status(403)
        .json({ erro: "Tarefa não encontrada ou não lhe pertence" });
    }
    const t = tarefa.rows[0];
    if (!t.data_hora_inicio_real) {
      return res.status(400).json({ erro: "A tarefa ainda não foi iniciada" });
    }
    if (t.data_hora_fim_real) {
      return res.status(400).json({ erro: "A tarefa já foi terminada" });
    }

    // Upload da foto para Cloudinary (se existir)
    let fotoUrl = null;
    if (foto_base64) {
      try {
        const { uploadToCloudinary } = require("../services/cloudinaryService");
        fotoUrl = await uploadToCloudinary(foto_base64);
      } catch (err) {
        console.error("Erro no upload da foto:", err);
      }
    }

    const result = await db.query(
      `INSERT INTO anomalia (tarefa_servico_id, justificacao, foto_url)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [tarefa_servico_id, justificacao, fotoUrl],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao registar anomalia" });
  }
});

// GET /api/anomalias/servico/:servicoId - listar anomalias (admin ou cliente dono) v2.0
router.get("/servico/:servicoId", authenticateToken, async (req, res) => {
  const servicoId = parseInt(req.params.servicoId);
  if (isNaN(servicoId)) return res.status(400).json({ erro: "ID inválido" });

  try {
    // Admin vê todas as anomalias das tarefas do serviço
    if (req.user.perfil === "administrador") {
      const result = await db.query(
        `SELECT a.*, ts.descricao as tarefa_descricao
         FROM anomalia a
         JOIN tarefa_servico ts ON a.tarefa_servico_id = ts.id
         WHERE ts.servico_id = $1
         ORDER BY a.data_hora DESC`,
        [servicoId],
      );
      return res.json(result.rows);
    }

    // Cliente: só vê se for dono do pedido
    if (req.user.perfil === "cliente") {
      const dono = await isServicoDoCliente(servicoId, req.user.id);
      if (!dono) {
        return res
          .status(403)
          .json({ erro: "Não tem permissão para ver anomalias deste serviço" });
      }
      const result = await db.query(
        `SELECT a.*, ts.descricao as tarefa_descricao
         FROM anomalia a
         JOIN tarefa_servico ts ON a.tarefa_servico_id = ts.id
         WHERE ts.servico_id = $1
         ORDER BY a.data_hora DESC`,
        [servicoId],
      );
      return res.json(result.rows);
    }

    return res.status(403).json({ erro: "Perfil não autorizado" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar anomalias" });
  }
});

// GET /api/anomalias/recentes - listar últimas anomalias (admin)
router.get("/recentes", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  const limite = parseInt(req.query.limit) || 5;
  try {
    const result = await db.query(
      `SELECT a.id, a.tarefa_servico_id, a.justificacao, a.data_hora, a.foto_url,
              ts.descricao as tarefa_descricao,
              s.pedido_id,
              s.id as servico_id
       FROM anomalia a
       JOIN tarefa_servico ts ON a.tarefa_servico_id = ts.id
       JOIN servico s ON ts.servico_id = s.id
       ORDER BY a.data_hora DESC
       LIMIT $1`,
      [limite],
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar anomalias recentes" });
  }
});

module.exports = router;
