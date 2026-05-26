import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminServicosAgendados() {
  const navigate = useNavigate();
  const [servicos, setServicos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [detalhes, setDetalhes] = useState({});
  const [carregandoDetalhe, setCarregandoDetalhe] = useState({});
  const [anoSelecionado, setAnoSelecionado] = useState("");
  const [mesSelecionado, setMesSelecionado] = useState("");

  useEffect(() => {
    const fetchServicos = async () => {
      try {
        const res = await api.get("/api/servicos?estado=agendado");
        const servicosOrdenados = res.data.sort(
          (a, b) =>
            new Date(a.data_inicio_prevista) - new Date(b.data_inicio_prevista),
        );
        setServicos(servicosOrdenados);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar serviços agendados");
      } finally {
        setCarregando(false);
      }
    };
    fetchServicos();
  }, []);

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

  const getAnosOpcoes = () => {
    const anoAtual = new Date().getFullYear();
    return [anoAtual, anoAtual + 1, anoAtual + 2];
  };

  const servicosFiltrados = servicos.filter((servico) => {
    const data = new Date(servico.data_inicio_prevista);
    const ano = data.getFullYear();
    const mes = data.getMonth();

    if (anoSelecionado && ano !== parseInt(anoSelecionado)) return false;
    if (mesSelecionado !== "" && mes !== parseInt(mesSelecionado)) return false;

    return true;
  });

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
              Serviços Agendados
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
                      {" "}
                      {/* value = index (número) */}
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
                Nenhum serviço agendado.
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
                        <span className="font-semibold text-gray-800">
                          Serviço #{servico.id}
                        </span>
                        <span className="text-sm text-gray-500">
                          {new Date(
                            servico.data_inicio_prevista,
                          ).toLocaleDateString("pt-PT")}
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
                              const tarefas = detalhe.tarefas || [];
                              const funcionarios = detalhe.funcionarios || [];
                              const equipamentos = detalhe.equipamentos || [];
                              const consumiveis = detalhe.consumiveis || [];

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
                                        {new Date(
                                          servicoData.data_fim_real,
                                        ).toLocaleDateString("pt-PT")}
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
                                            {f.funcionario_nome || f.nome}
                                          </p>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Equipamentos alocados */}
                                  {equipamentos.length > 0 && (
                                    <div>
                                      <h4 className="font-semibold text-gray-800 mb-2">
                                        Equipamentos alocados
                                      </h4>
                                      <div className="space-y-1">
                                        {equipamentos.map((e) => (
                                          <p key={e.id} className="text-sm">
                                            {e.equipamento_nome} -{" "}
                                            {e.horas_utilizadas} horas
                                          </p>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Consumíveis alocados */}
                                  {consumiveis.length > 0 && (
                                    <div>
                                      <h4 className="font-semibold text-gray-800 mb-2">
                                        Consumíveis alocados
                                      </h4>
                                      <div className="space-y-1">
                                        {consumiveis.map((c) => (
                                          <p key={c.id} className="text-sm">
                                            {c.consumivel_nome}:{" "}
                                            {c.quantidade_usada}{" "}
                                            {c.unidade || "unidades"}
                                          </p>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Tarefas */}
                                  {tarefas.length > 0 && (
                                    <div>
                                      <h4 className="font-semibold text-gray-800 mb-2">
                                        Tarefas
                                      </h4>
                                      <div className="space-y-2">
                                        {tarefas.map((tarefa) => (
                                          <div
                                            key={tarefa.id}
                                            className="border rounded-lg p-3 bg-white"
                                          >
                                            <p className="font-medium">
                                              {tarefa.descricao}
                                            </p>
                                            <p className="text-sm text-gray-600">
                                              Duração prevista:{" "}
                                              {tarefa.horas_previstas} horas
                                            </p>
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

export default AdminServicosAgendados;
