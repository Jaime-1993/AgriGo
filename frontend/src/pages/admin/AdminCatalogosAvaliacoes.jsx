import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminCatalogosAvaliacoes() {
  const navigate = useNavigate();
  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [editandoId, setEditandoId] = useState(null);
  const [itemEditando, setItemEditando] = useState(null);
  const [modalNovo, setModalNovo] = useState({ open: false });
  const [novoItemForm, setNovoItemForm] = useState({ nome: "", descricao: "" });
  const [toast, setToast] = useState({ message: "", type: "", itemId: null });

  // Exibe uma notificação temporária associada a um item específico (ou geral)
  const showToast = (message, type = "success", itemId = null) => {
    setToast({ message, type, itemId });
    setTimeout(() => setToast({ message: "", type: "", itemId: null }), 3000);
  };

  // Carrega a lista de itens de avaliação (ordenada por nome) ao montar o componente
  useEffect(() => {
    const fetchItens = async () => {
      try {
        const res = await api.get("/api/admin/itens-avaliacao");

        const itensOrdenados = res.data.sort((a, b) =>
          a.nome.localeCompare(b.nome),
        );
        setItens(itensOrdenados);
      } catch (err) {
        console.error(err);
        showToast("Erro ao carregar itens", "error");
      } finally {
        setCarregando(false);
      }
    };
    fetchItens();
  }, []);

  // Guarda as alterações de um item de avaliação (nome e descrição)
  const guardarItem = async (itemId) => {
    if (!itemEditando.nome.trim()) {
      showToast("O nome do item é obrigatório.", "error", itemId);
      return;
    }

    try {
      await api.put(`/api/admin/itens-avaliacao/${itemId}`, {
        nome: itemEditando.nome,
        descricao: itemEditando.descricao || null,
      });

      const res = await api.get("/api/admin/itens-avaliacao");
      const itensOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setItens(itensOrdenados);

      setEditandoId(null);
      setItemEditando(null);
      showToast("Item atualizado com sucesso!", "success", itemId);
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao guardar item",
        "error",
        itemId,
      );
    }
  };

  // Elimina um item de avaliação (apenas se não tiver sido usado em avaliações)
  const eliminarItem = async (itemId) => {
    try {
      await api.delete(`/api/admin/itens-avaliacao/${itemId}`);

      const res = await api.get("/api/admin/itens-avaliacao");
      const itensOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setItens(itensOrdenados);

      setEditandoId(null);
      setItemEditando(null);
      showToast("Item eliminado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao eliminar item",
        "error",
        itemId,
      );
    }
  };

  // Cria um novo item de avaliação e recarrega a lista
  const criarNovoItem = async () => {
    if (!novoItemForm.nome.trim()) {
      showToast("O nome do item é obrigatório.", "error");
      return;
    }

    try {
      await api.post("/api/admin/itens-avaliacao", {
        nome: novoItemForm.nome,
        descricao: novoItemForm.descricao || null,
      });

      setModalNovo({ open: false });

      setNovoItemForm({ nome: "", descricao: "" });

      const res = await api.get("/api/admin/itens-avaliacao");
      const itensOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setItens(itensOrdenados);

      showToast("Item criado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.erro || "Erro ao criar item", "error");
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
              Itens de Avaliação
            </h2>
          </div>

          {/* Toast global */}
          {toast.message && toast.itemId === null && (
            <div
              className={`mx-6 mt-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
            >
              {toast.message}
            </div>
          )}

          {/* Botões do topo */}
          <div className="px-6 pt-4 flex flex-wrap justify-between items-center gap-4">
            <button
              onClick={() => navigate("/administrador/catalogos")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
            </button>
            <button
              onClick={() => setModalNovo({ open: true })}
              className="bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg text-sm"
            >
              + Novo Item
            </button>
          </div>

          {/* Conteúdo principal */}
          <div className="p-6">
            {carregando ? (
              <p className="text-center text-gray-500">A carregar itens...</p>
            ) : itens.length === 0 ? (
              <p className="text-center text-gray-500">
                Nenhum item de avaliação encontrado.
              </p>
            ) : (
              <div className="space-y-2">
                {itens.map((item) => (
                  <div
                    key={item.id}
                    className={`border border-gray-200 rounded-lg p-4 transition ${
                      editandoId === item.id
                        ? "bg-gray-50"
                        : "bg-white hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-gray-800">
                            {item.nome}
                          </span>
                        </div>
                        {item.descricao && (
                          <p className="text-sm text-gray-500 mt-1">
                            {item.descricao}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2 ml-4">
                        <button
                          onClick={() => {
                            setEditandoId(item.id);
                            setItemEditando({ ...item });
                          }}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-lg text-sm"
                        >
                          Editar
                        </button>
                      </div>
                    </div>

                    {/* Toast dentro do item */}
                    {toast.message && toast.itemId === item.id && (
                      <div
                        className={`mt-3 p-2 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                      >
                        {toast.message}
                      </div>
                    )}

                    {/* Modo edição inline */}
                    {editandoId === item.id && (
                      <div className="mt-4 pt-4 border-t space-y-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Nome
                          </label>
                          <input
                            type="text"
                            value={itemEditando?.nome || ""}
                            onChange={(e) =>
                              setItemEditando({
                                ...itemEditando,
                                nome: e.target.value,
                              })
                            }
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Descrição
                          </label>
                          <textarea
                            value={itemEditando?.descricao || ""}
                            onChange={(e) =>
                              setItemEditando({
                                ...itemEditando,
                                descricao: e.target.value,
                              })
                            }
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                            rows="2"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => eliminarItem(item.id)}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                          >
                            Eliminar
                          </button>
                          <button
                            onClick={() => guardarItem(item.id)}
                            className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                          >
                            Guardar
                          </button>
                          <button
                            onClick={() => {
                              setEditandoId(null);
                              setItemEditando(null);
                            }}
                            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Modal Novo Item */}
            {modalNovo.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">
                    Novo Item de Avaliação
                  </h3>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Nome *
                      </label>
                      <input
                        type="text"
                        value={novoItemForm.nome}
                        onChange={(e) =>
                          setNovoItemForm({
                            ...novoItemForm,
                            nome: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        placeholder="Ex: Cumprimento de prazos"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Descrição
                      </label>
                      <textarea
                        value={novoItemForm.descricao}
                        onChange={(e) =>
                          setNovoItemForm({
                            ...novoItemForm,
                            descricao: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        rows="2"
                        placeholder="Descrição opcional do item"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      onClick={criarNovoItem}
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                    >
                      Criar Item
                    </button>
                    <button
                      onClick={() => {
                        setModalNovo({ open: false });
                        setNovoItemForm({ nome: "", descricao: "" });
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

export default AdminCatalogosAvaliacoes;
