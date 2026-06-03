const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

// Retorna a versão aprovada do orçamento de um pedido (usado ao criar serviço)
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

// Lista os itens (serviços parametrizados) de um orçamento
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

// GET /api/servicos/funcionario/proximos
// Lista serviços agendados onde o funcionário tem tarefas (usado na página "Próximos Serviços")
router.get("/funcionario/proximos", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  try {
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
       JOIN tarefa_servico ts ON s.id = ts.servico_id
       WHERE ts.funcionario_id = $1
         AND s.estado = 'agendado'
       ORDER BY s.data_inicio_prevista ASC`,
      [req.user.id],
    );

    for (let servico of result.rows) {
      const tarefasRes = await db.query(
        `SELECT ts.id, ts.descricao, ts.horas_previstas
         FROM tarefa_servico ts
         WHERE ts.servico_id = $1 AND ts.funcionario_id = $2`,
        [servico.id, req.user.id],
      );
      servico.tarefas = tarefasRes.rows;
    }

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar próximos serviços" });
  }
});

// POST /api/servicos
// Administrador cria um serviço a partir de pedido com orçamento aprovado (instancia tarefas, aloca funcionários/equipamentos/consumíveis)
router.post("/", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res
      .status(403)
      .json({ erro: "Apenas administradores podem criar serviços" });
  }

  const { pedidoId, dataInicioPrevista, dataFimPrevista, tarefas } = req.body;
  if (!pedidoId || !dataInicioPrevista || !dataFimPrevista) {
    return res.status(400).json({
      erro: "pedidoId, dataInicioPrevista e dataFimPrevista são obrigatórios",
    });
  }
  if (!tarefas || !Array.isArray(tarefas) || tarefas.length === 0) {
    return res.status(400).json({
      erro: "O campo 'tarefas' (array) é obrigatório e deve conter pelo menos uma tarefa com funcionario_id",
    });
  }

  try {
    const pedidoRes = await db.query(
      "SELECT id, estado FROM pedido WHERE id = $1",
      [pedidoId],
    );
    if (pedidoRes.rows.length === 0)
      return res.status(404).json({ erro: "Pedido não encontrado" });
    if (pedidoRes.rows[0].estado !== "orçamentado") {
      return res
        .status(400)
        .json({ erro: "Pedido não possui orçamento aprovado" });
    }

    const orcamento = await getOrcamentoAprovado(pedidoId);
    if (!orcamento)
      return res
        .status(404)
        .json({ erro: "Nenhum orçamento aprovado encontrado" });
    const itensOrcamento = await getItensOrcamento(orcamento.versao_id);
    if (itensOrcamento.length === 0)
      return res
        .status(400)
        .json({ erro: "Orçamento aprovado não contém serviços" });

    const hasCustomService = itensOrcamento.some(
      (item) => item.servico_parametrizado_id === 999,
    );

    const client = await db.connect();
    try {
      await client.query("BEGIN");

      const servicoRes = await client.query(
        `INSERT INTO servico (pedido_id, data_inicio_prevista, data_fim_prevista, estado)
         VALUES ($1, $2, $3, 'agendado') RETURNING *`,
        [pedidoId, dataInicioPrevista, dataFimPrevista],
      );
      const servico = servicoRes.rows[0];

      let tarefasParamEsperadas = [];
      if (!hasCustomService) {
        for (const item of itensOrcamento) {
          const servicoParamId = item.servico_parametrizado_id;
          const quantidadeOrcamento = parseFloat(item.quantidade);
          const tarefasParam = await getTarefasPorServicoParam(servicoParamId);
          for (const tp of tarefasParam) {
            const horasPrevistas =
              parseFloat(tp.quantidade_necessaria) *
              quantidadeOrcamento *
              parseFloat(tp.duracao_estimada_horas);
            tarefasParamEsperadas.push({
              id: tp.id,
              nome: tp.nome,
              horasPrevistas: horasPrevistas,
            });
          }
        }

        if (tarefas.length !== tarefasParamEsperadas.length) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            erro: `Número de tarefas fornecido (${tarefas.length}) não corresponde ao esperado (${tarefasParamEsperadas.length})`,
          });
        }

        const idsEsperados = new Set(tarefasParamEsperadas.map((tp) => tp.id));
        const idsRecebidos = new Set(
          tarefas.map((t) => t.tarefa_parametrizada_id),
        );
        if (
          idsEsperados.size !== idsRecebidos.size ||
          ![...idsEsperados].every((id) => idsRecebidos.has(id))
        ) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            erro: "As tarefas fornecidas não correspondem às tarefas esperadas para este orçamento",
          });
        }
      }

      const tarefasCriadas = [];
      for (const tarefaReq of tarefas) {
        let tarefaParam = null;
        let horasPrevistas = tarefaReq.horas_previstas || 0;
        if (!hasCustomService) {
          tarefaParam = tarefasParamEsperadas.find(
            (tp) => tp.id === tarefaReq.tarefa_parametrizada_id,
          );
          if (!tarefaParam) {
            await client.query("ROLLBACK");
            return res.status(400).json({
              erro: `Tarefa com id ${tarefaReq.tarefa_parametrizada_id} não é esperada neste orçamento`,
            });
          }
          horasPrevistas = tarefaParam.horasPrevistas;
        } else if (
          !horasPrevistas &&
          tarefaReq.data_hora_inicio &&
          tarefaReq.data_hora_fim
        ) {
          const inicio = new Date(tarefaReq.data_hora_inicio);
          const fim = new Date(tarefaReq.data_hora_fim);
          horasPrevistas = (fim - inicio) / 3600000;
        }

        const {
          funcionario_id,
          equipamento_id,
          data_hora_inicio,
          data_hora_fim,
          consumiveis,
        } = tarefaReq;
        if (!funcionario_id) {
          await client.query("ROLLBACK");
          return res
            .status(400)
            .json({ erro: "Cada tarefa deve ter 'funcionario_id'" });
        }

        const funcCheck = await client.query(
          "SELECT id FROM funcionario WHERE id = $1",
          [funcionario_id],
        );
        if (funcCheck.rows.length === 0) {
          await client.query("ROLLBACK");
          return res.status(404).json({
            erro: `Funcionário com id ${funcionario_id} não encontrado`,
          });
        }

        if (equipamento_id) {
          const eqCheck = await client.query(
            "SELECT id FROM equipamento WHERE id = $1",
            [equipamento_id],
          );
          if (eqCheck.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
              erro: `Equipamento com id ${equipamento_id} não encontrado`,
            });
          }
        }

        const descricao =
          tarefaReq.descricao ||
          (tarefaParam ? tarefaParam.nome : "Tarefa personalizada");
        const tarefaServicoRes = await client.query(
          `INSERT INTO tarefa_servico
           (servico_id, tarefa_parametrizada_id, descricao, horas_previstas,
            funcionario_id, equipamento_id,
            data_hora_inicio_prevista, data_hora_fim_prevista,
            data_hora_inicio_real, data_hora_fim_real)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, NULL)
           RETURNING *`,
          [
            servico.id,
            tarefaReq.tarefa_parametrizada_id || 999, // usar 999 se não for fornecido
            descricao,
            horasPrevistas,
            funcionario_id,
            equipamento_id || null,
            data_hora_inicio,
            data_hora_fim,
          ],
        );
        const tarefaServico = tarefaServicoRes.rows[0];
        tarefasCriadas.push(tarefaServico);

        if (
          consumiveis &&
          Array.isArray(consumiveis) &&
          consumiveis.length > 0
        ) {
          for (const cons of consumiveis) {
            const { consumivel_id, quantidade_usada } = cons;
            if (!consumivel_id || !quantidade_usada) continue;
            const costRes = await client.query(
              "SELECT custo_unitario FROM consumivel WHERE id = $1",
              [consumivel_id],
            );
            if (costRes.rows.length === 0) {
              await client.query("ROLLBACK");
              return res.status(404).json({
                erro: `Consumível com id ${consumivel_id} não encontrado`,
              });
            }
            const custoUnitario = parseFloat(costRes.rows[0].custo_unitario);
            await client.query(
              `INSERT INTO tarefa_consumivel
               (tarefa_servico_id, consumivel_id, quantidade_prevista, quantidade_usada, custo_unitario, data_hora)
               VALUES ($1, $2, $3, $4, $5, NOW())`,
              [
                tarefaServico.id,
                consumivel_id,
                quantidade_usada,
                0,
                custoUnitario,
              ],
            );
          }
        }
      }

      await client.query(
        "UPDATE pedido SET estado = 'agendado' WHERE id = $1",
        [pedidoId],
      );
      await client.query("COMMIT");

      res.status(201).json({
        mensagem: "Serviço agendado com sucesso",
        servico,
        tarefas: tarefasCriadas,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(err);
      res.status(500).json({ erro: "Erro ao criar serviço e tarefas" });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao processar pedido" });
  }
});

// POST /api/servicos/validar-agendamento
// Valida stock, disponibilidade de equipamentos e conflitos de horário antes de agendar (usado antes da criação do serviço)
router.post("/validar-agendamento", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }

  const { tarefas } = req.body;
  if (!tarefas || !Array.isArray(tarefas) || tarefas.length === 0) {
    return res
      .status(400)
      .json({ erro: "O campo 'tarefas' (array) é obrigatório" });
  }

  const erros = [];

  // Validar stock dos consumíveis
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

  // Validar equipamentos (existência, estado operacional, conflito de horário)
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
        continue;
      }
      const estado = equipRes.rows[0].estado;
      const nomeEquip = equipRes.rows[0].nome;
      if (estado !== "operacional") {
        erros.push({
          tarefa_id: tarefa.tarefa_parametrizada_id,
          erro: `Equipamento "${nomeEquip}" não está operacional (estado: ${estado})`,
        });
      }

      // Validar conflito de equipamento usando as colunas previstas
      if (tarefa.data_hora_inicio && tarefa.data_hora_fim) {
        const conflitoEquipRes = await db.query(
          `SELECT ts.id
           FROM tarefa_servico ts
           WHERE ts.equipamento_id = $1
             AND ts.data_hora_inicio_prevista < $3
             AND ts.data_hora_fim_prevista > $2`,
          [
            tarefa.equipamento_id,
            tarefa.data_hora_inicio,
            tarefa.data_hora_fim,
          ],
        );
        if (conflitoEquipRes.rows.length > 0) {
          erros.push({
            tarefa_id: tarefa.tarefa_parametrizada_id,
            erro: `Equipamento "${nomeEquip}" já está alocado noutra tarefa no período ${tarefa.data_hora_inicio} - ${tarefa.data_hora_fim}`,
          });
        }
      }
    }
  }

  // Validar funcionários (conflito de horário)
  for (const tarefa of tarefas) {
    if (
      tarefa.funcionario_id &&
      tarefa.data_hora_inicio &&
      tarefa.data_hora_fim
    ) {
      const conflitoFuncRes = await db.query(
        `SELECT ts.id
         FROM tarefa_servico ts
         WHERE ts.funcionario_id = $1
           AND ts.data_hora_inicio_prevista < $3
           AND ts.data_hora_fim_prevista > $2`,
        [tarefa.funcionario_id, tarefa.data_hora_inicio, tarefa.data_hora_fim],
      );
      if (conflitoFuncRes.rows.length > 0) {
        erros.push({
          tarefa_id: tarefa.tarefa_parametrizada_id,
          erro: `Funcionário ID ${tarefa.funcionario_id} já tem outra tarefa no período ${tarefa.data_hora_inicio} - ${tarefa.data_hora_fim}`,
        });
      }
    }
  }

  if (erros.length > 0) {
    return res.status(409).json({ erros });
  }

  res.status(200).json({ mensagem: "Validação ok" });
});

// GET /api/servicos/:id
// Detalhe completo de um serviço (tarefas com duração real descontando pausas, funcionários, equipamentos, consumíveis, anomalias)
router.get("/:id", authenticateToken, async (req, res) => {
  if (
    req.user.perfil !== "administrador" &&
    req.user.perfil !== "funcionario"
  ) {
    return res.status(403).json({ erro: "Não tem permissão" });
  }

  const servicoId = parseInt(req.params.id);
  if (isNaN(servicoId)) return res.status(400).json({ erro: "ID inválido" });

  try {
    if (req.user.perfil === "funcionario") {
      const temTarefa = await db.query(
        `SELECT 1 FROM tarefa_servico WHERE servico_id = $1 AND funcionario_id = $2 LIMIT 1`,
        [servicoId, req.user.id],
      );
      if (temTarefa.rows.length === 0) {
        return res.status(403).json({ erro: "Não tem acesso a este serviço" });
      }
    }

    const servicoRes = await db.query(
      `SELECT s.id, s.pedido_id, s.data_inicio_prevista, s.data_fim_prevista, s.estado,
              c.nome as cliente_nome, c.email as cliente_email, c.telefone as cliente_telefone,
              p.localizacao, p.observacoes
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

    let tarefasQuery = `
      SELECT 
        ts.id, 
        ts.descricao, 
        ts.horas_previstas,
        ts.funcionario_id, 
        ts.equipamento_id,
        ts.data_hora_inicio_prevista, 
        ts.data_hora_fim_prevista,
        ts.data_hora_inicio_real, 
        ts.data_hora_fim_real,
        ts.foto_antes_url, 
        ts.foto_depois_url,
        tp.nome as tarefa_nome,
        -- Calcular duração real em horas (descontando pausas)
        ROUND(
          (EXTRACT(EPOCH FROM (ts.data_hora_fim_real - ts.data_hora_inicio_real))
           - COALESCE(
               (SELECT SUM(EXTRACT(EPOCH FROM (p.data_hora_fim - p.data_hora_inicio)))
                FROM pausa p 
                WHERE p.tarefa_servico_id = ts.id), 0)
          ) / 3600, 2
        ) AS duracao_real
      FROM tarefa_servico ts
      JOIN tarefa_parametrizada tp ON ts.tarefa_parametrizada_id = tp.id
      WHERE ts.servico_id = $1
    `;
    const params = [servicoId];
    if (req.user.perfil === "funcionario") {
      tarefasQuery += ` AND ts.funcionario_id = $2`;
      params.push(req.user.id);
    }
    tarefasQuery += ` ORDER BY ts.id`;
    const tarefas = await db.query(tarefasQuery, params);

    const funcionarios = await db.query(
      `SELECT DISTINCT f.id, f.nome as funcionario_nome
       FROM tarefa_servico ts
       JOIN funcionario f ON ts.funcionario_id = f.id
       WHERE ts.servico_id = $1`,
      [servicoId],
    );

    let equipamentosQuery = `
      SELECT DISTINCT e.id, e.nome as equipamento_nome
      FROM tarefa_servico ts
      JOIN equipamento e ON ts.equipamento_id = e.id
      WHERE ts.servico_id = $1 AND ts.equipamento_id IS NOT NULL
    `;
    const equipParams = [servicoId];
    if (req.user.perfil === "funcionario") {
      equipamentosQuery += ` AND ts.funcionario_id = $2`;
      equipParams.push(req.user.id);
    }
    const equipamentos = await db.query(equipamentosQuery, equipParams);

    let consumiveisQuery = `
      SELECT tc.id, 
             tc.quantidade_prevista, 
             tc.quantidade_usada, 
             tc.custo_unitario, 
             tc.data_hora,
             c.nome as consumivel_nome,
             c.unidade,
             ts.id as tarefa_servico_id
      FROM tarefa_consumivel tc
      JOIN tarefa_servico ts ON tc.tarefa_servico_id = ts.id
      JOIN consumivel c ON tc.consumivel_id = c.id
      WHERE ts.servico_id = $1
    `;
    const consParams = [servicoId];
    if (req.user.perfil === "funcionario") {
      consumiveisQuery += ` AND ts.funcionario_id = $2`;
      consParams.push(req.user.id);
    }
    consumiveisQuery += ` ORDER BY tc.data_hora DESC`;
    const consumiveis = await db.query(consumiveisQuery, consParams);

    let anomaliasQuery = `
      SELECT a.id, a.justificacao, a.data_hora, a.foto_url,
             ts.id as tarefa_servico_id, ts.descricao as tarefa_descricao
      FROM anomalia a
      JOIN tarefa_servico ts ON a.tarefa_servico_id = ts.id
      WHERE ts.servico_id = $1
    `;
    const anomParams = [servicoId];
    if (req.user.perfil === "funcionario") {
      anomaliasQuery += ` AND ts.funcionario_id = $2`;
      anomParams.push(req.user.id);
    }
    anomaliasQuery += ` ORDER BY a.data_hora DESC`;
    const anomalias = await db.query(anomaliasQuery, anomParams);

    const datasReais = await db.query(
      `SELECT MIN(data_hora_inicio_real) as inicio_real, MAX(data_hora_fim_real) as fim_real
       FROM tarefa_servico
       WHERE servico_id = $1`,
      [servicoId],
    );
    const data_inicio_real = datasReais.rows[0].inicio_real || null;
    const data_fim_real = datasReais.rows[0].fim_real || null;

    res.json({
      servico: { ...servico, data_inicio_real, data_fim_real },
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

// GET /api/servicos
// Lista serviços com filtros (estado, datas, cliente) – usado nos relatórios e gestão de serviços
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
    SELECT s.id, s.pedido_id, s.data_inicio_prevista, s.data_fim_prevista, s.estado,
           p.cliente_id,
           c.nome as cliente_nome,
           sub.data_inicio_real,
           sub.data_fim_real
    FROM servico s
    JOIN pedido p ON s.pedido_id = p.id
    JOIN cliente c ON p.cliente_id = c.id
    LEFT JOIN (
      SELECT servico_id,
             MIN(data_hora_inicio_real) as data_inicio_real,
             MAX(data_hora_fim_real) as data_fim_real
      FROM tarefa_servico
      GROUP BY servico_id
    ) sub ON s.id = sub.servico_id
    WHERE 1=1
  `;
  const params = [];
  let idx = 1;

  if (estado) {
    query += ` AND s.estado = $${idx++}`;
    params.push(estado);
  }
  if (dataInicioPrevista) {
    query += ` AND s.data_inicio_prevista >= $${idx++}`;
    params.push(dataInicioPrevista);
  }
  if (dataFimPrevista) {
    query += ` AND s.data_fim_prevista <= $${idx++}`;
    params.push(dataFimPrevista);
  }
  if (clienteId) {
    query += ` AND p.cliente_id = $${idx++}`;
    params.push(clienteId);
  }
  if (dataInicioReal) {
    query += ` AND sub.data_fim_real::DATE >= $${idx++}`;
    params.push(dataInicioReal);
  }
  if (dataFimReal) {
    query += ` AND sub.data_fim_real::DATE <= $${idx++}`;
    params.push(dataFimReal);
  }

  query += ` ORDER BY sub.data_fim_real DESC NULLS LAST, s.id DESC`;

  try {
    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar serviços" });
  }
});

// PUT /api/servicos/:id/concluir
// Administrador conclui manualmente um serviço (apenas se todas as tarefas estiverem terminadas)
router.put("/:id/concluir", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res
      .status(403)
      .json({ erro: "Apenas administradores podem concluir serviços" });
  }
  const servicoId = parseInt(req.params.id);
  if (isNaN(servicoId)) return res.status(400).json({ erro: "ID inválido" });

  try {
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

    const tarefasPendentes = await db.query(
      `SELECT COUNT(*) FROM tarefa_servico
       WHERE servico_id = $1 AND data_hora_fim IS NULL`,
      [servicoId],
    );
    if (parseInt(tarefasPendentes.rows[0].count) > 0) {
      return res
        .status(400)
        .json({ erro: "Existem tarefas ainda não concluídas" });
    }

    const client = await db.connect();
    try {
      await client.query("BEGIN");

      const result = await client.query(
        `UPDATE servico SET estado = 'concluído' WHERE id = $1 RETURNING *`,
        [servicoId],
      );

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

// GET /api/servicos/pedido/:pedidoId
// Obtém serviço com tarefas, fotos e anomalias (cliente consulta o seu serviço, admin vê todos)
router.get("/pedido/:pedidoId", authenticateToken, async (req, res) => {
  const pedidoId = parseInt(req.params.pedidoId);
  if (isNaN(pedidoId)) return res.status(400).json({ erro: "ID inválido" });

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
    const servicoRes = await db.query(
      `SELECT s.id, s.pedido_id, s.data_inicio_prevista, s.data_fim_prevista, s.estado
       FROM servico s WHERE s.pedido_id = $1`,
      [pedidoId],
    );
    if (servicoRes.rows.length === 0) {
      return res
        .status(404)
        .json({ erro: "Serviço não encontrado para este pedido" });
    }
    const servico = servicoRes.rows[0];

    const tarefasRes = await db.query(
      `SELECT
        ts.id,
        ts.descricao,
        ts.horas_previstas,
        ts.data_hora_inicio_real,
        ts.data_hora_fim_real,
        ts.foto_antes_url,
        ts.foto_depois_url,
        COALESCE(
          (SELECT json_agg(
             json_build_object(
               'justificacao', a.justificacao,
               'data_hora', a.data_hora,
               'foto_url', a.foto_url
             )
           )
           FROM anomalia a
           WHERE a.tarefa_servico_id = ts.id
          ), '[]'::json
        ) AS anomalias
      FROM tarefa_servico ts
      WHERE ts.servico_id = $1
      ORDER BY ts.id`,
      [servico.id],
    );

    const tarefas = tarefasRes.rows.map((row) => ({
      id: row.id,
      descricao: row.descricao,
      horas_previstas: parseFloat(row.horas_previstas),
      data_hora_inicio: row.data_hora_inicio_real,
      data_hora_fim: row.data_hora_fim_real,
      fotos: [
        row.foto_antes_url
          ? {
              tipo: "antes",
              url: row.foto_antes_url,
              data_hora: row.data_hora_inicio_real,
            }
          : null,
        row.foto_depois_url
          ? {
              tipo: "depois",
              url: row.foto_depois_url,
              data_hora: row.data_hora_fim_real,
            }
          : null,
      ].filter((f) => f !== null),
      anomalias: row.anomalias, // array de objetos (pode ser vazio)
    }));

    let data_inicio_real = null,
      data_fim_real = null;
    if (tarefas.length > 0) {
      const tarefasComReais = tarefas.filter(
        (t) => t.data_hora_inicio && t.data_hora_fim,
      );
      if (tarefasComReais.length > 0) {
        data_inicio_real = tarefasComReais.reduce(
          (min, t) =>
            min === null || t.data_hora_inicio < min ? t.data_hora_inicio : min,
          null,
        );
        data_fim_real = tarefasComReais.reduce(
          (max, t) =>
            max === null || t.data_hora_fim > max ? t.data_hora_fim : max,
          null,
        );
      }
    }

    res.json({
      ...servico,
      data_inicio_real,
      data_fim_real,
      tarefas,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter serviço com tarefas" });
  }
});

// GET /api/servicos/:servicoId/tarefas
// Lista as tarefas de um serviço com dados de execução (apenas administrador)
router.get("/:servicoId/tarefas", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "administrador") {
    return res.status(403).json({ erro: "Apenas administradores" });
  }
  const servicoId = parseInt(req.params.servicoId);
  if (isNaN(servicoId)) return res.status(400).json({ erro: "ID inválido" });

  try {
    const result = await db.query(
      `SELECT id, descricao, horas_previstas,
              data_hora_inicio, data_hora_fim,
              foto_antes_url, foto_depois_url,
              funcionario_id, equipamento_id
       FROM tarefa_servico
       WHERE servico_id = $1
       ORDER BY id`,
      [servicoId],
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar tarefas do serviço" });
  }
});

// GET /api/servicos/funcionario/proximo-simples
// Retorna resumo do próximo serviço (id, nome, data, cliente, estado) – usado no dashboard do funcionário
router.get(
  "/funcionario/proximo-simples",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }

    try {
      const getNomeServico = async (pedidoId) => {
        const result = await db.query(
          `SELECT sp.nome
         FROM pedido_servico ps
         JOIN servico_parametrizado sp ON ps.servico_parametrizado_id = sp.id
         WHERE ps.pedido_id = $1
         LIMIT 1`,
          [pedidoId],
        );
        return result.rows[0]?.nome || "Serviço";
      };

      let result = await db.query(
        `SELECT s.id, s.data_inicio_prevista, s.estado, s.pedido_id,
              c.nome as cliente_nome
       FROM servico s
       JOIN pedido p ON s.pedido_id = p.id
       JOIN cliente c ON p.cliente_id = c.id
       JOIN tarefa_servico ts ON s.id = ts.servico_id
       WHERE ts.funcionario_id = $1
         AND s.estado = 'em execução'
         AND ts.data_hora_fim_real IS NULL
       LIMIT 1`,
        [req.user.id],
      );

      if (result.rows.length === 0) {
        result = await db.query(
          `SELECT s.id, s.data_inicio_prevista, s.estado, s.pedido_id,
                c.nome as cliente_nome
         FROM servico s
         JOIN pedido p ON s.pedido_id = p.id
         JOIN cliente c ON p.cliente_id = c.id
         JOIN tarefa_servico ts ON s.id = ts.servico_id
         WHERE ts.funcionario_id = $1
           AND s.estado = 'agendado'
           AND ts.data_hora_fim_real IS NULL
         ORDER BY s.data_inicio_prevista ASC
         LIMIT 1`,
          [req.user.id],
        );
      }

      if (result.rows.length === 0) {
        return res.json(null);
      }

      const row = result.rows[0];
      const servicoNome = await getNomeServico(row.pedido_id);

      res.json({
        id: row.id,
        nome: servicoNome,
        data: row.data_inicio_prevista,
        cliente: row.cliente_nome,
        estado: row.estado,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao buscar próximo serviço" });
    }
  },
);

// GET /api/servicos/funcionario/proximo-completo
// Retorna detalhes completos do próximo serviço (tarefas, equipamentos, consumíveis) – usado na página de execução
router.get(
  "/funcionario/proximo-completo",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }

    try {
      let servicoRow = await db.query(
        `SELECT DISTINCT s.id, s.data_inicio_prevista, s.estado,
              p.localizacao, p.observacoes,
              c.id as cliente_id, c.nome as cliente_nome,
              c.email as cliente_email, c.telefone as cliente_telefone
       FROM servico s
       JOIN pedido p ON s.pedido_id = p.id
       JOIN cliente c ON p.cliente_id = c.id
       JOIN tarefa_servico ts ON s.id = ts.servico_id
       WHERE ts.funcionario_id = $1
         AND s.estado = 'em execução'
         AND ts.data_hora_fim_real IS NULL
       LIMIT 1`,
        [req.user.id],
      );

      if (servicoRow.rows.length === 0) {
        servicoRow = await db.query(
          `SELECT DISTINCT s.id, s.data_inicio_prevista, s.estado,
                p.localizacao, p.observacoes,
                c.id as cliente_id, c.nome as cliente_nome,
                c.email as cliente_email, c.telefone as cliente_telefone
         FROM servico s
         JOIN pedido p ON s.pedido_id = p.id
         JOIN cliente c ON p.cliente_id = c.id
         JOIN tarefa_servico ts ON s.id = ts.servico_id
         WHERE ts.funcionario_id = $1
           AND s.estado = 'agendado'
           AND ts.data_hora_fim_real IS NULL
         ORDER BY s.data_inicio_prevista ASC
         LIMIT 1`,
          [req.user.id],
        );
      }

      if (servicoRow.rows.length === 0) {
        return res.json(null);
      }

      const servico = servicoRow.rows[0];
      const servicoId = servico.id;

      const tarefasRes = await db.query(
        `SELECT id, descricao, horas_previstas,
              funcionario_id, equipamento_id,
              data_hora_inicio_prevista as data_hora_inicio,
              data_hora_fim_prevista as data_hora_fim,
              foto_antes_url, foto_depois_url
       FROM tarefa_servico
       WHERE servico_id = $1 AND funcionario_id = $2
       ORDER BY data_hora_inicio_prevista`,
        [servicoId, req.user.id],
      );

      const equipamentosRes = await db.query(
        `SELECT DISTINCT e.id, e.nome
       FROM tarefa_servico ts
       JOIN equipamento e ON ts.equipamento_id = e.id
       WHERE ts.servico_id = $1 AND ts.funcionario_id = $2 AND ts.equipamento_id IS NOT NULL`,
        [servicoId, req.user.id],
      );

      const consumiveisRes = await db.query(
        `SELECT DISTINCT c.id, c.nome, c.unidade, tc.quantidade_prevista
       FROM tarefa_consumivel tc
       JOIN tarefa_servico ts ON tc.tarefa_servico_id = ts.id
       JOIN consumivel c ON tc.consumivel_id = c.id
       WHERE ts.servico_id = $1 AND ts.funcionario_id = $2`,
        [servicoId, req.user.id],
      );

      const response = {
        id: servico.id,
        data_inicio_prevista: servico.data_inicio_prevista,
        estado: servico.estado,
        localizacao: servico.localizacao,
        observacoes: servico.observacoes, // Adicionado
        cliente_id: servico.cliente_id,
        cliente_nome: servico.cliente_nome,
        cliente_email: servico.cliente_email,
        cliente_telefone: servico.cliente_telefone,
        tarefas: tarefasRes.rows,
        equipamentos: equipamentosRes.rows,
        consumiveis: consumiveisRes.rows,
      };

      res.json(response);
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao buscar próximo serviço" });
    }
  },
);

// GET /api/servicos/funcionario/agendados
// Retorna o total de serviços agendados para o funcionário (usado no dashboard)
router.get("/funcionario/agendados", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  try {
    const result = await db.query(
      `SELECT COUNT(DISTINCT s.id) as total
       FROM servico s
       JOIN tarefa_servico ts ON s.id = ts.servico_id
       WHERE ts.funcionario_id = $1
         AND s.estado = 'agendado'`,
      [req.user.id],
    );

    const total = result.rows[0]?.total
      ? parseInt(result.rows[0].total, 10)
      : 0;
    res.json({ total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar total de serviços" });
  }
});

module.exports = router;
