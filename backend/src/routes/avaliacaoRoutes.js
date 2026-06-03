const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

// Verifica se o utilizador autenticado é administrador
function isAdmin(req, res, next) {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  next();
}

// Verifica se um serviço pertence a um cliente (usado nas permissões)
async function isServicoDoCliente(servicoId, clienteId) {
  const result = await db.query(
    `SELECT 1 FROM servico s
     JOIN pedido p ON s.pedido_id = p.id
     WHERE s.id = $1 AND p.cliente_id = $2`,
    [servicoId, clienteId],
  );
  return result.rows.length > 0;
}

// Verifica se um serviço já está concluído (usado para permitir ou bloquear avaliações)
async function isServicoConcluido(servicoId) {
  const result = await db.query(
    "SELECT 1 FROM servico WHERE id = $1 AND estado = $2",
    [servicoId, "concluído"],
  );
  return result.rows.length > 0;
}

// Verifica se um serviço já foi avaliado (evita duplicação de avaliações)
async function hasAvaliacao(servicoId) {
  const result = await db.query(
    "SELECT 1 FROM avaliacao WHERE servico_id = $1",
    [servicoId],
  );
  return result.rows.length > 0;
}

// Retorna todos os IDs dos itens de avaliação (usado para validar que o cliente avaliou todos os itens)
async function getAllItensAvaliacao() {
  const result = await db.query("SELECT id FROM item_avaliacao ORDER BY id");
  return result.rows.map((row) => row.id);
}

// GET /api/avaliacoes/itens
// Lista os itens de avaliação disponíveis (cliente escolhe estrelas para cada um)
router.get("/itens", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "cliente" && req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas clientes ou administradores" });
  }
  try {
    const result = await db.query(
      "SELECT id, nome, descricao FROM item_avaliacao ORDER BY id",
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar itens de avaliação" });
  }
});

// POST /api/avaliacoes
// Cliente avalia um serviço concluído (com estrelas por item e comentário opcional)
router.post("/", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "cliente") {
    return res.status(403).json({ erro: "Apenas clientes podem avaliar" });
  }
  const { servicoId, comentario, itens } = req.body;
  if (!servicoId || !itens || !Array.isArray(itens) || itens.length === 0) {
    return res
      .status(400)
      .json({ erro: "servicoId e itens (array) são obrigatórios" });
  }

  try {
    const dono = await isServicoDoCliente(servicoId, req.user.id);
    if (!dono) {
      return res
        .status(403)
        .json({ erro: "Este serviço não pertence ao cliente" });
    }

    const concluido = await isServicoConcluido(servicoId);
    if (!concluido) {
      return res
        .status(400)
        .json({ erro: "Apenas serviços concluídos podem ser avaliados" });
    }

    const existe = await hasAvaliacao(servicoId);
    if (existe) {
      return res.status(409).json({ erro: "Este serviço já foi avaliado" });
    }

    const todosItens = await getAllItensAvaliacao();
    const itensEnviados = itens.map((i) => i.itemId);
    const faltam = todosItens.filter((id) => !itensEnviados.includes(id));
    if (faltam.length > 0) {
      return res
        .status(400)
        .json({ erro: `Faltam itens: ${faltam.join(", ")}` });
    }

    const client = await db.connect();
    try {
      await client.query("BEGIN");

      const avaliacaoRes = await client.query(
        `INSERT INTO avaliacao (servico_id, comentario) VALUES ($1, $2) RETURNING id`,
        [servicoId, comentario || null],
      );
      const avaliacaoId = avaliacaoRes.rows[0].id;

      for (const item of itens) {
        const { itemId, estrelas } = item;
        if (estrelas < 1 || estrelas > 5) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            erro: `Estrelas para item ${itemId} devem ser entre 1 e 5`,
          });
        }
        await client.query(
          `INSERT INTO avaliacao_item (avaliacao_id, item_id, estrelas) VALUES ($1, $2, $3)`,
          [avaliacaoId, itemId, estrelas],
        );
      }

      await client.query("COMMIT");
      res.status(201).json({
        mensagem: "Avaliação registada com sucesso",
        avaliacao_id: avaliacaoId,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(err);
      res.status(500).json({ erro: "Erro ao registar avaliação" });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao processar avaliação" });
  }
});

// GET /api/avaliacoes/servico/:servicoId
// Obtém a avaliação de um serviço (admin vê todas, cliente vê apenas dos seus serviços)
router.get("/servico/:servicoId", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador" && req.user.perfil !== "cliente") {
    return res.status(403).json({ erro: "Apenas administradores ou clientes" });
  }
  const servicoId = parseInt(req.params.servicoId);
  if (isNaN(servicoId)) {
    return res.status(400).json({ erro: "ID inválido" });
  }

  try {
    if (req.user.perfil === "cliente") {
      const dono = await isServicoDoCliente(servicoId, req.user.id);
      if (!dono) {
        return res
          .status(403)
          .json({ erro: "Não tem permissão para ver esta avaliação" });
      }
    }

    const avaliacaoRes = await db.query(
      `SELECT a.id, a.servico_id, a.comentario, a.data,
          (SELECT json_agg(json_build_object('item_id', ai.item_id, 'nome', i.nome, 'estrelas', ai.estrelas))
           FROM avaliacao_item ai
           JOIN item_avaliacao i ON ai.item_id = i.id
           WHERE ai.avaliacao_id = a.id) AS itens
         FROM avaliacao a
         WHERE a.servico_id = $1`,
      [servicoId],
    );
    if (avaliacaoRes.rows.length === 0) {
      return res.status(404).json({ erro: "Avaliação não encontrada" });
    }
    res.json(avaliacaoRes.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao consultar avaliação" });
  }
});

module.exports = router;
