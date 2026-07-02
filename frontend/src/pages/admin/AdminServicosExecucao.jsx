import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminServicosExecucao() {
  const navigate = useNavigate();
  const [servicos, setServicos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [detalhes, setDetalhes] = useState({});
  const [carregandoDetalhe, setCarregandoDetalhe] = useState({});
  const [modalFotos, setModalFotos] = useState({
    open: false,
    titulo: "",
    fotos: [], // array de { url, tipo }
  });
  const [anoSelecionado, setAnoSelecionado] = useState("");
  const [mesSelecionado, setMesSelecionado] = useState("");

  // Carrega a lista de serviços em execução (ordenada por data de início real)
  useEffect(() => {
    const fetchServicos = async () => {
      try {
        const res = await api.get("/api/servicos?estado=em execução");
        const servicosOrdenados = res.data.sort(
          (a, b) => new Date(a.data_inicio_real) - new Date(b.data_inicio_real),
        );
        setServicos(servicosOrdenados);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar serviços em execução");
      } finally {
        setCarregando(false);
      }
    };
    fetchServicos();
  }, []);

  // Busca detalhes completos de um serviço (tarefas com fotos, anomalias) ao expandir
  const buscarDetalhes = async (servicoId) => {
    if (detalhes[servicoId]) return;
    setCarregandoDetalhe((prev) => ({ ...prev, [servicoId]: true }));
    try {
      const res = await api.get(`/api/servicos/${servicoId}`);
      setDetalhes((prev) => ({ ...prev, [servicoId]: res.data }));
    } catch (err) {
      console.error(err);
    } finally {
      setCarregandoDetalhe((prev) => ({ ...prev, [servicoId]: false }));
    }
  };

  // Retorna o estado de uma tarefa (texto e cor) com base nos timestamps reais
  const getTarefaStatus = (tarefa) => {
    if (tarefa.data_hora_fim_real) {
      return { texto: "Concluída", cor: "bg-green-100 text-green-700" };
    }
    if (tarefa.data_hora_inicio_real) {
      return { texto: "Em execução", cor: "bg-blue-100 text-blue-700" };
    }
    return { texto: "Não iniciada", cor: "bg-gray-100 text-gray-600" };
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

  // Retorna lista de anos para o filtro (ano atual e próximos dois anos)
  const getAnosOpcoes = () => {
    const anoAtual = new Date().getFullYear();
    return [anoAtual, anoAtual + 1, anoAtual + 2];
  };

  // Retorna lista de meses para o filtro
  const getMesesOpcoes = () => {
    return [
      "Janeiro",
      "Fevereiro",
      "Março",
      "Abril",
      "Maio",
      "Junho",
      "Julho",
      "Agosto",
      "Setembro",
      "Outubro",
      "Novembro",
      "Dezembro",
    ];
  };

  // Filtra serviços em execução por ano e mês (prioriza data_inicio_real)
  const servicosFiltrados = servicos.filter((servico) => {
    const dataReferencia =
      servico.data_inicio_real || servico.data_inicio_prevista;
    if (!dataReferencia) return true;

    const data = new Date(dataReferencia);
    const ano = data.getFullYear();
    const mes = data.getMonth();

    if (anoSelecionado && ano !== parseInt(anoSelecionado)) return false;
    if (mesSelecionado !== "" && mes !== parseInt(mesSelecionado)) return false;

    return true;
  });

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
              Serviços em Execução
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
            {erro && (
              <div className="bg-red-100 text-red-700 p-3 rounded mb-4">
                {erro}
              </div>
            )}
            <div className="flex gap-4 mb-4">
              {/* Filtro por Mês */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Mês
                </label>
                <select
                  value={mesSelecionado}
                  onChange={(e) => setMesSelecionado(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-40"
                >
                  <option value="">Todos</option>
                  {getMesesOpcoes().map((mes, index) => (
                    <option key={index} value={index}>
                      {mes}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filtro por Ano */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Ano
                </label>
                <select
                  value={anoSelecionado}
                  onChange={(e) => setAnoSelecionado(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-32"
                >
                  <option value="">Todos</option>
                  {getAnosOpcoes().map((ano) => (
                    <option key={ano} value={ano}>
                      {ano}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {carregando ? (
              <p className="text-center text-gray-500">
                A carregar serviços...
              </p>
            ) : servicosFiltrados.length === 0 ? (
              <p className="text-center text-gray-500">
                {anoSelecionado || mesSelecionado
                  ? "Nenhum serviço em execução para o período selecionado."
                  : "Nenhum serviço em execução."}
              </p>
            ) : (
              <div className="space-y-2">
                {servicosFiltrados.map((servico) => {
                  const isExpanded = expandedId === servico.id;
                  return (
                    <div
                      key={servico.id}
                      className="border border-gray-200 rounded-lg overflow-hidden"
                    >
                      <div
                        className={`flex justify-between items-center p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                        onClick={() => {
                          if (!isExpanded) {
                            buscarDetalhes(servico.id);
                          }
                          setExpandedId(isExpanded ? null : servico.id);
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
                          <span className="font-semibold text-gray-800">
                            Serviço #{servico.id}
                          </span>
                        </div>
                        <span className="text-sm text-gray-500">
                          {servico.data_inicio_real
                            ? new Date(
                                servico.data_inicio_real,
                              ).toLocaleDateString("pt-PT")
                            : "—"}
                        </span>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          {carregandoDetalhe[servico.id] ? (
                            <p className="text-gray-500 text-sm">
                              A carregar detalhes...
                            </p>
                          ) : (
                            (() => {
                              const detalhe = detalhes[servico.id];
                              if (!detalhe)
                                return (
                                  <p className="text-gray-500 text-sm">
                                    Erro ao carregar detalhes
                                  </p>
                                );

                              const servicoData = detalhe.servico;
                              const funcionarios = detalhe.funcionarios || [];

                              return (
                                <div className="space-y-4">
                                  {/* Cliente */}
                                  <div>
                                    <h4 className="font-semibold text-gray-800">
                                      Cliente
                                    </h4>
                                    <p>{servicoData.cliente_nome || "—"}</p>
                                    <p className="text-sm text-gray-600">
                                      Email: {servicoData.cliente_email || "—"}
                                    </p>
                                    <p className="text-sm text-gray-600">
                                      Telefone:{" "}
                                      {servicoData.cliente_telefone || "—"}
                                    </p>
                                  </div>

                                  {/* Datas */}
                                  <div>
                                    <h4 className="font-semibold text-gray-800">
                                      Datas
                                    </h4>
                                    <p className="text-sm">
                                      Prevista:{" "}
                                      {servicoData.data_inicio_prevista
                                        ? new Date(
                                            servicoData.data_inicio_prevista,
                                          ).toLocaleDateString("pt-PT")
                                        : "—"}{" "}
                                      -{" "}
                                      {servicoData.data_fim_prevista
                                        ? new Date(
                                            servicoData.data_fim_prevista,
                                          ).toLocaleDateString("pt-PT")
                                        : "—"}
                                    </p>
                                    {servicoData.data_inicio_real && (
                                      <p className="text-sm">
                                        Real:{" "}
                                        {new Date(
                                          servicoData.data_inicio_real,
                                        ).toLocaleDateString("pt-PT")}{" "}
                                        -{" "}
                                        {servicoData.data_fim_real
                                          ? new Date(
                                              servicoData.data_fim_real,
                                            ).toLocaleDateString("pt-PT")
                                          : "em curso"}
                                      </p>
                                    )}
                                  </div>

                                  {/* Funcionários alocados */}
                                  {funcionarios.length > 0 && (
                                    <div>
                                      <h4 className="font-semibold text-gray-800 mb-2">
                                        Funcionários alocados
                                      </h4>
                                      <div className="space-y-1">
                                        {funcionarios.map((f) => (
                                          <p
                                            key={f.funcionario_id}
                                            className="text-sm"
                                          >
                                            {f.nome ||
                                              f.funcionario_nome ||
                                              "—"}
                                          </p>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Tarefas */}
                                  {detalhe.tarefas &&
                                    detalhe.tarefas.length > 0 && (
                                      <div>
                                        <h4 className="font-semibold text-gray-800 mb-2">
                                          Tarefas
                                        </h4>
                                        <div className="space-y-3">
                                          {detalhe.tarefas.map((tarefa) => {
                                            const status =
                                              getTarefaStatus(tarefa);
                                            let duracaoReal = null;
                                            if (
                                              tarefa.data_hora_inicio_real &&
                                              tarefa.data_hora_fim_real
                                            ) {
                                              const inicio = new Date(
                                                tarefa.data_hora_inicio_real,
                                              );
                                              const fim = new Date(
                                                tarefa.data_hora_fim_real,
                                              );
                                              duracaoReal =
                                                (fim - inicio) / (1000 * 3600);
                                            }
                                            return (
                                              <div
                                                key={tarefa.id}
                                                className="border rounded-lg p-3 bg-white"
                                              >
                                                <div className="flex justify-between items-start">
                                                  <div>
                                                    <p className="font-medium">
                                                      {tarefa.descricao}
                                                    </p>
                                                  </div>
                                                  <span
                                                    className={`text-xs px-2 py-0.5 rounded-full ${status.cor}`}
                                                  >
                                                    {status.texto}
                                                  </span>
                                                </div>

                                                <div className="mt-2 space-y-2">
                                                  {/* Duração prevista */}
                                                  <p className="text-sm">
                                                    <span className="text-gray-500">
                                                      Duração prevista:
                                                    </span>{" "}
                                                    {tarefa.horas_previstas} h
                                                  </p>

                                                  {/* Duração real (calculada) */}
                                                  {duracaoReal !== null && (
                                                    <p className="text-sm">
                                                      <span className="text-gray-500">
                                                        Duração efectiva:
                                                      </span>{" "}
                                                      {duracaoReal.toFixed(2)} h
                                                    </p>
                                                  )}

                                                  {/* Horário real (se iniciada) */}
                                                  {tarefa.data_hora_inicio_real && (
                                                    <div className="flex flex-wrap gap-4 text-sm">
                                                      <span>
                                                        <span className="text-gray-500">
                                                          Início:
                                                        </span>{" "}
                                                        {new Date(
                                                          tarefa.data_hora_inicio_real,
                                                        ).toLocaleTimeString(
                                                          "pt-PT",
                                                          {
                                                            hour: "2-digit",
                                                            minute: "2-digit",
                                                          },
                                                        )}
                                                      </span>
                                                      {tarefa.data_hora_fim_real && (
                                                        <>
                                                          <span>
                                                            <span className="text-gray-500">
                                                              Fim:
                                                            </span>{" "}
                                                            {new Date(
                                                              tarefa.data_hora_fim_real,
                                                            ).toLocaleTimeString(
                                                              "pt-PT",
                                                              {
                                                                hour: "2-digit",
                                                                minute:
                                                                  "2-digit",
                                                              },
                                                            )}
                                                          </span>
                                                          <span>
                                                            <span className="text-gray-500">
                                                              Total:
                                                            </span>{" "}
                                                            {duracaoReal.toFixed(
                                                              2,
                                                            )}{" "}
                                                            h
                                                          </span>
                                                        </>
                                                      )}
                                                    </div>
                                                  )}
                                                </div>

                                                {/* Botões de fotos */}
                                                <div className="mt-2 flex flex-wrap gap-2">
                                                  {tarefa.foto_antes_url && (
                                                    <button
                                                      onClick={() =>
                                                        abrirModalFotos(
                                                          `Foto de início - ${tarefa.descricao}`,
                                                          [
                                                            {
                                                              url: tarefa.foto_antes_url,
                                                              tipo: "Início",
                                                            },
                                                          ],
                                                        )
                                                      }
                                                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded"
                                                    >
                                                      Ver foto de início
                                                    </button>
                                                  )}
                                                  {tarefa.foto_depois_url && (
                                                    <button
                                                      onClick={() =>
                                                        abrirModalFotos(
                                                          `Foto de fim - ${tarefa.descricao}`,
                                                          [
                                                            {
                                                              url: tarefa.foto_depois_url,
                                                              tipo: "Fim",
                                                            },
                                                          ],
                                                        )
                                                      }
                                                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded"
                                                    >
                                                      Ver foto de fim
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}

                                  {/* Anomalias */}
                                  {detalhe.anomalias &&
                                    detalhe.anomalias.length > 0 && (
                                      <div>
                                        <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                                          <span>Anomalias</span>
                                        </h4>
                                        <div className="space-y-2">
                                          {detalhe.anomalias.map((anomalia) => (
                                            <div
                                              key={anomalia.id}
                                              className="border border-red-200 rounded-lg p-3 bg-red-50"
                                            >
                                              <p className="text-sm font-medium text-red-800">
                                                {anomalia.justificacao}
                                              </p>
                                              <div className="flex justify-between items-center mt-2">
                                                <p className="text-xs text-gray-500">
                                                  {new Date(
                                                    anomalia.data_hora,
                                                  ).toLocaleString("pt-PT")}
                                                  {anomalia.funcionario_nome &&
                                                    ` - ${anomalia.funcionario_nome}`}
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
                                          ))}
                                        </div>
                                      </div>
                                    )}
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

export default AdminServicosExecucao;
