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

// POST /api/anomalias - registar anomalia (funcionário)
router.post("/", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res
      .status(403)
      .json({ erro: "Apenas funcionários podem registar anomalias" });
  }

  const { servico_id, justificacao, foto_base64 } = req.body;
  if (!servico_id || !justificacao) {
    return res
      .status(400)
      .json({ erro: "servico_id e justificacao são obrigatórios" });
  }

  try {
    // Verificar se o funcionário está alocado ao serviço (ignorar data_fim se serviço estiver em execução)
    const alocado = await db.query(
      `SELECT 1 FROM servico_funcionario sf
       JOIN servico s ON sf.servico_id = s.id
       WHERE sf.servico_id = $1 
         AND sf.funcionario_id = $2
         AND sf.data_inicio <= CURRENT_DATE
         AND (s.estado = 'em execução' OR sf.data_fim IS NULL OR sf.data_fim >= CURRENT_DATE)`,
      [servico_id, req.user.id],
    );
    if (alocado.rows.length === 0) {
      return res
        .status(403)
        .json({ erro: "Funcionário não está alocado a este serviço" });
    }

    // Upload da foto para Cloudinary (se existir)
    let fotoUrl = null;
    if (foto_base64) {
      try {
        const { uploadToCloudinary } = require("../services/cloudinaryService");
        fotoUrl = await uploadToCloudinary(foto_base64);
        // console.log("URL da foto anomalia:", fotoUrl);
      } catch (err) {
        console.error("Erro no upload da foto:", err);
      }
    }

    const result = await db.query(
      `INSERT INTO anomalia (servico_id, funcionario_id, justificacao, foto_url)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [servico_id, req.user.id, justificacao, fotoUrl],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao registar anomalia" });
  }
});

// GET /api/anomalias/servico/:servicoId - listar anomalias (admin ou cliente dono)
router.get("/servico/:servicoId", authenticateToken, async (req, res) => {
  const servicoId = parseInt(req.params.servicoId);
  if (isNaN(servicoId)) return res.status(400).json({ erro: "ID inválido" });

  try {
    // Admin vê tudo
    if (req.user.perfil === "administrador") {
      const result = await db.query(
        "SELECT * FROM anomalia WHERE servico_id = $1 ORDER BY data_hora DESC",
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
        "SELECT * FROM anomalia WHERE servico_id = $1 ORDER BY data_hora DESC",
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
      `SELECT a.id, a.servico_id, a.funcionario_id, a.justificacao, a.data_hora, a.foto_url,
              s.pedido_id
       FROM anomalia a
       JOIN servico s ON a.servico_id = s.id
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
