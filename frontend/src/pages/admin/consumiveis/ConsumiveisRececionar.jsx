import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../../services/api";
import fundo from "../../../assets/fundo.jpg";
import logo from "../../../assets/logo.png";

function ConsumiveisRececionar() {
  const navigate = useNavigate();
  const [fatura, setFatura] = useState("");
  const [produtos, setProdutos] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "" });
  const [consumiveis, setConsumiveis] = useState([]);
  const [carregandoProdutos, setCarregandoProdutos] = useState(true);
  const [modalNovoProduto, setModalNovoProduto] = useState({ open: false });
  const [novoProdutoForm, setNovoProdutoForm] = useState({
    nome: "",
    unidade: "litro",
  });
  const [produtoIdParaNovo, setProdutoIdParaNovo] = useState(null);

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

  // Adiciona uma nova linha vazia à tabela de produtos da encomenda
  const adicionarLinhaProduto = () => {
    setProdutos([
      ...produtos,
      {
        id: Date.now(),
        consumivel_id: "",
        nome: "",
        unidade: "",
        stock_atual: 0,
        quantidade: 0,
        custo_unitario: 0,
      },
    ]);
  };

  // Remove uma linha da tabela de produtos pelo ID temporário
  const removerLinhaProduto = (id) => {
    setProdutos(produtos.filter((p) => p.id !== id));
  };

  // Atualiza um campo específico de uma linha da tabela de produtos
  const atualizarProduto = (id, campo, valor) => {
    setProdutos((prevProdutos) =>
      prevProdutos.map((p) => (p.id === id ? { ...p, [campo]: valor } : p)),
    );
  };

  // Preenche os dados do produto (nome, unidade, stock) ao selecionar um consumível existente
  const handleProdutoChange = (id, consumivelId) => {
    const produtoSelecionado = consumiveis.find(
      (c) => c.id === parseInt(consumivelId),
    );
    if (produtoSelecionado) {
      setProdutos((prevProdutos) =>
        prevProdutos.map((p) =>
          p.id === id
            ? {
                ...p,
                consumivel_id: produtoSelecionado.id,
                nome: produtoSelecionado.nome,
                unidade: produtoSelecionado.unidade,
                stock_atual: produtoSelecionado.quantidade_stock,
              }
            : p,
        ),
      );
    }
  };

  // Cria um novo produto e, se solicitado, associa-o à linha activa da tabela
  const criarNovoProduto = async () => {
    if (!novoProdutoForm.nome.trim()) {
      showToast("O nome do produto é obrigatório.", "error");
      return;
    }

    try {
      const res = await api.post("/api/admin/consumiveis", {
        nome: novoProdutoForm.nome,
        descricao: null,
        unidade: novoProdutoForm.unidade,
        quantidade_stock: 0,
        custo_unitario: 0,
      });

      const novoProduto = res.data;

      setConsumiveis((prev) => {
        const novos = [...prev, novoProduto];
        return novos.sort((a, b) => a.nome.localeCompare(b.nome));
      });

      if (produtoIdParaNovo) {
        setProdutos((prevProdutos) =>
          prevProdutos.map((p) =>
            p.id === produtoIdParaNovo
              ? {
                  ...p,
                  consumivel_id: novoProduto.id,
                  nome: novoProduto.nome,
                  unidade: novoProduto.unidade,
                  stock_atual: 0,
                }
              : p,
          ),
        );
      }

      setModalNovoProduto({ open: false });
      setNovoProdutoForm({ nome: "", unidade: "litro" });
      setProdutoIdParaNovo(null);
      showToast("Produto criado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.erro || "Erro ao criar produto", "error");
    }
  };

  // Regista uma encomenda (vários produtos) e redirecciona para a listagem de consumíveis
  const registarEncomenda = async () => {
    if (!fatura.trim()) {
      showToast("O número da fatura é obrigatório.", "error");
      return;
    }

    if (produtos.length === 0) {
      showToast("Adicione pelo menos um produto.", "error");
      return;
    }

    setCarregando(true);

    try {
      for (const produto of produtos) {
        if (!produto.consumivel_id) {
          showToast("Selecione um produto para todas as linhas.", "error");
          setCarregando(false);
          return;
        }

        const quantidadeNum = parseFloat(produto.quantidade) || 0;
        const custoNum = parseFloat(produto.custo_unitario) || 0;

        await api.post("/api/admin/movimentos-stock", {
          consumivelId: produto.consumivel_id,
          quantidade: quantidadeNum,
          custoUnitario: custoNum,
          observacao: `Compra: Fatura ${fatura}`,
        });
      }

      showToast("Encomenda registada com sucesso!", "success");
      setTimeout(() => {
        navigate("/administrador/catalogos/consumiveis");
      }, 3000);
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao registar encomenda",
        "error",
      );
    } finally {
      setCarregando(false);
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
              Rececionar Encomenda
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
            <div className="space-y-6">
              {/* Campo Fatura */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fatura *
                </label>
                <input
                  type="text"
                  value={fatura}
                  onChange={(e) => setFatura(e.target.value)}
                  className="w-full max-w-md border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  placeholder="Número da fatura"
                />
              </div>

              {/* Lista de Produtos */}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-semibold text-gray-800">Produtos</h3>
                  <button
                    onClick={adicionarLinhaProduto}
                    className="bg-green-800 hover:bg-green-900 text-white px-3 py-1 rounded-lg text-sm"
                  >
                    + Adicionar Produto
                  </button>
                </div>

                {carregandoProdutos ? (
                  <p className="text-gray-500 text-sm">
                    A carregar produtos...
                  </p>
                ) : (
                  <div className="space-y-3">
                    {produtos.length === 0 ? (
                      <p className="text-gray-500 text-sm text-center py-4">
                        Nenhum produto adicionado. Clique em "+ Adicionar
                        Produto"
                      </p>
                    ) : (
                      produtos.map((produto) => (
                        <div
                          key={produto.id}
                          className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                        >
                          <div className="flex flex-wrap gap-4 items-end">
                            {/* Dropdown Produto */}
                            <div className="flex-1 min-w-[200px]">
                              <label className="block text-xs text-gray-500 mb-1">
                                Produto
                              </label>
                              <select
                                value={
                                  produto.consumivel_id
                                    ? String(produto.consumivel_id)
                                    : ""
                                }
                                onChange={(e) =>
                                  handleProdutoChange(
                                    produto.id,
                                    e.target.value,
                                  )
                                }
                                className="w-full border rounded px-2 py-1 text-sm"
                              >
                                <option value="">Selecionar produto</option>
                                {consumiveis.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.nome}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Unidade (automática) */}
                            <div className="w-24">
                              <label className="block text-xs text-gray-500 mb-1">
                                Unidade
                              </label>
                              <div className="border rounded px-2 py-1 text-sm bg-gray-100">
                                {produto.unidade || "—"}
                              </div>
                            </div>

                            {/* Botão Remover */}
                            <button
                              onClick={() => removerLinhaProduto(produto.id)}
                              className="text-red-500 hover:text-red-700 text-sm font-bold px-2"
                            >
                              ✕
                            </button>
                          </div>

                          {/* Stock atual */}
                          {produto.consumivel_id && (
                            <div className="mt-2 text-xs text-gray-500">
                              Stock atual: {produto.stock_atual}{" "}
                              {produto.unidade}
                            </div>
                          )}

                          {/* Quantidade, Custo e Botão Novo Produto */}
                          <div className="flex flex-wrap gap-4 items-end mt-3">
                            <div className="w-32">
                              <label className="block text-xs text-gray-500 mb-1">
                                Quantidade
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={produto.quantidade || ""}
                                onChange={(e) =>
                                  atualizarProduto(
                                    produto.id,
                                    "quantidade",
                                    parseFloat(e.target.value) || 0,
                                  )
                                }
                                className="w-full border rounded px-2 py-1 text-sm"
                              />
                            </div>
                            <div className="w-32">
                              <label className="block text-xs text-gray-500 mb-1">
                                Custo (€/unid.)
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={produto.custo_unitario || ""}
                                onChange={(e) =>
                                  atualizarProduto(
                                    produto.id,
                                    "custo_unitario",
                                    parseFloat(e.target.value) || 0,
                                  )
                                }
                                className="w-full border rounded px-2 py-1 text-sm"
                              />
                            </div>
                            <div className="flex-1 flex justify-end">
                              <button
                                onClick={() => {
                                  setProdutoIdParaNovo(produto.id);
                                  setModalNovoProduto({ open: true });
                                }}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-lg text-sm"
                              >
                                + Novo Produto
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Botões de ação */}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  onClick={registarEncomenda}
                  disabled={carregando}
                  className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900 disabled:opacity-50"
                >
                  {carregando ? "A registar..." : "Registar Encomenda"}
                </button>
                <button
                  onClick={() =>
                    navigate("/administrador/catalogos/consumiveis")
                  }
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancelar
                </button>
              </div>
            </div>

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
                        setNovoProdutoForm({ nome: "", unidade: "litro" });
                        setProdutoIdParaNovo(null);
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

export default ConsumiveisRececionar;
