import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../../services/api";
import fundo from "../../../assets/fundo.jpg";
import logo from "../../../assets/logo.png";

function ConsumiveisAcertar() {
  const navigate = useNavigate();
  const [consumiveis, setConsumiveis] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [carregandoProdutos, setCarregandoProdutos] = useState(true);
  const [produtoSelecionado, setProdutoSelecionado] = useState("");
  const [produtoDetalhes, setProdutoDetalhes] = useState(null);
  const [tipoAjuste, setTipoAjuste] = useState("entrada");
  const [quantidade, setQuantidade] = useState("");
  const [motivo, setMotivo] = useState("");
  const [toast, setToast] = useState({ message: "", type: "" });

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "" }), 3000);
  };

  useEffect(() => {
    const fetchConsumiveis = async () => {
      try {
        const res = await api.get("/api/admin/consumiveis");
        // Ordenar por nome (alfabético)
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

  const handleProdutoChange = (e) => {
    const id = parseInt(e.target.value);
    const produto = consumiveis.find((c) => c.id === id);
    if (produto) {
      setProdutoSelecionado(id);
      setProdutoDetalhes({
        nome: produto.nome,
        unidade: produto.unidade,
        stock_atual: parseFloat(produto.quantidade_stock),
        custo_unitario: parseFloat(produto.custo_unitario),
      });
    }
  };

  const aplicarAjuste = async () => {
    // Validar produto selecionado
    if (!produtoSelecionado) {
      showToast("Selecione um produto.", "error");
      return;
    }

    // Validar quantidade
    const quantidadeNum = parseFloat(quantidade);
    if (isNaN(quantidadeNum) || quantidadeNum <= 0) {
      showToast("A quantidade deve ser maior que zero.", "error");
      return;
    }

    // Validar que na saída, quantidade não pode ser maior que stock atual
    if (tipoAjuste === "saída" && quantidadeNum > produtoDetalhes.stock_atual) {
      showToast(
        `Não é possível dar saída de ${quantidadeNum} ${produtoDetalhes.unidade}. Stock atual: ${produtoDetalhes.stock_atual.toFixed(2)} ${produtoDetalhes.unidade}.`,
        "error",
      );
      return;
    }

    setCarregando(true);

    try {
      // Construir observação
      const tipoTexto = tipoAjuste === "entrada" ? "Sobra" : "Quebra";
      const observacao = motivo.trim()
        ? `Acerto: ${tipoTexto}. ${motivo.trim()}`
        : `Acerto: ${tipoTexto}.`;

      // Quantidade: positiva para entrada, negativa para saída
      const quantidadeEnviar =
        tipoAjuste === "entrada" ? quantidadeNum : -quantidadeNum;

      // Enviar para a API
      await api.post("/api/admin/movimentos-stock", {
        consumivelId: produtoSelecionado,
        quantidade: quantidadeEnviar,
        custoUnitario: produtoDetalhes.custo_unitario,
        observacao: observacao,
      });

      showToast("Ajuste aplicado com sucesso!", "success");

      // Redirecionar após 3 segundos
      setTimeout(() => {
        navigate("/administrador/catalogos/consumiveis");
      }, 3000);
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.erro || "Erro ao aplicar ajuste", "error");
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
              Acertar Stock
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
            <div className="max-w-md mx-auto space-y-6">
              {/* Dropdown Produto */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Produto *
                </label>
                <select
                  value={produtoSelecionado}
                  onChange={handleProdutoChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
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
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">
                    <span className="font-semibold">Stock atual:</span>{" "}
                    {produtoDetalhes.stock_atual.toFixed(2)}{" "}
                    {produtoDetalhes.unidade}
                  </p>
                </div>
              )}

              {/* Tipo de ajuste */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo de ajuste *
                </label>
                <select
                  value={tipoAjuste}
                  onChange={(e) => setTipoAjuste(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="entrada">Entrada (sobra)</option>
                  <option value="saída">Saída (quebra/perda)</option>
                </select>
              </div>

              {/* Quantidade */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Quantidade *
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={quantidade}
                    onChange={(e) => setQuantidade(e.target.value)}
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    placeholder="0.00"
                  />
                  {produtoDetalhes && (
                    <span className="text-sm text-gray-500 w-16">
                      {produtoDetalhes.unidade}
                    </span>
                  )}
                </div>
              </div>

              {/* Motivo (opcional) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Motivo (opcional)
                </label>
                <textarea
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  rows="2"
                  placeholder="Ex: Sobra de inventário, quebra durante transporte..."
                />
              </div>

              {/* Botões */}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  onClick={aplicarAjuste}
                  disabled={carregando}
                  className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900 disabled:opacity-50"
                >
                  {carregando ? "A processar..." : "Aplicar Ajuste"}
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

export default ConsumiveisAcertar;
