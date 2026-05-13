const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authenticateToken = require('../middlewares/authMiddleware');

// Helper: obter a última versão aprovada do orçamento de um pedido
async function getOrcamentoAprovado(pedidoId) {
  const result = await db.query(
    `SELECT vo.id as versao_id, o.id as orcamento_id
     FROM versao_orcamento vo
     JOIN orcamento o ON vo.orcamento_id = o.id
     JOIN orcamento_estado oe ON vo.id = oe.versao_id
     WHERE o.pedido_id = $1
       AND oe.estado = 'aprovado'
     ORDER BY oe.data_hora DESC
     LIMIT 1`,
    [pedidoId]
  );
  return result.rows[0];
}

// Helper: obter itens do orçamento (servico_parametrizado_id, quantidade)
async function getItensOrcamento(versaoId) {
  const result = await db.query(
    `SELECT servico_parametrizado_id, quantidade
     FROM orcamento_servico
     WHERE versao_id = $1`,
    [versaoId]
  );
  return result.rows;
}

// Helper: para um dado servico_parametrizado_id, obter as tarefas parametrizadas associadas com quantidade_necessaria
async function getTarefasPorServicoParam(servicoParamId) {
  const result = await db.query(
    `SELECT tp.id, tp.nome, tp.descricao, spt.quantidade_necessaria, tp.duracao_estimada_horas
     FROM servico_param_tarefa spt
     JOIN tarefa_parametrizada tp ON spt.tarefa_parametrizada_id = tp.id
     WHERE spt.servico_parametrizado_id = $1`,
    [servicoParamId]
  );
  return result.rows;
}

// 3.2.7.1. POST /api/servicos – criar serviço a partir de pedido aprovado
router.post('/', authenticateToken, async (req, res) => {
  if (req.user.perfil !== 'administrador') {
    return res.status(403).json({ erro: 'Apenas administradores podem criar serviços' });
  }

  const { pedidoId, dataInicioPrevista, dataFimPrevista } = req.body;
  if (!pedidoId || !dataInicioPrevista || !dataFimPrevista) {
    return res.status(400).json({ erro: 'pedidoId, dataInicioPrevista e dataFimPrevista são obrigatórios' });
  }

  try {
    // Verificar se pedido existe e está agendado (orçamento aprovado)
    const pedidoRes = await db.query('SELECT id, estado, cliente_id FROM pedido WHERE id = $1', [pedidoId]);
    if (pedidoRes.rows.length === 0) {
      return res.status(404).json({ erro: 'Pedido não encontrado' });
    }
    const pedido = pedidoRes.rows[0];
    if (pedido.estado !== 'agendado') {
      return res.status(400).json({ erro: 'Pedido não está agendado (orçamento aprovado)' });
    }

    // Obter orçamento aprovado
    const orcamento = await getOrcamentoAprovado(pedidoId);
    if (!orcamento) {
      return res.status(404).json({ erro: 'Nenhum orçamento aprovado encontrado para este pedido' });
    }

    // Obter itens do orçamento (serviços parametrizados e quantidades)
    const itensOrcamento = await getItensOrcamento(orcamento.versao_id);
    if (itensOrcamento.length === 0) {
      return res.status(400).json({ erro: 'Orçamento aprovado não tem itens' });
    }

    // Inserir serviço
    const servicoRes = await db.query(
      `INSERT INTO servico (pedido_id, data_inicio_prevista, data_fim_prevista, estado)
       VALUES ($1, $2, $3, 'agendado')
       RETURNING *`,
      [pedidoId, dataInicioPrevista, dataFimPrevista]
    );
    const servico = servicoRes.rows[0];

    // Instanciar tarefas do serviço
    const tarefasCriadas = [];
    for (const item of itensOrcamento) {
      const servicoParamId = item.servico_parametrizado_id;
      const quantidadeOrcamento = parseFloat(item.quantidade);
      const tarefasParam = await getTarefasPorServicoParam(servicoParamId);
      for (const tarefaParam of tarefasParam) {
        const horasPrevistas = tarefaParam.quantidade_necessaria * quantidadeOrcamento;
        const descricao = tarefaParam.descricao || tarefaParam.nome;
        const result = await db.query(
          `INSERT INTO tarefa_servico (servico_id, tarefa_parametrizada_id, descricao, horas_previstas)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
          [servico.id, tarefaParam.id, descricao, horasPrevistas]
        );
        tarefasCriadas.push(result.rows[0]);
      }
    }

    res.status(201).json({ servico, tarefas: tarefasCriadas });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao criar serviço' });
  }
});

// 3.2.7.2. POST /api/servicos/:servicoId/funcionarios – alocar funcionário
router.post('/:servicoId/funcionarios', authenticateToken, async (req, res) => {
  if (req.user.perfil !== 'administrador') {
    return res.status(403).json({ erro: 'Apenas administradores' });
  }
  const servicoId = parseInt(req.params.servicoId);
  const { funcionarioId, dataInicio, dataFim } = req.body;
  if (isNaN(servicoId) || !funcionarioId || !dataInicio) {
    return res.status(400).json({ erro: 'servicoId, funcionarioId e dataInicio são obrigatórios' });
  }
  try {
    const result = await db.query(
      `INSERT INTO servico_funcionario (servico_id, funcionario_id, data_inicio, data_fim)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [servicoId, funcionarioId, dataInicio, dataFim || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao alocar funcionário' });
  }
});

// 3.2.7.3. POST /api/servicos/:servicoId/equipamentos – registar uso de equipamento
router.post('/:servicoId/equipamentos', authenticateToken, async (req, res) => {
  if (req.user.perfil !== 'administrador') {
    return res.status(403).json({ erro: 'Apenas administradores' });
  }
  const servicoId = parseInt(req.params.servicoId);
  const { equipamentoId, horasUtilizadas, funcionarioId, dataHora } = req.body;
  if (!equipamentoId || horasUtilizadas == null || !funcionarioId || !dataHora) {
    return res.status(400).json({ erro: 'equipamentoId, horasUtilizadas, funcionarioId e dataHora são obrigatórios' });
  }
  try {
    const result = await db.query(
      `INSERT INTO servico_equipamento (servico_id, equipamento_id, horas_utilizadas, funcionario_id, data_hora)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [servicoId, equipamentoId, horasUtilizadas, funcionarioId, dataHora]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao registar uso de equipamento' });
  }
});

// 3.2.7.4. POST /api/servicos/:servicoId/consumiveis – registar consumo
router.post('/:servicoId/consumiveis', authenticateToken, async (req, res) => {
  if (req.user.perfil !== 'administrador') {
    return res.status(403).json({ erro: 'Apenas administradores' });
  }
  const servicoId = parseInt(req.params.servicoId);
  const { consumivelId, quantidadeUsada, custoUnitario, funcionarioId, dataHora } = req.body;
  if (!consumivelId || quantidadeUsada == null || !custoUnitario || !funcionarioId || !dataHora) {
    return res.status(400).json({ erro: 'consumivelId, quantidadeUsada, custoUnitario, funcionarioId e dataHora são obrigatórios' });
  }
  try {
    const result = await db.query(
      `INSERT INTO servico_consumivel (servico_id, consumivel_id, quantidade_usada, custo_unitario, funcionario_id, data_hora)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [servicoId, consumivelId, quantidadeUsada, custoUnitario, funcionarioId, dataHora]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao registar consumo' });
  }
});

// 3.2.7.5. GET /api/servicos/:id – detalhe completo
router.get('/:id', authenticateToken, async (req, res) => {
  if (req.user.perfil !== 'administrador') {
    return res.status(403).json({ erro: 'Apenas administradores' });
  }
  const servicoId = parseInt(req.params.id);
  if (isNaN(servicoId)) return res.status(400).json({ erro: 'ID inválido' });
  try {
    // Serviço base
    const servicoRes = await db.query('SELECT * FROM servico WHERE id = $1', [servicoId]);
    if (servicoRes.rows.length === 0) {
      return res.status(404).json({ erro: 'Serviço não encontrado' });
    }
    const servico = servicoRes.rows[0];

    // Tarefas do serviço
    const tarefas = await db.query(
      `SELECT ts.*, tp.nome as tarefa_nome
       FROM tarefa_servico ts
       JOIN tarefa_parametrizada tp ON ts.tarefa_parametrizada_id = tp.id
       WHERE ts.servico_id = $1`,
      [servicoId]
    );

    // Funcionários alocados
    const funcionarios = await db.query(
      `SELECT sf.*, f.nome
       FROM servico_funcionario sf
       JOIN funcionario f ON sf.funcionario_id = f.id
       WHERE sf.servico_id = $1`,
      [servicoId]
    );

    // Equipamentos utilizados
    const equipamentos = await db.query(
      `SELECT se.*, e.nome as equipamento_nome
       FROM servico_equipamento se
       JOIN equipamento e ON se.equipamento_id = e.id
       WHERE se.servico_id = $1`,
      [servicoId]
    );

    // Consumíveis
    const consumiveis = await db.query(
      `SELECT sc.*, c.nome as consumivel_nome
       FROM servico_consumivel sc
       JOIN consumivel c ON sc.consumivel_id = c.id
       WHERE sc.servico_id = $1`,
      [servicoId]
    );

    res.json({
      servico,
      tarefas: tarefas.rows,
      funcionarios: funcionarios.rows,
      equipamentos: equipamentos.rows,
      consumiveis: consumiveis.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao obter detalhes do serviço' });
  }
});

// 3.2.7.6. GET /api/servicos – listagem com filtros
router.get('/', authenticateToken, async (req, res) => {
  if (req.user.perfil !== 'administrador') {
    return res.status(403).json({ erro: 'Apenas administradores' });
  }
  const { estado, dataInicioPrevista, dataFimPrevista, clienteId } = req.query;
  let query = `
    SELECT s.id, s.pedido_id, s.data_inicio_prevista, s.data_fim_prevista,
           s.data_inicio_real, s.data_fim_real, s.estado,
           p.cliente_id
    FROM servico s
    JOIN pedido p ON s.pedido_id = p.id
    WHERE 1=1
  `;
  const params = [];
  let paramIndex = 1;
  if (estado) {
    query += ` AND s.estado = $${paramIndex++}`;
    params.push(estado);
  }
  if (dataInicioPrevista) {
    query += ` AND s.data_inicio_prevista >= $${paramIndex++}`;
    params.push(dataInicioPrevista);
  }
  if (dataFimPrevista) {
    query += ` AND s.data_fim_prevista <= $${paramIndex++}`;
    params.push(dataFimPrevista);
  }
  if (clienteId) {
    query += ` AND p.cliente_id = $${paramIndex++}`;
    params.push(clienteId);
  }
  query += ` ORDER BY s.data_inicio_prevista DESC`;

  try {
    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao listar serviços' });
  }
});

// 3.2.7.7. PUT /api/servicos/:id/concluir – admin conclui serviço
router.put('/:id/concluir', authenticateToken, async (req, res) => {
  if (req.user.perfil !== 'administrador') {
    return res.status(403).json({ erro: 'Apenas administradores podem concluir serviços' });
  }
  const servicoId = parseInt(req.params.id);
  if (isNaN(servicoId)) return res.status(400).json({ erro: 'ID inválido' });

  try {
    // Verificar se serviço existe e não está já concluído
    const servicoRes = await db.query('SELECT estado FROM servico WHERE id = $1', [servicoId]);
    if (servicoRes.rows.length === 0) {
      return res.status(404).json({ erro: 'Serviço não encontrado' });
    }
    if (servicoRes.rows[0].estado === 'concluído') {
      return res.status(400).json({ erro: 'Serviço já está concluído' });
    }

    const now = new Date();
    const result = await db.query(
      `UPDATE servico
       SET estado = 'concluído', data_fim_real = $1
       WHERE id = $2
       RETURNING *`,
      [now, servicoId]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao concluir serviço' });
  }
});

module.exports = router;