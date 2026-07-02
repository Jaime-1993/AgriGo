import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

// Extrai serviço personalizado (Outro) das observações do pedido
function extrairOutroServico(observacoes) {
  if (!observacoes) return null;
  const regex = /Outro serviço:\s*(.*?)\s*Quantidade:\s*([\d.]+)\s*m²/i;
  const match = observacoes.match(regex);
  if (match) {
    return {
      descricao: match[1].trim(),
      quantidade: parseFloat(match[2]),
    };
  }
  return null;
}

function AdminPedidosRejeitados() {
  const navigate = useNavigate();
  const [pedidos, setPedidos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [modalOrcamento, setModalOrcamento] = useState({
    open: false,
    pedido: null,
  });
  const [itensOrcamento, setItensOrcamento] = useState([]);

  const [servicosCatalogo, setServicosCatalogo] = useState([]);
  const [novoServicoSelecionado, setNovoServicoSelecionado] = useState("");
  const [novaQuantidade, setNovaQuantidade] = useState(1);

  const [carregandoModal, setCarregandoModal] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "" });
  const [versoesOrcamento, setVersoesOrcamento] = useState({});
  const [modalArquivar, setModalArquivar] = useState({
    open: false,
    pedidoId: null,
  });

  // Carrega a lista de pedidos com orçamento rejeitado (sem nova versão)
  useEffect(() => {
    const fetchPedidos = async () => {
      try {
        const res = await api.get("/api/pedidos/admin/orcamentos-rejeitados");
        setPedidos(res.data);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar orçamentos rejeitados");
      } finally {
        setCarregando(false);
      }
    };
    fetchPedidos();
  }, []);

  // Carrega o catálogo de serviços parametrizados (usado no modal de orçamento)
  useEffect(() => {
    const fetchServicos = async () => {
      try {
        const res = await api.get("/api/servicos-param");
        setServicosCatalogo(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchServicos();
  }, []);

  // Obtém a lista de tarefas associadas a um serviço parametrizado (para o orçamento)
  const buscarTarefasServico = async (servicoId) => {
    try {
      const res = await api.get(`/api/servicos-param/${servicoId}/tarefas`);
      return res.data;
    } catch (err) {
      console.error(err);
      return [];
    }
  };

  // Abre o modal de criação de orçamento e carrega os serviços do pedido com as respectivas tarefas
  const abrirModalOrcamento = async (pedido) => {
    setCarregandoModal(true);
    const itensBase = [];
    for (const s of pedido.servicos || []) {
      const tarefas = await buscarTarefasServico(s.servico_parametrizado_id);
      let precoUnitario = 0;
      let duracaoTotal = 0;
      for (const t of tarefas) {
        precoUnitario += parseFloat(t.custo_estimado);
        duracaoTotal += parseFloat(t.duracao_estimada_horas);
      }
      const quantidade = parseFloat(s.quantidade);
      const subtotal = quantidade * precoUnitario;

      itensBase.push({
        servico_parametrizado_id: s.servico_parametrizado_id,
        nome: s.nome,
        quantidade: quantidade,
        preco_unitario: precoUnitario,
        subtotal: subtotal,
        tarefas: tarefas.map((t) => ({
          nome: t.nome,
          duracao_por_m2: parseFloat(t.duracao_estimada_horas),
          custo_por_m2: parseFloat(t.custo_estimado),
        })),
        duracao_total_por_m2: duracaoTotal,
      });
    }

    const outro = extrairOutroServico(pedido.observacoes);
    if (outro) {
      itensBase.push({
        servico_parametrizado_id: 999,
        nome: `Outro: ${outro.descricao}`,
        quantidade: outro.quantidade,
        preco_unitario: 0,
        subtotal: 0,
        tarefas: [],
        duracao_total_por_m2: 0,
        isOutro: true,
        duracao: 0,
      });
    }

    setItensOrcamento(itensBase);
    setModalOrcamento({ open: true, pedido });
    setCarregandoModal(false);
  };

  // Adiciona um novo serviço (do catálogo) ao orçamento, evitando duplicados
  const handleAddServico = async () => {
    if (!novoServicoSelecionado) return;
    const servico = servicosCatalogo.find(
      (s) => s.id == novoServicoSelecionado,
    );
    if (!servico) return;

    const jaExiste = itensOrcamento.some(
      (item) => item.servico_parametrizado_id === servico.id,
    );
    if (jaExiste) {
      showToast(
        `Serviço "${servico.nome}" já foi adicionado a este orçamento.`,
        "error",
      );
      setNovoServicoSelecionado("");
      return;
    }

    if (servico.id === 999) {
      const novoItem = {
        servico_parametrizado_id: 999,
        nome: servico.nome,
        quantidade: 1,
        preco_unitario: 0,
        subtotal: 0,
        tarefas: [],
        duracao_total_por_m2: 0,
        isOutro: true,
        duracao: 0,
      };
      setItensOrcamento((prev) => [...prev, novoItem]);
      setNovoServicoSelecionado("");
      return;
    }

    const tarefas = await buscarTarefasServico(servico.id);
    let duracaoTotal = 0;
    let custoTotal = 0;
    const tarefasDetalhadas = tarefas.map((t) => ({
      nome: t.nome,
      duracao_por_m2: parseFloat(t.duracao_estimada_horas),
      custo_por_m2: parseFloat(t.custo_estimado),
    }));
    for (const t of tarefasDetalhadas) {
      duracaoTotal += t.duracao_por_m2;
      custoTotal += t.custo_por_m2;
    }

    const quantidadeNum = parseFloat(novaQuantidade) || 0;

    const novoItem = {
      servico_parametrizado_id: servico.id,
      nome: servico.nome,
      quantidade: quantidadeNum,
      preco_unitario: custoTotal,
      subtotal: quantidadeNum * custoTotal,
      tarefas: tarefasDetalhadas,
      duracao_total_por_m2: duracaoTotal,
    };
    setItensOrcamento((prev) => [...prev, novoItem]);
    setNovoServicoSelecionado("");
    setNovaQuantidade(1);
  };

  // Remove um item do orçamento
  const handleRemoveItem = (index) => {
    setItensOrcamento((prev) => prev.filter((_, i) => i !== index));
  };

  // Atualiza a quantidade (m²) de um item do orçamento e recalcula o subtotal sugerido
  const handleQuantidadeChange = (index, novaQuantidade) => {
    const novosItens = [...itensOrcamento];
    const item = novosItens[index];
    if (item.isOutro) {
      item.quantidade = novaQuantidade;
      item.subtotal = 0;
    } else {
      item.quantidade = novaQuantidade;
      let custoTotalSugerido = 0;
      for (const t of item.tarefas) {
        custoTotalSugerido += t.custo_por_m2;
      }
      item.subtotal = novaQuantidade * custoTotalSugerido;
    }
    setItensOrcamento(novosItens);
  };

  // Atualiza manualmente o subtotal de um item do orçamento
  const handleSubtotalChange = (index, novoSubtotal) => {
    const novosItens = [...itensOrcamento];
    novosItens[index].subtotal = parseFloat(novoSubtotal);
    setItensOrcamento(novosItens);
  };

  // Atualiza a duração (horas) de um serviço personalizado no orçamento
  const handleDuracaoChange = (index, novaDuracao) => {
    const novosItens = [...itensOrcamento];
    novosItens[index].duracao = parseFloat(novaDuracao);
    setItensOrcamento(novosItens);
  };

  // Calcula o valor total do orçamento (soma dos subtotais)
  const calcularTotal = () => {
    return itensOrcamento.reduce((acc, item) => acc + (item.subtotal || 0), 0);
  };

  // Calcula a duração total estimada do orçamento (em horas)
  const calcularDuracaoTotal = () => {
    let totalHoras = 0;
    for (const item of itensOrcamento) {
      if (item.isOutro) {
        totalHoras += item.duracao || 0;
      } else {
        totalHoras += (item.duracao_total_por_m2 || 0) * item.quantidade;
      }
    }
    return totalHoras;
  };

  // Envia o orçamento para o backend (cria nova versão) e actualiza a lista de pedidos rejeitados
  const handleEnviarOrcamento = async () => {
    try {
      const payload = {
        pedidoId: modalOrcamento.pedido.id,
        duracaoEstimadaHoras: calcularDuracaoTotal(),
        itens: itensOrcamento.map((item) => {
          if (item.isOutro || item.servico_parametrizado_id === 999) {
            return {
              servico_parametrizado_id: 999,
              quantidade: item.duracao,
              preco_unitario: item.subtotal / item.duracao,
            };
          }
          return {
            servico_parametrizado_id: item.servico_parametrizado_id,
            quantidade: item.quantidade,
            preco_unitario: item.preco_unitario,
          };
        }),
      };
      await api.post("/api/orcamentos", payload);
      setToast({ message: "Orçamento enviado com sucesso!", type: "success" });
      setTimeout(() => setToast({ message: "", type: "" }), 3000);
      setModalOrcamento({ open: false, pedido: null });
      const res = await api.get("/api/pedidos/admin/orcamentos-rejeitados");
      setPedidos(res.data);
    } catch (err) {
      const erroMsg = err.response?.data?.erro || "Erro ao enviar orçamento";
      setToast({ message: erroMsg, type: "error" });
      setTimeout(() => setToast({ message: "", type: "" }), 3000);
    }
  };

  // Formata data ISO para DD/MM/YYYY (com opção de incluir hora)
  const formatarData = (dataISO, incluirHora = false) => {
    if (!dataISO) return "";
    const d = new Date(dataISO);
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

  // Exibe uma notificação temporária (erro/sucesso)
  const showToast = (message, type = "error") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "" }), 3000);
  };

  // Busca o histórico de todas as versões de orçamento de um pedido
  const buscarHistoricoOrcamentos = async (pedidoId) => {
    if (versoesOrcamento[pedidoId]) return;
    try {
      const response = await api.get(
        `/api/orcamentos/pedido/${pedidoId}/versoes`,
      );
      setVersoesOrcamento((prev) => ({
        ...prev,
        [pedidoId]: response.data,
      }));
      console.log(`Histórico do pedido ${pedidoId}:`, response.data);
    } catch (err) {
      console.error(`Erro ao buscar histórico do pedido ${pedidoId}:`, err);
    }
  };

  // Abre o modal de confirmação para arquivar um pedido
  const handleArquivar = (pedidoId) => {
    setModalArquivar({ open: true, pedidoId });
  };

  // Confirma o arquivamento do pedido (motivo rejeição) e recarrega a lista
  const confirmarArquivar = async () => {
    const { pedidoId } = modalArquivar;
    if (!pedidoId) return;

    try {
      await api.put(`/api/pedidos/${pedidoId}/arquivar`, {
        motivo: "rejeicao",
      });

      setModalArquivar({ open: false, pedidoId: null });
      showToast("Pedido arquivado com sucesso", "success");

      const res = await api.get("/api/pedidos/admin/orcamentos-rejeitados");
      setPedidos(res.data);
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.erro || "Erro ao arquivar pedido", "error");
    }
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
              Orçamentos Rejeitados
            </h2>
          </div>

          <div className="px-6 pt-4">
            <button
              onClick={() => navigate("/administrador/pedidos")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
            </button>
          </div>

          <div className="p-6">
            {toast.message && (
              <div
                className={`p-3 rounded mb-4 ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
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
              <p className="text-center text-gray-500">
                A carregar orçamentos...
              </p>
            ) : pedidos.length === 0 ? (
              <p className="text-center text-gray-500">
                Não há orçamentos rejeitados.
              </p>
            ) : (
              <div className="space-y-2">
                {pedidos.map((pedido) => {
                  const isExpanded = expandedId === pedido.id;
                  return (
                    <div
                      key={pedido.id}
                      className="border border-gray-200 rounded-lg overflow-hidden"
                    >
                      <div
                        className={`flex flex-wrap justify-between items-center p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                        onClick={() => {
                          if (!isExpanded) {
                            buscarHistoricoOrcamentos(pedido.id);
                          }
                          setExpandedId(isExpanded ? null : pedido.id);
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
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <span className="font-semibold text-gray-800">
                              Pedido #{pedido.id}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                              rejeitado
                            </span>
                          </div>
                        </div>
                        <div className="text-sm text-gray-500">
                          {formatarData(pedido.data_criacao, true)}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          <div className="space-y-4">
                            <div>
                              <h4 className="font-semibold text-gray-800">
                                Cliente
                              </h4>
                              <p>{pedido.cliente_nome}</p>
                              <p className="text-sm text-gray-600">
                                Email: {pedido.cliente_email || "—"}
                              </p>
                              <p className="text-sm text-gray-600">
                                Telefone: {pedido.cliente_telefone || "—"}
                              </p>
                            </div>
                            <div>
                              <h4 className="font-semibold">
                                Serviços solicitados
                              </h4>
                              <ul className="list-disc pl-5">
                                {pedido.servicos &&
                                  pedido.servicos.map((s) => (
                                    <li key={s.servico_parametrizado_id}>
                                      {s.nome} – {s.quantidade}{" "}
                                      {s.servico_parametrizado_id === 999
                                        ? "horas"
                                        : "m²"}
                                    </li>
                                  ))}
                              </ul>
                            </div>
                            {pedido.observacoes && (
                              <div>
                                <h4 className="font-semibold">Observações</h4>
                                <p>{pedido.observacoes}</p>
                              </div>
                            )}

                            {/* Histórico de versões */}
                            {versoesOrcamento[pedido.id]?.versoes &&
                              versoesOrcamento[pedido.id].versoes.length >
                                0 && (
                                <div>
                                  {versoesOrcamento[pedido.id].versoes.map(
                                    (versao) => (
                                      <div
                                        key={versao.versao_id}
                                        className="border border-red-200 rounded-lg p-3 bg-red-50 mb-3"
                                      >
                                        <h4 className="font-semibold text-red-800 mb-2">
                                          Orçamento #{versao.versao} (
                                          {versao.estado})
                                        </h4>
                                        <div className="space-y-2">
                                          {versao.itens.map((item, idx) => {
                                            const subtotal =
                                              item.subtotal ||
                                              item.quantidade *
                                                item.preco_unitario;
                                            const isServicoPersonalizado =
                                              item.servico_parametrizado_id ===
                                              999;
                                            return (
                                              <div
                                                key={idx}
                                                className="border-b border-red-100 pb-2"
                                              >
                                                <div className="font-medium">
                                                  {item.nome}
                                                </div>
                                                <div className="text-sm">
                                                  Quantidade:{" "}
                                                  {item.quantidade.toFixed(2)}{" "}
                                                  {isServicoPersonalizado
                                                    ? "horas"
                                                    : "m²"}
                                                </div>
                                                <div className="text-sm">
                                                  Preço unitário:{" "}
                                                  {item.preco_unitario.toFixed(
                                                    2,
                                                  )}{" "}
                                                  €
                                                </div>
                                                <div className="text-sm font-semibold">
                                                  Subtotal:{" "}
                                                  {subtotal.toFixed(2)} €
                                                </div>
                                              </div>
                                            );
                                          })}
                                          <div className="text-lg font-bold text-right pt-2">
                                            Total: {versao.total.toFixed(2)} €
                                          </div>
                                          <div className="text-sm text-gray-600">
                                            Duração estimada:{" "}
                                            {versao.duracao_estimada_horas.toFixed(
                                              2,
                                            )}{" "}
                                            horas
                                          </div>
                                          <div className="text-xs text-gray-500">
                                            Data:{" "}
                                            {formatarData(
                                              versao.data_hora,
                                              true,
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    ),
                                  )}

                                  <div className="pt-2 flex justify-center gap-3">
                                    <button
                                      onClick={() =>
                                        abrirModalOrcamento(pedido)
                                      }
                                      className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm"
                                    >
                                      Criar novo orçamento
                                    </button>
                                    <button
                                      onClick={() => handleArquivar(pedido.id)}
                                      className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm"
                                    >
                                      Arquivar pedido
                                    </button>
                                  </div>
                                </div>
                              )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {modalArquivar.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">
                    Confirmar arquivamento
                  </h3>
                  <p className="text-gray-600 mb-6">
                    Tem a certeza que pretende arquivar este pedido? Esta ação
                    não pode ser desfeita.
                  </p>
                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() =>
                        setModalArquivar({ open: false, pedidoId: null })
                      }
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={confirmarArquivar}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"
                    >
                      Confirmar arquivamento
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

      {/* Modal de criação de orçamento */}
      {modalOrcamento.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full p-6 max-h-[90vh] overflow-auto">
            <h3 className="text-xl font-bold mb-4">
              Novo Orçamento – Pedido #{modalOrcamento.pedido?.id}
            </h3>
            {toast.message && (
              <div
                className={`mb-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
              >
                {toast.message}
              </div>
            )}
            {carregandoModal ? (
              <p className="text-center text-gray-500">A carregar dados...</p>
            ) : (
              <div className="space-y-6">
                {itensOrcamento.map((item, idx) => (
                  <div key={idx} className="border rounded-lg p-4 bg-gray-50">
                    <div className="flex justify-between items-start">
                      <h4 className="text-lg font-semibold">{item.nome}</h4>
                      <button
                        onClick={() => handleRemoveItem(idx)}
                        className="text-red-500 hover:text-red-700"
                      >
                        🗑️
                      </button>
                    </div>
                    {!item.isOutro && item.tarefas.length > 0 && (
                      <div className="mt-2 space-y-2">
                        {item.tarefas.map((tarefa, tIdx) => {
                          const duracaoTotal =
                            tarefa.duracao_por_m2 * item.quantidade;
                          const custoTotal =
                            tarefa.custo_por_m2 * item.quantidade;
                          return (
                            <div
                              key={tIdx}
                              className="grid grid-cols-4 gap-2 text-sm bg-white p-2 rounded"
                            >
                              <div className="col-span-1 font-medium">
                                {tarefa.nome}
                              </div>
                              <div className="col-span-1">
                                {item.quantidade.toFixed(2)} m²
                              </div>
                              <div className="col-span-1">
                                {duracaoTotal.toFixed(2)} h
                              </div>
                              <div className="col-span-1">
                                {custoTotal.toFixed(2)} €
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-4 items-end mt-3 pt-2 border-t">
                      {!item.isOutro && (
                        <div className="w-28">
                          <label className="block text-xs text-gray-500">
                            Quantidade (m²)
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={item.quantidade}
                            onChange={(e) =>
                              handleQuantidadeChange(
                                idx,
                                parseFloat(e.target.value),
                              )
                            }
                            className="w-full border rounded px-2 py-1 text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                          />
                        </div>
                      )}

                      {item.isOutro && (
                        <div className="w-28">
                          <label className="block text-xs text-gray-500">
                            Duração (horas)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.duracao || 0}
                            onChange={(e) =>
                              handleDuracaoChange(idx, e.target.value)
                            }
                            className="w-full border rounded px-2 py-1 text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                          />
                        </div>
                      )}

                      <div className="w-36">
                        <label className="block text-xs text-gray-500">
                          Subtotal (€)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.subtotal}
                          onChange={(e) =>
                            handleSubtotalChange(idx, e.target.value)
                          }
                          className="w-full border rounded px-2 py-1 text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <div className="border-t pt-4">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <label className="block text-xs text-gray-500">
                        Adicionar serviço
                      </label>
                      <select
                        value={novoServicoSelecionado}
                        onChange={(e) =>
                          setNovoServicoSelecionado(e.target.value)
                        }
                        className="w-full border rounded px-2 py-1 text-sm"
                      >
                        <option value="">-- Selecionar --</option>
                        {servicosCatalogo.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="w-28">
                      <label className="block text-xs text-gray-500">
                        Qtd (m²)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={novaQuantidade}
                        onChange={(e) =>
                          setNovaQuantidade(parseFloat(e.target.value))
                        }
                        className="w-full border rounded px-2 py-1 text-sm"
                      />
                    </div>
                    <button
                      onClick={handleAddServico}
                      className="bg-green-800 text-white px-3 py-1 rounded text-sm mt-3"
                    >
                      + Adicionar
                    </button>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-4 border-t">
                  <div>
                    <div className="text-sm text-gray-600">
                      Duração estimada total
                    </div>
                    <div className="text-lg font-semibold">
                      {calcularDuracaoTotal().toFixed(2)} horas
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-600">Total</div>
                    <div className="text-2xl font-bold">
                      {calcularTotal().toFixed(2)} €
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 mt-4">
                  <button
                    onClick={handleEnviarOrcamento}
                    className="px-4 py-2 bg-green-800 text-white rounded-lg"
                  >
                    Enviar Orçamento
                  </button>
                  <button
                    onClick={() =>
                      setModalOrcamento({ open: false, pedido: null })
                    }
                    className="px-4 py-2 border rounded-lg"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPedidosRejeitados;
