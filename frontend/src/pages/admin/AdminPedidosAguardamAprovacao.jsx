import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminPedidosAguardamAprovacao() {
  const navigate = useNavigate();
  const [pedidos, setPedidos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [modalArquivar, setModalArquivar] = useState({
    open: false,
    pedidoId: null,
  });
  const [toast, setToast] = useState({ message: "", type: "" });

  // Carrega a lista de pedidos com orçamento enviado ainda não aprovado/rejeitado
  useEffect(() => {
    const fetchPedidos = async () => {
      try {
        const res = await api.get("/api/pedidos/admin/orcamentos-pendentes");
        setPedidos(res.data);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar orçamentos pendentes");
      } finally {
        setCarregando(false);
      }
    };
    fetchPedidos();
  }, []);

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

  // Abre o modal de confirmação para arquivar um pedido
  const handleArquivar = (pedidoId) => {
    setModalArquivar({
      open: true,
      pedidoId: pedidoId,
    });
  };

  // Confirma o arquivamento do pedido e recarrega a lista
  const confirmarArquivar = async () => {
    const { pedidoId } = modalArquivar;

    try {
      await api.put(`/api/pedidos/${pedidoId}/arquivar`, {
        motivo: "falta_aprovacao",
      });

      setModalArquivar({ open: false, pedidoId: null });

      showToast("Pedido arquivado com sucesso", "success");

      const res = await api.get("/api/pedidos/admin/orcamentos-pendentes");
      setPedidos(res.data);
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.erro || "Erro ao arquivar pedido", "error");
    }
  };

  // Exibe uma notificação temporária (sucesso/erro)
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
              Orçamentos Pendentes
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
                Não há orçamentos pendentes de aprovação.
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
                        onClick={() =>
                          setExpandedId(isExpanded ? null : pedido.id)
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
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <span className="font-semibold text-gray-800">
                              Pedido #{pedido.id}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                              orçamentado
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
                            {/* Dados do pedido */}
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
                            <div>
                              <h4 className="font-semibold text-gray-800">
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
                                <h4 className="font-semibold text-gray-800">
                                  Observações
                                </h4>
                                <p>{pedido.observacoes}</p>
                              </div>
                            )}

                            {/* Histórico de orçamentos */}
                            <div>
                              <h4 className="font-semibold text-gray-800 mb-2">
                                Orçamentos
                              </h4>
                              {pedido.versoes && pedido.versoes.length > 0 ? (
                                <div className="space-y-4">
                                  {pedido.versoes.map((versao, idx, array) => {
                                    const duracao =
                                      parseFloat(
                                        versao.duracao_estimada_horas,
                                      ) || 0;
                                    const isRejeitado =
                                      versao.estado === "rejeitado";
                                    const isUltimaVersao =
                                      idx === array.length - 1;
                                    const isPendente =
                                      versao.estado === "enviado";

                                    return (
                                      <div
                                        key={idx}
                                        className={`border rounded-lg p-3 ${isRejeitado ? "bg-red-50 border-red-200" : "bg-white"}`}
                                      >
                                        <h5 className="font-semibold text-gray-800">
                                          Orçamento #{versao.versao}
                                          {isRejeitado && (
                                            <span className="text-red-600 text-sm ml-2">
                                              (rejeitado)
                                            </span>
                                          )}
                                        </h5>
                                        <div className="mt-2 space-y-2">
                                          {versao.itens &&
                                            versao.itens.map((item, i) => {
                                              const qtd = parseFloat(
                                                item.quantidade,
                                              );
                                              const preco = parseFloat(
                                                item.preco_unitario,
                                              );
                                              const subtotal = qtd * preco;
                                              const isServicoPersonalizado =
                                                item.servico_parametrizado_id ===
                                                999;
                                              return (
                                                <div
                                                  key={i}
                                                  className="border-b pb-2"
                                                >
                                                  <div className="font-medium">
                                                    {item.nome}
                                                  </div>
                                                  <div className="text-sm">
                                                    Quantidade:{" "}
                                                    {isNaN(qtd)
                                                      ? "0.00"
                                                      : qtd.toFixed(2)}{" "}
                                                    {isServicoPersonalizado
                                                      ? "horas"
                                                      : "m²"}
                                                  </div>
                                                  <div className="text-sm">
                                                    Preço unitário:{" "}
                                                    {isNaN(preco)
                                                      ? "0.00"
                                                      : preco.toFixed(2)}{" "}
                                                    €
                                                  </div>
                                                  <div className="text-sm font-semibold">
                                                    Subtotal:{" "}
                                                    {isNaN(subtotal)
                                                      ? "0.00"
                                                      : subtotal.toFixed(
                                                          2,
                                                        )}{" "}
                                                    €
                                                  </div>
                                                </div>
                                              );
                                            })}
                                          <div className="text-lg font-bold text-right pt-2">
                                            Total:{" "}
                                            {versao.itens
                                              .reduce(
                                                (acc, item) =>
                                                  acc +
                                                  parseFloat(item.quantidade) *
                                                    parseFloat(
                                                      item.preco_unitario,
                                                    ),
                                                0,
                                              )
                                              .toFixed(2)}{" "}
                                            €
                                          </div>
                                          <div className="text-sm text-gray-600">
                                            Duração estimada:{" "}
                                            {duracao.toFixed(2)} horas
                                          </div>
                                          <div className="text-xs text-gray-500">
                                            Estado: {versao.estado}
                                          </div>
                                          <div className="text-xs text-gray-400 mt-1">
                                            Data:{" "}
                                            {formatarData(
                                              versao.data_hora,
                                              true,
                                            )}
                                          </div>
                                        </div>
                                        {isUltimaVersao && isPendente && (
                                          <div className="pt-2 flex justify-center">
                                            <button
                                              onClick={() =>
                                                handleArquivar(pedido.id)
                                              }
                                              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm"
                                            >
                                              Arquivar pedido
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <p className="text-gray-500">
                                  Não há orçamentos para este pedido.
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Modal de confirmação para arquivar */}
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
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={confirmarArquivar}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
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
    </div>
  );
}

export default AdminPedidosAguardamAprovacao;
