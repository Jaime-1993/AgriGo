import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminAgendarServico() {
  const navigate = useNavigate();
  const [pedidos, setPedidos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [funcionarios, setFuncionarios] = useState([]);
  const [equipamentos, setEquipamentos] = useState([]);
  const [consumiveis, setConsumiveis] = useState([]);
  const [erroTarefa, setErroTarefa] = useState({});
  const [toast, setToast] = useState({ message: "", type: "" });
  const [modalResumo, setModalResumo] = useState({
    open: false,
    pedidoId: null,
    payload: null,
  });

  // Estado para os dados de agendamento de cada pedido/tarefa
  // Estrutura: agendamento[pedidoId][tarefaId] = { data, horaInicio, horaFim, funcionario_id, equipamento_id, consumiveis }
  const [agendamento, setAgendamento] = useState({});

  useEffect(() => {
    const fetchFuncionarios = async () => {
      try {
        const res = await api.get("/api/admin/funcionarios");
        setFuncionarios(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    const fetchEquipamentos = async () => {
      try {
        const res = await api.get("/api/admin/equipamentos");
        setEquipamentos(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    const fetchConsumiveis = async () => {
      try {
        const res = await api.get("/api/admin/consumiveis");
        setConsumiveis(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchFuncionarios();
    fetchEquipamentos();
    fetchConsumiveis();
  }, []);

  useEffect(() => {
    const fetchPedidos = async () => {
      try {
        const res = await api.get("/api/pedidos/admin/para-agendar");
        setPedidos(res.data);

        const novoAgendamento = {};

        for (let pedido of res.data) {
          novoAgendamento[pedido.id] = {};

          // Acumular quantidades por serviço
          const quantidadesPorServico = {};
          for (let servico of pedido.servicos || []) {
            const id = servico.servico_parametrizado_id;
            const quantidade = parseFloat(servico.quantidade);

            if (id === 999) {
              // Serviço personalizado: somar as durações? Ou guardar a primeira?
              // Por agora, vamos somar (caso haja múltiplos)
              if (!quantidadesPorServico[id]) {
                quantidadesPorServico[id] = {
                  servicoId: id,
                  quantidade: 0,
                  nome: servico.nome,
                };
              }
              quantidadesPorServico[id].quantidade += quantidade;
            } else {
              if (!quantidadesPorServico[id]) {
                quantidadesPorServico[id] = {
                  servicoId: id,
                  quantidade: 0,
                  nome: servico.nome,
                };
              }
              quantidadesPorServico[id].quantidade += quantidade;
            }
          }

          // Buscar tarefas para cada serviço (uma vez por serviço)
          for (let item of Object.values(quantidadesPorServico)) {
            const servicoId = item.servicoId;
            const quantidadeTotal = item.quantidade;

            if (servicoId === 999) {
              // Serviço personalizado: criar tarefa manualmente (não buscar da API)
              const tarefaPersonalizada = {
                id: 999,
                nome: "Tarefa personalizada",
                duracao_estimada_horas: quantidadeTotal, // quantidade já é a duração em horas
              };

              novoAgendamento[pedido.id][999] = {
                tarefa_id: tarefaPersonalizada.id,
                nome: tarefaPersonalizada.nome,
                duracao_estimada_horas:
                  tarefaPersonalizada.duracao_estimada_horas,
                data: "",
                horaInicio: "",
                horaFim: "",
                funcionario_id: "",
                equipamento_id: "",
                consumiveis: [],
              };
            } else {
              // Serviços normais: buscar tarefas da API
              try {
                const tarefasRes = await api.get(
                  `/api/servicos-param/${servicoId}/tarefas`,
                );
                for (let tarefa of tarefasRes.data) {
                  const duracaoBase =
                    parseFloat(tarefa.duracao_estimada_horas) || 0;
                  const duracaoTotal = duracaoBase * quantidadeTotal;

                  novoAgendamento[pedido.id][tarefa.id] = {
                    tarefa_id: tarefa.id,
                    nome: tarefa.nome,
                    duracao_estimada_horas: duracaoTotal,
                    data: "",
                    horaInicio: "",
                    horaFim: "",
                    funcionario_id: "",
                    equipamento_id: "",
                    consumiveis: [],
                  };
                }
              } catch (err) {
                console.error(
                  `Erro ao buscar tarefas para serviço ${servicoId}`,
                  err,
                );
              }
            }
          }
        }
        setAgendamento(novoAgendamento);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar pedidos para agendamento");
      } finally {
        setCarregando(false);
      }
    };
    fetchPedidos();
  }, []);

  const formatarData = (dataISO) => {
    if (!dataISO) return "";
    const d = new Date(dataISO);
    return d.toLocaleDateString("pt-PT");
  };

  const handleAgendamentoChange = (pedidoId, tarefaId, campo, valor) => {
    setAgendamento((prev) => ({
      ...prev,
      [pedidoId]: {
        ...prev[pedidoId],
        [tarefaId]: {
          ...prev[pedidoId]?.[tarefaId],
          [campo]: valor,
        },
      },
    }));
  };

  const handleAgendar = async (pedidoId) => {
    const tarefasData = Object.values(agendamento[pedidoId]);

    setErroTarefa((prev) => ({ ...prev, [pedidoId]: {} }));

    let temErroFrontend = false;
    const novosErrosFrontend = {};

    // Função auxiliar para verificar sobreposição de horários (formato "HH:MM")
    const sobrepoe = (inicio1, fim1, inicio2, fim2) => {
      const toMinutes = (time) => {
        const [h, m] = time.split(":").map(Number);
        return h * 60 + m;
      };
      const i1 = toMinutes(inicio1);
      const f1 = toMinutes(fim1);
      const i2 = toMinutes(inicio2);
      const f2 = toMinutes(fim2);
      return i1 < f2 && i2 < f1;
    };

    for (let i = 0; i < tarefasData.length; i++) {
      const tarefa = tarefasData[i];
      const erros = [];

      // Validações básicas
      if (!tarefa.data) {
        erros.push("Data é obrigatória");
      } else {
        const hoje = new Date().toISOString().slice(0, 10);
        if (tarefa.data < hoje) {
          erros.push("A data não pode ser anterior ao dia de hoje");
        }
      }

      if (!tarefa.horaInicio) {
        erros.push("Hora início é obrigatória");
      }

      if (!tarefa.horaFim) {
        erros.push("Hora fim é obrigatória");
      } else if (tarefa.horaInicio && tarefa.horaInicio >= tarefa.horaFim) {
        erros.push("A hora de fim deve ser posterior à hora de início");
      }

      if (!tarefa.funcionario_id) {
        erros.push("Funcionário é obrigatório");
      }

      // Validar sobreposição de horário para o mesmo funcionário
      if (
        tarefa.data &&
        tarefa.horaInicio &&
        tarefa.horaFim &&
        tarefa.funcionario_id
      ) {
        for (let j = 0; j < tarefasData.length; j++) {
          if (i === j) continue;
          const outra = tarefasData[j];
          if (
            outra.data === tarefa.data &&
            outra.funcionario_id === tarefa.funcionario_id &&
            outra.horaInicio &&
            outra.horaFim
          ) {
            if (
              sobrepoe(
                tarefa.horaInicio,
                tarefa.horaFim,
                outra.horaInicio,
                outra.horaFim,
              )
            ) {
              erros.push(
                `Funcionário já tem outra tarefa neste dia com horário conflituante (${outra.horaInicio} - ${outra.horaFim})`,
              );
              break;
            }
          }
        }
      }

      // Validar sobreposição de horário para o mesmo equipamento (se existir)
      if (
        tarefa.equipamento_id &&
        tarefa.data &&
        tarefa.horaInicio &&
        tarefa.horaFim
      ) {
        for (let j = 0; j < tarefasData.length; j++) {
          if (i === j) continue;
          const outra = tarefasData[j];
          if (
            outra.data === tarefa.data &&
            outra.equipamento_id === tarefa.equipamento_id &&
            outra.horaInicio &&
            outra.horaFim
          ) {
            if (
              sobrepoe(
                tarefa.horaInicio,
                tarefa.horaFim,
                outra.horaInicio,
                outra.horaFim,
              )
            ) {
              erros.push(
                `Equipamento já está a ser utilizado noutra tarefa neste dia com horário conflituante (${outra.horaInicio} - ${outra.horaFim})`,
              );
              break;
            }
          }
        }
      }

      if (erros.length > 0) {
        temErroFrontend = true;
        novosErrosFrontend[tarefa.tarefa_id] = erros;
      }
    }

    if (temErroFrontend) {
      setErroTarefa((prev) => ({
        ...prev,
        [pedidoId]: {
          ...prev[pedidoId],
          ...novosErrosFrontend,
        },
      }));
      document
        .querySelector(".bg-red-100")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const tarefasCompletas = tarefasData.filter(
      (t) => t.data && t.horaInicio && t.horaFim && t.funcionario_id,
    );

    if (tarefasCompletas.length === 0) {
      document
        .querySelector(".bg-red-100")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const datas = tarefasCompletas.map((t) => t.data).filter((d) => d);
    if (datas.length === 0) return;
    const dataInicioPrevista = datas.reduce((a, b) => (a < b ? a : b));
    const dataFimPrevista = datas.reduce((a, b) => (a > b ? a : b));

    // Construir payload com data_hora_inicio e data_hora_fim
    const payload = {
      pedidoId,
      dataInicioPrevista,
      dataFimPrevista,
      tarefas: tarefasCompletas.map((t) => {
        const dataHoraInicio = `${t.data}T${t.horaInicio}:00`;
        const dataHoraFim = `${t.data}T${t.horaFim}:00`;
        return {
          tarefa_parametrizada_id: t.tarefa_id,
          data_hora_inicio: dataHoraInicio,
          data_hora_fim: dataHoraFim,
          funcionario_id: t.funcionario_id,
          equipamento_id: t.equipamento_id || null,
          consumiveis:
            t.consumiveis?.map((c) => ({
              consumivel_id: c.id,
              quantidade_usada: c.quantidade,
            })) || [],
        };
      }),
    };

    // VALIDAR NO BACKEND ANTES DE ABRIR O MODAL
    try {
      await api.post("/api/servicos/validar-agendamento", payload);
      setModalResumo({
        open: true,
        pedidoId,
        payload,
      });
    } catch (err) {
      const erroData = err.response?.data;

      // Funções auxiliares para formatar mensagens
      const formatarDataHora = (iso) => {
        if (!iso || typeof iso !== "string") return iso;
        const partes = iso.split("T");
        if (partes.length !== 2) return iso;
        const [ano, mes, dia] = partes[0].split("-");
        const horaMin = partes[1].slice(0, 5);
        return `${dia}/${mes}/${ano} ${horaMin}`;
      };

      const formatarMensagem = (msg) => {
        let novaMsg = msg;
        // Substituir "Funcionário ID X" por "Funcionário Nome"
        novaMsg = novaMsg.replace(/Funcionário ID (\d+)/gi, (match, id) => {
          const func = funcionarios.find((f) => f.id === parseInt(id));
          return func ? `Funcionário ${func.nome}` : match;
        });
        // Substituir "Equipamento ID X" por "Equipamento Nome"
        novaMsg = novaMsg.replace(/Equipamento ID (\d+)/gi, (match, id) => {
          const eq = equipamentos.find((e) => e.id === parseInt(id));
          return eq ? `Equipamento ${eq.nome}` : match;
        });
        // Substituir datas/horas ISO por formato legível
        novaMsg = novaMsg.replace(
          /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/g,
          (iso) => formatarDataHora(iso),
        );
        return novaMsg;
      };

      if (erroData?.erros && Array.isArray(erroData.erros)) {
        const novosErros = {};
        for (const item of erroData.erros) {
          if (item.tarefa_id) {
            if (!novosErros[item.tarefa_id]) {
              novosErros[item.tarefa_id] = [];
            }
            novosErros[item.tarefa_id].push(formatarMensagem(item.erro));
          }
        }
        setErroTarefa((prev) => ({
          ...prev,
          [pedidoId]: {
            ...prev[pedidoId],
            ...novosErros,
          },
        }));
      } else if (erroData?.tarefa_id && erroData?.erro) {
        setErroTarefa((prev) => ({
          ...prev,
          [pedidoId]: {
            ...prev[pedidoId],
            [erroData.tarefa_id]: [
              ...(prev[pedidoId]?.[erroData.tarefa_id] || []),
              formatarMensagem(erroData.erro),
            ],
          },
        }));
      } else {
        alert(erroData?.erro || "Erro ao validar agendamento");
      }
      document
        .querySelector(".bg-red-100")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  // Função para formatar duração de forma legível
  const formatarDuracao = (horas) => {
    if (!horas || horas === 0) return "0 horas";
    if (horas < 0.1) return `${Math.round(horas * 60)} minutos`;
    if (horas < 1) return `${(horas * 60).toFixed(1)} minutos`;
    if (horas < 2) return `${horas.toFixed(1)} hora`;
    return `${horas.toFixed(1)} horas`;
  };

  const adicionarConsumivel = (pedidoId, tarefaId, consumivelId) => {
    const consumivel = consumiveis.find((c) => c.id === parseInt(consumivelId));
    if (!consumivel) return;

    setAgendamento((prev) => {
      const tarefa = prev[pedidoId]?.[tarefaId];
      const consumiveisAtuais = tarefa?.consumiveis || [];

      // Verificar se já foi adicionado
      if (consumiveisAtuais.some((c) => c.id === consumivel.id)) return prev;

      const novoConsumivel = {
        id: consumivel.id,
        nome: consumivel.nome,
        quantidade: 1,
        unidade: consumivel.unidade,
      };

      return {
        ...prev,
        [pedidoId]: {
          ...prev[pedidoId],
          [tarefaId]: {
            ...tarefa,
            consumiveis: [...consumiveisAtuais, novoConsumivel],
          },
        },
      };
    });
  };

  const removerConsumivel = (pedidoId, tarefaId, consumivelId) => {
    setAgendamento((prev) => ({
      ...prev,
      [pedidoId]: {
        ...prev[pedidoId],
        [tarefaId]: {
          ...prev[pedidoId]?.[tarefaId],
          consumiveis:
            prev[pedidoId]?.[tarefaId]?.consumiveis.filter(
              (c) => c.id !== consumivelId,
            ) || [],
        },
      },
    }));
  };

  const alterarQuantidadeConsumivel = (
    pedidoId,
    tarefaId,
    consumivelId,
    quantidade,
  ) => {
    setAgendamento((prev) => ({
      ...prev,
      [pedidoId]: {
        ...prev[pedidoId],
        [tarefaId]: {
          ...prev[pedidoId]?.[tarefaId],
          consumiveis:
            prev[pedidoId]?.[tarefaId]?.consumiveis.map((c) =>
              c.id === consumivelId
                ? { ...c, quantidade: parseFloat(quantidade) || 0 }
                : c,
            ) || [],
        },
      },
    }));
  };

  const confirmarAgendamento = async () => {
    const { pedidoId, payload } = modalResumo;

    try {
      // O payload já deve estar no formato correto com data_hora_inicio e data_hora_fim
      // (foi construído assim em handleAgendar)
      await api.post("/api/servicos", payload);
      showToast("Serviço agendado com sucesso!", "success");
      setPedidos((prev) => prev.filter((p) => p.id !== pedidoId));
      setErroTarefa((prev) => {
        const newErrors = { ...prev };
        delete newErrors[pedidoId];
        return newErrors;
      });
      setModalResumo({ open: false, pedidoId: null, payload: null });
    } catch (err) {
      const erroData = err.response?.data;

      setModalResumo({ open: false, pedidoId: null, payload: null });

      if (erroData?.erros && Array.isArray(erroData.erros)) {
        const novosErros = {};
        for (const item of erroData.erros) {
          if (item.tarefa_id) {
            if (!novosErros[item.tarefa_id]) {
              novosErros[item.tarefa_id] = [];
            }
            novosErros[item.tarefa_id].push(item.erro);
          }
        }
        setErroTarefa((prev) => ({
          ...prev,
          [pedidoId]: {
            ...prev[pedidoId],
            ...novosErros,
          },
        }));
      } else if (erroData?.tarefa_id && erroData?.erro) {
        setErroTarefa((prev) => ({
          ...prev,
          [pedidoId]: {
            ...prev[pedidoId],
            [erroData.tarefa_id]: [
              ...(prev[pedidoId]?.[erroData.tarefa_id] || []),
              erroData.erro,
            ],
          },
        }));
      } else {
        alert(erroData?.erro || "Erro ao agendar serviço");
      }
      document
        .querySelector(".bg-red-100")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "" }), 3000);
  };

  return (
    <div
      className="relative min-h-screen bg-cover bg-center bg-no-repeat"
      style={{
        backgroundImage: `url(${fundo})`,
        backgroundAttachment: "fixed",
      }}
    >
      <div className="absolute inset-0 bg-black/50"></div>

      <div className="relative z-10 min-h-screen flex items-center justify-center p-4 md:p-8">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl mx-auto overflow-hidden">
          <div className="flex flex-col sm:flex-row justify-between items-center px-6 py-4 border-b border-gray-200">
            <div className="flex items-center gap-2">
              <img src={logo} alt="AgriGo" className="h-8 w-auto" />
              <span className="text-2xl font-bold text-green-800">AgriGo</span>
            </div>
            <h2 className="text-2xl font-bold text-green-800 mt-2 sm:mt-0">
              Agendar Serviço
            </h2>
          </div>

          <div className="px-6 pt-4">
            <button
              onClick={() => navigate("/administrador/servicos")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
            </button>
          </div>

          <div className="p-6">
            {toast.message && (
              <div
                className={`mb-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
              >
                {toast.message}
              </div>
            )}
            {erro && (
              <div className="bg-red-100 text-red-700 p-3 rounded mb-4">
                {erro}
              </div>
            )}
            {carregando ? (
              <p className="text-center text-gray-500">A carregar pedidos...</p>
            ) : pedidos.length === 0 ? (
              <p className="text-center text-gray-500">
                Não há pedidos aprovados pendentes de agendamento.
              </p>
            ) : (
              <div className="space-y-2">
                {pedidos.map((pedido) => {
                  const isExpanded = expandedId === pedido.id;
                  const tarefas = agendamento[pedido.id]
                    ? Object.values(agendamento[pedido.id])
                    : [];

                  return (
                    <div
                      key={pedido.id}
                      className="border border-gray-200 rounded-lg overflow-hidden"
                    >
                      <div
                        className={`flex flex-wrap justify-between items-center p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                        onClick={() =>
                          setExpandedId(isExpanded ? null : pedido.id)
                        }
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <span className="font-semibold text-gray-800">
                            Pedido #{pedido.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            aprovado
                          </span>
                        </div>
                        <div className="text-sm text-gray-500">
                          {formatarData(pedido.data_criacao)}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          <div className="space-y-4">
                            {/* Cliente */}
                            <div>
                              <h4 className="font-semibold text-gray-800">
                                Cliente
                              </h4>
                              <p>{pedido.cliente_nome}</p>
                              <p className="text-sm text-gray-600">
                                Email: {pedido.cliente_email}
                              </p>
                              <p className="text-sm text-gray-600">
                                Telefone: {pedido.cliente_telefone}
                              </p>
                            </div>

                            {/* Serviços solicitados */}
                            <div>
                              <h4 className="font-semibold text-gray-800">
                                Serviços solicitados
                              </h4>
                              <ul className="list-disc pl-5">
                                {pedido.servicos?.map((s) => (
                                  <li key={s.servico_parametrizado_id}>
                                    {s.servico_parametrizado_id === 999
                                      ? `Serviço personalizado – ${s.quantidade} horas`
                                      : `${s.nome} – ${s.quantidade} m²`}
                                  </li>
                                ))}
                              </ul>
                            </div>

                            {/* Observações */}
                            {pedido.observacoes && (
                              <div>
                                <h4 className="font-semibold">Observações</h4>
                                <p>{pedido.observacoes}</p>
                              </div>
                            )}

                            {/* Data preferencial */}
                            {pedido.data_preferencial && (
                              <div>
                                <h4 className="font-semibold text-gray-800">
                                  Data preferencial
                                </h4>
                                <p>
                                  {new Date(
                                    pedido.data_preferencial,
                                  ).toLocaleDateString("pt-PT")}
                                </p>
                              </div>
                            )}

                            <div>
                              <h4 className="font-semibold text-gray-800 mb-2">
                                Tarefas a executar
                              </h4>
                              {tarefas.length === 0 ? (
                                <p className="text-gray-500">
                                  Nenhuma tarefa associada.
                                </p>
                              ) : (
                                <div className="space-y-4">
                                  {tarefas.map((tarefa) => (
                                    <div
                                      key={tarefa.tarefa_id}
                                      className="border rounded-lg p-3 bg-white"
                                    >
                                      <h5 className="font-semibold">
                                        {tarefa.nome}
                                      </h5>

                                      <div className="text-xs text-gray-500 mb-2">
                                        Duração estimada:{" "}
                                        {formatarDuracao(
                                          tarefa.duracao_estimada_horas,
                                        )}
                                      </div>

                                      <div className="flex flex-wrap gap-2 items-end">
                                        {/* Data */}
                                        <div className="flex-1 sm:flex-none sm:w-32">
                                          <label className="block text-xs text-gray-500">
                                            Data
                                          </label>
                                          <input
                                            type="date"
                                            value={tarefa.data}
                                            onChange={(e) =>
                                              handleAgendamentoChange(
                                                pedido.id,
                                                tarefa.tarefa_id,
                                                "data",
                                                e.target.value,
                                              )
                                            }
                                            className="w-full border rounded px-2 py-1 text-sm"
                                          />
                                        </div>

                                        {/* Hora início */}
                                        <div className="flex-1 sm:flex-none sm:w-22">
                                          <label className="block text-xs text-gray-500">
                                            Início
                                          </label>
                                          <input
                                            type="time"
                                            value={tarefa.horaInicio}
                                            onChange={(e) =>
                                              handleAgendamentoChange(
                                                pedido.id,
                                                tarefa.tarefa_id,
                                                "horaInicio",
                                                e.target.value,
                                              )
                                            }
                                            className="w-full border rounded px-2 py-1 text-sm"
                                          />
                                        </div>

                                        {/* Hora fim */}
                                        <div className="flex-1 sm:flex-none sm:w-22">
                                          <label className="block text-xs text-gray-500">
                                            Fim
                                          </label>
                                          <input
                                            type="time"
                                            value={tarefa.horaFim}
                                            onChange={(e) =>
                                              handleAgendamentoChange(
                                                pedido.id,
                                                tarefa.tarefa_id,
                                                "horaFim",
                                                e.target.value,
                                              )
                                            }
                                            className="w-full border rounded px-2 py-1 text-sm"
                                          />
                                        </div>

                                        {/* Funcionário */}
                                        <div className="w-full sm:flex-1 sm:min-w-[120px]">
                                          <label className="block text-xs text-gray-500">
                                            Funcionário
                                          </label>
                                          <select
                                            value={tarefa.funcionario_id}
                                            onChange={(e) =>
                                              handleAgendamentoChange(
                                                pedido.id,
                                                tarefa.tarefa_id,
                                                "funcionario_id",
                                                e.target.value,
                                              )
                                            }
                                            className="w-full border rounded px-2 py-1 text-sm"
                                          >
                                            <option value="">Selecionar</option>
                                            {funcionarios.map((f) => (
                                              <option key={f.id} value={f.id}>
                                                {f.nome}
                                              </option>
                                            ))}
                                          </select>
                                        </div>

                                        {/* Equipamento */}
                                        <div className="w-full sm:flex-1 sm:min-w-[120px]">
                                          <label className="block text-xs text-gray-500">
                                            Equipamento
                                          </label>
                                          <select
                                            value={tarefa.equipamento_id}
                                            onChange={(e) =>
                                              handleAgendamentoChange(
                                                pedido.id,
                                                tarefa.tarefa_id,
                                                "equipamento_id",
                                                e.target.value,
                                              )
                                            }
                                            className="w-full border rounded px-2 py-1 text-sm"
                                          >
                                            <option value="">Nenhum</option>
                                            {equipamentos.map((e) => (
                                              <option key={e.id} value={e.id}>
                                                {e.nome}
                                              </option>
                                            ))}
                                          </select>
                                        </div>

                                        {/* Consumíveis */}
                                        {/* Consumíveis - secção separada */}
                                        {/* Consumíveis - Dropdown (dentro do flex-wrap, ao lado do equipamento) */}
                                        <div className="w-full sm:flex-1 sm:min-w-[150px]">
                                          <label className="block text-xs text-gray-500">
                                            Consumíveis
                                          </label>
                                          <select
                                            value=""
                                            onChange={(e) => {
                                              if (e.target.value) {
                                                adicionarConsumivel(
                                                  pedido.id,
                                                  tarefa.tarefa_id,
                                                  e.target.value,
                                                );
                                                e.target.value = "";
                                              }
                                            }}
                                            className="w-full border rounded px-2 py-1 text-sm"
                                          >
                                            <option value="">
                                              Adicionar consumível...
                                            </option>
                                            {consumiveis
                                              .filter(
                                                (c) =>
                                                  !tarefa.consumiveis?.some(
                                                    (existing) =>
                                                      existing.id === c.id,
                                                  ),
                                              )
                                              .map((c) => (
                                                <option key={c.id} value={c.id}>
                                                  {c.nome} (stock:{" "}
                                                  {c.quantidade_stock}{" "}
                                                  {c.unidade})
                                                </option>
                                              ))}
                                          </select>
                                        </div>
                                      </div>

                                      {/* Lista de consumíveis adicionados (fora do flex-wrap, ocupando toda a largura) */}
                                      {tarefa.consumiveis?.length > 0 && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                                          {tarefa.consumiveis.map((c) => (
                                            <div
                                              key={c.id}
                                              className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg p-2"
                                            >
                                              <span className="flex-1 text-sm font-medium truncate">
                                                {c.nome}
                                              </span>
                                              <input
                                                type="number"
                                                step="0.1"
                                                min="0.1"
                                                value={c.quantidade}
                                                onChange={(e) =>
                                                  alterarQuantidadeConsumivel(
                                                    pedido.id,
                                                    tarefa.tarefa_id,
                                                    c.id,
                                                    e.target.value,
                                                  )
                                                }
                                                className="w-20 border rounded px-2 py-1 text-sm text-right"
                                              />
                                              <span className="text-xs text-gray-500 w-12">
                                                {c.unidade}
                                              </span>
                                              <button
                                                onClick={() =>
                                                  removerConsumivel(
                                                    pedido.id,
                                                    tarefa.tarefa_id,
                                                    c.id,
                                                  )
                                                }
                                                className="text-red-500 hover:text-red-700 text-sm font-bold px-2"
                                              >
                                                ✕
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      {/* Toast de erros da tarefa */}
                                      {erroTarefa[pedido.id]?.[tarefa.tarefa_id]
                                        ?.length > 0 && (
                                        <div className="mt-3 bg-red-100 text-red-700 p-3 rounded text-sm">
                                          {erroTarefa[pedido.id][
                                            tarefa.tarefa_id
                                          ].map((erro, idx) => (
                                            <div
                                              key={idx}
                                              className="flex items-start gap-1"
                                            >
                                              <span className="text-red-500">
                                                •
                                              </span>
                                              <span>{erro}</span>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="pt-4">
                              <button
                                onClick={() => handleAgendar(pedido.id)}
                                className="px-6 py-2 rounded-lg text-white bg-blue-600 hover:bg-blue-700"
                              >
                                Agendar Serviço
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-gray-50 px-6 py-4 text-center text-xs text-gray-500 border-t border-gray-200">
            Protótipo académico desenvolvido no âmbito do projeto final de curso
            de Licenciatura em Engenharia Informática para a Universidade
            Aberta.
          </div>
        </div>
      </div>

      {modalResumo.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full p-6 max-h-[90vh] overflow-auto">
            <h3 className="text-xl font-bold mb-4">Confirmar Agendamento</h3>

            {/* Dados do pedido */}
            {(() => {
              const pedido = pedidos.find((p) => p.id === modalResumo.pedidoId);
              if (!pedido) return null;
              const payload = modalResumo.payload;

              return (
                <>
                  <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                    <p>
                      <span className="font-semibold">Pedido:</span> #
                      {pedido.id}
                    </p>
                    <p>
                      <span className="font-semibold">Cliente:</span>{" "}
                      {pedido.cliente_nome}
                    </p>
                    <p>
                      <span className="font-semibold">Email:</span>{" "}
                      {pedido.cliente_email}
                    </p>
                    <p>
                      <span className="font-semibold">Telefone:</span>{" "}
                      {pedido.cliente_telefone}
                    </p>
                  </div>

                  <h4 className="font-semibold text-gray-800 mb-2">Tarefas</h4>
                  <div className="space-y-3 mb-4">
                    {payload.tarefas.map((tarefa, idx) => {
                      const tarefaOriginal = Object.values(
                        agendamento[modalResumo.pedidoId],
                      ).find(
                        (t) => t.tarefa_id === tarefa.tarefa_parametrizada_id,
                      );
                      const funcionario = funcionarios.find(
                        (f) => f.id === parseInt(tarefa.funcionario_id),
                      );
                      const equipamento = equipamentos.find(
                        (e) => e.id === parseInt(tarefa.equipamento_id),
                      );
                      // Extrair data e hora dos campos data_hora_inicio e data_hora_fim
                      const dataInicio = new Date(tarefa.data_hora_inicio);
                      const dataFim = new Date(tarefa.data_hora_fim);
                      const dataStr = dataInicio.toLocaleDateString("pt-PT");
                      const horaInicioStr = dataInicio.toLocaleTimeString(
                        "pt-PT",
                        { hour: "2-digit", minute: "2-digit" },
                      );
                      const horaFimStr = dataFim.toLocaleTimeString("pt-PT", {
                        hour: "2-digit",
                        minute: "2-digit",
                      });

                      return (
                        <div
                          key={idx}
                          className="border rounded-lg p-3 bg-gray-50"
                        >
                          <p className="font-semibold">
                            {tarefaOriginal?.nome || `Tarefa ${idx + 1}`}
                          </p>
                          <div className="grid grid-cols-2 gap-2 text-sm mt-2">
                            <p>
                              <span className="text-gray-500">Data:</span>{" "}
                              {dataStr}
                            </p>
                            <p>
                              <span className="text-gray-500">Horário:</span>{" "}
                              {horaInicioStr} - {horaFimStr}
                            </p>
                            <p>
                              <span className="text-gray-500">
                                Funcionário:
                              </span>{" "}
                              {funcionario?.nome || "-"}
                            </p>
                            <p>
                              <span className="text-gray-500">
                                Equipamento:
                              </span>{" "}
                              {equipamento?.nome || "Nenhum"}
                            </p>
                          </div>
                          {tarefa.consumiveis &&
                            tarefa.consumiveis.length > 0 && (
                              <div className="mt-2">
                                <p className="text-sm text-gray-500">
                                  Consumíveis:
                                </p>
                                <ul className="text-sm list-disc pl-5">
                                  {tarefa.consumiveis.map((c, i) => {
                                    const consumivel = consumiveis.find(
                                      (cs) => cs.id === c.consumivel_id,
                                    );
                                    return (
                                      <li key={i}>
                                        {consumivel?.nome || c.consumivel_id}:{" "}
                                        {c.quantidade_usada}{" "}
                                        {consumivel?.unidade || ""}
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() =>
                        setModalResumo({
                          open: false,
                          pedidoId: null,
                          payload: null,
                        })
                      }
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={confirmarAgendamento}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      Confirmar Agendamento
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminAgendarServico;
