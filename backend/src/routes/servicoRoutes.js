const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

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
    [pedidoId],
  );
  return result.rows[0];
}

// Helper: obter itens do orçamento (servico_parametrizado_id, quantidade)
async function getItensOrcamento(versaoId) {
  const result = await db.query(
    `SELECT servico_parametrizado_id, quantidade
     FROM orcamento_servico
     WHERE versao_id = $1`,
    [versaoId],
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
    [servicoParamId],
  );
  return result.rows;
}

// GET /api/servicos/funcionario/proximos - lista de próximos serviços do funcionário
router.get("/funcionario/proximos", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  try {
    // Primeiro, buscar os serviços
    const result = await db.query(
      `SELECT DISTINCT
        s.id,
        s.data_inicio_prevista,
        s.estado,
        p.id as pedido_id,
        p.localizacao,
        c.id as cliente_id,
        c.nome as cliente_nome,
        c.email as cliente_email,
        c.telefone as cliente_telefone
       FROM servico s
       JOIN pedido p ON s.pedido_id = p.id
       JOIN cliente c ON p.cliente_id = c.id
       JOIN servico_funcionario sf ON s.id = sf.servico_id
       WHERE sf.funcionario_id = $1
         AND s.estado = 'agendado'
       ORDER BY s.data_inicio_prevista ASC`,
      [req.user.id],
    );

    // Para cada serviço, buscar as tarefas separadamente
    for (let servico of result.rows) {
      const tarefasRes = await db.query(
        `SELECT ts.id, ts.descricao, ts.horas_previstas
         FROM tarefa_servico ts
         WHERE ts.servico_id = $1`,
        [servico.id],
      );
      servico.tarefas = tarefasRes.rows;
    }

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar próximos serviços" });
  }
});

// 3.2.7.1. POST /api/servicos – criar serviço a partir de pedido aprovado
router.post("/", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res
      .status(403)
      .json({ erro: "Apenas administradores podem criar serviços" });
  }

  const { pedidoId, dataInicioPrevista, dataFimPrevista } = req.body;
  if (!pedidoId || !dataInicioPrevista || !dataFimPrevista) {
    return res.status(400).json({
      erro: "pedidoId, dataInicioPrevista e dataFimPrevista são obrigatórios",
    });
  }

  try {
    // Verificar se pedido existe e está orçamentado (orçamento aprovado)
    const pedidoRes = await db.query(
      "SELECT id, estado, cliente_id FROM pedido WHERE id = $1",
      [pedidoId],
    );
    if (pedidoRes.rows.length === 0) {
      return res.status(404).json({ erro: "Pedido não encontrado" });
    }
    const pedido = pedidoRes.rows[0];
    // Permitir apenas pedidos que estejam 'orçamentado' (já com orçamento aprovado)
    if (pedido.estado !== "orçamentado") {
      return res.status(400).json({
        erro: "Pedido não está com orçamento aprovado (estado orçamentado)",
      });
    }

    // Obter orçamento aprovado
    const orcamento = await getOrcamentoAprovado(pedidoId);
    if (!orcamento) {
      return res.status(404).json({
        erro: "Nenhum orçamento aprovado encontrado para este pedido",
      });
    }

    // Obter itens do orçamento (serviços parametrizados e quantidades)
    const itensOrcamento = await getItensOrcamento(orcamento.versao_id);
    if (itensOrcamento.length === 0) {
      return res.status(400).json({ erro: "Orçamento aprovado não tem itens" });
    }

    // Inserir serviço
    const servicoRes = await db.query(
      `INSERT INTO servico (pedido_id, data_inicio_prevista, data_fim_prevista, estado)
       VALUES ($1, $2, $3, 'agendado')
       RETURNING *`,
      [pedidoId, dataInicioPrevista, dataFimPrevista],
    );
    const servico = servicoRes.rows[0];

    // Actualizar estado do pedido para 'agendado' (já que o serviço foi criado)
    await db.query("UPDATE pedido SET estado = $1 WHERE id = $2", [
      "agendado",
      pedidoId,
    ]);

    // Instanciar tarefas do serviço
    const tarefasCriadas = [];
    for (const item of itensOrcamento) {
      const servicoParamId = item.servico_parametrizado_id;
      const quantidadeOrcamento = parseFloat(item.quantidade);
      const tarefasParam = await getTarefasPorServicoParam(servicoParamId);
      for (const tarefaParam of tarefasParam) {
        const horasPrevistas =
          tarefaParam.quantidade_necessaria * quantidadeOrcamento;
        const descricao = tarefaParam.descricao || tarefaParam.nome;
        const result = await db.query(
          `INSERT INTO tarefa_servico (servico_id, tarefa_parametrizada_id, descricao, horas_previstas)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
          [servico.id, tarefaParam.id, descricao, horasPrevistas],
        );
        tarefasCriadas.push(result.rows[0]);
      }
    }

    res.status(201).json({ servico, tarefas: tarefasCriadas });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao criar serviço" });
  }
});

// POST /api/servicos/com-tarefas - cria serviço e alocações numa só chamada
router.post("/com-tarefas", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }

  const { pedidoId, dataInicioPrevista, dataFimPrevista, tarefas } = req.body;

  if (
    !pedidoId ||
    !dataInicioPrevista ||
    !dataFimPrevista ||
    !tarefas ||
    !Array.isArray(tarefas) ||
    tarefas.length === 0
  ) {
    return res.status(400).json({
      erro: "pedidoId, dataInicioPrevista, dataFimPrevista e tarefas (array) são obrigatórios",
    });
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const pedidoRes = await client.query(
      "SELECT id, estado FROM pedido WHERE id = $1",
      [pedidoId],
    );
    if (pedidoRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ erro: "Pedido não encontrado" });
    }
    const pedido = pedidoRes.rows[0];
    if (pedido.estado !== "orçamentado") {
      await client.query("ROLLBACK");
      return res
        .status(400)
        .json({ erro: "Pedido não está com orçamento aprovado" });
    }

    const erros = [];

    for (const tarefa of tarefas) {
      if (tarefa.consumiveis && tarefa.consumiveis.length > 0) {
        for (const cons of tarefa.consumiveis) {
          const stockRes = await client.query(
            "SELECT quantidade_stock, nome, unidade FROM consumivel WHERE id = $1",
            [cons.consumivel_id],
          );
          if (stockRes.rows.length === 0) {
            erros.push({
              tarefa_id: tarefa.tarefa_parametrizada_id,
              erro: `Consumível com ID ${cons.consumivel_id} não encontrado`,
            });
          } else {
            const stockAtual = parseFloat(stockRes.rows[0].quantidade_stock);
            const nomeConsumivel = stockRes.rows[0].nome;
            const unidade = stockRes.rows[0].unidade;
            if (cons.quantidade_usada > stockAtual) {
              erros.push({
                tarefa_id: tarefa.tarefa_parametrizada_id,
                erro: `Stock insuficiente para "${nomeConsumivel}". Disponível: ${stockAtual} ${unidade}, Necessário: ${cons.quantidade_usada}`,
              });
            }
          }
        }
      }
    }

    for (const tarefa of tarefas) {
      if (tarefa.equipamento_id) {
        const equipRes = await client.query(
          "SELECT estado, nome FROM equipamento WHERE id = $1",
          [tarefa.equipamento_id],
        );
        if (equipRes.rows.length === 0) {
          erros.push({
            tarefa_id: tarefa.tarefa_parametrizada_id,
            erro: `Equipamento com ID ${tarefa.equipamento_id} não encontrado`,
          });
        } else {
          const estado = equipRes.rows[0].estado;
          const nomeEquip = equipRes.rows[0].nome;
          if (estado !== "operacional") {
            erros.push({
              tarefa_id: tarefa.tarefa_parametrizada_id,
              erro: `Equipamento "${nomeEquip}" não está operacional (estado: ${estado})`,
            });
          }

          // NOVO: Validar conflito de equipamento por dia
          const conflitoEquipRes = await client.query(
            `SELECT se.id, e.nome
         FROM servico_equipamento se
         JOIN equipamento e ON se.equipamento_id = e.id
         WHERE se.equipamento_id = $1 
           AND se.data_hora::DATE = $2`,
            [tarefa.equipamento_id, tarefa.data],
          );

          if (conflitoEquipRes.rows.length > 0) {
            erros.push({
              tarefa_id: tarefa.tarefa_parametrizada_id,
              erro: `Equipamento "${conflitoEquipRes.rows[0].nome}" já está alocado noutro serviço na data ${tarefa.data}`,
            });
          }
        }
      }
    }

    for (const tarefa of tarefas) {
      const conflitoRes = await client.query(
        `SELECT sf.servico_id, sf.data_inicio, f.nome as funcionario_nome
         FROM servico_funcionario sf
         JOIN funcionario f ON sf.funcionario_id = f.id
         WHERE sf.funcionario_id = $1 AND sf.data_inicio = $2`,
        [tarefa.funcionario_id, tarefa.data],
      );

      if (conflitoRes.rows.length > 0) {
        erros.push({
          tarefa_id: tarefa.tarefa_parametrizada_id,
          erro: `Funcionário ${conflitoRes.rows[0].funcionario_nome} já tem serviço agendado na data ${tarefa.data}`,
        });
      }
    }

    if (erros.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ erros });
    }

    const servicoRes = await client.query(
      `INSERT INTO servico (pedido_id, data_inicio_prevista, data_fim_prevista, estado)
       VALUES ($1, $2, $3, 'agendado')
       RETURNING id`,
      [pedidoId, dataInicioPrevista, dataFimPrevista],
    );
    const servicoId = servicoRes.rows[0].id;

    for (const tarefa of tarefas) {
      const {
        tarefa_parametrizada_id,
        data,
        horaInicio,
        horaFim,
        funcionario_id,
        equipamento_id,
        consumiveis,
      } = tarefa;

      if (
        !tarefa_parametrizada_id ||
        !data ||
        !horaInicio ||
        !horaFim ||
        !funcionario_id
      ) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          erro: "Cada tarefa deve ter tarefa_parametrizada_id, data, horaInicio, horaFim e funcionario_id",
        });
      }

      const horasPrevistas =
        (new Date(`1970-01-01T${horaFim}Z`) -
          new Date(`1970-01-01T${horaInicio}Z`)) /
        (1000 * 3600);
      if (horasPrevistas <= 0) {
        await client.query("ROLLBACK");
        return res
          .status(400)
          .json({ erro: "Hora fim deve ser superior à hora início" });
      }

      const tarefaParamRes = await client.query(
        `SELECT nome, descricao FROM tarefa_parametrizada WHERE id = $1`,
        [tarefa_parametrizada_id],
      );
      if (tarefaParamRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          erro: `Tarefa parametrizada ${tarefa_parametrizada_id} não encontrada`,
        });
      }
      const descricaoTarefa = tarefaParamRes.rows[0].nome;

      const tarefaServicoRes = await client.query(
        `INSERT INTO tarefa_servico (servico_id, tarefa_parametrizada_id, descricao, horas_previstas)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [servicoId, tarefa_parametrizada_id, descricaoTarefa, horasPrevistas],
      );
      const tarefaServicoId = tarefaServicoRes.rows[0].id;

      await client.query(
        `INSERT INTO servico_funcionario (servico_id, funcionario_id, data_inicio, data_fim)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (servico_id, funcionario_id, data_inicio) DO NOTHING`,
        [servicoId, funcionario_id, data, data],
      );

      if (equipamento_id) {
        await client.query(
          `INSERT INTO servico_equipamento (servico_id, equipamento_id, horas_utilizadas, funcionario_id, data_hora)
           VALUES ($1, $2, $3, $4, ($5 || ' ' || $6)::timestamp)`,
          [
            servicoId,
            equipamento_id,
            horasPrevistas,
            funcionario_id,
            data,
            horaInicio,
          ],
        );
      }

      if (consumiveis && Array.isArray(consumiveis)) {
        for (const cons of consumiveis) {
          const { consumivel_id, quantidade_usada } = cons;
          if (!consumivel_id || !quantidade_usada) continue;
          const consumivelRes = await client.query(
            `SELECT custo_unitario FROM consumivel WHERE id = $1`,
            [consumivel_id],
          );
          const custoUnitario = consumivelRes.rows[0]?.custo_unitario || 0;
          await client.query(
            `INSERT INTO servico_consumivel (servico_id, consumivel_id, quantidade_usada, custo_unitario, funcionario_id, data_hora)
             VALUES ($1, $2, $3, $4, $5, NOW())`,
            [
              servicoId,
              consumivel_id,
              quantidade_usada,
              custoUnitario,
              funcionario_id,
            ],
          );
        }
      }
    }

    await client.query(`UPDATE pedido SET estado = 'agendado' WHERE id = $1`, [
      pedidoId,
    ]);

    await client.query("COMMIT");
    res.status(201).json({
      mensagem: "Serviço agendado com sucesso",
      servico_id: servicoId,
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ erro: "Erro ao agendar serviço" });
  } finally {
    client.release();
  }
});

// POST /api/servicos/validar-agendamento – validar stock, conflitos e equipamentos antes de agendar
router.post("/validar-agendamento", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }

  const { pedidoId, tarefas } = req.body;

  const erros = [];

  for (const tarefa of tarefas) {
    if (tarefa.consumiveis && tarefa.consumiveis.length > 0) {
      for (const cons of tarefa.consumiveis) {
        const stockRes = await db.query(
          "SELECT quantidade_stock, nome, unidade FROM consumivel WHERE id = $1",
          [cons.consumivel_id],
        );
        if (stockRes.rows.length === 0) {
          erros.push({
            tarefa_id: tarefa.tarefa_parametrizada_id,
            erro: `Consumível com ID ${cons.consumivel_id} não encontrado`,
          });
        } else {
          const stockAtual = parseFloat(stockRes.rows[0].quantidade_stock);
          const nomeConsumivel = stockRes.rows[0].nome;
          const unidade = stockRes.rows[0].unidade;
          if (cons.quantidade_usada > stockAtual) {
            erros.push({
              tarefa_id: tarefa.tarefa_parametrizada_id,
              erro: `Stock insuficiente para "${nomeConsumivel}". Disponível: ${stockAtual} ${unidade}, Necessário: ${cons.quantidade_usada}`,
            });
          }
        }
      }
    }
  }

  for (const tarefa of tarefas) {
    if (tarefa.equipamento_id) {
      const equipRes = await db.query(
        "SELECT estado, nome FROM equipamento WHERE id = $1",
        [tarefa.equipamento_id],
      );
      if (equipRes.rows.length === 0) {
        erros.push({
          tarefa_id: tarefa.tarefa_parametrizada_id,
          erro: `Equipamento com ID ${tarefa.equipamento_id} não encontrado`,
        });
      } else {
        const estado = equipRes.rows[0].estado;
        const nomeEquip = equipRes.rows[0].nome;
        if (estado !== "operacional") {
          erros.push({
            tarefa_id: tarefa.tarefa_parametrizada_id,
            erro: `Equipamento "${nomeEquip}" não está operacional (estado: ${estado})`,
          });
        }

        // NOVO: Validar conflito de equipamento por dia
        const conflitoEquipRes = await db.query(
          `SELECT se.id, e.nome
         FROM servico_equipamento se
         JOIN equipamento e ON se.equipamento_id = e.id
         WHERE se.equipamento_id = $1 
           AND se.data_hora::DATE = $2`,
          [tarefa.equipamento_id, tarefa.data],
        );

        if (conflitoEquipRes.rows.length > 0) {
          erros.push({
            tarefa_id: tarefa.tarefa_parametrizada_id,
            erro: `Equipamento "${conflitoEquipRes.rows[0].nome}" já está alocado noutro serviço na data ${tarefa.data}`,
          });
        }
      }
    }
  }

  for (const tarefa of tarefas) {
    const conflitoRes = await db.query(
      `SELECT sf.servico_id, sf.data_inicio, f.nome as funcionario_nome
       FROM servico_funcionario sf
       JOIN funcionario f ON sf.funcionario_id = f.id
       WHERE sf.funcionario_id = $1 AND sf.data_inicio = $2`,
      [tarefa.funcionario_id, tarefa.data],
    );

    if (conflitoRes.rows.length > 0) {
      erros.push({
        tarefa_id: tarefa.tarefa_parametrizada_id,
        erro: `Funcionário ${conflitoRes.rows[0].funcionario_nome} já tem serviço agendado na data ${tarefa.data}`,
      });
    }
  }

  if (erros.length > 0) {
    return res.status(409).json({ erros });
  }

  res.status(200).json({ mensagem: "Validação ok" });
});

// 3.2.7.2. POST /api/servicos/:servicoId/funcionarios – alocar funcionário
router.post("/:servicoId/funcionarios", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  const servicoId = parseInt(req.params.servicoId);
  const { funcionarioId, dataInicio, dataFim } = req.body;
  if (isNaN(servicoId) || !funcionarioId || !dataInicio) {
    return res
      .status(400)
      .json({ erro: "servicoId, funcionarioId e dataInicio são obrigatórios" });
  }
  try {
    const result = await db.query(
      `INSERT INTO servico_funcionario (servico_id, funcionario_id, data_inicio, data_fim)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [servicoId, funcionarioId, dataInicio, dataFim || null],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao alocar funcionário" });
  }
});

// 3.2.7.3. POST /api/servicos/:servicoId/equipamentos – registar uso de equipamento
router.post("/:servicoId/equipamentos", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  const servicoId = parseInt(req.params.servicoId);
  const { equipamentoId, horasUtilizadas, funcionarioId, dataHora } = req.body;
  if (
    !equipamentoId ||
    horasUtilizadas == null ||
    !funcionarioId ||
    !dataHora
  ) {
    return res.status(400).json({
      erro: "equipamentoId, horasUtilizadas, funcionarioId e dataHora são obrigatórios",
    });
  }
  try {
    const result = await db.query(
      `INSERT INTO servico_equipamento (servico_id, equipamento_id, horas_utilizadas, funcionario_id, data_hora)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [servicoId, equipamentoId, horasUtilizadas, funcionarioId, dataHora],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao registar uso de equipamento" });
  }
});

// 3.2.7.4. POST /api/servicos/:servicoId/consumiveis – registar consumo
router.post("/:servicoId/consumiveis", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  const servicoId = parseInt(req.params.servicoId);
  const {
    consumivelId,
    quantidadeUsada,
    custoUnitario,
    funcionarioId,
    dataHora,
  } = req.body;
  if (
    !consumivelId ||
    quantidadeUsada == null ||
    !custoUnitario ||
    !funcionarioId ||
    !dataHora
  ) {
    return res.status(400).json({
      erro: "consumivelId, quantidadeUsada, custoUnitario, funcionarioId e dataHora são obrigatórios",
    });
  }
  try {
    const result = await db.query(
      `INSERT INTO servico_consumivel (servico_id, consumivel_id, quantidade_usada, custo_unitario, funcionario_id, data_hora)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        servicoId,
        consumivelId,
        quantidadeUsada,
        custoUnitario,
        funcionarioId,
        dataHora,
      ],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao registar consumo" });
  }
});

// 3.2.7.5. GET /api/servicos/:id – detalhe completo
router.get("/:id", authenticateToken, async (req, res) => {
  // Permitir administradores e funcionários (apenas os seus serviços)
  if (
    req.user.perfil !== "administrador" &&
    req.user.perfil !== "funcionario"
  ) {
    return res.status(403).json({ erro: "Não tem permissão" });
  }

  const servicoId = parseInt(req.params.id);
  if (isNaN(servicoId)) return res.status(400).json({ erro: "ID inválido" });

  try {
    // Se for funcionário, verificar se está alocado ao serviço
    if (req.user.perfil === "funcionario") {
      const alocado = await db.query(
        `SELECT 1 FROM servico_funcionario WHERE servico_id = $1 AND funcionario_id = $2`,
        [servicoId, req.user.id],
      );
      if (alocado.rows.length === 0) {
        return res.status(403).json({ erro: "Não tem acesso a este serviço" });
      }
    }

    // Serviço base com cliente e localização
    const servicoRes = await db.query(
      `SELECT s.*, c.nome as cliente_nome, c.email as cliente_email, c.telefone as cliente_telefone,
              p.localizacao
       FROM servico s
       JOIN pedido p ON s.pedido_id = p.id
       JOIN cliente c ON p.cliente_id = c.id
       WHERE s.id = $1`,
      [servicoId],
    );
    if (servicoRes.rows.length === 0) {
      return res.status(404).json({ erro: "Serviço não encontrado" });
    }
    const servico = servicoRes.rows[0];

    // Tarefas do serviço
    const tarefas = await db.query(
      `SELECT ts.*, tp.nome as tarefa_nome
       FROM tarefa_servico ts
       JOIN tarefa_parametrizada tp ON ts.tarefa_parametrizada_id = tp.id
       WHERE ts.servico_id = $1`,
      [servicoId],
    );

    // Funcionários alocados
    const funcionarios = await db.query(
      `SELECT sf.*, f.nome as funcionario_nome
       FROM servico_funcionario sf
       JOIN funcionario f ON sf.funcionario_id = f.id
       WHERE sf.servico_id = $1`,
      [servicoId],
    );

    // Equipamentos utilizados
    const equipamentos = await db.query(
      `SELECT se.*, e.nome as equipamento_nome
       FROM servico_equipamento se
       JOIN equipamento e ON se.equipamento_id = e.id
       WHERE se.servico_id = $1`,
      [servicoId],
    );

    // Consumíveis
    const consumiveis = await db.query(
      `SELECT sc.*, c.nome as consumivel_nome
       FROM servico_consumivel sc
       JOIN consumivel c ON sc.consumivel_id = c.id
       WHERE sc.servico_id = $1`,
      [servicoId],
    );

    // Anomalias do serviço
    const anomalias = await db.query(
      `SELECT a.id, a.justificacao, a.data_hora, a.foto_url, f.nome as funcionario_nome
       FROM anomalia a
       JOIN funcionario f ON a.funcionario_id = f.id
       WHERE a.servico_id = $1
       ORDER BY a.data_hora DESC`,
      [servicoId],
    );

    res.json({
      servico,
      tarefas: tarefas.rows,
      funcionarios: funcionarios.rows,
      equipamentos: equipamentos.rows,
      consumiveis: consumiveis.rows,
      anomalias: anomalias.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter detalhes do serviço" });
  }
});

// 3.2.7.6. GET /api/servicos – listagem com filtros
router.get("/", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  const {
    estado,
    dataInicioPrevista,
    dataFimPrevista,
    clienteId,
    dataInicioReal,
    dataFimReal,
  } = req.query;
  let query = `
    SELECT s.id, s.pedido_id, s.data_inicio_prevista, s.data_fim_prevista,
           s.data_inicio_real, s.data_fim_real, s.estado,
           p.cliente_id,
           c.nome as cliente_nome
    FROM servico s
    JOIN pedido p ON s.pedido_id = p.id
    JOIN cliente c ON p.cliente_id = c.id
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
  if (dataInicioReal) {
    query += ` AND s.data_fim_real >= $${paramIndex++}`;
    params.push(dataInicioReal);
  }
  if (dataFimReal) {
    query += ` AND s.data_fim_real <= $${paramIndex++}`;
    params.push(dataFimReal);
  }
  query += ` ORDER BY s.data_fim_real DESC`;

  try {
    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar serviços" });
  }
});

// 3.2.7.7. PUT /api/servicos/:id/concluir – admin conclui serviço
router.put("/:id/concluir", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res
      .status(403)
      .json({ erro: "Apenas administradores podem concluir serviços" });
  }
  const servicoId = parseInt(req.params.id);
  if (isNaN(servicoId)) return res.status(400).json({ erro: "ID inválido" });

  try {
    // Obter o pedido_id associado ao serviço e verificar se o serviço existe
    const servicoRes = await db.query(
      "SELECT s.id, s.estado, s.pedido_id FROM servico s WHERE s.id = $1",
      [servicoId],
    );
    if (servicoRes.rows.length === 0) {
      return res.status(404).json({ erro: "Serviço não encontrado" });
    }
    const servico = servicoRes.rows[0];
    if (servico.estado === "concluído") {
      return res.status(400).json({ erro: "Serviço já está concluído" });
    }

    const now = new Date();
    const client = await db.connect();
    try {
      await client.query("BEGIN");

      // Atualizar serviço
      const result = await client.query(
        `UPDATE servico SET estado = 'concluído', data_fim_real = $1 WHERE id = $2 RETURNING *`,
        [now, servicoId],
      );

      // Atualizar o pedido associado
      await client.query(
        `UPDATE pedido SET estado = 'concluído' WHERE id = $1 AND estado != 'concluído'`,
        [servico.pedido_id],
      );

      await client.query("COMMIT");
      res.json(result.rows[0]);
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(err);
      res
        .status(500)
        .json({ erro: "Erro ao concluir serviço e atualizar pedido" });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao concluir serviço" });
  }
});

// GET /api/servicos/pedido/:pedidoId - obtém serviço com tarefas e fotos
router.get("/pedido/:pedidoId", authenticateToken, async (req, res) => {
  const pedidoId = parseInt(req.params.pedidoId);
  if (isNaN(pedidoId)) return res.status(400).json({ erro: "ID inválido" });

  // Verificar permissão (cliente só vê os seus pedidos)
  if (req.user.perfil === "cliente") {
    const check = await db.query(
      "SELECT id FROM pedido WHERE id = $1 AND cliente_id = $2",
      [pedidoId, req.user.id],
    );
    if (check.rows.length === 0) {
      return res.status(403).json({ erro: "Não tem permissão" });
    }
  }

  try {
    // Obter o serviço
    const servicoRes = await db.query(
      `SELECT s.* FROM servico s WHERE s.pedido_id = $1`,
      [pedidoId],
    );
    if (servicoRes.rows.length === 0) {
      return res
        .status(404)
        .json({ erro: "Serviço não encontrado para este pedido" });
    }
    const servico = servicoRes.rows[0];

    // Obter as tarefas do serviço com as respetivas fotos (incluindo data e hora)
    const tarefasRes = await db.query(
      `SELECT
        ts.id,
        ts.descricao,
        ts.horas_previstas,
        ts.horas_efectivas,
        COALESCE(
          (SELECT json_agg(json_build_object('tipo', 'antes', 'url', rt.foto_antes_url, 'data', rd.data, 'hora', rt.hora_inicio))
            FROM registo_tarefa rt
            JOIN registo_diario rd ON rt.registo_diario_id = rd.id
            WHERE rt.tarefa_servico_id = ts.id AND rt.foto_antes_url IS NOT NULL),
          '[]'
        ) AS fotos_antes,
        COALESCE(
          (SELECT json_agg(json_build_object('tipo', 'depois', 'url', rt.foto_depois_url, 'data', rd.data, 'hora', rt.hora_fim))
            FROM registo_tarefa rt
            JOIN registo_diario rd ON rt.registo_diario_id = rd.id
            WHERE rt.tarefa_servico_id = ts.id AND rt.foto_depois_url IS NOT NULL),
          '[]'
        ) AS fotos_depois
      FROM tarefa_servico ts
      WHERE ts.servico_id = $1
      ORDER BY ts.id`,
      [servico.id],
    );

    // Combinar fotos antes e depois num único array
    const tarefas = tarefasRes.rows.map((row) => ({
      id: row.id,
      descricao: row.descricao,
      horas_previstas: row.horas_previstas,
      horas_efectivas: row.horas_efectivas,
      fotos: [...(row.fotos_antes || []), ...(row.fotos_depois || [])],
    }));

    res.json({ ...servico, tarefas });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter serviço com tarefas" });
  }
});

// GET /api/servicos/:servicoId/registos-tarefa - obter registos de execução das tarefas
router.get(
  "/:servicoId/registos-tarefa",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "administrador") {
      return res.status(403).json({ erro: "Apenas administradores" });
    }
    const servicoId = parseInt(req.params.servicoId);
    if (isNaN(servicoId)) return res.status(400).json({ erro: "ID inválido" });

    try {
      const result = await db.query(
        `SELECT rt.*, ts.servico_id
       FROM registo_tarefa rt
       JOIN tarefa_servico ts ON rt.tarefa_servico_id = ts.id
       WHERE ts.servico_id = $1`,
        [servicoId],
      );
      res.json(result.rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao buscar registos de tarefa" });
    }
  },
);

// GET /api/servicos/:servicoId/registos-execucao
router.get(
  "/:servicoId/registos-execucao",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "administrador") {
      return res.status(403).json({ erro: "Apenas administradores" });
    }
    const servicoId = parseInt(req.params.servicoId);
    if (isNaN(servicoId)) return res.status(400).json({ erro: "ID inválido" });

    try {
      const result = await db.query(
        `SELECT 
        ts.id as tarefa_servico_id,
        ts.descricao as tarefa_descricao,
        ts.horas_previstas,
        ts.horas_efectivas,
        rt.id as registo_id,
        rt.hora_inicio,
        rt.hora_fim,
        rt.foto_antes_url,
        rt.foto_depois_url,
        rd.data as data_execucao,
        f.id as funcionario_id,
        f.nome as funcionario_nome,
        e.id as equipamento_id,
        e.nome as equipamento_nome,
        se.horas_utilizadas
      FROM tarefa_servico ts
      LEFT JOIN registo_tarefa rt ON ts.id = rt.tarefa_servico_id
      LEFT JOIN registo_diario rd ON rt.registo_diario_id = rd.id
      LEFT JOIN servico_funcionario sf ON ts.servico_id = sf.servico_id AND rd.funcionario_id = sf.funcionario_id
      LEFT JOIN funcionario f ON sf.funcionario_id = f.id
      LEFT JOIN servico_equipamento se ON ts.servico_id = se.servico_id AND se.funcionario_id = f.id AND se.data_hora::DATE = rd.data
      LEFT JOIN equipamento e ON se.equipamento_id = e.id
      WHERE ts.servico_id = $1
      ORDER BY rd.data, rt.hora_inicio`,
        [servicoId],
      );

      // Agrupar consumíveis por tarefa
      const consumiveisRes = await db.query(
        `SELECT 
        ts.id as tarefa_servico_id,
        sc.consumivel_id,
        c.nome as consumivel_nome,
        c.unidade,
        sc.quantidade_usada
      FROM tarefa_servico ts
      JOIN servico_consumivel sc ON ts.servico_id = sc.servico_id
      JOIN consumivel c ON sc.consumivel_id = c.id
      WHERE ts.servico_id = $1`,
        [servicoId],
      );

      // Mapear consumíveis por tarefa
      const consumiveisPorTarefa = {};
      for (const cons of consumiveisRes.rows) {
        if (!consumiveisPorTarefa[cons.tarefa_servico_id]) {
          consumiveisPorTarefa[cons.tarefa_servico_id] = [];
        }
        consumiveisPorTarefa[cons.tarefa_servico_id].push({
          nome: cons.consumivel_nome,
          quantidade_usada: parseFloat(cons.quantidade_usada),
          unidade: cons.unidade,
        });
      }

      // Agrupar registos por tarefa
      const tarefasMap = new Map();
      for (const row of result.rows) {
        const tarefaId = row.tarefa_servico_id;
        if (!tarefasMap.has(tarefaId)) {
          tarefasMap.set(tarefaId, {
            id: tarefaId,
            descricao: row.tarefa_descricao,
            horas_previstas: parseFloat(row.horas_previstas),
            horas_efectivas: row.horas_efectivas
              ? parseFloat(row.horas_efectivas)
              : null,
            registos: [],
          });
        }

        if (row.registo_id) {
          tarefasMap.get(tarefaId).registos.push({
            id: row.registo_id,
            data_execucao: row.data_execucao,
            hora_inicio: row.hora_inicio,
            hora_fim: row.hora_fim,
            funcionario_nome: row.funcionario_nome,
            equipamento_nome: row.equipamento_nome,
            foto_antes_url: row.foto_antes_url,
            foto_depois_url: row.foto_depois_url,
            consumiveis: consumiveisPorTarefa[tarefaId] || [],
          });
        }
      }

      res.json(Array.from(tarefasMap.values()));
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao buscar registos de execução" });
    }
  },
);

// GET /api/servicos/funcionario/proximo-simples - para o dashboard
router.get(
  "/funcionario/proximo-simples",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }

    try {
      // Primeiro: tentar buscar serviço em execução
      let result = await db.query(
        `SELECT s.id, s.data_inicio_prevista as data, s.estado,
                c.nome as cliente_nome,
                sp.nome as servico_nome
         FROM servico s
         JOIN pedido p ON s.pedido_id = p.id
         JOIN cliente c ON p.cliente_id = c.id
         JOIN servico_funcionario sf ON s.id = sf.servico_id
         JOIN pedido_servico ps ON p.id = ps.pedido_id
         JOIN servico_parametrizado sp ON ps.servico_parametrizado_id = sp.id
         WHERE sf.funcionario_id = $1
           AND s.estado = 'em execução'
         LIMIT 1`,
        [req.user.id],
      );

      // Se não houver em execução, buscar agendado mais antigo
      if (result.rows.length === 0) {
        result = await db.query(
          `SELECT s.id, s.data_inicio_prevista as data, s.estado,
                  c.nome as cliente_nome,
                  sp.nome as servico_nome
           FROM servico s
           JOIN pedido p ON s.pedido_id = p.id
           JOIN cliente c ON p.cliente_id = c.id
           JOIN servico_funcionario sf ON s.id = sf.servico_id
           JOIN pedido_servico ps ON p.id = ps.pedido_id
           JOIN servico_parametrizado sp ON ps.servico_parametrizado_id = sp.id
           WHERE sf.funcionario_id = $1
             AND s.estado = 'agendado'
           ORDER BY s.data_inicio_prevista ASC
           LIMIT 1`,
          [req.user.id],
        );
      }

      if (result.rows.length === 0) {
        return res.json(null);
      }

      res.json({
        id: result.rows[0].id,
        nome: result.rows[0].servico_nome,
        data: result.rows[0].data,
        cliente: result.rows[0].cliente_nome,
        estado: result.rows[0].estado,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao buscar próximo serviço" });
    }
  },
);

// GET /api/servicos/funcionario/proximo-completo - para iniciar/continuar serviço
router.get(
  "/funcionario/proximo-completo",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }

    try {
      // Primeiro: tentar buscar serviço em execução
      let result = await db.query(
        `SELECT
          s.id,
          s.data_inicio_prevista,
          s.estado,
          p.localizacao,
          c.id as cliente_id,
          c.nome as cliente_nome,
          c.email as cliente_email,
          c.telefone as cliente_telefone,
          COALESCE(
            (SELECT json_agg(
               json_build_object(
                 'id', ts.id,
                 'descricao', ts.descricao,
                 'horas_previstas', ts.horas_previstas
               )
             )
             FROM tarefa_servico ts
             WHERE ts.servico_id = s.id
            ), '[]'::json
          ) as tarefas,
          COALESCE(
            (SELECT json_agg(
               json_build_object(
                 'id', e.id,
                 'nome', e.nome,
                 'horas_utilizadas', se.horas_utilizadas
               )
             )
             FROM servico_equipamento se
             JOIN equipamento e ON se.equipamento_id = e.id
             WHERE se.servico_id = s.id
            ), '[]'::json
          ) as equipamentos,
          COALESCE(
            (SELECT json_agg(
               json_build_object(
                 'id', c.id,
                 'nome', c.nome,
                 'quantidade_usada', sc.quantidade_usada,
                 'unidade', c.unidade
               )
             )
             FROM servico_consumivel sc
             JOIN consumivel c ON sc.consumivel_id = c.id
             WHERE sc.servico_id = s.id
            ), '[]'::json
          ) as consumiveis
         FROM servico s
         JOIN pedido p ON s.pedido_id = p.id
         JOIN cliente c ON p.cliente_id = c.id
         JOIN servico_funcionario sf ON s.id = sf.servico_id
         WHERE sf.funcionario_id = $1
           AND s.estado = 'em execução'
         LIMIT 1`,
        [req.user.id],
      );

      // Se não houver serviço em execução, buscar serviço agendado mais antigo
      if (result.rows.length === 0) {
        result = await db.query(
          `SELECT
            s.id,
            s.data_inicio_prevista,
            s.estado,
            p.localizacao,
            c.id as cliente_id,
            c.nome as cliente_nome,
            c.email as cliente_email,
            c.telefone as cliente_telefone,
            COALESCE(
              (SELECT json_agg(
                 json_build_object(
                   'id', ts.id,
                   'descricao', ts.descricao,
                   'horas_previstas', ts.horas_previstas
                 )
               )
               FROM tarefa_servico ts
               WHERE ts.servico_id = s.id
              ), '[]'::json
            ) as tarefas,
            COALESCE(
              (SELECT json_agg(
                 json_build_object(
                   'id', e.id,
                   'nome', e.nome,
                   'horas_utilizadas', se.horas_utilizadas
                 )
               )
               FROM servico_equipamento se
               JOIN equipamento e ON se.equipamento_id = e.id
               WHERE se.servico_id = s.id
              ), '[]'::json
            ) as equipamentos,
            COALESCE(
              (SELECT json_agg(
                 json_build_object(
                   'id', c.id,
                   'nome', c.nome,
                   'quantidade_usada', sc.quantidade_usada,
                   'unidade', c.unidade
                 )
               )
               FROM servico_consumivel sc
               JOIN consumivel c ON sc.consumivel_id = c.id
               WHERE sc.servico_id = s.id
              ), '[]'::json
            ) as consumiveis
           FROM servico s
           JOIN pedido p ON s.pedido_id = p.id
           JOIN cliente c ON p.cliente_id = c.id
           JOIN servico_funcionario sf ON s.id = sf.servico_id
           WHERE sf.funcionario_id = $1
             AND s.estado = 'agendado'
           ORDER BY s.data_inicio_prevista ASC
           LIMIT 1`,
          [req.user.id],
        );
      }

      if (result.rows.length === 0) {
        return res.json(null);
      }

      res.json(result.rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao buscar próximo serviço" });
    }
  },
);

// GET /api/servicos/funcionario/agendados - total de serviços agendados
router.get("/funcionario/agendados", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  try {
    const result = await db.query(
      `SELECT COUNT(DISTINCT s.id) as total
       FROM servico s
       JOIN servico_funcionario sf ON s.id = sf.servico_id
       WHERE sf.funcionario_id = $1
         AND s.estado = 'agendado'`,
      [req.user.id],
    );

    res.json({ total: parseInt(result.rows[0].total) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar total de serviços" });
  }
});

module.exports = router;
