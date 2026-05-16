const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

// Helper: validar formato de data YYYY-MM-DD
function isValidDate(dateString) {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateString);
}

// Middleware de autenticação e admin
router.use(authenticateToken);
router.use((req, res, next) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  next();
});

// 3.2.11.1. GET /api/admin/relatorios/rentabilidade-servicos
router.get("/rentabilidade-servicos", async (req, res) => {
  const { dataInicio, dataFim } = req.query;
  try {
    let sql = `
        SELECT
          s.id AS servico_id,
          s.pedido_id,
          c.nome AS cliente_nome,
          s.data_inicio_real,
          s.data_fim_real,
          -- Valor faturado (última versão aprovada do orçamento)
          (
            SELECT COALESCE(SUM(os.quantidade * os.preco_unitario), 0)
            FROM orcamento_servico os
            WHERE os.versao_id = (
              SELECT vo.id
              FROM versao_orcamento vo
              JOIN orcamento o ON vo.orcamento_id = o.id
              JOIN orcamento_estado oe ON vo.id = oe.versao_id
              WHERE o.pedido_id = s.pedido_id AND oe.estado = 'aprovado'
              ORDER BY oe.data_hora DESC
              LIMIT 1
            )
          ) AS valor_faturado,
          -- Custo mão de obra (horas efetivas * custo_hora)
          COALESCE(
            (
              SELECT SUM(EXTRACT(EPOCH FROM (rt.hora_fim - rt.hora_inicio)) / 3600 * f.custo_hora)
              FROM registo_tarefa rt
              JOIN registo_diario rd ON rt.registo_diario_id = rd.id
              JOIN funcionario f ON rd.funcionario_id = f.id
              JOIN tarefa_servico ts ON rt.tarefa_servico_id = ts.id
              WHERE ts.servico_id = s.id
            ), 0
          ) AS custo_mao_obra,
          -- Custo equipamentos
          COALESCE(
            (
              SELECT SUM(se.horas_utilizadas * e.custo_hora)
              FROM servico_equipamento se
              JOIN equipamento e ON se.equipamento_id = e.id
              WHERE se.servico_id = s.id
            ), 0
          ) AS custo_equipamentos,
          -- Custo consumíveis
          COALESCE(
            (
              SELECT SUM(sc.quantidade_usada * sc.custo_unitario)
              FROM servico_consumivel sc
              WHERE sc.servico_id = s.id
            ), 0
          ) AS custo_consumiveis
        FROM servico s
        JOIN pedido p ON s.pedido_id = p.id
        JOIN cliente c ON p.cliente_id = c.id
        WHERE s.estado = 'concluído'
      `;

    const params = [];
    let idx = 1;
    if (dataInicio) {
      sql += ` AND s.data_fim_real >= $${idx++}`;
      params.push(dataInicio);
    }
    if (dataFim) {
      sql += ` AND s.data_fim_real <= $${idx++}`;
      params.push(dataFim);
    }
    sql += ` ORDER BY s.data_fim_real DESC`;

    const result = await db.query(sql, params);
    const servicos = result.rows.map((row) => ({
      servico_id: row.servico_id,
      pedido_id: row.pedido_id,
      cliente_nome: row.cliente_nome,
      data_inicio_real: row.data_inicio_real,
      data_fim_real: row.data_fim_real,
      valor_faturado: parseFloat(row.valor_faturado),
      custo_mao_obra: parseFloat(row.custo_mao_obra),
      custo_equipamentos: parseFloat(row.custo_equipamentos),
      custo_consumiveis: parseFloat(row.custo_consumiveis),
      custo_total:
        parseFloat(row.custo_mao_obra) +
        parseFloat(row.custo_equipamentos) +
        parseFloat(row.custo_consumiveis),
      rentabilidade:
        parseFloat(row.valor_faturado) -
        (parseFloat(row.custo_mao_obra) +
          parseFloat(row.custo_equipamentos) +
          parseFloat(row.custo_consumiveis)),
    }));
    res.json(servicos);
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ erro: "Erro ao gerar relatório de rentabilidade por serviço" });
  }
});

// 3.2.11.2. GET /api/admin/relatorios/rentabilidade-clientes
router.get("/rentabilidade-clientes", async (req, res) => {
  const { dataInicio, dataFim } = req.query;
  try {
    let sql = `
      SELECT
        c.id AS cliente_id,
        c.nome AS cliente_nome,
        COUNT(s.id) AS total_servicos,
        -- Valor faturado total (última versão aprovada de cada serviço)
        COALESCE(
          (
            SELECT SUM(sub.valor)
            FROM (
              SELECT COALESCE(SUM(os.quantidade * os.preco_unitario), 0) AS valor
              FROM orcamento_servico os
              WHERE os.versao_id = (
                SELECT vo.id
                FROM versao_orcamento vo
                JOIN orcamento o ON vo.orcamento_id = o.id
                JOIN orcamento_estado oe ON vo.id = oe.versao_id
                WHERE o.pedido_id = s.pedido_id AND oe.estado = 'aprovado'
                ORDER BY oe.data_hora DESC
                LIMIT 1
              )
            ) sub
          ), 0
        ) AS valor_faturado,
        -- Custo mão de obra total
        COALESCE(
          (
            SELECT SUM(EXTRACT(EPOCH FROM (rt.hora_fim - rt.hora_inicio)) / 3600 * f.custo_hora)
            FROM registo_tarefa rt
            JOIN registo_diario rd ON rt.registo_diario_id = rd.id
            JOIN funcionario f ON rd.funcionario_id = f.id
            JOIN tarefa_servico ts ON rt.tarefa_servico_id = ts.id
            WHERE ts.servico_id = s.id
          ), 0
        ) AS custo_mao_obra,
        -- Custo equipamentos total
        COALESCE(
          (
            SELECT SUM(se.horas_utilizadas * e.custo_hora)
            FROM servico_equipamento se
            JOIN equipamento e ON se.equipamento_id = e.id
            WHERE se.servico_id = s.id
          ), 0
        ) AS custo_equipamentos,
        -- Custo consumíveis total
        COALESCE(
          (
            SELECT SUM(sc.quantidade_usada * sc.custo_unitario)
            FROM servico_consumivel sc
            WHERE sc.servico_id = s.id
          ), 0
        ) AS custo_consumiveis
      FROM servico s
      JOIN pedido p ON s.pedido_id = p.id
      JOIN cliente c ON p.cliente_id = c.id
      WHERE s.estado = 'concluído'
    `;

    const params = [];
    let idx = 1;
    if (dataInicio) {
      sql += ` AND s.data_fim_real >= $${idx++}`;
      params.push(dataInicio);
    }
    if (dataFim) {
      sql += ` AND s.data_fim_real <= $${idx++}`;
      params.push(dataFim);
    }
    sql += ` GROUP BY c.id, c.nome, s.pedido_id, s.id
             ORDER BY cliente_nome`;

    const result = await db.query(sql, params);

    // Agrupar por cliente (porque a query atual duplica linhas por serviço)
    const clientesMap = new Map();
    for (const row of result.rows) {
      if (!clientesMap.has(row.cliente_id)) {
        clientesMap.set(row.cliente_id, {
          cliente_id: row.cliente_id,
          cliente_nome: row.cliente_nome,
          total_servicos: 0,
          valor_faturado: 0,
          custo_mao_obra: 0,
          custo_equipamentos: 0,
          custo_consumiveis: 0,
        });
      }
      const cliente = clientesMap.get(row.cliente_id);
      cliente.total_servicos++;
      cliente.valor_faturado += parseFloat(row.valor_faturado);
      cliente.custo_mao_obra += parseFloat(row.custo_mao_obra);
      cliente.custo_equipamentos += parseFloat(row.custo_equipamentos);
      cliente.custo_consumiveis += parseFloat(row.custo_consumiveis);
    }

    const resultado = Array.from(clientesMap.values()).map((cliente) => ({
      ...cliente,
      custo_total:
        cliente.custo_mao_obra +
        cliente.custo_equipamentos +
        cliente.custo_consumiveis,
      rentabilidade:
        cliente.valor_faturado -
        (cliente.custo_mao_obra +
          cliente.custo_equipamentos +
          cliente.custo_consumiveis),
    }));

    res.json(resultado);
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ erro: "Erro ao gerar relatório de rentabilidade por cliente" });
  }
});

// 3.2.11.3. GET /api/admin/relatorios/eficiencia-horas
router.get("/eficiencia-horas", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});

// 3.2.11.4. GET /api/admin/relatorios/top-consumiveis
router.get("/top-consumiveis", async (req, res) => {
  res.status(501).json({ erro: "Não implementado" });
});

module.exports = router;
