/**
 * Script para criar (ou atualizar) um administrador na base de dados.
 * A password é solicitada de forma interativa sem eco no terminal.
 * Utiliza bcrypt para fazer hash da palavra-passe antes de armazenar.
 * 
 * Uso: node scripts/criarAdmin.js
 * 
 * O script lê as credenciais da base de dados do ficheiro .env (na pasta backend)
 * e insere/atualiza o administrador na tabela `administrador`.
 */

const readline = require('readline');
const bcrypt = require('bcrypt');
const { Pool } = require('pg');
// Carrega as variáveis do .env (caminho relativo a partir da pasta backend)
require('dotenv').config();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Função auxiliar para perguntar e retornar uma Promise
const question = (query) => new Promise((resolve) => rl.question(query, resolve));

async function criarAdmin() {
  // Cria a pool de ligação à BD usando as variáveis de ambiente
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  try {
    console.log('=== Criação de novo administrador ===\n');

    const nome = await question('Nome completo: ');
    const email = await question('Email: ');

    rl.stdoutMuted = true;
    const password = await new Promise((resolve) => {
      rl.question('Password: ', (answer) => {
        rl.stdoutMuted = false;
        console.log(''); // linha nova depois da password
        resolve(answer);
      });
    });
    // Sobrescreve a função de output para suprimir o eco durante a password
    rl._writeToOutput = function _writeToOutput(string) {
      if (rl.stdoutMuted && string !== '\n' && string !== '\r') return;
      rl.output.write(string);
    };

    if (!nome || !email || !password) {
      console.error('❌ Todos os campos são obrigatórios.');
      rl.close();
      return;
    }

    // Gera o hash da password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insere ou atualiza (caso o email já exista)
    const query = `
      INSERT INTO administrador (nome, email, palavra_passe)
      VALUES ($1, $2, $3)
      ON CONFLICT (email) DO UPDATE
      SET nome = EXCLUDED.nome, palavra_passe = EXCLUDED.palavra_passe
      RETURNING id, nome, email
    `;
    const res = await pool.query(query, [nome, email, hashedPassword]);

    if (res.rows[0]) {
      console.log(`\n✅ Administrador '${res.rows[0].nome}' (${res.rows[0].email}) criado/atualizado com sucesso.`);
    } else {
      console.log('\n❌ Nenhum registo afetado.');
    }
  } catch (err) {
    console.error('\n❌ Erro:', err.message);
  } finally {
    await pool.end();
    rl.close();
  }
}

criarAdmin();