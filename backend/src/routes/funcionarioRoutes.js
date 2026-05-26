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

    const { hora_inicio_pausa, hora_fim_pausa, tipo } = req.body;
    if (!hora_inicio_pausa || !hora_fim_pausa || !tipo) {
      return res.status(400).json({
        erro: "hora_inicio_pausa, hora_fim_pausa e tipo são obrigatórios",
      });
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
      const result = await db.query(
        `INSERT INTO pausa (registo_diario_id, hora_inicio_pausa, hora_fim_pausa, tipo)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
        [registoId, hora_inicio_pausa, hora_fim_pausa, tipo],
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

    const { foto_depois_base64 } = req.body;
    try {
      // Verificar se a tarefa pertence ao funcionário e obter o tarefa_servico_id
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

      const now = new Date();
      const horaFim = now.toTimeString().slice(0, 8);
      const fotoDepoisUrl = foto_depois_base64
        ? `https://fakeimg.pl/400x300?text=depois_${Date.now()}`
        : null;

      // Calcular duração da tarefa em horas
      const duracao =
        (new Date(`1970-01-01T${horaFim}Z`) -
          new Date(`1970-01-01T${horaInicio}Z`)) /
        (1000 * 3600);
      if (duracao < 0) {
        return res
          .status(400)
          .json({ erro: "Hora de fim anterior à hora de início" });
      }

      const client = await db.connect();
      try {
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

        await client.query("COMMIT");
        res.json(result.rows[0]);
      } catch (err) {
        await client.query("ROLLBACK");
        console.error(err);
        res
          .status(500)
          .json({ erro: "Erro ao terminar tarefa e actualizar horas" });
      } finally {
        client.release();
      }
    } catch (err) {
      console.error(err);
      res.status(500).json({ erro: "Erro ao terminar tarefa" });
    }
  },
);

// 3.2.8.5. PUT /api/registo-diario/:id/terminar - terminar jornada e actualizar serviço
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

// 3.2.8.6. POST /api/registo-tarefa/:id/consumo - registar consumo de consumível na tarefa (apenas quantidade)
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

      // Obter o custo unitário atual do consumível
      const consumivelRes = await client.query(
        "SELECT custo_unitario FROM consumivel WHERE id = $1",
        [consumivelId],
      );
      if (consumivelRes.rows.length === 0) {
        return res.status(404).json({ erro: "Consumível não encontrado" });
      }
      const custoUnitario = parseFloat(consumivelRes.rows[0].custo_unitario);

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
      res.status(201).json(insertConsumo.rows[0]);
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
        console.log("URL da foto antes:", fotoUrl);
      } catch (err) {
        console.error("Erro no upload da foto:", err);
      }
    }

    // COMENTADO: não guardar na BD por agora
    // const result = await db.query(
    //   `INSERT INTO registo_tarefa (registo_diario_id, tarefa_servico_id, hora_inicio, hora_fim, foto_antes_url)
    //    VALUES ($1, $2, $3, $3, $4) RETURNING *`,
    //   [registo_diario_id, tarefa_servico_id, hora_inicio, fotoUrl],
    // );

    res.status(201).json({
      message: "Foto enviada para Cloudinary (não guardada na BD)",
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

module.exports = router;
