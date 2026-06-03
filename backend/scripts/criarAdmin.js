// Cria/atualiza administrador na BD com nome, email e password (interativo, sem eco)
const readline = require("readline");
const bcrypt = require("bcrypt");
const { Pool } = require("pg");
require("dotenv").config();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const question = (query) =>
  new Promise((resolve) => rl.question(query, resolve));

async function criarAdmin() {
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  try {
    console.log("=== Criação de novo administrador ===\n");

    const nome = await question("Nome completo: ");
    const email = await question("Email: ");

    rl.stdoutMuted = true;
    const password = await new Promise((resolve) => {
      rl.question("Password: ", (answer) => {
        rl.stdoutMuted = false;
        console.log("");
        resolve(answer);
      });
    });
    rl._writeToOutput = function _writeToOutput(string) {
      if (rl.stdoutMuted && string !== "\n" && string !== "\r") return;
      rl.output.write(string);
    };

    if (!nome || !email || !password) {
      console.error("❌ Todos os campos são obrigatórios.");
      rl.close();
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const query = `
      INSERT INTO administrador (nome, email, palavra_passe)
      VALUES ($1, $2, $3)
      ON CONFLICT (email) DO UPDATE
      SET nome = EXCLUDED.nome, palavra_passe = EXCLUDED.palavra_passe
      RETURNING id, nome, email
    `;
    const res = await pool.query(query, [nome, email, hashedPassword]);

    if (res.rows[0]) {
      console.log(
        `\n✅ Administrador '${res.rows[0].nome}' (${res.rows[0].email}) criado/atualizado com sucesso.`,
      );
    } else {
      console.log("\n❌ Nenhum registo afetado.");
    }
  } catch (err) {
    console.error("\n❌ Erro:", err.message);
  } finally {
    await pool.end();
    rl.close();
  }
}

criarAdmin();
