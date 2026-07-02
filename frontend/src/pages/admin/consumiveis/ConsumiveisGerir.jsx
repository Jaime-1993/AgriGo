import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../../services/api";
import fundo from "../../../assets/fundo.jpg";
import logo from "../../../assets/logo.png";

function ConsumiveisGerir() {
  const navigate = useNavigate();
  const [produtos, setProdutos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [editandoId, setEditandoId] = useState(null);
  const [produtoEditando, setProdutoEditando] = useState(null);
  const [toast, setToast] = useState({
    message: "",
    type: "",
    produtoId: null,
  });
  const [modalNovoProduto, setModalNovoProduto] = useState({ open: false });
  const [novoProdutoForm, setNovoProdutoForm] = useState({
    nome: "",
    descricao: "",
    unidade: "litro",
  });

  // Exibe uma notificação temporária associada a um produto específico (ou geral)
  const showToast = (message, type = "success", produtoId = null) => {
    setToast({ message, type, produtoId });
    setTimeout(
      () => setToast({ message: "", type: "", produtoId: null }),
      3000,
    );
  };

  // Carrega a lista de consumíveis (ordenada por nome) ao montar o componente
  useEffect(() => {
    const fetchProdutos = async () => {
      try {
        const res = await api.get("/api/admin/consumiveis");

        const produtosOrdenados = res.data.sort((a, b) =>
          a.nome.localeCompare(b.nome),
        );
        setProdutos(produtosOrdenados);
      } catch (err) {
        console.error(err);
        showToast("Erro ao carregar produtos", "error");
      } finally {
        setCarregando(false);
      }
    };
    fetchProdutos();
  }, []);

  // Retorna a cor do texto com base no nível de stock (vermelho ≤0, amarelo <10, verde ≥10)
  const getStockCor = (stock) => {
    if (stock <= 0) return "text-red-600";
    if (stock < 10) return "text-yellow-600";
    return "text-green-600";
  };

  // Guarda as alterações de um produto (nome, descrição, unidade, stock, custo unitário)
  const guardarProduto = async (produtoId) => {
    if (!produtoEditando.nome.trim()) {
      showToast("O nome do produto é obrigatório.", "error", produtoId);
      return;
    }

    if (
      !produtoEditando.custo_unitario ||
      produtoEditando.custo_unitario <= 0
    ) {
      showToast(
        "O custo unitário deve ser maior que zero.",
        "error",
        produtoId,
      );
      return;
    }

    try {
      await api.put(`/api/admin/consumiveis/${produtoId}`, {
        nome: produtoEditando.nome,
        descricao: produtoEditando.descricao || null,
        unidade: produtoEditando.unidade,
        quantidade_stock: produtoEditando.quantidade_stock,
        custo_unitario: produtoEditando.custo_unitario,
      });

      const res = await api.get("/api/admin/consumiveis");
      const produtosOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setProdutos(produtosOrdenados);

      setEditandoId(null);
      setProdutoEditando(null);
      showToast("Produto atualizado com sucesso!", "success", produtoId);
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao guardar produto",
        "error",
        produtoId,
      );
    }
  };

  // Elimina um produto (apenas se não tiver dependências)
  const eliminarProduto = async (produtoId) => {
    try {
      await api.delete(`/api/admin/consumiveis/${produtoId}`);

      const res = await api.get("/api/admin/consumiveis");
      const produtosOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setProdutos(produtosOrdenados);

      setEditandoId(null);
      setProdutoEditando(null);
      showToast("Produto eliminado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao eliminar produto",
        "error",
        produtoId,
      );
    }
  };

  // Cria um novo produto (stock e custo inicializados a zero)
  const criarNovoProduto = async () => {
    if (!novoProdutoForm.nome.trim()) {
      showToast("O nome do produto é obrigatório.", "error");
      return;
    }

    try {
      await api.post("/api/admin/consumiveis", {
        nome: novoProdutoForm.nome,
        descricao: novoProdutoForm.descricao || null,
        unidade: novoProdutoForm.unidade,
        quantidade_stock: 0,
        custo_unitario: 0,
      });

      setModalNovoProduto({ open: false });
      setNovoProdutoForm({ nome: "", descricao: "", unidade: "litro" });

      const res = await api.get("/api/admin/consumiveis");
      const produtosOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setProdutos(produtosOrdenados);

      showToast("Produto criado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.erro || "Erro ao criar produto", "error");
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
              Gerir Produtos
            </h2>
          </div>

          {/* Toast global */}
          {toast.message && toast.produtoId === null && (
            <div
              className={`mx-6 mt-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
            >
              {toast.message}
            </div>
          )}

          {/* Botões do topo */}
          <div className="px-6 pt-4 flex flex-wrap justify-between items-center gap-4">
            <button
              onClick={() => navigate("/administrador/catalogos/consumiveis")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
            </button>
            <button
              onClick={() => setModalNovoProduto({ open: true })}
              className="bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg text-sm"
            >
              + Novo Produto
            </button>
          </div>

          {/* Conteúdo principal */}
          <div className="p-6">
            {carregando ? (
              <p className="text-center text-gray-500">
                A carregar produtos...
              </p>
            ) : produtos.length === 0 ? (
              <p className="text-center text-gray-500">
                Nenhum produto encontrado.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="space-y-2">
                  {produtos.map((produto) => {
                    const isExpanded = expandedId === produto.id;
                    return (
                      <div
                        key={produto.id}
                        className="border border-gray-200 rounded-lg overflow-hidden"
                      >
                        {/* Cabeçalho do acordeão */}
                        <div
                          className={`flex flex-wrap justify-between items-center gap-2 p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                          onClick={() =>
                            setExpandedId(isExpanded ? null : produto.id)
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
                                {produto.nome}
                              </span>
                              {produto.descricao && (
                                <span className="text-sm text-gray-500">
                                  {produto.descricao}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm font-medium ${getStockCor(parseFloat(produto.quantidade_stock))}`}
                            >
                              Stock:{" "}
                              {parseFloat(produto.quantidade_stock).toFixed(2)}{" "}
                              {produto.unidade}
                            </span>
                            <span className="text-xs text-gray-400">
                              ID: {produto.id}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditandoId(produto.id);
                                setProdutoEditando({ ...produto });
                                if (!isExpanded) {
                                  setExpandedId(produto.id);
                                }
                              }}
                              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-lg text-sm"
                            >
                              Editar
                            </button>
                          </div>
                        </div>

                        {/* Conteúdo do acordeão (expansível) */}
                        {isExpanded && (
                          <div className="border-t border-gray-200 p-4 bg-gray-50">
                            {/* Toast dentro do produto */}
                            {toast.message &&
                              toast.produtoId === produto.id && (
                                <div
                                  className={`mb-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                                >
                                  {toast.message}
                                </div>
                              )}

                            {editandoId === produto.id ? (
                              <div className="space-y-3">
                                {/* Nome */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Nome
                                  </label>
                                  <input
                                    type="text"
                                    value={produtoEditando?.nome || ""}
                                    onChange={(e) =>
                                      setProdutoEditando({
                                        ...produtoEditando,
                                        nome: e.target.value,
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  />
                                </div>

                                {/* Descrição */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Descrição
                                  </label>
                                  <textarea
                                    value={produtoEditando?.descricao || ""}
                                    onChange={(e) =>
                                      setProdutoEditando({
                                        ...produtoEditando,
                                        descricao: e.target.value,
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                    rows="2"
                                  />
                                </div>

                                {/* Unidade */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Unidade
                                  </label>
                                  <select
                                    value={produtoEditando?.unidade || "litro"}
                                    onChange={(e) =>
                                      setProdutoEditando({
                                        ...produtoEditando,
                                        unidade: e.target.value,
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  >
                                    <option value="litro">litro</option>
                                    <option value="quilograma">
                                      quilograma
                                    </option>
                                    <option value="metro">metro</option>
                                    <option value="unidade">unidade</option>
                                  </select>
                                </div>

                                {/* Custo unitário */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Custo unitário (€)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={
                                      produtoEditando?.custo_unitario || ""
                                    }
                                    onChange={(e) =>
                                      setProdutoEditando({
                                        ...produtoEditando,
                                        custo_unitario: parseFloat(
                                          e.target.value,
                                        ),
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  />
                                </div>

                                {/* Stock */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Stock atual
                                  </label>
                                  <div className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-gray-100">
                                    {parseFloat(
                                      produtoEditando?.quantidade_stock || 0,
                                    ).toFixed(2)}{" "}
                                    {produtoEditando?.unidade}
                                  </div>
                                </div>

                                {/* Botões */}
                                <div className="flex justify-end gap-2 pt-2">
                                  <button
                                    onClick={() => eliminarProduto(produto.id)}
                                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                                  >
                                    Eliminar
                                  </button>
                                  <button
                                    onClick={() => guardarProduto(produto.id)}
                                    className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                                  >
                                    Guardar
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditandoId(null);
                                      setProdutoEditando(null);
                                    }}
                                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                {produto.descricao && (
                                  <p className="text-sm text-gray-600">
                                    <span className="font-semibold">
                                      Descrição:
                                    </span>{" "}
                                    {produto.descricao}
                                  </p>
                                )}
                                <div className="flex flex-wrap gap-4 text-sm">
                                  <p>
                                    <span className="font-semibold">
                                      Unidade:
                                    </span>{" "}
                                    {produto.unidade}
                                  </p>
                                  <p>
                                    <span className="font-semibold">
                                      Stock:
                                    </span>{" "}
                                    <span
                                      className={getStockCor(
                                        parseFloat(produto.quantidade_stock),
                                      )}
                                    >
                                      {parseFloat(
                                        produto.quantidade_stock,
                                      ).toFixed(2)}{" "}
                                      {produto.unidade}
                                    </span>
                                  </p>
                                  <p>
                                    <span className="font-semibold">
                                      Custo unitário:
                                    </span>{" "}
                                    {parseFloat(produto.custo_unitario).toFixed(
                                      2,
                                    )}{" "}
                                    €/{produto.unidade}
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Modal Novo Produto */}
            {modalNovoProduto.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">Novo Produto</h3>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Nome *
                      </label>
                      <input
                        type="text"
                        value={novoProdutoForm.nome}
                        onChange={(e) =>
                          setNovoProdutoForm({
                            ...novoProdutoForm,
                            nome: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        placeholder="Ex: Óleo hidráulico"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Descrição
                      </label>
                      <textarea
                        value={novoProdutoForm.descricao || ""}
                        onChange={(e) =>
                          setNovoProdutoForm({
                            ...novoProdutoForm,
                            descricao: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        rows="2"
                        placeholder="Descrição opcional do produto"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Unidade *
                      </label>
                      <select
                        value={novoProdutoForm.unidade}
                        onChange={(e) =>
                          setNovoProdutoForm({
                            ...novoProdutoForm,
                            unidade: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      >
                        <option value="litro">litro</option>
                        <option value="quilograma">quilograma</option>
                        <option value="metro">metro</option>
                        <option value="unidade">unidade</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      onClick={criarNovoProduto}
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                    >
                      Criar Produto
                    </button>
                    <button
                      onClick={() => {
                        setModalNovoProduto({ open: false });
                        setNovoProdutoForm({
                          nome: "",
                          descricao: "",
                          unidade: "litro",
                        });
                      }}
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Cancelar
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

export default ConsumiveisGerir;
