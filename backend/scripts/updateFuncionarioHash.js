const bcrypt = require('bcrypt');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

async function update() {
  const passwordPlain = 'func123';
  const hash = await bcrypt.hash(passwordPlain, 10);
  const res = await pool.query(
    'UPDATE funcionario SET palavra_passe = $1 WHERE email = $2 RETURNING id, email',
    [hash, 'funcionario@agrigo.pt']
  );
  if (res.rows.length) {
    console.log(`✅ Funcionário ${res.rows[0].email} actualizado com hash.`);
  } else {
    console.log('❌ Funcionário não encontrado.');
  }
  await pool.end();
}

update();