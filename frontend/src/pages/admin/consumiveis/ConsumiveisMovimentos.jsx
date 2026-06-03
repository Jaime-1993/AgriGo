import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../../services/api";
import fundo from "../../../assets/fundo.jpg";
import logo from "../../../assets/logo.png";

function ConsumiveisMovimentos() {
  const navigate = useNavigate();
  const [consumiveis, setConsumiveis] = useState([]);
  const [produtoSelecionado, setProdutoSelecionado] = useState("");
  const [produtoDetalhes, setProdutoDetalhes] = useState(null);
  const [movimentos, setMovimentos] = useState([]);
  const [carregandoProdutos, setCarregandoProdutos] = useState(true);
  const [carregandoMovimentos, setCarregandoMovimentos] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "" });

  // Exibe uma notificação temporária (sucesso/erro)
  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "" }), 3000);
  };

  // Carrega a lista de consumíveis (ordenada por nome) ao montar o componente
  useEffect(() => {
    const fetchConsumiveis = async () => {
      try {
        const res = await api.get("/api/admin/consumiveis");

        const consumiveisOrdenados = res.data.sort((a, b) =>
          a.nome.localeCompare(b.nome),
        );
        setConsumiveis(consumiveisOrdenados);
      } catch (err) {
        console.error(err);
        showToast("Erro ao carregar produtos", "error");
      } finally {
        setCarregandoProdutos(false);
      }
    };
    fetchConsumiveis();
  }, []);

  // Atualiza o produto selecionado e carrega o histórico de movimentos
  const handleProdutoChange = (e) => {
    const id = parseInt(e.target.value);
    const produto = consumiveis.find((c) => c.id === id);
    if (produto) {
      setProdutoSelecionado(id);
      setProdutoDetalhes({
        nome: produto.nome,
        unidade: produto.unidade,
        stock_atual: parseFloat(produto.quantidade_stock),
      });
      buscarMovimentos(id);
    } else {
      setProdutoSelecionado("");
      setProdutoDetalhes(null);
      setMovimentos([]);
    }
  };

  // Busca e ordena os movimentos de stock de um consumível (mais recente primeiro)
  const buscarMovimentos = async (consumivelId) => {
    setCarregandoMovimentos(true);
    try {
      const res = await api.get(
        `/api/admin/movimentos-stock/consumivel/${consumivelId}`,
      );

      const movimentosOrdenados = res.data.sort(
        (a, b) => new Date(b.data_hora) - new Date(a.data_hora),
      );
      setMovimentos(movimentosOrdenados);
    } catch (err) {
      console.error(err);
      showToast("Erro ao carregar movimentos", "error");
      setMovimentos([]);
    } finally {
      setCarregandoMovimentos(false);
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
              Consultar Movimentos
            </h2>
          </div>

          {/* Botão Voltar */}
          <div className="px-6 pt-4">
            <button
              onClick={() => navigate("/administrador/catalogos/consumiveis")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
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
            <div className="max-w-4xl mx-auto">
              {/* Dropdown Produto */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Produto *
                </label>
                <select
                  value={produtoSelecionado}
                  onChange={handleProdutoChange}
                  className="w-full max-w-md border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  disabled={carregandoProdutos}
                >
                  <option value="">Selecionar produto</option>
                  {consumiveis.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>

              {/* Stock atual */}
              {produtoDetalhes && (
                <div className="bg-gray-50 p-3 rounded-lg mb-6 inline-block">
                  <p className="text-sm text-gray-600">
                    <span className="font-semibold">Stock atual:</span>{" "}
                    {produtoDetalhes.stock_atual.toFixed(2)}{" "}
                    {produtoDetalhes.unidade}
                  </p>
                </div>
              )}

              {/* Tabela de movimentos */}
              <div className="mt-6">
                {/* Tabela de movimentos */}
                {produtoSelecionado && (
                  <div className="mt-6">
                    <h3 className="font-semibold text-gray-800 mb-3">
                      Histórico de movimentos
                    </h3>

                    {carregandoMovimentos ? (
                      <p className="text-center text-gray-500">
                        A carregar movimentos...
                      </p>
                    ) : movimentos.length === 0 ? (
                      <p className="text-center text-gray-500">
                        Nenhum movimento encontrado para este produto.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table
                          className="min-w-full bg-white border border-gray-200 rounded-lg"
                          style={{ minWidth: "800px" }}
                        >
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                Data
                              </th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                Tipo
                              </th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                Quantidade
                              </th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                Custo
                              </th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                Observação
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {movimentos.map((mov) => (
                              <tr key={mov.id} className="hover:bg-gray-50">
                                <td className="px-4 py-2 text-sm text-gray-800 whitespace-nowrap">
                                  {new Date(mov.data_hora).toLocaleString(
                                    "pt-PT",
                                  )}
                                </td>
                                <td className="px-4 py-2 text-sm">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${mov.tipo === "entrada" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
                                  >
                                    {mov.tipo === "entrada"
                                      ? "Entrada"
                                      : "Saída"}
                                  </span>
                                </td>
                                <td className="px-4 py-2 text-sm text-right whitespace-nowrap">
                                  <span
                                    className={
                                      mov.tipo === "entrada"
                                        ? "text-green-600"
                                        : "text-red-600"
                                    }
                                  >
                                    {mov.tipo === "entrada"
                                      ? `+ ${parseFloat(mov.quantidade).toFixed(2)}`
                                      : `- ${parseFloat(mov.quantidade).toFixed(2)}`}
                                  </span>
                                </td>
                                <td className="px-4 py-2 text-sm text-right whitespace-nowrap">
                                  {mov.custo_unitario
                                    ? `${parseFloat(mov.custo_unitario).toFixed(2)} €`
                                    : "—"}
                                </td>
                                <td className="px-4 py-2 text-sm text-gray-600 whitespace-normal break-words min-w-[200px]">
                                  {mov.observacao || "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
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

export default ConsumiveisMovimentos;
