const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

// Valida formato de data YYYY-MM-DD
function isValidDate(dateString) {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateString);
}

// Aplica autenticação e verificação de administrador
router.use(authenticateToken);
router.use((req, res, next) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  next();
});

// GET /api/admin/relatorios/rentabilidade-servicos
// Relatório de rentabilidade por serviço (valor faturado vs custos de mão de obra, equipamentos e consumíveis, com desconto de pausas)
router.get("/rentabilidade-servicos", async (req, res) => {
  const { dataInicio, dataFim } = req.query;
  try {
    let sql = `
      SELECT
        s.id AS servico_id,
        s.pedido_id,
        c.nome AS cliente_nome,
        MIN(ts.data_hora_inicio_real) AS data_inicio_real,
        MAX(ts.data_hora_fim_real) AS data_fim_real,
        -- Valor faturado (última versão aprovada do orçamento)
        COALESCE(
          (SELECT SUM(os.quantidade * os.preco_unitario)
           FROM orcamento_servico os
           WHERE os.versao_id = (
             SELECT vo.id
             FROM versao_orcamento vo
             JOIN orcamento o ON vo.orcamento_id = o.id
             JOIN orcamento_estado oe ON vo.id = oe.versao_id
             WHERE o.pedido_id = s.pedido_id AND oe.estado = 'aprovado'
             ORDER BY oe.data_hora DESC
             LIMIT 1
           )), 0
        ) AS valor_faturado,
        -- Custo mão de obra (tempo real descontando pausas)
        COALESCE(
          (SELECT SUM(
             (EXTRACT(EPOCH FROM (ts2.data_hora_fim_real - ts2.data_hora_inicio_real))
              - COALESCE((SELECT SUM(EXTRACT(EPOCH FROM (p.data_hora_fim - p.data_hora_inicio)))
                         FROM pausa p WHERE p.tarefa_servico_id = ts2.id), 0)
             ) / 3600 * f.custo_hora
           )
           FROM tarefa_servico ts2
           JOIN funcionario f ON ts2.funcionario_id = f.id
           WHERE ts2.servico_id = s.id
             AND ts2.data_hora_inicio_real IS NOT NULL
             AND ts2.data_hora_fim_real IS NOT NULL), 0
        ) AS custo_mao_obra,
        -- Custo equipamentos (horas reais descontando pausas)
        COALESCE(
          (SELECT SUM(
             (EXTRACT(EPOCH FROM (ts2.data_hora_fim_real - ts2.data_hora_inicio_real))
              - COALESCE((SELECT SUM(EXTRACT(EPOCH FROM (p.data_hora_fim - p.data_hora_inicio)))
                         FROM pausa p WHERE p.tarefa_servico_id = ts2.id), 0)
             ) / 3600 * e.custo_hora
           )
           FROM tarefa_servico ts2
           LEFT JOIN equipamento e ON ts2.equipamento_id = e.id
           WHERE ts2.servico_id = s.id
             AND ts2.data_hora_inicio_real IS NOT NULL
             AND ts2.data_hora_fim_real IS NOT NULL
             AND ts2.equipamento_id IS NOT NULL), 0
        ) AS custo_equipamentos,
        -- Custo consumíveis (reais)
        COALESCE(
          (SELECT SUM(tc.quantidade_usada * tc.custo_unitario)
           FROM tarefa_consumivel tc
           JOIN tarefa_servico ts2 ON tc.tarefa_servico_id = ts2.id
           WHERE ts2.servico_id = s.id), 0
        ) AS custo_consumiveis
      FROM servico s
      JOIN pedido p ON s.pedido_id = p.id
      JOIN cliente c ON p.cliente_id = c.id
      LEFT JOIN tarefa_servico ts ON ts.servico_id = s.id
      WHERE s.estado = 'concluído'
      GROUP BY s.id, s.pedido_id, c.nome
    `;

    const params = [];
    let idx = 1;
    if (dataInicio) {
      sql += ` HAVING MAX(ts.data_hora_fim_real) >= $${idx++}`;
      params.push(dataInicio);
    }
    if (dataFim) {
      sql += ` AND MAX(ts.data_hora_fim_real) <= $${idx++}`;
      params.push(dataFim);
    }
    sql += ` ORDER BY data_fim_real DESC`;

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

// GET /api/admin/relatorios/rentabilidade-clientes
// Relatório de rentabilidade agregado por cliente (total de serviços, valor faturado e custos)
router.get("/rentabilidade-clientes", async (req, res) => {
  const { dataInicio, dataFim } = req.query;
  try {
    let sql = `
      SELECT
        c.id AS cliente_id,
        c.nome AS cliente_nome,
        COUNT(DISTINCT s.id) AS total_servicos,
        SUM(
          COALESCE(
            (SELECT SUM(os.quantidade * os.preco_unitario)
             FROM orcamento_servico os
             WHERE os.versao_id = (
               SELECT vo.id
               FROM versao_orcamento vo
               JOIN orcamento o ON vo.orcamento_id = o.id
               JOIN orcamento_estado oe ON vo.id = oe.versao_id
               WHERE o.pedido_id = s.pedido_id AND oe.estado = 'aprovado'
               ORDER BY oe.data_hora DESC
               LIMIT 1
             )), 0
          )
        ) AS valor_faturado,
        SUM(
          COALESCE(
            (SELECT SUM(
               (EXTRACT(EPOCH FROM (ts.data_hora_fim_real - ts.data_hora_inicio_real))
                - COALESCE((SELECT SUM(EXTRACT(EPOCH FROM (p.data_hora_fim - p.data_hora_inicio)))
                           FROM pausa p WHERE p.tarefa_servico_id = ts.id), 0)
               ) / 3600 * f.custo_hora
             )
             FROM tarefa_servico ts
             JOIN funcionario f ON ts.funcionario_id = f.id
             WHERE ts.servico_id = s.id
               AND ts.data_hora_inicio_real IS NOT NULL
               AND ts.data_hora_fim_real IS NOT NULL), 0
          )
        ) AS custo_mao_obra,
        SUM(
          COALESCE(
            (SELECT SUM(
               (EXTRACT(EPOCH FROM (ts.data_hora_fim_real - ts.data_hora_inicio_real))
                - COALESCE((SELECT SUM(EXTRACT(EPOCH FROM (p.data_hora_fim - p.data_hora_inicio)))
                           FROM pausa p WHERE p.tarefa_servico_id = ts.id), 0)
               ) / 3600 * e.custo_hora
             )
             FROM tarefa_servico ts
             LEFT JOIN equipamento e ON ts.equipamento_id = e.id
             WHERE ts.servico_id = s.id
               AND ts.data_hora_inicio_real IS NOT NULL
               AND ts.data_hora_fim_real IS NOT NULL
               AND ts.equipamento_id IS NOT NULL), 0
          )
        ) AS custo_equipamentos,
        SUM(
          COALESCE(
            (SELECT SUM(tc.quantidade_usada * tc.custo_unitario)
             FROM tarefa_consumivel tc
             JOIN tarefa_servico ts ON tc.tarefa_servico_id = ts.id
             WHERE ts.servico_id = s.id), 0
          )
        ) AS custo_consumiveis
      FROM servico s
      JOIN pedido p ON s.pedido_id = p.id
      JOIN cliente c ON p.cliente_id = c.id
      WHERE s.estado = 'concluído'
    `;

    const params = [];
    let idx = 1;
    if (dataInicio) {
      sql += ` AND EXISTS (
        SELECT 1 FROM tarefa_servico ts WHERE ts.servico_id = s.id AND ts.data_hora_fim_real >= $${idx}
      )`;
      params.push(dataInicio);
      idx++;
    }
    if (dataFim) {
      sql += ` AND EXISTS (
        SELECT 1 FROM tarefa_servico ts WHERE ts.servico_id = s.id AND ts.data_hora_fim_real <= $${idx}
      )`;
      params.push(dataFim);
      idx++;
    }
    sql += ` GROUP BY c.id, c.nome
             ORDER BY c.nome`;

    const result = await db.query(sql, params);
    const resultado = result.rows.map((row) => ({
      cliente_id: row.cliente_id,
      cliente_nome: row.cliente_nome,
      total_servicos: parseInt(row.total_servicos, 10),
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
    res.json(resultado);
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ erro: "Erro ao gerar relatório de rentabilidade por cliente" });
  }
});

// GET /api/admin/relatorios/eficiencia-horas/tarefas
// Relatório de eficiência por tarefa (horas previstas vs efectivas, com desconto de pausas)
router.get("/eficiencia-horas/tarefas", async (req, res) => {
  const { dataInicio, dataFim, servicoId } = req.query;
  try {
    let sql = `
      WITH pausas_por_tarefa AS (
        SELECT 
          tarefa_servico_id,
          SUM(EXTRACT(EPOCH FROM (data_hora_fim - data_hora_inicio))) AS total_pausa_seg
        FROM pausa
        GROUP BY tarefa_servico_id
      )
      SELECT
        s.id AS servico_id,
        MIN(ts.data_hora_inicio_real) OVER (PARTITION BY s.id) AS data_inicio_real,
        MAX(ts.data_hora_fim_real) OVER (PARTITION BY s.id) AS data_fim_real,
        c.nome AS cliente_nome,
        ts.id AS tarefa_servico_id,
        tp.nome AS tarefa_nome,
        tp.descricao AS tarefa_descricao,
        ts.horas_previstas,
        ROUND(
          (EXTRACT(EPOCH FROM (ts.data_hora_fim_real - ts.data_hora_inicio_real))
           - COALESCE(pt.total_pausa_seg, 0)
          ) / 3600, 2
        ) AS horas_efectivas,
        ROUND(
          (EXTRACT(EPOCH FROM (ts.data_hora_fim_real - ts.data_hora_inicio_real))
           - COALESCE(pt.total_pausa_seg, 0)
          ) / 3600 - ts.horas_previstas, 2
        ) AS desvio,
        CASE 
          WHEN (EXTRACT(EPOCH FROM (ts.data_hora_fim_real - ts.data_hora_inicio_real))
                - COALESCE(pt.total_pausa_seg, 0)
               ) = 0 THEN NULL
          ELSE ROUND(ts.horas_previstas / (
            (EXTRACT(EPOCH FROM (ts.data_hora_fim_real - ts.data_hora_inicio_real))
             - COALESCE(pt.total_pausa_seg, 0)
            ) / 3600
          ) * 100, 2)
        END AS eficiencia_percentual
      FROM tarefa_servico ts
      JOIN servico s ON ts.servico_id = s.id
      JOIN pedido p ON s.pedido_id = p.id
      JOIN cliente c ON p.cliente_id = c.id
      JOIN tarefa_parametrizada tp ON ts.tarefa_parametrizada_id = tp.id
      LEFT JOIN pausas_por_tarefa pt ON ts.id = pt.tarefa_servico_id
      WHERE s.estado = 'concluído'
        AND ts.data_hora_inicio_real IS NOT NULL
        AND ts.data_hora_fim_real IS NOT NULL
    `;
    const params = [];
    let idx = 1;
    if (dataInicio) sql += ` AND ts.data_hora_fim_real::DATE >= $${idx++}`;
    if (dataFim) sql += ` AND ts.data_hora_fim_real::DATE <= $${idx++}`;
    if (servicoId) sql += ` AND s.id = $${idx++}`;
    sql += ` ORDER BY ts.data_hora_fim_real DESC, ts.id`;
    const result = await db.query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ erro: "Erro ao gerar relatório de eficiência por tarefa" });
  }
});

// GET /api/admin/relatorios/eficiencia-horas/servicos
// Relatório de eficiência agregado por serviço (média de eficiência das tarefas, com desconto de pausas)
router.get("/eficiencia-horas/servicos", async (req, res) => {
  const { dataInicio, dataFim, servicoId } = req.query;
  try {
    let sql = `
      WITH pausas_por_tarefa AS (
        SELECT 
          tarefa_servico_id,
          SUM(EXTRACT(EPOCH FROM (data_hora_fim - data_hora_inicio))) AS total_pausa_seg
        FROM pausa
        GROUP BY tarefa_servico_id
      ),
      tarefas_com_efetivas AS (
        SELECT
          ts.servico_id,
          ts.horas_previstas,
          EXTRACT(EPOCH FROM (ts.data_hora_fim_real - ts.data_hora_inicio_real))
            - COALESCE(pt.total_pausa_seg, 0) AS duracao_real_seg,
          s.data_inicio_prevista,
          s.data_fim_prevista,
          c.nome AS cliente_nome
        FROM tarefa_servico ts
        JOIN servico s ON ts.servico_id = s.id
        JOIN pedido p ON s.pedido_id = p.id
        JOIN cliente c ON p.cliente_id = c.id
        LEFT JOIN pausas_por_tarefa pt ON ts.id = pt.tarefa_servico_id
        WHERE s.estado = 'concluído'
          AND ts.data_hora_inicio_real IS NOT NULL
          AND ts.data_hora_fim_real IS NOT NULL
      )
      SELECT
        t.servico_id,
        MIN(t.data_inicio_prevista) AS data_inicio_prevista,
        MAX(t.data_fim_prevista) AS data_fim_prevista,
        MIN(ts.data_hora_inicio_real) AS data_inicio_real,
        MAX(ts.data_hora_fim_real) AS data_fim_real,
        t.cliente_nome,
        SUM(t.horas_previstas) AS total_horas_previstas,
        ROUND(SUM(t.duracao_real_seg / 3600), 2) AS total_horas_efectivas,
        ROUND(SUM(t.duracao_real_seg / 3600 - t.horas_previstas), 2) AS desvio_total,
        CASE 
          WHEN SUM(t.duracao_real_seg) = 0 THEN NULL
          ELSE ROUND(SUM(t.horas_previstas) / (SUM(t.duracao_real_seg) / 3600) * 100, 2)
        END AS eficiencia_media_percentual
      FROM tarefas_com_efetivas t
      JOIN tarefa_servico ts ON t.servico_id = ts.servico_id
      GROUP BY t.servico_id, t.cliente_nome
    `;
    const params = [];
    let idx = 1;
    if (dataInicio)
      sql += ` HAVING MAX(ts.data_hora_fim_real)::DATE >= $${idx++}`;
    if (dataFim) sql += ` AND MAX(ts.data_hora_fim_real)::DATE <= $${idx++}`;
    if (servicoId) sql += ` AND t.servico_id = $${idx++}`;
    sql += ` ORDER BY MAX(ts.data_hora_fim_real) DESC`;
    const result = await db.query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ erro: "Erro ao gerar relatório de eficiência por serviço" });
  }
});

// GET /api/admin/relatorios/top-consumiveis
// Lista os consumíveis mais utilizados (quantidade total e custo, com filtro de data)
router.get("/top-consumiveis", async (req, res) => {
  const { dataInicio, dataFim } = req.query;
  try {
    let sql = `
      SELECT
        c.id AS consumivel_id,
        c.nome,
        c.unidade,
        COALESCE(SUM(tc.quantidade_usada), 0) AS quantidade_total,
        COALESCE(SUM(tc.quantidade_usada * tc.custo_unitario), 0) AS custo_total
      FROM tarefa_consumivel tc
      JOIN consumivel c ON tc.consumivel_id = c.id
      JOIN tarefa_servico ts ON tc.tarefa_servico_id = ts.id
      JOIN servico s ON ts.servico_id = s.id
      WHERE s.estado = 'concluído'
    `;

    const params = [];
    let idx = 1;
    if (dataInicio) {
      sql += ` AND tc.data_hora >= $${idx++}`;
      params.push(dataInicio);
    }
    if (dataFim) {
      sql += ` AND tc.data_hora <= $${idx++}`;
      params.push(dataFim);
    }
    sql += ` GROUP BY c.id, c.nome, c.unidade
             ORDER BY quantidade_total DESC`;

    const result = await db.query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ erro: "Erro ao gerar relatório de top consumíveis" });
  }
});

// GET /api/admin/relatorios/pedidos-arquivados
// Estatísticas de pedidos arquivados (total, percentagem, motivos, com filtro de data)
router.get("/pedidos-arquivados", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }

  const { dataInicio, dataFim } = req.query;
  const params = [];
  let idx = 1;
  let whereClause = "";

  if (dataInicio) {
    whereClause += ` AND p.data_criacao >= $${idx++}`;
    params.push(dataInicio);
  }
  if (dataFim) {
    whereClause += ` AND p.data_criacao <= ($${idx++}::date + interval '1 day' - interval '1 second')`;
    params.push(dataFim);
  }

  try {
    const totalPedidosQuery = `
      SELECT COUNT(DISTINCT p.id) AS total
      FROM pedido p
      JOIN orcamento o ON p.id = o.pedido_id
      WHERE 1=1 ${whereClause}
    `;
    const totalPedidosRes = await db.query(totalPedidosQuery, params);
    const totalPedidos = parseInt(totalPedidosRes.rows[0].total, 10);

    const totalArquivadosQuery = `
      SELECT COUNT(DISTINCT p.id) AS total
      FROM pedido p
      JOIN orcamento o ON p.id = o.pedido_id
      JOIN versao_orcamento vo ON o.id = vo.orcamento_id
      JOIN orcamento_estado oe ON vo.id = oe.versao_id
      WHERE p.estado = 'concluído'
        AND oe.estado = 'arquivado'
        ${whereClause}
    `;
    const totalArquivadosRes = await db.query(totalArquivadosQuery, params);
    const totalArquivados = parseInt(totalArquivadosRes.rows[0].total, 10);

    const motivosQuery = `
      SELECT oe.observacao, COUNT(DISTINCT p.id) AS quantidade
      FROM pedido p
      JOIN orcamento o ON p.id = o.pedido_id
      JOIN versao_orcamento vo ON o.id = vo.orcamento_id
      JOIN orcamento_estado oe ON vo.id = oe.versao_id
      WHERE p.estado = 'concluído'
        AND oe.estado = 'arquivado'
        ${whereClause}
      GROUP BY oe.observacao
    `;
    const motivosRes = await db.query(motivosQuery, params);

    const percentagemArquivados =
      totalPedidos === 0 ? 0 : (totalArquivados / totalPedidos) * 100;

    const motivos = motivosRes.rows.map((row) => ({
      observacao: row.observacao,
      quantidade: parseInt(row.quantidade, 10),
      percentagem:
        totalArquivados === 0
          ? 0
          : (parseInt(row.quantidade, 10) / totalArquivados) * 100,
    }));

    res.json({
      totalPedidos,
      totalArquivados,
      percentagemArquivados: parseFloat(percentagemArquivados.toFixed(2)),
      motivos,
    });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ erro: "Erro ao gerar relatório de pedidos arquivados" });
  }
});

module.exports = router;
