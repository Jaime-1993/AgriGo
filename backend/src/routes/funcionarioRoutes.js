const express = require("express");
const router = express.Router();
const db = require("../config/db");
const authenticateToken = require("../middlewares/authMiddleware");

const { uploadToCloudinary } = require("../services/cloudinaryService");

// Helper: verificar se o funcionário está alocado ao serviço na data atual
async function isFuncionarioAlocado(funcionarioId, servicoId) {
  const hoje = new Date().toISOString().slice(0, 10);
  const res = await db.query(
    `SELECT 1 FROM servico_funcionario
     WHERE funcionario_id = $1 AND servico_id = $2
       AND data_inicio <= $3
       AND (data_fim IS NULL OR data_fim >= $3)`,
    [funcionarioId, servicoId, hoje],
  );
  return res.rows.length > 0;
}

// Helper: verificar se o registo diário pertence ao funcionário autenticado
async function isRegistoDiarioDoFuncionario(registoId, funcionarioId) {
  const res = await db.query(
    "SELECT id FROM registo_diario WHERE id = $1 AND funcionario_id = $2",
    [registoId, funcionarioId],
  );
  return res.rows.length > 0;
}

// 3.2.8.1. POST /api/registo-diario - iniciar jornada
router.post("/registo-diario", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res
      .status(403)
      .json({ erro: "Apenas funcionários podem iniciar jornada" });
  }
  const { servico_id } = req.body;
  if (!servico_id) {
    return res.status(400).json({ erro: "servico_id é obrigatório" });
  }

  try {
    const alocado = await isFuncionarioAlocado(req.user.id, servico_id);
    if (!alocado) {
      return res.status(403).json({
        erro: "Funcionário não está alocado a este serviço na data atual",
      });
    }

    const hoje = new Date().toISOString().slice(0, 10);
    const existente = await db.query(
      "SELECT id FROM registo_diario WHERE funcionario_id = $1 AND data = $2",
      [req.user.id, hoje],
    );
    if (existente.rows.length > 0) {
      return res
        .status(400)
        .json({ erro: "Já existe um registo de jornada para hoje" });
    }

    const now = new Date();
    const horaInicio = now.toTimeString().slice(0, 8);
    // CORREÇÃO: hora_fim = hora_inicio (provisório)
    const result = await db.query(
      `INSERT INTO registo_diario (funcionario_id, data, hora_inicio, hora_fim)
       VALUES ($1, $2, $3, $3)
       RETURNING *`,
      [req.user.id, hoje, horaInicio],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao iniciar jornada" });
  }
});

// 3.2.8.2. POST /api/registo-diario/:id/pausas
router.post(
  "/registo-diario/:id/pausas",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }
    const registoId = parseInt(req.params.id);
    if (isNaN(registoId)) return res.status(400).json({ erro: "ID inválido" });

    const { tipo } = req.body;
    if (!tipo) {
      return res.status(400).json({ erro: "tipo é obrigatório" });
    }
    if (!["almoço", "lanche", "descanso"].includes(tipo)) {
      return res.status(400).json({ erro: "tipo inválido" });
    }

    try {
      const pertence = await isRegistoDiarioDoFuncionario(
        registoId,
        req.user.id,
      );
      if (!pertence) {
        return res
          .status(403)
          .json({ erro: "Este registo diário não pertence ao funcionário" });
      }

      const agora = new Date();
      const horaAtual = agora.toTimeString().slice(0, 8);

      const result = await db.query(
        `INSERT INTO pausa (registo_diario_id, hora_inicio_pausa, hora_fim_pausa, tipo)
         VALUES ($1, $2, $2, $3)
         RETURNING *`,
        [registoId, horaAtual, tipo],
      );

      res.status(201).json(result.rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao registar pausa" });
    }
  },
);

// 3.2.8.3. POST /api/registo-diario/:id/tarefas - iniciar tarefa
router.post(
  "/registo-diario/:id/tarefas",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }
    const registoId = parseInt(req.params.id);
    if (isNaN(registoId)) return res.status(400).json({ erro: "ID inválido" });

    const { tarefa_servico_id, foto_antes_base64 } = req.body;
    if (!tarefa_servico_id) {
      return res.status(400).json({ erro: "tarefa_servico_id é obrigatório" });
    }

    try {
      const pertence = await isRegistoDiarioDoFuncionario(
        registoId,
        req.user.id,
      );
      if (!pertence) {
        return res
          .status(403)
          .json({ erro: "Registo diário não pertence ao funcionário" });
      }

      // Verificar alocação da tarefa
      const checkTarefa = await db.query(
        `SELECT ts.id FROM tarefa_servico ts
         JOIN servico s ON ts.servico_id = s.id
         JOIN servico_funcionario sf ON s.id = sf.servico_id
         WHERE ts.id = $1 AND sf.funcionario_id = $2
           AND sf.data_inicio <= CURRENT_DATE
           AND (sf.data_fim IS NULL OR sf.data_fim >= CURRENT_DATE)`,
        [tarefa_servico_id, req.user.id],
      );
      if (checkTarefa.rows.length === 0) {
        return res.status(403).json({
          erro: "Tarefa não pertence a serviço alocado ao funcionário",
        });
      }

      // Hora actual do servidor
      const now = new Date();
      const horaInicio = now.toTimeString().slice(0, 8);
      const fotoAntesUrl = foto_antes_base64
        ? `https://fakeimg.pl/400x300?text=antes_${Date.now()}`
        : null;

      const result = await db.query(
        `INSERT INTO registo_tarefa (registo_diario_id, tarefa_servico_id, hora_inicio, hora_fim, foto_antes_url, foto_depois_url)
         VALUES ($1, $2, $3, $3, $4, NULL)
         RETURNING *`,
        [registoId, tarefa_servico_id, horaInicio, fotoAntesUrl],
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao iniciar tarefa" });
    }
  },
);

// 3.2.8.4. PUT /api/registo-tarefa/:id/terminar - terminar tarefa e actualizar horas_efectivas
router.put(
  "/registo-tarefa/:id/terminar",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }
    const registoTarefaId = parseInt(req.params.id);
    if (isNaN(registoTarefaId))
      return res.status(400).json({ erro: "ID inválido" });

    const { hora_fim, foto_depois_base64 } = req.body;

    const client = await db.connect();

    try {
      // Verificar se a tarefa pertence ao funcionário e obter os dados
      const check = await client.query(
        `SELECT rt.id, rt.tarefa_servico_id, rt.hora_inicio, ts.servico_id
         FROM registo_tarefa rt
         JOIN tarefa_servico ts ON rt.tarefa_servico_id = ts.id
         JOIN registo_diario rd ON rt.registo_diario_id = rd.id
         WHERE rt.id = $1 AND rd.funcionario_id = $2`,
        [registoTarefaId, req.user.id],
      );

      if (check.rows.length === 0) {
        await client.query("ROLLBACK");
        return res
          .status(403)
          .json({ erro: "Tarefa não pertence ao funcionário" });
      }

      const tarefaServicoId = check.rows[0].tarefa_servico_id;
      const horaInicio = check.rows[0].hora_inicio;
      const servicoId = check.rows[0].servico_id;

      // Usar hora_fim do body ou a atual
      const agora = new Date();
      const horaFim = hora_fim || agora.toTimeString().slice(0, 8);

      // Upload da foto depois para Cloudinary (se existir)
      let fotoDepoisUrl = null;
      if (foto_depois_base64) {
        try {
          const {
            uploadToCloudinary,
          } = require("../services/cloudinaryService");
          fotoDepoisUrl = await uploadToCloudinary(foto_depois_base64);
          // console.log("URL da foto depois:", fotoDepoisUrl);
        } catch (err) {
          console.error("Erro no upload da foto depois:", err);
        }
      }

      // Calcular duração da tarefa em horas
      const duracao =
        (new Date(`1970-01-01T${horaFim}Z`) -
          new Date(`1970-01-01T${horaInicio}Z`)) /
        (1000 * 3600);

      if (duracao < 0) {
        await client.query("ROLLBACK");
        return res
          .status(400)
          .json({ erro: "Hora de fim anterior à hora de início" });
      }

      await client.query("BEGIN");

      // Actualizar registo_tarefa
      const result = await client.query(
        `UPDATE registo_tarefa
         SET hora_fim = $1, foto_depois_url = $2
         WHERE id = $3
         RETURNING *`,
        [horaFim, fotoDepoisUrl, registoTarefaId],
      );

      // Actualizar horas_efectivas na tarefa_servico (acumulando)
      await client.query(
        `UPDATE tarefa_servico
         SET horas_efectivas = COALESCE(horas_efectivas, 0) + $1
         WHERE id = $2`,
        [duracao, tarefaServicoId],
      );

      // Verificar se todas as tarefas do serviço estão concluídas
      const tarefasRes = await client.query(
        `SELECT COUNT(*) as total,
                COUNT(horas_efectivas) as concluidas
         FROM tarefa_servico
         WHERE servico_id = $1`,
        [servicoId],
      );

      const totalTarefas = parseInt(tarefasRes.rows[0].total);
      const tarefasConcluidas = parseInt(tarefasRes.rows[0].concluidas);
      const todasConcluidas = totalTarefas === tarefasConcluidas;

      if (todasConcluidas) {
        // Atualizar serviço para concluído
        await client.query(
          `UPDATE servico 
           SET estado = 'concluído', data_fim_real = CURRENT_DATE 
           WHERE id = $1`,
          [servicoId],
        );

        // Atualizar pedido para concluído
        await client.query(
          `UPDATE pedido 
           SET estado = 'concluído' 
           WHERE id = (SELECT pedido_id FROM servico WHERE id = $1)`,
          [servicoId],
        );

        // console.log(`Serviço ${servicoId} concluído com sucesso`);
      }

      await client.query("COMMIT");

      res.json({
        ...result.rows[0],
        todas_tarefas_concluidas: todasConcluidas,
        duracao_horas: duracao,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(err);
      res
        .status(500)
        .json({ erro: "Erro ao terminar tarefa e actualizar horas" });
    } finally {
      client.release();
    }
  },
);

// 3.2.8.5. PUT /api/registo-diario/:id/terminar - terminar jornada
router.put(
  "/registo-diario/:id/terminar",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }
    const registoId = parseInt(req.params.id);
    if (isNaN(registoId)) return res.status(400).json({ erro: "ID inválido" });

    try {
      const pertence = await isRegistoDiarioDoFuncionario(
        registoId,
        req.user.id,
      );
      if (!pertence) {
        return res
          .status(403)
          .json({ erro: "Registo diário não pertence ao funcionário" });
      }

      // Obter a hora real de início (mínimo hora_inicio das tarefas)
      const inicioRealRes = await db.query(
        `SELECT MIN(hora_inicio) as inicio FROM registo_tarefa WHERE registo_diario_id = $1 AND hora_inicio IS NOT NULL`,
        [registoId],
      );
      // Obter a hora real de fim (máximo hora_fim das tarefas)
      const fimRealRes = await db.query(
        `SELECT MAX(hora_fim) as fim FROM registo_tarefa WHERE registo_diario_id = $1 AND hora_fim IS NOT NULL`,
        [registoId],
      );
      const horaInicioReal = inicioRealRes.rows[0]?.inicio;
      const horaFimReal = fimRealRes.rows[0]?.fim;

      if (!horaInicioReal || !horaFimReal) {
        return res.status(400).json({
          erro: "Não foi possível determinar o início/fim da jornada (sem tarefas)",
        });
      }

      // Obter a data do registo diário
      const dataRegistoRes = await db.query(
        "SELECT data FROM registo_diario WHERE id = $1",
        [registoId],
      );
      const dataRegisto = dataRegistoRes.rows[0].data;

      // Obter o(s) serviço(s) associado(s) a este registo diário
      const servicosRes = await db.query(
        `SELECT DISTINCT ts.servico_id
         FROM registo_tarefa rt
         JOIN tarefa_servico ts ON rt.tarefa_servico_id = ts.id
         WHERE rt.registo_diario_id = $1`,
        [registoId],
      );

      await db.query("BEGIN");

      // Atualizar o registo diário com as horas reais
      await db.query(
        "UPDATE registo_diario SET hora_inicio = $1, hora_fim = $2 WHERE id = $3",
        [horaInicioReal, horaFimReal, registoId],
      );

      // Para cada serviço, actualizar data_inicio_real e data_fim_real
      for (const row of servicosRes.rows) {
        const servicoId = row.servico_id;

        // data_inicio_real: a data mais antiga entre as tarefas do serviço
        await db.query(
          `UPDATE servico
           SET data_inicio_real = COALESCE(data_inicio_real, $1)
           WHERE id = $2 AND (data_inicio_real IS NULL OR data_inicio_real > $1)`,
          [dataRegisto, servicoId],
        );

        // data_fim_real: a data mais recente entre as tarefas do serviço
        await db.query(
          `UPDATE servico
           SET data_fim_real = $1
           WHERE id = $2 AND (data_fim_real IS NULL OR data_fim_real < $1)`,
          [dataRegisto, servicoId],
        );
      }

      // Calcular horas trabalhadas
      const tarefasRes = await db.query(
        `SELECT EXTRACT(EPOCH FROM (hora_fim - hora_inicio)) / 3600 as horas
         FROM registo_tarefa
         WHERE registo_diario_id = $1 AND hora_fim IS NOT NULL`,
        [registoId],
      );
      let totalTarefas = 0;
      for (let row of tarefasRes.rows) totalTarefas += parseFloat(row.horas);

      const pausasRes = await db.query(
        `SELECT EXTRACT(EPOCH FROM (hora_fim_pausa - hora_inicio_pausa)) / 3600 as horas
         FROM pausa
         WHERE registo_diario_id = $1`,
        [registoId],
      );
      let totalPausas = 0;
      for (let row of pausasRes.rows) totalPausas += parseFloat(row.horas);

      const horasTrabalhadas = totalTarefas - totalPausas;

      await db.query("COMMIT");

      res.json({
        mensagem: "Jornada terminada",
        registo_diario_id: registoId,
        hora_inicio: horaInicioReal,
        hora_fim: horaFimReal,
        horas_trabalhadas: horasTrabalhadas.toFixed(2),
      });
    } catch (err) {
      await db.query("ROLLBACK");
      console.error(err);
      res.status(500).json({ erro: "Erro ao terminar jornada" });
    }
  },
);

// 3.2.8.6. POST /api/registo-tarefa/:id/consumo - registar consumo de consumível na tarefa
router.post(
  "/registo-tarefa/:id/consumo",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }
    const registoTarefaId = parseInt(req.params.id);
    if (isNaN(registoTarefaId)) {
      return res.status(400).json({ erro: "ID inválido" });
    }

    const { consumivelId, quantidadeUsada } = req.body;
    if (!consumivelId || !quantidadeUsada) {
      return res
        .status(400)
        .json({ erro: "consumivelId e quantidadeUsada são obrigatórios" });
    }

    const client = await db.connect();
    try {
      // Verificar se a tarefa pertence ao funcionário e obter o servico_id
      const tarefaRes = await client.query(
        `SELECT rt.id, rt.tarefa_servico_id, ts.servico_id
         FROM registo_tarefa rt
         JOIN tarefa_servico ts ON rt.tarefa_servico_id = ts.id
         JOIN registo_diario rd ON rt.registo_diario_id = rd.id
         WHERE rt.id = $1 AND rd.funcionario_id = $2`,
        [registoTarefaId, req.user.id],
      );
      if (tarefaRes.rows.length === 0) {
        return res
          .status(403)
          .json({ erro: "Tarefa não pertence ao funcionário" });
      }
      const servicoId = tarefaRes.rows[0].servico_id;

      // Obter o custo unitário e stock atual do consumível
      const consumivelRes = await client.query(
        "SELECT custo_unitario, quantidade_stock, nome, unidade FROM consumivel WHERE id = $1",
        [consumivelId],
      );
      if (consumivelRes.rows.length === 0) {
        return res.status(404).json({ erro: "Consumível não encontrado" });
      }
      const custoUnitario = parseFloat(consumivelRes.rows[0].custo_unitario);
      const stockAtual = parseFloat(consumivelRes.rows[0].quantidade_stock);
      const nomeConsumivel = consumivelRes.rows[0].nome;
      const unidade = consumivelRes.rows[0].unidade;

      // Validar stock suficiente
      if (quantidadeUsada > stockAtual) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          erro: `Stock insuficiente para "${nomeConsumivel}". Disponível: ${stockAtual} ${unidade}, Necessário: ${quantidadeUsada}`,
        });
      }

      await client.query("BEGIN");

      // Inserir consumo em servico_consumivel
      const insertConsumo = await client.query(
        `INSERT INTO servico_consumivel (servico_id, consumivel_id, quantidade_usada, custo_unitario, funcionario_id, data_hora)
         VALUES ($1, $2, $3, $4, $5, NOW())
         RETURNING *`,
        [servicoId, consumivelId, quantidadeUsada, custoUnitario, req.user.id],
      );

      // Inserir movimento de stock (saída)
      await client.query(
        `INSERT INTO movimento_stock (consumivel_id, tipo, quantidade, custo_unitario, servico_id, observacao)
         VALUES ($1, 'saída', $2, $3, $4, $5)`,
        [
          consumivelId,
          quantidadeUsada,
          custoUnitario,
          servicoId,
          `Consumo na tarefa ${registoTarefaId}`,
        ],
      );

      // Atualizar stock do consumível
      await client.query(
        `UPDATE consumivel SET quantidade_stock = quantidade_stock - $1 WHERE id = $2`,
        [quantidadeUsada, consumivelId],
      );

      await client.query("COMMIT");
      res.status(201).json({
        message: "Consumo registado com sucesso",
        consumivel: nomeConsumivel,
        quantidade: quantidadeUsada,
        unidade: unidade,
        stock_restante: stockAtual - quantidadeUsada,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(err);
      res
        .status(500)
        .json({ erro: "Erro ao registar consumo e atualizar stock" });
    } finally {
      client.release();
    }
  },
);

// POST /api/registo-diario/tarefas - iniciar tarefa
router.post("/registo-diario/tarefas", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const {
    registo_diario_id,
    tarefa_servico_id,
    hora_inicio,
    foto_antes_base64,
  } = req.body;

  if (!registo_diario_id || !tarefa_servico_id || !hora_inicio) {
    return res.status(400).json({ erro: "Dados incompletos" });
  }

  try {
    // Verificar se o registo diário pertence ao funcionário
    const check = await db.query(
      "SELECT id FROM registo_diario WHERE id = $1 AND funcionario_id = $2",
      [registo_diario_id, req.user.id],
    );
    if (check.rows.length === 0) {
      return res
        .status(403)
        .json({ erro: "Registo diário não pertence ao funcionário" });
    }

    // TODO: Fase 10 - upload da foto para Cloudinary
    const fotoUrl = null; // placeholder

    const result = await db.query(
      `INSERT INTO registo_tarefa (registo_diario_id, tarefa_servico_id, hora_inicio, foto_antes_url)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [registo_diario_id, tarefa_servico_id, hora_inicio, fotoUrl],
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao iniciar tarefa" });
  }
});

// GET /api/registo-diario/hoje - obter registo diário de hoje
router.get("/registo-diario/hoje", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const hoje = new Date().toISOString().slice(0, 10);

  try {
    let result = await db.query(
      `SELECT id FROM registo_diario 
       WHERE funcionario_id = $1 AND data = $2`,
      [req.user.id, hoje],
    );

    if (result.rows.length === 0) {
      // Criar registo diário
      const horaAtual = new Date().toTimeString().slice(0, 8);
      result = await db.query(
        `INSERT INTO registo_diario (funcionario_id, data, hora_inicio, hora_fim)
         VALUES ($1, $2, $3, $3) RETURNING id`,
        [req.user.id, hoje, horaAtual],
      );
    }

    res.json({ id: result.rows[0].id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter registo diário" });
  }
});

// POST /api/registo-tarefa/iniciar - iniciar tarefa
router.post("/registo-tarefa/iniciar", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const {
    registo_diario_id,
    tarefa_servico_id,
    hora_inicio,
    foto_antes_base64,
  } = req.body;

  if (!registo_diario_id || !tarefa_servico_id || !hora_inicio) {
    return res.status(400).json({ erro: "Dados incompletos" });
  }

  try {
    // Verificar se o registo diário pertence ao funcionário
    const check = await db.query(
      "SELECT id FROM registo_diario WHERE id = $1 AND funcionario_id = $2",
      [registo_diario_id, req.user.id],
    );
    if (check.rows.length === 0) {
      return res
        .status(403)
        .json({ erro: "Registo diário não pertence ao funcionário" });
    }

    let fotoUrl = null;
    if (foto_antes_base64) {
      try {
        const { uploadToCloudinary } = require("../services/cloudinaryService");
        fotoUrl = await uploadToCloudinary(foto_antes_base64);
        // console.log("URL da foto antes:", fotoUrl);
      } catch (err) {
        console.error("Erro no upload da foto:", err);
      }
    }

    // Inserir registo_tarefa
    const result = await db.query(
      `INSERT INTO registo_tarefa (registo_diario_id, tarefa_servico_id, hora_inicio, hora_fim, foto_antes_url)
       VALUES ($1, $2, $3, $3, $4) RETURNING id`,
      [registo_diario_id, tarefa_servico_id, hora_inicio, fotoUrl],
    );

    // Atualizar serviço
    await db.query(
      `UPDATE servico 
       SET estado = 'em execução', 
           data_inicio_real = COALESCE(data_inicio_real, CURRENT_DATE)
       WHERE id = (SELECT servico_id FROM tarefa_servico WHERE id = $1)
       AND estado != 'em execução'`,
      [tarefa_servico_id],
    );

    // Atualizar pedido
    await db.query(
      `UPDATE pedido 
       SET estado = 'em execução'
       WHERE id = (SELECT pedido_id FROM servico WHERE id = (SELECT servico_id FROM tarefa_servico WHERE id = $1))
       AND estado != 'em execução'`,
      [tarefa_servico_id],
    );

    res.status(201).json({
      message: "Tarefa iniciada com sucesso",
      registo_tarefa_id: result.rows[0].id,
      foto_url: fotoUrl,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao iniciar tarefa" });
  }
});

// PUT /api/registo-tarefa/:id/terminar - terminar tarefa
router.put(
  "/registo-tarefa/:id/terminar",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }

    const registoTarefaId = parseInt(req.params.id);
    const { hora_fim, foto_depois_base64 } = req.body;

    if (!hora_fim) {
      return res.status(400).json({ erro: "hora_fim é obrigatória" });
    }

    try {
      // Verificar se o registo pertence ao funcionário
      const check = await db.query(
        `SELECT rt.id, rt.tarefa_servico_id, rt.hora_inicio
       FROM registo_tarefa rt
       JOIN registo_diario rd ON rt.registo_diario_id = rd.id
       WHERE rt.id = $1 AND rd.funcionario_id = $2`,
        [registoTarefaId, req.user.id],
      );

      if (check.rows.length === 0) {
        return res
          .status(403)
          .json({ erro: "Tarefa não pertence ao funcionário" });
      }

      const tarefaServicoId = check.rows[0].tarefa_servico_id;
      const horaInicio = check.rows[0].hora_inicio;

      // Calcular duração
      const duracao =
        (new Date(`1970-01-01T${hora_fim}Z`) -
          new Date(`1970-01-01T${horaInicio}Z`)) /
        (1000 * 3600);

      if (duracao <= 0) {
        return res
          .status(400)
          .json({ erro: "Hora fim deve ser superior à hora início" });
      }

      // TODO: Fase 10 - upload da foto para Cloudinary
      const fotoUrl = null;

      await db.query("BEGIN");

      // Atualizar registo_tarefa
      await db.query(
        `UPDATE registo_tarefa
       SET hora_fim = $1, foto_depois_url = $2
       WHERE id = $3`,
        [hora_fim, fotoUrl, registoTarefaId],
      );

      // Atualizar horas_efectivas na tarefa_servico
      await db.query(
        `UPDATE tarefa_servico
       SET horas_efectivas = COALESCE(horas_efectivas, 0) + $1
       WHERE id = $2`,
        [duracao, tarefaServicoId],
      );

      await db.query("COMMIT");

      res.json({ mensagem: "Tarefa concluída com sucesso" });
    } catch (err) {
      await db.query("ROLLBACK");
      console.error(err);
      res.status(500).json({ erro: "Erro ao terminar tarefa" });
    }
  },
);

// GET /api/consumiveis - listar consumíveis para funcionários
router.get("/consumiveis", authenticateToken, async (req, res) => {
  if (
    req.user.perfil !== "funcionario" &&
    req.user.perfil !== "administrador"
  ) {
    return res.status(403).json({ erro: "Sem permissão" });
  }

  try {
    const result = await db.query(
      "SELECT id, nome, unidade, quantidade_stock, custo_unitario FROM consumivel ORDER BY nome",
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao listar consumíveis" });
  }
});

// GET /api/estado-tarefas - obter estado das tarefas do serviço atual
router.get("/estado-tarefas", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const { servicoId } = req.query;

  if (!servicoId) {
    return res.status(400).json({ erro: "servicoId é obrigatório" });
  }

  try {
    // Verificar se o funcionário está alocado ao serviço
    const alocado = await db.query(
      `SELECT 1 FROM servico_funcionario 
       WHERE servico_id = $1 AND funcionario_id = $2`,
      [servicoId, req.user.id],
    );

    if (alocado.rows.length === 0) {
      return res.status(403).json({ erro: "Não tem acesso a este serviço" });
    }

    // Buscar tarefa ativa (iniciada mas não terminada)
    const tarefaAtivaRes = await db.query(
      `SELECT rt.tarefa_servico_id
       FROM registo_tarefa rt
       JOIN tarefa_servico ts ON rt.tarefa_servico_id = ts.id
       WHERE ts.servico_id = $1
         AND rt.hora_fim = rt.hora_inicio
       LIMIT 1`,
      [servicoId],
    );

    const tarefaAtivaId = tarefaAtivaRes.rows[0]?.tarefa_servico_id || null;

    // Buscar tarefas concluídas
    const tarefasConcluidasRes = await db.query(
      `SELECT DISTINCT rt.tarefa_servico_id
       FROM registo_tarefa rt
       JOIN tarefa_servico ts ON rt.tarefa_servico_id = ts.id
       WHERE ts.servico_id = $1
         AND rt.hora_fim > rt.hora_inicio`,
      [servicoId],
    );

    const tarefasConcluidas = tarefasConcluidasRes.rows.map(
      (r) => r.tarefa_servico_id,
    );

    res.json({
      tarefaAtivaId,
      tarefasConcluidas,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao obter estado das tarefas" });
  }
});

// GET /api/registo-diario/pausa-ativa - verifica se existe pausa ativa
router.get(
  "/registo-diario/pausa-ativa",
  authenticateToken,
  async (req, res) => {
    if (req.user.perfil !== "funcionario") {
      return res.status(403).json({ erro: "Apenas funcionários" });
    }

    try {
      const result = await db.query(
        `SELECT p.id, p.tipo, p.hora_inicio_pausa
       FROM pausa p
       JOIN registo_diario rd ON p.registo_diario_id = rd.id
       WHERE rd.funcionario_id = $1 
         AND rd.data = CURRENT_DATE
         AND p.hora_fim_pausa = p.hora_inicio_pausa
       LIMIT 1`,
        [req.user.id],
      );

      if (result.rows.length === 0) {
        return res.json({ ativa: false });
      }

      res.json({
        ativa: true,
        pausa_id: result.rows[0].id,
        tipo: result.rows[0].tipo,
        hora_inicio: result.rows[0].hora_inicio_pausa,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao verificar pausa ativa" });
    }
  },
);

// PUT /api/pausa/:id/retomar - terminar pausa
router.put("/pausa/:id/retomar", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const pausaId = parseInt(req.params.id);
  if (isNaN(pausaId)) {
    return res.status(400).json({ erro: "ID inválido" });
  }

  try {
    // Verificar se a pausa pertence ao funcionário
    const check = await db.query(
      `SELECT p.id, p.hora_inicio_pausa, p.hora_fim_pausa
       FROM pausa p
       JOIN registo_diario rd ON p.registo_diario_id = rd.id
       WHERE p.id = $1 AND rd.funcionario_id = $2`,
      [pausaId, req.user.id],
    );

    if (check.rows.length === 0) {
      return res.status(404).json({ erro: "Pausa não encontrada" });
    }

    const pausa = check.rows[0];

    // Se já tiver hora_fim diferente, já foi terminada
    if (pausa.hora_fim_pausa !== pausa.hora_inicio_pausa) {
      return res.status(400).json({ erro: "Pausa já foi terminada" });
    }

    const agora = new Date();
    const horaFim = agora.toTimeString().slice(0, 8);

    // Calcular duração em minutos (opcional)
    const duracao =
      (new Date(`1970-01-01T${horaFim}Z`) -
        new Date(`1970-01-01T${pausa.hora_inicio_pausa}Z`)) /
      (1000 * 60);

    const result = await db.query(
      `UPDATE pausa 
       SET hora_fim_pausa = $1
       WHERE id = $2
       RETURNING id, hora_inicio_pausa, hora_fim_pausa`,
      [horaFim, pausaId],
    );

    res.json({
      message: "Pausa terminada com sucesso",
      pausa_id: result.rows[0].id,
      duracao_minutos: Math.round(duracao),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao terminar pausa" });
  }
});

// GET /api/registo-tarefa/ativo - busca registo_tarefa ativo por tarefa_servico_id
router.get("/registo-tarefa/ativo", authenticateToken, async (req, res) => {
  if (req.user.perfil !== "funcionario") {
    return res.status(403).json({ erro: "Apenas funcionários" });
  }

  const { tarefaServicoId } = req.query;
  if (!tarefaServicoId) {
    return res.status(400).json({ erro: "tarefaServicoId é obrigatório" });
  }

  try {
    const result = await db.query(
      `SELECT rt.id
       FROM registo_tarefa rt
       JOIN registo_diario rd ON rt.registo_diario_id = rd.id
       WHERE rt.tarefa_servico_id = $1 
         AND rd.funcionario_id = $2
         AND rt.hora_fim = rt.hora_inicio
       LIMIT 1`,
      [tarefaServicoId, req.user.id],
    );

    if (result.rows.length === 0) {
      return res.json({ id: null });
    }

    res.json({ id: result.rows[0].id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar registo tarefa ativo" });
  }
});

module.exports = router;
