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

  const calcularTotalOrcamento = (itens) => {
    if (!itens || !Array.isArray(itens)) return 0;
    return itens.reduce((acc, item) => {
      const qtd = parseFloat(item.quantidade);
      const preco = parseFloat(item.preco_unitario);
      return acc + (isNaN(qtd) ? 0 : qtd) * (isNaN(preco) ? 0 : preco);
    }, 0);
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
                  const orcamento = pedido.orcamento;
                  // Converte duração para número antes de usar
                  const duracao = parseFloat(orcamento?.duracao_estimada_horas) || 0;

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
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                            orçamentado
                          </span>
                        </div>
                        <div className="text-sm text-gray-500">
                          {formatarData(pedido.data_criacao, true)}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          {!orcamento ? (
                            <p className="text-gray-500">
                              Orçamento não disponível.
                            </p>
                          ) : (
                            <div className="space-y-4">
                              {/* Dados do pedido */}
                              <div>
                                <h4 className="font-semibold text-gray-800">
                                  Cliente
                                </h4>
                                <p>{pedido.cliente_nome}</p>
                              </div>
                              <div>
                                <h4 className="font-semibold text-gray-800">
                                  Serviços solicitados
                                </h4>
                                <ul className="list-disc pl-5">
                                  {pedido.servicos &&
                                    pedido.servicos.map((s) => (
                                      <li key={s.servico_parametrizado_id}>
                                        {s.nome} – {s.quantidade} m²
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

                              {/* Orçamento */}
                              <div>
                                <h4 className="font-semibold text-gray-800">
                                  Orçamento #{orcamento.versao}
                                </h4>
                                <div className="mt-2 space-y-2">
                                  {orcamento.itens &&
                                    orcamento.itens.map((item, idx) => {
                                      const qtd = parseFloat(item.quantidade);
                                      const preco = parseFloat(
                                        item.preco_unitario
                                      );
                                      const subtotal = qtd * preco;
                                      return (
                                        <div key={idx} className="border-b pb-2">
                                          <div className="font-medium">
                                            {item.nome}
                                          </div>
                                          <div className="text-sm">
                                            Quantidade:{" "}
                                            {isNaN(qtd) ? "0.00" : qtd.toFixed(2)}{" "}
                                            m²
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
                                              : subtotal.toFixed(2)}{" "}
                                            €
                                          </div>
                                        </div>
                                      );
                                    })}
                                  <div className="text-lg font-bold text-right pt-2">
                                    Total:{" "}
                                    {calcularTotalOrcamento(
                                      orcamento.itens
                                    ).toFixed(2)}{" "}
                                    €
                                  </div>
                                  <div className="text-sm text-gray-600">
                                    Duração estimada: {duracao.toFixed(2)} horas
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    Estado: {orcamento.estado}
                                  </div>
                                </div>
                              </div>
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
            Protótipo académico desenvolvido no âmbito do projeto final de
            curso...
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminPedidosAguardamAprovacao;