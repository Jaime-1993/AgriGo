import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function ConsultarPedidos() {
  const navigate = useNavigate();
  const [pedidos, setPedidos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [detalhes, setDetalhes] = useState({});
  const [carregandoDetalhe, setCarregandoDetalhe] = useState({});
  const [modalFotos, setModalFotos] = useState({
    open: false,
    fotos: [],
    titulo: "",
  });
  const [sucessoAvaliacao, setSucessoAvaliacao] = useState("");
  const [modalAvaliacao, setModalAvaliacao] = useState({
    open: false,
    servicoId: null,
    pedidoId: null,
  });
  const [itensAvaliacao, setItensAvaliacao] = useState([]);
  const [avaliacaoForm, setAvaliacaoForm] = useState({
    comentario: "",
    itens: [],
  });
  const [enviando, setEnviando] = useState(false);
  const [erroAvaliacao, setErroAvaliacao] = useState("");
  const [modalVerAvaliacao, setModalVerAvaliacao] = useState({
    open: false,
    avaliacao: null,
  });
  const [modalOrcamento, setModalOrcamento] = useState({
    open: false,
    orcamento: null,
    pedidoId: null,
    observacoes: "",
  });
  const [toast, setToast] = useState({ message: "", type: "" });
  const [modalDesistir, setModalDesistir] = useState({
    open: false,
    pedidoId: null,
  });
  const [modalAnomalias, setModalAnomalias] = useState({
    open: false,
    titulo: "",
    anomalias: [],
  });

  // Abre o modal com os detalhes de uma avaliação já existente
  const abrirVerAvaliacao = (avaliacao) => {
    setModalVerAvaliacao({ open: true, avaliacao });
  };

  // Abre o modal com as fotos (antes/depois) de uma tarefa
  const abrirModalFotos = (tarefa) => {
    setModalFotos({
      open: true,
      fotos: tarefa.fotos || [],
      titulo: `Fotos da tarefa: ${tarefa.descricao}`,
    });
  };

  // Abre o modal com os detalhes do orçamento e as observações do pedido
  const abrirModalOrcamento = (orcamento, pedidoId, observacoes) => {
    setModalOrcamento({ open: true, orcamento, pedidoId, observacoes });
  };

  // Aprova ou rejeita um orçamento e recarrega a lista de pedidos
  const acaoOrcamento = async (versaoId, acao, pedidoId) => {
    try {
      const body = acao === "rejeitar" ? {} : {};
      await api.put(`/api/orcamentos/versoes/${versaoId}/${acao}`, body);
      showToast(
        `Orçamento ${acao === "aprovar" ? "aprovado" : "rejeitado"} com sucesso!`,
        "success",
      );

      const res = await api.get("/api/pedidos");
      setPedidos(res.data);

      setDetalhes((prev) => {
        const novosDetalhes = { ...prev };
        delete novosDetalhes[pedidoId];
        return novosDetalhes;
      });

      setModalOrcamento({ open: false, orcamento: null, pedidoId: null });

      if (expandedId === pedidoId) {
        setExpandedId(null);
      }
    } catch (err) {
      const msg = err.response?.data?.erro || `Erro ao ${acao} orçamento.`;
      showToast(msg, "error");
    }
  };

  // Exibe uma notificação temporária (sucesso/erro)
  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "" }), 3000);
  };

  // Carrega a lista de pedidos do cliente ao montar o componente
  useEffect(() => {
    const fetchPedidos = async () => {
      try {
        const res = await api.get("/api/pedidos");
        setPedidos(res.data);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar pedidos.");
      } finally {
        setCarregando(false);
      }
    };
    fetchPedidos();
  }, []);

  // Expande um pedido e carrega os detalhes (orçamento, serviço, tarefas, avaliação)
  const handleExpand = async (pedidoId) => {
    if (expandedId === pedidoId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(pedidoId);
    if (!detalhes[pedidoId]) {
      setCarregandoDetalhe((prev) => ({ ...prev, [pedidoId]: true }));
      try {
        let orcamento = null;
        try {
          const orcRes = await api.get(`/api/orcamentos/pedido/${pedidoId}`);
          orcamento = orcRes.data;
        } catch (err) {
          console.error(err);
        }

        let servico = null;
        let avaliado = false;
        let avaliacao = null;
        try {
          const servRes = await api.get(`/api/servicos/pedido/${pedidoId}`);
          servico = servRes.data;
          try {
            const avalRes = await api.get(
              `/api/avaliacoes/servico/${servico.id}`,
            );
            avaliacao = avalRes.data;
            avaliado = true;
          } catch (err) {
            if (err.response?.status === 404) {
              avaliado = false;
            } else {
              console.error(err);
            }
          }
        } catch (err) {
          console.error(err);
        }

        setDetalhes((prev) => ({
          ...prev,
          [pedidoId]: {
            orcamento,
            servico,
            tarefas: servico?.tarefas || [],
            avaliado,
            avaliacao,
          },
        }));
      } catch (err) {
        console.error(err);
      } finally {
        setCarregandoDetalhe((prev) => ({ ...prev, [pedidoId]: false }));
      }
    }
  };

  // Formata data ISO para DD/MM/YYYY (com opção de incluir hora)
  const formatarData = (dataISO, incluirHora = false) => {
    if (!dataISO) return "";

    let dataFormatada = dataISO;
    if (
      typeof dataISO === "string" &&
      dataISO.includes(" ") &&
      !dataISO.includes("T")
    ) {
      dataFormatada = dataISO.replace(" ", "T");
    }

    const d = new Date(dataFormatada);

    if (isNaN(d.getTime())) {
      if (typeof dataISO === "string") {
        const partes = dataISO.split(" ");
        const dataPartes = partes[0].split("-");
        if (partes[1]) {
          const horaPartes = partes[1].split(":");
          d.setFullYear(parseInt(dataPartes[0]));
          d.setMonth(parseInt(dataPartes[1]) - 1);
          d.setDate(parseInt(dataPartes[2]));
          d.setHours(parseInt(horaPartes[0]));
          d.setMinutes(parseInt(horaPartes[1]));
        }
      }
    }

    if (incluirHora) {
      return d.toLocaleString("pt-PT", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
    return d.toLocaleDateString("pt-PT");
  };

  // Constrói a timeline de eventos (pendente, orçamentado, agendado, em execução, tarefas, concluído)
  const obterEventosTimeline = (pedido, orcamento, servico, tarefas) => {
    const eventos = [
      {
        estado: "Pendente",
        data: pedido.data_criacao,
        descricao: "Pedido criado",
      },
    ];

    if (orcamento && orcamento.estado === "enviado") {
      const dataEnv = orcamento.data_hora || orcamento.data_criacao;
      eventos.push({
        estado: "Orçamentado",
        data: dataEnv,
        descricao: "Orçamento enviado",
      });
    }

    if (orcamento && orcamento.estado === "aprovado") {
      const dataAprov = orcamento.data_hora || orcamento.data_criacao;
      eventos.push({
        estado: "Agendado",
        data: dataAprov,
        descricao: "Orçamento aprovado",
      });
    }

    if (servico && servico.data_inicio_real) {
      eventos.push({
        estado: "Em execução",
        data: servico.data_inicio_real,
        descricao: "Trabalho iniciado",
      });

      if (tarefas && tarefas.length > 0) {
        tarefas.forEach((tarefa) => {
          let fotos = [];

          if (
            tarefa.fotos &&
            Array.isArray(tarefa.fotos) &&
            tarefa.fotos.length > 0
          ) {
            fotos = tarefa.fotos.map((foto) => ({
              tipo: foto.tipo,
              url: foto.url,
              data: foto.data_hora ? foto.data_hora.split("T")[0] : null,
              hora: foto.data_hora
                ? foto.data_hora.split("T")[1].slice(0, 5)
                : null,
            }));
          } else {
            if (tarefa.foto_antes_url) {
              let data = null,
                hora = null;
              if (tarefa.data_hora_inicio) {
                const [dataPart, horaPart] = tarefa.data_hora_inicio.split("T");
                data = dataPart;
                hora = horaPart.slice(0, 5);
              }
              fotos.push({
                tipo: "antes",
                url: tarefa.foto_antes_url,
                data: data,
                hora: hora,
              });
            }
            if (tarefa.foto_depois_url) {
              let data = null,
                hora = null;
              if (tarefa.data_hora_fim) {
                const [dataPart, horaPart] = tarefa.data_hora_fim.split("T");
                data = dataPart;
                hora = horaPart.slice(0, 5);
              }
              fotos.push({
                tipo: "depois",
                url: tarefa.foto_depois_url,
                data: data,
                hora: hora,
              });
            }
          }

          eventos.push({
            estado: "Tarefa",
            data: null,
            descricao: tarefa.descricao,
            tarefaId: tarefa.id,
            fotos: fotos,
            anomalias: tarefa.anomalias || [],
          });
        });
      }
    }

    if (servico && servico.estado === "concluído" && servico.data_fim_real) {
      eventos.push({
        estado: "Concluído",
        data: servico.data_fim_real,
        descricao: "Serviço concluído",
      });
    }

    return eventos;
  };

  // Abre o modal de avaliação com os itens disponíveis (pré‑preenchidos com 5 estrelas)
  const abrirAvaliacao = async (pedidoId, servicoId) => {
    try {
      const itensRes = await api.get("/api/avaliacoes/itens");
      setItensAvaliacao(itensRes.data);
      setAvaliacaoForm({
        comentario: "",
        itens: itensRes.data.map((i) => ({ itemId: i.id, estrelas: 5 })),
      });
      setModalAvaliacao({ open: true, servicoId, pedidoId });
      setErroAvaliacao("");
    } catch (err) {
      console.error(err);
      setErroAvaliacao("Erro ao carregar itens de avaliação.");
    }
  };

  // Atualiza a pontuação de um item no formulário de avaliação
  const handleAvaliacaoChange = (itemId, estrelas) => {
    setAvaliacaoForm((prev) => ({
      ...prev,
      itens: prev.itens.map((i) =>
        i.itemId === itemId ? { ...i, estrelas } : i,
      ),
    }));
  };

  // Submete a avaliação ao backend e actualiza o estado local do pedido
  const submitAvaliacao = async () => {
    setEnviando(true);
    setErroAvaliacao("");
    setSucessoAvaliacao("");
    try {
      await api.post("/api/avaliacoes", {
        servicoId: modalAvaliacao.servicoId,
        comentario: avaliacaoForm.comentario,
        itens: avaliacaoForm.itens,
      });

      const avalRes = await api.get(
        `/api/avaliacoes/servico/${modalAvaliacao.servicoId}`,
      );
      const novaAvaliacao = avalRes.data;

      const pedidoId = modalAvaliacao.pedidoId;
      setDetalhes((prev) => ({
        ...prev,
        [pedidoId]: {
          ...prev[pedidoId],
          avaliado: true,
          avaliacao: novaAvaliacao,
        },
      }));

      setSucessoAvaliacao("Avaliação enviada com sucesso!");

      setModalAvaliacao({ open: false, servicoId: null, pedidoId: null });

      setTimeout(() => setSucessoAvaliacao(""), 3000);
    } catch (err) {
      setErroAvaliacao(err.response?.data?.erro || "Erro ao enviar avaliação.");
    } finally {
      setEnviando(false);
    }
  };

  // Abre o modal de confirmação para desistir do pedido
  const handleDesistir = (pedidoId) => {
    setModalDesistir({
      open: true,
      pedidoId: pedidoId,
    });
  };

  // Confirma a desistência do pedido e recarrega a lista
  const confirmarDesistir = async () => {
    const { pedidoId } = modalDesistir;

    try {
      await api.put(`/api/pedidos/${pedidoId}/desistir`);

      setModalDesistir({ open: false, pedidoId: null });
      showToast("Pedido cancelado com sucesso", "success");

      const res = await api.get("/api/pedidos");
      setPedidos(res.data);

      setDetalhes((prev) => {
        const novosDetalhes = { ...prev };
        delete novosDetalhes[pedidoId];
        return novosDetalhes;
      });

      if (expandedId === pedidoId) {
        setExpandedId(null);
      }
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.erro || "Erro ao cancelar pedido", "error");
    }
  };

  // Abre o modal que lista as anomalias de uma tarefa
  const abrirModalAnomalias = (tarefaNome, anomalias) => {
    setModalAnomalias({
      open: true,
      titulo: `Anomalias da tarefa: ${tarefaNome}`,
      anomalias,
    });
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
              Os Meus Pedidos
            </h2>
          </div>

          <div className="px-6 pt-4">
            <button
              onClick={() => navigate("/cliente")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
            </button>
          </div>

          <div className="p-6">
            {erro && (
              <div className="bg-red-100 text-red-700 p-3 rounded mb-4">
                {erro}
              </div>
            )}
            {sucessoAvaliacao && (
              <div className="bg-green-100 text-green-700 p-3 rounded mb-4">
                {sucessoAvaliacao}
              </div>
            )}

            {/* Toast */}
            {toast.message && (
              <div
                className={`p-3 rounded mb-4 ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
              >
                {toast.message}
              </div>
            )}

            {carregando ? (
              <p className="text-center text-gray-500">A carregar pedidos...</p>
            ) : pedidos.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500">Não tem pedidos.</p>
                <button
                  onClick={() => navigate("/cliente/pedidos/novo")}
                  className="mt-4 bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg"
                >
                  Criar Pedido
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {pedidos.map((pedido) => {
                  const isExpanded = expandedId === pedido.id;
                  const extra = detalhes[pedido.id] || {};
                  const orcamento = extra.orcamento;
                  const servico = extra.servico;
                  const loadingDet = carregandoDetalhe[pedido.id];

                  let estadoExibicao = pedido.estado;
                  if (pedido.estado === "orçamentado") {
                    if (pedido.orcamento_estado === "rejeitado") {
                      estadoExibicao = "rejeitado";
                    } else if (pedido.orcamento_estado === "aprovado") {
                      estadoExibicao = "aprovado";
                    }
                  } else if (
                    pedido.estado === "concluído" &&
                    pedido.orcamento_estado === "arquivado"
                  ) {
                    estadoExibicao = "arquivado";
                  }

                  return (
                    <div
                      key={pedido.id}
                      className="border border-gray-200 rounded-lg overflow-hidden"
                    >
                      <div
                        className={`flex flex-wrap justify-between items-center p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                        onClick={() => handleExpand(pedido.id)}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-block transition-transform duration-300 ${
                              isExpanded ? "rotate-90" : ""
                            }`}
                          >
                            ›
                          </span>
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <span className="font-semibold text-gray-800">
                              Pedido #{pedido.id}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${getEstadoClass(estadoExibicao)}`}
                            >
                              {estadoExibicao}
                            </span>
                          </div>
                        </div>
                        <div className="text-sm text-gray-500">
                          {formatarData(pedido.data_criacao, true)}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          {loadingDet ? (
                            <p className="text-gray-500">
                              A carregar detalhes...
                            </p>
                          ) : (
                            <div className="space-y-4">
                              <div>
                                <h4 className="font-semibold text-gray-800 mb-1">
                                  Serviços:
                                </h4>
                                <div className="text-sm text-gray-600">
                                  {pedido.servicos &&
                                  pedido.servicos.length > 0 ? (
                                    pedido.servicos.map((s) => (
                                      <div key={s.servico_id}>
                                        {s.nome} –{" "}
                                        {s.servico_parametrizado_id === 999
                                          ? `${s.quantidade} horas`
                                          : `${s.quantidade} m²`}
                                      </div>
                                    ))
                                  ) : (
                                    <span>Nenhum serviço parametrizado</span>
                                  )}
                                  {pedido.observacoes && (
                                    <div className="mt-2 text-gray-500 border-t pt-2">
                                      Observações: {pedido.observacoes}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div>
                                <h4 className="font-semibold text-gray-800 mb-2">
                                  Cronologia
                                </h4>
                                {!servico ? (
                                  orcamento ? (
                                    (() => {
                                      const estadoArquivado =
                                        orcamento.historico_estados?.find(
                                          (e) => e.estado === "arquivado",
                                        );
                                      if (
                                        pedido.estado === "concluído" &&
                                        estadoArquivado
                                      ) {
                                        return (
                                          <div className="text-center pt-2">
                                            <p className="text-sm text-gray-500">
                                              {estadoArquivado.observacao}
                                            </p>
                                          </div>
                                        );
                                      }
                                      return (
                                        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                                          <button
                                            onClick={() =>
                                              abrirModalOrcamento(
                                                orcamento,
                                                pedido.id,
                                                pedido.observacoes,
                                              )
                                            }
                                            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm"
                                          >
                                            Ver Orçamento
                                          </button>
                                          {![
                                            "agendado",
                                            "em execução",
                                            "concluído",
                                          ].includes(pedido.estado) && (
                                            <button
                                              onClick={() =>
                                                handleDesistir(pedido.id)
                                              }
                                              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm"
                                            >
                                              Desistir
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })()
                                  ) : (
                                    <div className="text-center pt-2">
                                      <p className="text-sm text-gray-500 mb-3">
                                        Ainda sem orçamento/serviço.
                                      </p>
                                      {![
                                        "agendado",
                                        "em execução",
                                        "concluído",
                                      ].includes(pedido.estado) && (
                                        <button
                                          onClick={() =>
                                            handleDesistir(pedido.id)
                                          }
                                          className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm"
                                        >
                                          Desistir
                                        </button>
                                      )}
                                    </div>
                                  )
                                ) : (
                                  <div className="relative">
                                    {/* Linha vertical contínua centralizada */}
                                    <div className="absolute left-1/2 transform -translate-x-1/2 w-0.5 h-full bg-gray-300"></div>
                                    <div className="space-y-6">
                                      {obterEventosTimeline(
                                        pedido,
                                        orcamento,
                                        servico,
                                        extra.tarefas,
                                      ).map((ev, idx) => (
                                        <div
                                          key={idx}
                                          className="relative grid grid-cols-[1fr_auto_1fr] items-start"
                                        >
                                          <div></div>
                                          <div className="flex justify-center">
                                            <div
                                              className={`w-4 h-4 rounded-full border-2 border-white shadow z-10 bg-green-700`}
                                            ></div>
                                          </div>
                                          <div className="pl-2">
                                            <div className="font-medium text-gray-800">
                                              {ev.estado}
                                            </div>
                                            {ev.data && (
                                              <div className="text-sm text-gray-500">
                                                {formatarData(ev.data, true)}
                                              </div>
                                            )}
                                            <div className="text-sm text-gray-600">
                                              {ev.descricao}
                                            </div>
                                            {/* Botão Ver orçamento - aparece no evento Agendado */}
                                            {ev.estado === "Agendado" &&
                                              orcamento && (
                                                <button
                                                  onClick={() =>
                                                    abrirModalOrcamento(
                                                      orcamento,
                                                      pedido.id,
                                                    )
                                                  }
                                                  className="mt-1 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded"
                                                >
                                                  Ver orçamento
                                                </button>
                                              )}
                                            {ev.estado === "Tarefa" && (
                                              <div className="flex gap-2 mt-1">
                                                {ev.fotos &&
                                                  ev.fotos.length > 0 && (
                                                    <button
                                                      onClick={() =>
                                                        abrirModalFotos({
                                                          descricao:
                                                            ev.descricao,
                                                          fotos: ev.fotos,
                                                        })
                                                      }
                                                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded"
                                                    >
                                                      Ver fotos
                                                    </button>
                                                  )}
                                                {ev.anomalias &&
                                                  ev.anomalias.length > 0 && (
                                                    <button
                                                      onClick={() =>
                                                        abrirModalAnomalias(
                                                          ev.descricao,
                                                          ev.anomalias,
                                                        )
                                                      }
                                                      className="bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-1 rounded"
                                                    >
                                                      Anomalias
                                                    </button>
                                                  )}
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>

                              {servico && servico.estado === "concluído" && (
                                <div className="pt-2 text-center">
                                  {!extra.avaliado ? (
                                    <button
                                      onClick={() =>
                                        abrirAvaliacao(pedido.id, servico.id)
                                      }
                                      className="bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg text-sm"
                                    >
                                      Avaliar Serviço
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() =>
                                        abrirVerAvaliacao(extra.avaliacao)
                                      }
                                      className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg text-sm"
                                    >
                                      Ver Avaliação
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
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

      {/* Modal de visualização de fotos */}
      {modalFotos.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-auto">
            <h3 className="text-xl font-bold mb-4">{modalFotos.titulo}</h3>
            <div className="space-y-4">
              {modalFotos.fotos.length === 0 ? (
                <p className="text-gray-500">Não há fotos disponíveis.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {modalFotos.fotos.map((foto, idx) => (
                    <div key={idx} className="flex flex-col items-center">
                      <img
                        src={foto.url}
                        alt={foto.tipo}
                        className="max-w-full max-h-64 object-contain border rounded mx-auto"
                      />
                      <p className="text-xs text-gray-500 mt-1 capitalize">
                        {foto.tipo}
                      </p>
                      {foto.data && (
                        <p className="text-xs text-gray-400 text-center">
                          {new Date(foto.data).toLocaleDateString("pt-PT")}
                          {foto.hora && ` às ${foto.hora.slice(0, 5)}`}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end mt-4">
              <button
                onClick={() =>
                  setModalFotos({ open: false, fotos: [], titulo: "" })
                }
                className="px-4 py-2 bg-gray-200 rounded-lg"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Avaliação (nova avaliação) */}
      {modalAvaliacao.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 max-h-[90vh] overflow-auto">
            <h3 className="text-xl font-bold mb-4">Avaliar Serviço</h3>
            {erroAvaliacao && (
              <div className="bg-red-100 text-red-700 p-2 rounded mb-3">
                {erroAvaliacao}
              </div>
            )}
            <div className="space-y-4">
              {itensAvaliacao.map((item) => {
                const val =
                  avaliacaoForm.itens.find((i) => i.itemId === item.id)
                    ?.estrelas || 5;
                return (
                  <div key={item.id}>
                    <label className="block text-gray-700 font-medium mb-1">
                      {item.nome}
                    </label>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => handleAvaliacaoChange(item.id, star)}
                          className=" text-yellow-500 focus:outline-none"
                        >
                          {star <= val ? "★" : "☆"}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500">{item.descricao}</p>
                  </div>
                );
              })}
              <div>
                <label className="block text-gray-700 font-medium mb-1">
                  Comentário (opcional)
                </label>
                <textarea
                  rows="3"
                  value={avaliacaoForm.comentario}
                  onChange={(e) =>
                    setAvaliacaoForm((prev) => ({
                      ...prev,
                      comentario: e.target.value,
                    }))
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  placeholder="Deixe a sua opinião..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() =>
                    setModalAvaliacao({
                      open: false,
                      servicoId: null,
                      pedidoId: null,
                    })
                  }
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={submitAvaliacao}
                  disabled={enviando}
                  className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900 disabled:opacity-50"
                >
                  {enviando ? "A enviar..." : "Enviar Avaliação"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Visualização da Avaliação (já existente) */}
      {modalVerAvaliacao.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 max-h-[90vh] overflow-auto">
            <h3 className="text-xl font-bold mb-4">Avaliação do Serviço</h3>
            <div className="space-y-4">
              {/* Itens (estrelas) primeiro */}
              {modalVerAvaliacao.avaliacao?.itens?.map((item, idx) => (
                <div key={idx}>
                  <div className="font-medium">{item.nome}</div>
                  <div className="flex gap-1 text-yellow-500">
                    {Array.from({ length: 5 }, (_, i) => (
                      <span key={i}>{i < item.estrelas ? "★" : "☆"}</span>
                    ))}
                  </div>
                </div>
              ))}
              {/* Comentário depois */}
              <div className="text-gray-600 mt-2">
                {modalVerAvaliacao.avaliacao?.comentario || "Sem comentário"}
              </div>
              <div className="text-xs text-gray-400">
                Avaliado em:{" "}
                {formatarData(modalVerAvaliacao.avaliacao?.data, true)}
              </div>
            </div>
            <div className="flex justify-end mt-4">
              <button
                onClick={() =>
                  setModalVerAvaliacao({ open: false, avaliacao: null })
                }
                className="px-4 py-2 bg-gray-200 rounded-lg"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Orçamento */}
      {modalOrcamento.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-auto">
            <h3 className="text-xl font-bold mb-4">
              Orçamento #
              {modalOrcamento.orcamento?.versao || modalOrcamento.orcamento?.id}
            </h3>

            <div className="space-y-3">
              {modalOrcamento.orcamento?.itens?.map((item, idx) => {
                const subtotal = item.quantidade * item.preco_unitario;
                return (
                  <div key={idx} className="border-b pb-2">
                    <div className="font-medium">{item.nome}</div>
                    <div className="text-sm">
                      Quantidade:{" "}
                      {item.servico_parametrizado_id === 999
                        ? `${item.quantidade} horas`
                        : `${item.quantidade} m²`}
                    </div>
                    <div className="text-sm">
                      Preço unitário: {item.preco_unitario} €
                    </div>
                    <div className="text-sm font-semibold">
                      Subtotal: {subtotal.toFixed(2)} €
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Observações */}
            {modalOrcamento.observacoes && (
              <div className="mt-2 text-sm">
                <span className="font-semibold">Observações:</span>{" "}
                {modalOrcamento.observacoes}
              </div>
            )}

            {/* Total */}
            <div className="text-lg font-bold text-right pt-2">
              Total:{" "}
              {modalOrcamento.orcamento?.itens
                .reduce((acc, i) => acc + i.quantidade * i.preco_unitario, 0)
                .toFixed(2)}{" "}
              €
            </div>

            {/* Duração estimada */}
            {modalOrcamento.orcamento?.duracao_estimada_horas && (
              <div className="text-sm text-gray-600 text-right mt-1">
                Duração estimada:{" "}
                {parseFloat(
                  modalOrcamento.orcamento.duracao_estimada_horas,
                ).toFixed(2)}{" "}
                horas
              </div>
            )}

            {/* Estado */}
            <div className="text-xs text-gray-500 mt-2">
              Estado: {modalOrcamento.orcamento?.estado}
            </div>

            <div className="flex justify-end gap-2 mt-4">
              {modalOrcamento.orcamento?.estado === "enviado" && (
                <>
                  <button
                    onClick={() =>
                      acaoOrcamento(
                        modalOrcamento.orcamento?.versao_id,
                        "rejeitar",
                        modalOrcamento.pedidoId,
                      )
                    }
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"
                  >
                    Rejeitar
                  </button>
                  <button
                    onClick={() =>
                      acaoOrcamento(
                        modalOrcamento.orcamento?.versao_id,
                        "aprovar",
                        modalOrcamento.pedidoId,
                      )
                    }
                    className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900 text-sm"
                  >
                    Aceitar
                  </button>
                </>
              )}
              <button
                onClick={() =>
                  setModalOrcamento({
                    open: false,
                    orcamento: null,
                    pedidoId: null,
                    observacoes: "",
                  })
                }
                className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300 text-sm"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmação para desistir */}
      {modalDesistir.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold mb-4">Confirmar desistência</h3>
            <p className="text-gray-600 mb-6">
              Tem a certeza que pretende desistir deste pedido? Esta ação não
              pode ser desfeita.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={confirmarDesistir}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"
              >
                Confirmar desistência
              </button>
              <button
                onClick={() =>
                  setModalDesistir({ open: false, pedidoId: null })
                }
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de anomalias */}
      {modalAnomalias.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 max-h-[90vh] overflow-auto">
            <h3 className="text-xl font-bold mb-4 text-center">
              {modalAnomalias.titulo}
            </h3>
            <div className="space-y-4">
              {modalAnomalias.anomalias.length === 0 ? (
                <p className="text-gray-500 text-center">
                  Não há anomalias registadas.
                </p>
              ) : (
                modalAnomalias.anomalias.map((anomalia, idx) => (
                  <div
                    key={idx}
                    className="border border-red-200 rounded-lg p-3 bg-red-50"
                  >
                    <p className="text-sm font-medium text-red-800">
                      {anomalia.justificacao}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(anomalia.data_hora).toLocaleString("pt-PT")}
                    </p>
                    <div className="mt-2 flex justify-center">
                      {anomalia.foto_url ? (
                        <img
                          src={anomalia.foto_url}
                          alt="Foto da anomalia"
                          className="max-w-full max-h-64 object-contain border rounded"
                        />
                      ) : (
                        <p className="text-xs text-gray-400 italic">Sem foto</p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-end mt-4">
              <button
                onClick={() =>
                  setModalAnomalias({ open: false, titulo: "", anomalias: [] })
                }
                className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getEstadoClass(estado) {
  const classes = {
    pendente: "bg-yellow-100 text-yellow-800",
    orçamentado: "bg-blue-100 text-blue-800",
    enviado: "bg-indigo-100 text-indigo-800",
    aprovado: "bg-green-100 text-green-800",
    rejeitado: "bg-red-100 text-red-800",
    agendado: "bg-purple-100 text-purple-800",
    "em execução": "bg-orange-100 text-orange-800",
    concluído: "bg-teal-100 text-teal-800",
    arquivado: "bg-gray-100 text-gray-800",
  };
  return classes[estado] || "bg-gray-100 text-gray-800";
}

export default ConsultarPedidos;
