const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../config/db");

const router = express.Router();

// POST /api/auth/register
// Regista um novo cliente (usado no formulário público de registo)
router.post("/register", async (req, res) => {
  const { nome, email, telefone, morada, password } = req.body;

  if (!nome || !email || !telefone || !password) {
    return res
      .status(400)
      .json({ erro: "Nome, email, telefone e password são obrigatórios" });
  }

  try {
    const existente = await db.query(
      "SELECT id FROM cliente WHERE email = $1",
      [email],
    );
    if (existente.rows.length > 0) {
      return res.status(409).json({ erro: "Email já registado" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await db.query(
      `INSERT INTO cliente (nome, email, telefone, morada, palavra_passe)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, nome, email, telefone, morada, data_registo`,
      [nome, email, telefone, morada || null, hashedPassword],
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro interno no servidor" });
  }
});

// POST /api/auth/login
// Autentica cliente, funcionário ou administrador e devolve token JWT
router.post("/login", async (req, res) => {
  const { email, password, perfil } = req.body;

  if (!email || !password || !perfil) {
    return res
      .status(400)
      .json({ erro: "Email, password e perfil são obrigatórios" });
  }

  let tabela;
  if (perfil === "cliente") tabela = "cliente";
  else if (perfil === "funcionario") tabela = "funcionario";
  else if (perfil === "administrador") tabela = "administrador";
  else return res.status(400).json({ erro: "Perfil inválido" });

  try {
    const result = await db.query(`SELECT * FROM ${tabela} WHERE email = $1`, [
      email,
    ]);
    if (result.rows.length === 0) {
      return res.status(401).json({ erro: "Credenciais inválidas" });
    }

    const utilizador = result.rows[0];
    const senhaValida = await bcrypt.compare(
      password,
      utilizador.palavra_passe,
    );
    if (!senhaValida) {
      return res.status(401).json({ erro: "Credenciais inválidas" });
    }

    const token = jwt.sign(
      {
        id: utilizador.id,
        email: utilizador.email,
        nome: utilizador.nome,
        perfil: perfil,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    res.json({ token, perfil, id: utilizador.id, nome: utilizador.nome });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro interno no servidor" });
  }
});

// POST /api/auth/logout
// Endpoint simples (o frontend remove o token localmente)
router.post("/logout", (req, res) => {
  res.json({ mensagem: "Logout efetuado" });
});

module.exports = router;
