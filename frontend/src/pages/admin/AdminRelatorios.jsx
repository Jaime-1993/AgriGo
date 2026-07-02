import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminRelatorios() {
  const navigate = useNavigate();
  const [abaAtiva, setAbaAtiva] = useState("servicos");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [toast, setToast] = useState({ message: "", type: "" });
  const [rentabilidadeServicos, setRentabilidadeServicos] = useState([]);
  const [carregandoRentabilidade, setCarregandoRentabilidade] = useState(false);
  const [rentabilidadeClientes, setRentabilidadeClientes] = useState([]);
  const [carregandoClientes, setCarregandoClientes] = useState(false);
  const [carregandoEficiencia, setCarregandoEficiencia] = useState(false);
  const [eficienciaPorServico, setEficienciaPorServico] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [expandedIdRentabilidade, setExpandedIdRentabilidade] = useState(null);
  const [topConsumiveis, setTopConsumiveis] = useState([]);
  const [carregandoConsumiveis, setCarregandoConsumiveis] = useState(false);
  const [servicosConcluidos, setServicosConcluidos] = useState([]);
  const [carregandoServicosConcluidos, setCarregandoServicosConcluidos] =
    useState(false);
  const [expandedIdServicos, setExpandedIdServicos] = useState(null);
  const [detalhesServicos, setDetalhesServicos] = useState({});
  const [carregandoDetalheServico, setCarregandoDetalheServico] = useState({});
  const [modalFotos, setModalFotos] = useState({
    open: false,
    titulo: "",
    fotos: [],
  });
  const [dadosArquivados, setDadosArquivados] = useState({
    totalPedidos: 0,
    totalArquivados: 0,
    percentagemArquivados: 0,
    motivos: [],
  });
  const [carregandoArquivados, setCarregandoArquivados] = useState(false);

  // Exibe uma notificação temporária (erro)
  const showToast = (message, type = "error") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "" }), 3000);
  };

  // Carrega estatísticas de pedidos arquivados (total, percentagem, motivos) com filtro de data
  const buscarPedidosArquivados = async () => {
    setCarregandoArquivados(true);
    try {
      const params = new URLSearchParams();
      if (dataInicio) params.append("dataInicio", dataInicio);
      if (dataFim) params.append("dataFim", dataFim);

      const res = await api.get(
        `/api/admin/relatorios/pedidos-arquivados?${params.toString()}`,
      );
      setDadosArquivados(res.data);
    } catch (err) {
      console.error(err);
      showToast("Erro ao carregar pedidos arquivados", "error");
      setDadosArquivados({
        totalPedidos: 0,
        totalArquivados: 0,
        percentagemArquivados: 0,
        motivos: [],
      });
    } finally {
      setCarregandoArquivados(false);
    }
  };

  // Aplica os filtros de data e recarrega todos os relatórios
  const aplicarFiltros = () => {
    buscarServicosConcluidos();
    buscarRentabilidadeServicos();
    buscarRentabilidadeClientes();
    buscarEficienciaTarefas();
    buscarTopConsumiveis();
    buscarPedidosArquivados();
  };

  // Carrega relatório de rentabilidade por serviço (valor faturado vs custos)
  const buscarRentabilidadeServicos = async () => {
    setCarregandoRentabilidade(true);
    try {
      const params = new URLSearchParams();
      if (dataInicio) params.append("dataInicio", dataInicio);
      if (dataFim) params.append("dataFim", dataFim);

      const res = await api.get(
        `/api/admin/relatorios/rentabilidade-servicos?${params.toString()}`,
      );
      setRentabilidadeServicos(res.data);
    } catch (err) {
      console.error(err);
      showToast("Erro ao carregar rentabilidade por serviço", "error");
      setRentabilidadeServicos([]);
    } finally {
      setCarregandoRentabilidade(false);
    }
  };

  // Carrega relatório de rentabilidade agregado por cliente
  const buscarRentabilidadeClientes = async () => {
    setCarregandoClientes(true);
    try {
      const params = new URLSearchParams();
      if (dataInicio) params.append("dataInicio", dataInicio);
      if (dataFim) params.append("dataFim", dataFim);

      const res = await api.get(
        `/api/admin/relatorios/rentabilidade-clientes?${params.toString()}`,
      );
      setRentabilidadeClientes(res.data);
    } catch (err) {
      console.error(err);
      showToast("Erro ao carregar rentabilidade por cliente", "error");
      setRentabilidadeClientes([]);
    } finally {
      setCarregandoClientes(false);
    }
  };

  // Carrega relatório de eficiência por tarefa (horas previstas vs efectivas, com desconto de pausas) e agrupa por serviço
  const buscarEficienciaTarefas = async () => {
    setCarregandoEficiencia(true);
    try {
      const params = new URLSearchParams();
      if (dataInicio) params.append("dataInicio", dataInicio);
      if (dataFim) params.append("dataFim", dataFim);

      const res = await api.get(
        `/api/admin/relatorios/eficiencia-horas/tarefas?${params.toString()}`,
      );

      const servicosMap = new Map();

      res.data.forEach((item) => {
        const servicoId = item.servico_id;
        if (!servicosMap.has(servicoId)) {
          servicosMap.set(servicoId, {
            servico_id: servicoId,
            cliente_nome: item.cliente_nome,
            data_inicio_real: item.data_inicio_real,
            tarefas: [],
            soma_eficiencia: 0,
            count_tarefas: 0,
          });
        }

        const servico = servicosMap.get(servicoId);
        const eficiencia = item.eficiencia_percentual
          ? parseFloat(item.eficiencia_percentual)
          : null;

        servico.tarefas.push({
          tarefa_nome: item.tarefa_nome,
          horas_previstas: parseFloat(item.horas_previstas) || 0,
          horas_efectivas: item.horas_efectivas
            ? parseFloat(item.horas_efectivas)
            : null,
          desvio: item.desvio ? parseFloat(item.desvio) : 0,
          eficiencia_percentual: eficiencia,
        });

        if (eficiencia) {
          servico.soma_eficiencia += eficiencia;
          servico.count_tarefas++;
        }
      });

      const resultado = Array.from(servicosMap.values()).map((servico) => ({
        ...servico,
        media_eficiencia:
          servico.count_tarefas > 0
            ? servico.soma_eficiencia / servico.count_tarefas
            : null,
        tarefas: servico.tarefas.sort((a, b) =>
          a.tarefa_nome.localeCompare(b.tarefa_nome),
        ),
      }));

      resultado.sort(
        (a, b) => new Date(b.data_inicio_real) - new Date(a.data_inicio_real),
      );

      setEficienciaPorServico(resultado);
    } catch (err) {
      console.error(err);
      showToast("Erro ao carregar eficiência", "error");
      setEficienciaPorServico([]);
    } finally {
      setCarregandoEficiencia(false);
    }
  };

  // Carrega relatório dos consumíveis mais utilizados (quantidade total e custo)
  const buscarTopConsumiveis = async () => {
    setCarregandoConsumiveis(true);
    try {
      const params = new URLSearchParams();
      if (dataInicio) params.append("dataInicio", dataInicio);
      if (dataFim) params.append("dataFim", dataFim);

      const res = await api.get(
        `/api/admin/relatorios/top-consumiveis?${params.toString()}`,
      );

      const dadosConvertidos = res.data.map((item) => ({
        ...item,
        quantidade_total: parseFloat(item.quantidade_total) || 0,
        custo_total: parseFloat(item.custo_total) || 0,
      }));

      setTopConsumiveis(dadosConvertidos);
    } catch (err) {
      console.error(err);
      showToast("Erro ao carregar top consumíveis", "error");
      setTopConsumiveis([]);
    } finally {
      setCarregandoConsumiveis(false);
    }
  };

  // Carrega a lista de serviços concluídos com filtro de data
  const buscarServicosConcluidos = async () => {
    setCarregandoServicosConcluidos(true);
    try {
      const params = new URLSearchParams();
      params.append("estado", "concluído");
      if (dataInicio) params.append("dataInicioReal", dataInicio);
      if (dataFim) params.append("dataFimReal", dataFim);

      const res = await api.get(`/api/servicos?${params.toString()}`);

      const servicosOrdenados = res.data.sort(
        (a, b) => new Date(b.data_fim_real) - new Date(a.data_fim_real),
      );

      setServicosConcluidos(servicosOrdenados);
    } catch (err) {
      console.error(err);
      showToast("Erro ao carregar serviços concluídos", "error");
      setServicosConcluidos([]);
    } finally {
      setCarregandoServicosConcluidos(false);
    }
  };

  // Aplica os filtros ao montar o componente (carrega todos os relatórios)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    aplicarFiltros();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Busca detalhes completos de um serviço (tarefas, fotos, anomalias) ao expandir o acordeão
  const buscarDetalhesServico = async (servicoId) => {
    if (detalhesServicos[servicoId]) return;

    setCarregandoDetalheServico((prev) => ({ ...prev, [servicoId]: true }));
    try {
      const servicoRes = await api.get(`/api/servicos/${servicoId}`);
      setDetalhesServicos((prev) => ({
        ...prev,
        [servicoId]: servicoRes.data,
      }));
    } catch (err) {
      console.error(err);
      showToast("Erro ao carregar detalhes do serviço", "error");
    } finally {
      setCarregandoDetalheServico((prev) => ({ ...prev, [servicoId]: false }));
    }
  };

  // Abre o modal de visualização de fotos (tarefa ou anomalia)
  const abrirModalFotos = (titulo, fotos) => {
    setModalFotos({
      open: true,
      titulo,
      fotos,
    });
  };

  // Fecha o modal de visualização de fotos
  const fecharModalFotos = () => {
    setModalFotos({
      open: false,
      titulo: "",
      fotos: [],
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
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-center px-6 py-4 border-b border-gray-200">
            <div className="flex items-center gap-2">
              <img src={logo} alt="AgriGo" className="h-8 w-auto" />
              <span className="text-2xl font-bold text-green-800">AgriGo</span>
            </div>
            <h2 className="text-2xl font-bold text-green-800 mt-2 sm:mt-0">
              Relatórios
            </h2>
          </div>

          {/* Botão Voltar */}
          <div className="px-6 pt-4">
            <button
              onClick={() => navigate("/administrador")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar ao Dashboard
            </button>
          </div>

          {/* Toast */}
          {toast.message && (
            <div
              className={`mx-6 mt-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
            >
              {toast.message}
            </div>
          )}

          {/* Conteúdo principal */}
          <div className="p-6">
            <div>
              {/* Abas */}
              <div className="flex flex-wrap gap-2 border-b border-gray-200 mb-6">
                <button
                  onClick={() => setAbaAtiva("servicos")}
                  className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
                    abaAtiva === "servicos"
                      ? "bg-green-800 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Serviços Concluídos
                </button>
                <button
                  onClick={() => setAbaAtiva("rentabilidade")}
                  className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
                    abaAtiva === "rentabilidade"
                      ? "bg-green-800 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Rentabilidade
                </button>
                <button
                  onClick={() => setAbaAtiva("eficiencia")}
                  className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
                    abaAtiva === "eficiencia"
                      ? "bg-green-800 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Eficiência
                </button>
                <button
                  onClick={() => setAbaAtiva("consumiveis")}
                  className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
                    abaAtiva === "consumiveis"
                      ? "bg-green-800 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Top Consumíveis
                </button>
                <button
                  onClick={() => setAbaAtiva("arquivados")}
                  className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
                    abaAtiva === "arquivados"
                      ? "bg-green-800 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Pedidos Arquivados
                </button>
              </div>

              {/* Filtros */}
              <div className="flex flex-wrap gap-4 items-end mb-6 p-4 bg-gray-50 rounded-lg">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Data início
                  </label>
                  <input
                    type="date"
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Data fim
                  </label>
                  <input
                    type="date"
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <button
                  onClick={aplicarFiltros}
                  className="bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg text-sm"
                >
                  Aplicar Filtros
                </button>
              </div>

              {/* Conteúdo da aba ativa */}
              <div className="mt-4">
                {abaAtiva === "servicos" && (
                  <div>
                    {carregandoServicosConcluidos ? (
                      <p className="text-center text-gray-500 py-8">
                        A carregar serviços...
                      </p>
                    ) : servicosConcluidos.length === 0 ? (
                      <p className="text-center text-gray-500 py-8">
                        Nenhum serviço concluído no período selecionado.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {servicosConcluidos.map((servico) => {
                          const isExpanded = expandedIdServicos === servico.id;
                          return (
                            <div
                              key={servico.id}
                              className="border border-gray-200 rounded-lg overflow-hidden"
                            >
                              {/* Cabeçalho do acordeão */}
                              <div
                                className={`flex flex-wrap justify-between items-center gap-2 p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                                onClick={() => {
                                  if (!isExpanded)
                                    buscarDetalhesServico(servico.id);
                                  setExpandedIdServicos(
                                    isExpanded ? null : servico.id,
                                  );
                                }}
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`inline-block transition-transform duration-300 ${
                                      isExpanded ? "rotate-90" : ""
                                    }`}
                                  >
                                    ›
                                  </span>
                                  <div className="flex flex-col">
                                    <span className="font-semibold text-gray-800">
                                      Serviço #{servico.id} -{" "}
                                      {servico.cliente_nome || "A carregar..."}
                                    </span>
                                    <span className="text-sm text-gray-500">
                                      Início:{" "}
                                      {new Date(
                                        servico.data_inicio_real,
                                      ).toLocaleDateString("pt-PT")}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex flex-col items-end">
                                  <span className="text-sm text-gray-500">
                                    Conclusão:{" "}
                                    {new Date(
                                      servico.data_fim_real,
                                    ).toLocaleDateString("pt-PT")}
                                  </span>
                                </div>
                              </div>

                              {/* Conteúdo do acordeão */}
                              {isExpanded && (
                                <div className="border-t border-gray-200 p-4 bg-gray-50">
                                  {carregandoDetalheServico[servico.id] ? (
                                    <p className="text-center text-gray-500 py-4">
                                      A carregar detalhes...
                                    </p>
                                  ) : (
                                    (() => {
                                      const detalhe =
                                        detalhesServicos[servico.id];
                                      if (!detalhe)
                                        return (
                                          <p className="text-gray-500 text-center">
                                            Erro ao carregar detalhes
                                          </p>
                                        );

                                      const tarefas = detalhe.tarefas || [];

                                      return (
                                        <div className="space-y-4">
                                          {/* Observações */}
                                          {detalhe.servico?.observacoes && (
                                            <div>
                                              <h4 className="font-semibold text-gray-800">
                                                Observações
                                              </h4>
                                              <p className="text-sm text-gray-600">
                                                {detalhe.servico.observacoes}
                                              </p>
                                            </div>
                                          )}
                                          {tarefas.length === 0 ? (
                                            <p className="text-sm text-gray-500">
                                              Nenhuma tarefa registada.
                                            </p>
                                          ) : (
                                            tarefas.map((tarefa) => (
                                              <div
                                                key={tarefa.id}
                                                className="border rounded-lg p-3 bg-white"
                                              >
                                                <h4 className="font-semibold text-gray-800">
                                                  {tarefa.descricao}
                                                </h4>
                                                <div className="mt-3">
                                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                                                    <p>
                                                      <span className="text-gray-500">
                                                        Data de início:
                                                      </span>{" "}
                                                      {tarefa.data_hora_inicio_real
                                                        ? new Date(
                                                            tarefa.data_hora_inicio_real,
                                                          ).toLocaleDateString(
                                                            "pt-PT",
                                                          )
                                                        : "—"}
                                                    </p>
                                                    <p>
                                                      <span className="text-gray-500">
                                                        Data de fim:
                                                      </span>{" "}
                                                      {tarefa.data_hora_fim_real
                                                        ? new Date(
                                                            tarefa.data_hora_fim_real,
                                                          ).toLocaleDateString(
                                                            "pt-PT",
                                                          )
                                                        : "—"}
                                                    </p>
                                                    <p>
                                                      <span className="text-gray-500">
                                                        Duração real:
                                                      </span>{" "}
                                                      {tarefa.duracao_real !==
                                                        undefined &&
                                                      tarefa.duracao_real !==
                                                        null
                                                        ? `${tarefa.duracao_real} h`
                                                        : tarefa.data_hora_inicio_real &&
                                                            tarefa.data_hora_fim_real
                                                          ? (
                                                              (new Date(
                                                                tarefa.data_hora_fim_real,
                                                              ) -
                                                                new Date(
                                                                  tarefa.data_hora_inicio_real,
                                                                )) /
                                                              3600000
                                                            ).toFixed(2) + " h"
                                                          : "—"}
                                                    </p>
                                                    <p>
                                                      <span className="text-gray-500">
                                                        Duração prevista:
                                                      </span>{" "}
                                                      {tarefa.horas_previstas} h
                                                    </p>
                                                  </div>

                                                  {(tarefa.foto_antes_url ||
                                                    tarefa.foto_depois_url) && (
                                                    <button
                                                      onClick={() =>
                                                        abrirModalFotos(
                                                          tarefa.descricao,
                                                          [
                                                            ...(tarefa.foto_antes_url
                                                              ? [
                                                                  {
                                                                    url: tarefa.foto_antes_url,
                                                                    tipo: "Antes",
                                                                  },
                                                                ]
                                                              : []),
                                                            ...(tarefa.foto_depois_url
                                                              ? [
                                                                  {
                                                                    url: tarefa.foto_depois_url,
                                                                    tipo: "Depois",
                                                                  },
                                                                ]
                                                              : []),
                                                          ],
                                                        )
                                                      }
                                                      className="mt-2 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded"
                                                    >
                                                      Ver fotos
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                            ))
                                          )}

                                          {/* Anomalias */}
                                          {detalhe.anomalias &&
                                            detalhe.anomalias.length > 0 && (
                                              <div>
                                                <h4 className="font-semibold text-gray-800 mb-2">
                                                  Anomalias
                                                </h4>
                                                <div className="space-y-2">
                                                  {detalhe.anomalias.map(
                                                    (anomalia) => (
                                                      <div
                                                        key={anomalia.id}
                                                        className="border border-red-200 rounded-lg p-3 bg-red-50"
                                                      >
                                                        <p className="text-sm font-medium text-red-800">
                                                          {
                                                            anomalia.justificacao
                                                          }
                                                        </p>
                                                        <div className="flex justify-between items-center mt-2">
                                                          <p className="text-xs text-gray-500">
                                                            {new Date(
                                                              anomalia.data_hora,
                                                            ).toLocaleString(
                                                              "pt-PT",
                                                            )}
                                                            {anomalia.tarefa_descricao &&
                                                              ` - ${anomalia.tarefa_descricao}`}
                                                          </p>
                                                          {anomalia.foto_url && (
                                                            <button
                                                              onClick={() =>
                                                                abrirModalFotos(
                                                                  "Foto da anomalia",
                                                                  [
                                                                    {
                                                                      url: anomalia.foto_url,
                                                                      tipo: "Anomalia",
                                                                    },
                                                                  ],
                                                                )
                                                              }
                                                              className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded"
                                                            >
                                                              Ver foto
                                                            </button>
                                                          )}
                                                        </div>
                                                      </div>
                                                    ),
                                                  )}
                                                </div>
                                              </div>
                                            )}

                                          <div className="pt-3 border-t border-gray-200">
                                            <p className="text-sm text-gray-600">
                                              <span className="font-semibold">
                                                Data de conclusão do serviço:
                                              </span>{" "}
                                              {servico.data_fim_real
                                                ? new Date(
                                                    servico.data_fim_real,
                                                  ).toLocaleDateString("pt-PT")
                                                : "—"}
                                            </p>
                                          </div>
                                        </div>
                                      );
                                    })()
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
                {abaAtiva === "rentabilidade" && (
                  <div>
                    {/* Tabela Rentabilidade por Serviço */}
                    <h3 className="font-semibold text-gray-800 mb-3">
                      Rentabilidade por Serviço
                    </h3>

                    {carregandoRentabilidade ? (
                      <p className="text-center text-gray-500 py-8">
                        A carregar dados...
                      </p>
                    ) : rentabilidadeServicos.length === 0 ? (
                      <p className="text-center text-gray-500 py-8">
                        Nenhum serviço concluído no período selecionado.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <div className="space-y-2">
                          {rentabilidadeServicos.length === 0 ? (
                            <p className="text-center text-gray-500 py-8">
                              Nenhum serviço concluído no período selecionado.
                            </p>
                          ) : (
                            rentabilidadeServicos.map((servico) => {
                              const isExpanded =
                                expandedIdRentabilidade === servico.servico_id;
                              const percentagem =
                                servico.valor_faturado > 0
                                  ? (servico.rentabilidade /
                                      servico.valor_faturado) *
                                    100
                                  : 0;

                              return (
                                <div
                                  key={servico.servico_id}
                                  className="border border-gray-200 rounded-lg overflow-hidden"
                                >
                                  {/* Cabeçalho do acordeão */}
                                  <div
                                    className={`flex flex-wrap justify-between items-center gap-2 p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                                    onClick={() =>
                                      setExpandedIdRentabilidade(
                                        isExpanded ? null : servico.servico_id,
                                      )
                                    }
                                  >
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`inline-block transition-transform duration-300 ${
                                          isExpanded ? "rotate-90" : ""
                                        }`}
                                      >
                                        ›
                                      </span>
                                      <div className="flex flex-col">
                                        <span className="font-semibold text-gray-800">
                                          Serviço #{servico.servico_id} -{" "}
                                          {servico.cliente_nome}
                                        </span>
                                        <span className="text-sm text-gray-500">
                                          {servico.data_inicio_real
                                            ? new Date(
                                                servico.data_inicio_real,
                                              ).toLocaleDateString("pt-PT")
                                            : "-"}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="flex flex-col items-end">
                                      <span
                                        className={`text-sm font-bold ${servico.rentabilidade >= 0 ? "text-green-600" : "text-red-600"}`}
                                      >
                                        {servico.rentabilidade >= 0 ? "+" : ""}
                                        {servico.rentabilidade.toFixed(2)} €
                                      </span>
                                      <span
                                        className={`text-xs ${servico.rentabilidade >= 0 ? "text-green-600" : "text-red-600"}`}
                                      >
                                        ({percentagem.toFixed(1)}%)
                                      </span>
                                    </div>
                                  </div>

                                  {/* Conteúdo do acordeão (expansível) */}
                                  {isExpanded && (
                                    <div className="border-t border-gray-200 p-4 bg-gray-50">
                                      <div className="space-y-2">
                                        <div className="flex justify-between py-1">
                                          <span className="text-sm text-gray-600">
                                            Valor Faturado:
                                          </span>
                                          <span className="text-sm font-medium">
                                            {servico.valor_faturado.toFixed(2)}{" "}
                                            €
                                          </span>
                                        </div>
                                        <div className="flex justify-between py-1">
                                          <span className="text-sm text-gray-600">
                                            Custo Mão de Obra:
                                          </span>
                                          <span className="text-sm">
                                            {servico.custo_mao_obra.toFixed(2)}{" "}
                                            €
                                          </span>
                                        </div>
                                        <div className="flex justify-between py-1">
                                          <span className="text-sm text-gray-600">
                                            Custo Equipamentos:
                                          </span>
                                          <span className="text-sm">
                                            {servico.custo_equipamentos.toFixed(
                                              2,
                                            )}{" "}
                                            €
                                          </span>
                                        </div>
                                        <div className="flex justify-between py-1">
                                          <span className="text-sm text-gray-600">
                                            Custo Consumíveis:
                                          </span>
                                          <span className="text-sm">
                                            {servico.custo_consumiveis.toFixed(
                                              2,
                                            )}{" "}
                                            €
                                          </span>
                                        </div>
                                        <div className="border-t border-gray-200 my-2"></div>
                                        <div className="flex justify-between py-1">
                                          <span className="text-sm font-semibold text-gray-800">
                                            Custo Total:
                                          </span>
                                          <span className="text-sm font-semibold">
                                            {servico.custo_total.toFixed(2)} €
                                          </span>
                                        </div>
                                        <div className="flex justify-between py-1">
                                          <span className="text-sm font-semibold text-gray-800">
                                            Rentabilidade:
                                          </span>
                                          <span
                                            className={`text-sm font-bold ${servico.rentabilidade >= 0 ? "text-green-600" : "text-red-600"}`}
                                          >
                                            {servico.rentabilidade >= 0
                                              ? "+"
                                              : ""}
                                            {servico.rentabilidade.toFixed(2)} €
                                            ({percentagem.toFixed(1)}%)
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}

                    {/* Tabela Rentabilidade por Cliente */}
                    <div className="mt-8">
                      <h3 className="font-semibold text-gray-800 mb-3">
                        Rentabilidade por Cliente
                      </h3>

                      {carregandoClientes ? (
                        <p className="text-center text-gray-500 py-8">
                          A carregar dados...
                        </p>
                      ) : rentabilidadeClientes.length === 0 ? (
                        <p className="text-center text-gray-500 py-8">
                          Nenhum cliente com serviços concluídos no período.
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-gray-200">
                          <table className="min-w-full bg-white rounded-lg">
                            <thead className="bg-gray-50 rounded-t-lg">
                              <tr>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase rounded-tl-lg">
                                  Cliente
                                </th>
                                <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                  Total Serviços
                                </th>
                                <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                  Valor Faturado
                                </th>
                                <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                  Custo Total
                                </th>
                                <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase rounded-tr-lg">
                                  Rentabilidade
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                              {rentabilidadeClientes.map((cliente, idx) => (
                                <tr key={idx} className="hover:bg-gray-50">
                                  <td className="px-4 py-2 text-sm text-gray-800">
                                    {cliente.cliente_nome}
                                  </td>
                                  <td className="px-4 py-2 text-sm text-right">
                                    {cliente.total_servicos}
                                  </td>
                                  <td className="px-4 py-2 text-sm text-right">
                                    {cliente.valor_faturado.toFixed(2)} €
                                  </td>
                                  <td className="px-4 py-2 text-sm text-right">
                                    {cliente.custo_total.toFixed(2)} €
                                  </td>
                                  <td
                                    className={`px-4 py-2 text-sm text-right font-bold ${cliente.rentabilidade >= 0 ? "text-green-600" : "text-red-600"}`}
                                  >
                                    {cliente.rentabilidade >= 0 ? "+" : ""}
                                    {cliente.rentabilidade.toFixed(2)} €
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {abaAtiva === "eficiencia" && (
                  <div>
                    <h3 className="font-semibold text-gray-800 mb-3">
                      Eficiência por Serviço
                    </h3>

                    {carregandoEficiencia ? (
                      <p className="text-center text-gray-500 py-8">
                        A carregar dados...
                      </p>
                    ) : eficienciaPorServico.length === 0 ? (
                      <p className="text-center text-gray-500 py-8">
                        Nenhum serviço concluído no período selecionado.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {eficienciaPorServico.map((servico) => {
                          const isExpanded = expandedId === servico.servico_id;
                          return (
                            <div
                              key={servico.servico_id}
                              className="border border-gray-200 rounded-lg overflow-hidden"
                            >
                              {/* Cabeçalho do acordeão */}
                              <div
                                className={`flex flex-wrap justify-between items-center gap-2 p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                                onClick={() =>
                                  setExpandedId(
                                    isExpanded ? null : servico.servico_id,
                                  )
                                }
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`inline-block transition-transform duration-300 ${
                                      isExpanded ? "rotate-90" : ""
                                    }`}
                                  >
                                    ›
                                  </span>
                                  <div className="flex flex-col">
                                    <span className="font-semibold text-gray-800">
                                      Serviço #{servico.servico_id} -{" "}
                                      {servico.cliente_nome}
                                    </span>
                                    <span className="text-sm text-gray-500">
                                      {new Date(
                                        servico.data_inicio_real,
                                      ).toLocaleDateString("pt-PT")}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span
                                    className={`text-sm font-medium ${servico.media_eficiencia >= 80 ? "text-green-600" : servico.media_eficiencia >= 60 ? "text-yellow-600" : "text-red-600"}`}
                                  >
                                    Média:{" "}
                                    {servico.media_eficiencia
                                      ? `${servico.media_eficiencia.toFixed(1)}%`
                                      : "-"}
                                  </span>
                                </div>
                              </div>

                              {/* Conteúdo do acordeão (expansível) */}
                              {isExpanded && (
                                <div className="border-t border-gray-200 p-4 bg-gray-50">
                                  <div className="overflow-x-auto">
                                    <table className="min-w-full bg-white border border-gray-200 rounded-lg">
                                      <thead className="bg-gray-50">
                                        <tr>
                                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                            Tarefa
                                          </th>
                                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                            Horas Previstas
                                          </th>
                                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                            Horas Efectivas
                                          </th>
                                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                            Desvio
                                          </th>
                                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                            Eficiência (%)
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-gray-200">
                                        {servico.tarefas.map((tarefa, idx) => (
                                          <tr
                                            key={idx}
                                            className="hover:bg-gray-50"
                                          >
                                            <td className="px-4 py-2 text-sm text-gray-600">
                                              {tarefa.tarefa_nome}
                                            </td>
                                            <td className="px-4 py-2 text-sm text-right">
                                              {tarefa.horas_previstas.toFixed(
                                                2,
                                              )}{" "}
                                              h
                                            </td>
                                            <td className="px-4 py-2 text-sm text-right">
                                              {tarefa.horas_efectivas
                                                ? `${tarefa.horas_efectivas.toFixed(2)} h`
                                                : "-"}
                                            </td>
                                            <td className="px-4 py-2 text-sm text-right">
                                              <span
                                                className={
                                                  tarefa.desvio < 0
                                                    ? "text-green-600"
                                                    : tarefa.desvio > 0
                                                      ? "text-red-600"
                                                      : ""
                                                }
                                              >
                                                {tarefa.desvio > 0
                                                  ? `+${tarefa.desvio.toFixed(2)}`
                                                  : tarefa.desvio.toFixed(
                                                      2,
                                                    )}{" "}
                                                h
                                              </span>
                                            </td>
                                            <td className="px-4 py-2 text-sm text-right font-medium">
                                              {tarefa.eficiencia_percentual
                                                ? `${tarefa.eficiencia_percentual.toFixed(1)}%`
                                                : "-"}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
                {abaAtiva === "consumiveis" && (
                  <div>
                    {carregandoConsumiveis ? (
                      <p className="text-center text-gray-500 py-8">
                        A carregar dados...
                      </p>
                    ) : topConsumiveis.length === 0 ? (
                      <p className="text-center text-gray-500 py-8">
                        Nenhum consumível utilizado no período selecionado.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-gray-200">
                        <table className="min-w-full bg-white rounded-lg">
                          <thead className="bg-gray-50 rounded-t-lg">
                            <tr>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase rounded-tl-lg">
                                Consumível
                              </th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                Unidade
                              </th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                Quantidade Total
                              </th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase rounded-tr-lg">
                                Custo Total
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {topConsumiveis.map((item, idx) => (
                              <tr key={idx} className="hover:bg-gray-50">
                                <td className="px-4 py-2 text-sm text-gray-800">
                                  {item.nome}
                                </td>
                                <td className="px-4 py-2 text-sm text-gray-600">
                                  {item.unidade}
                                </td>
                                <td className="px-4 py-2 text-sm text-right">
                                  {item.quantidade_total.toFixed(2)}
                                </td>
                                <td className="px-4 py-2 text-sm text-right font-medium">
                                  {item.custo_total.toFixed(2)} €
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
                {abaAtiva === "arquivados" && (
                  <div>
                    {carregandoArquivados ? (
                      <p className="text-center text-gray-500 py-8">
                        A carregar dados...
                      </p>
                    ) : (
                      <>
                        {/* Cartão principal */}
                        <div className="bg-stone-100 p-4 rounded-xl shadow text-center mb-6">
                          <div className="text-2xl font-bold text-stone-800">
                            {dadosArquivados.totalArquivados} de{" "}
                            {dadosArquivados.totalPedidos}
                          </div>
                          <div className="text-sm text-stone-700">
                            Pedidos arquivados (
                            {dadosArquivados.percentagemArquivados.toFixed(1)}%)
                          </div>
                        </div>

                        {/* Tabela de motivos */}
                        <h4 className="font-semibold text-gray-800 mb-3">
                          Motivos de arquivamento
                        </h4>
                        {dadosArquivados.motivos.length === 0 ? (
                          <p className="text-gray-500 text-center py-4">
                            Nenhum pedido arquivado no período.
                          </p>
                        ) : (
                          <div className="overflow-x-auto rounded-lg border border-gray-200">
                            <table className="min-w-full bg-white">
                              <thead className="bg-gray-50">
                                <tr>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                    Motivo
                                  </th>
                                  <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                    Quantidade
                                  </th>
                                  <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                    Percentagem
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-200">
                                {dadosArquivados.motivos.map((motivo, idx) => (
                                  <tr key={idx} className="hover:bg-gray-50">
                                    <td className="px-4 py-2 text-sm text-gray-800">
                                      {motivo.observacao}
                                    </td>
                                    <td className="px-4 py-2 text-sm text-right">
                                      {motivo.quantidade}
                                    </td>
                                    <td className="px-4 py-2 text-sm text-right font-medium">
                                      {motivo.percentagem.toFixed(1)}%
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Modal de fotos */}
            {modalFotos.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-auto">
                  <h3 className="text-xl font-bold mb-4">
                    {modalFotos.titulo}
                  </h3>
                  <div className="space-y-4">
                    {modalFotos.fotos.length === 0 ? (
                      <p className="text-gray-500">Não há fotos disponíveis.</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-4">
                        {modalFotos.fotos.map((foto, idx) => (
                          <div key={idx} className="text-center">
                            <img
                              src={foto.url}
                              alt={foto.tipo}
                              className="max-w-full max-h-96 object-contain border rounded mx-auto"
                            />
                            <p className="text-xs text-gray-500 mt-1 capitalize">
                              {foto.tipo}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex justify-end mt-4">
                    <button
                      onClick={fecharModalFotos}
                      className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="bg-gray-50 px-6 py-4 text-center text-xs text-gray-500 border-t border-gray-200">
            Protótipo académico desenvolvido no âmbito do projeto final de curso
            de Licenciatura em Engenharia Informática para a Universidade
            Aberta.
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminRelatorios;
