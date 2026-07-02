import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminCatalogosEquipamentos() {
  const navigate = useNavigate();
  const [equipamentos, setEquipamentos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [editandoId, setEditandoId] = useState(null);
  const [equipamentoEditando, setEquipamentoEditando] = useState(null);
  const [toast, setToast] = useState({
    message: "",
    type: "",
    equipamentoId: null,
  });
  const [modalNovo, setModalNovo] = useState({ open: false });
  const [novoEquipamentoForm, setNovoEquipamentoForm] = useState({
    nome: "",
    descricao: "",
    estado: "operacional",
    custo_hora: "",
  });

  // Carrega a lista de equipamentos (ordenada por nome) ao montar o componente
  useEffect(() => {
    const fetchEquipamentos = async () => {
      try {
        const res = await api.get("/api/admin/equipamentos");

        const equipamentosOrdenados = res.data.sort((a, b) =>
          a.nome.localeCompare(b.nome),
        );
        setEquipamentos(equipamentosOrdenados);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar equipamentos");
      } finally {
        setCarregando(false);
      }
    };
    fetchEquipamentos();
  }, []);

  // Exibe uma notificação temporária associada a um equipamento específico (ou geral)
  const showToast = (message, type = "success", equipamentoId = null) => {
    setToast({ message, type, equipamentoId });
    setTimeout(
      () => setToast({ message: "", type: "", equipamentoId: null }),
      3000,
    );
  };

  // Retorna as classes CSS para a cor do estado de um equipamento
  const getEstadoCor = (estado) => {
    switch (estado) {
      case "operacional":
        return "bg-green-100 text-green-800";
      case "avariado":
        return "bg-red-100 text-red-800";
      case "manutenção":
        return "bg-yellow-100 text-yellow-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  // Guarda as alterações de um equipamento (nome, descrição, estado, custo hora)
  const guardarEquipamento = async (equipamentoId) => {
    if (!equipamentoEditando.nome.trim()) {
      showToast("O nome do equipamento é obrigatório.", "error", equipamentoId);
      return;
    }

    if (
      !equipamentoEditando.custo_hora ||
      equipamentoEditando.custo_hora <= 0
    ) {
      showToast(
        "O custo hora deve ser maior que zero.",
        "error",
        equipamentoId,
      );
      return;
    }

    try {
      await api.put(`/api/admin/equipamentos/${equipamentoId}`, {
        nome: equipamentoEditando.nome,
        descricao: equipamentoEditando.descricao || null,
        estado: equipamentoEditando.estado,
        custo_hora: equipamentoEditando.custo_hora,
      });

      const res = await api.get("/api/admin/equipamentos");
      const equipamentosOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setEquipamentos(equipamentosOrdenados);

      setEditandoId(null);
      setEquipamentoEditando(null);
      showToast(
        "Equipamento atualizado com sucesso!",
        "success",
        equipamentoId,
      );
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao guardar equipamento",
        "error",
        equipamentoId,
      );
    }
  };

  // Elimina um equipamento (apenas se não estiver associado a tarefas)
  const eliminarEquipamento = async (equipamentoId) => {
    try {
      await api.delete(`/api/admin/equipamentos/${equipamentoId}`);

      const res = await api.get("/api/admin/equipamentos");
      const equipamentosOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setEquipamentos(equipamentosOrdenados);

      setEditandoId(null);
      setEquipamentoEditando(null);
      showToast("Equipamento eliminado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao eliminar equipamento",
        "error",
        equipamentoId,
      );
    }
  };

  // Cria um novo equipamento e recarrega a lista
  const criarEquipamento = async () => {
    if (!novoEquipamentoForm.nome.trim()) {
      showToast("O nome do equipamento é obrigatório.", "error");
      return;
    }

    if (
      !novoEquipamentoForm.custo_hora ||
      novoEquipamentoForm.custo_hora <= 0
    ) {
      showToast("O custo hora deve ser maior que zero.", "error");
      return;
    }

    try {
      await api.post("/api/admin/equipamentos", {
        nome: novoEquipamentoForm.nome,
        descricao: novoEquipamentoForm.descricao || null,
        estado: novoEquipamentoForm.estado,
        custo_hora: novoEquipamentoForm.custo_hora,
      });

      setModalNovo({ open: false });

      setNovoEquipamentoForm({
        nome: "",
        descricao: "",
        estado: "operacional",
        custo_hora: "",
      });

      const res = await api.get("/api/admin/equipamentos");
      const equipamentosOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setEquipamentos(equipamentosOrdenados);

      showToast("Equipamento criado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao criar equipamento",
        "error",
      );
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
              Equipamentos
            </h2>
          </div>

          {toast.message && toast.equipamentoId === null && (
            <div
              className={`mx-6 mb-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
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
              + Novo Equipamento
            </button>
          </div>

          {/* Conteúdo principal */}
          <div className="p-6">
            {erro && (
              <div className="bg-red-100 text-red-700 p-3 rounded mb-4">
                {erro}
              </div>
            )}
            {carregando ? (
              <p className="text-center text-gray-500">
                A carregar equipamentos...
              </p>
            ) : equipamentos.length === 0 ? (
              <p className="text-center text-gray-500">
                Nenhum equipamento encontrado.
              </p>
            ) : (
              <div className="space-y-2">
                {/* Lista de equipamentos */}
                <div className="space-y-2">
                  {equipamentos.map((equipamento) => {
                    const isExpanded = expandedId === equipamento.id;
                    return (
                      <div
                        key={equipamento.id}
                        className="border border-gray-200 rounded-lg overflow-hidden"
                      >
                        {/* Cabeçalho do acordeão */}
                        <div
                          className={`flex flex-wrap justify-between items-center gap-2 p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                          onClick={() =>
                            setExpandedId(isExpanded ? null : equipamento.id)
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
                                {equipamento.nome}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${getEstadoCor(equipamento.estado)}`}
                            >
                              {equipamento.estado}
                            </span>
                            <span className="text-xs text-gray-400">
                              ID: {equipamento.id}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditandoId(equipamento.id);
                                setEquipamentoEditando({ ...equipamento });
                                if (!isExpanded) {
                                  setExpandedId(equipamento.id);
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
                            {/* Toast dentro do equipamento */}
                            {toast.message &&
                              toast.equipamentoId === equipamento.id && (
                                <div
                                  className={`mb-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                                >
                                  {toast.message}
                                </div>
                              )}

                            {editandoId === equipamento.id ? (
                              <div className="space-y-3">
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Nome
                                  </label>
                                  <input
                                    type="text"
                                    value={equipamentoEditando?.nome || ""}
                                    onChange={(e) =>
                                      setEquipamentoEditando({
                                        ...equipamentoEditando,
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
                                    value={equipamentoEditando?.descricao || ""}
                                    onChange={(e) =>
                                      setEquipamentoEditando({
                                        ...equipamentoEditando,
                                        descricao: e.target.value,
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                    rows="2"
                                  />
                                </div>

                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Estado
                                  </label>
                                  <select
                                    value={
                                      equipamentoEditando?.estado ||
                                      "operacional"
                                    }
                                    onChange={(e) =>
                                      setEquipamentoEditando({
                                        ...equipamentoEditando,
                                        estado: e.target.value,
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  >
                                    <option value="operacional">
                                      operacional
                                    </option>
                                    <option value="avariado">avariado</option>
                                    <option value="manutenção">
                                      manutenção
                                    </option>
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Custo hora (€)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={
                                      equipamentoEditando?.custo_hora || ""
                                    }
                                    onChange={(e) =>
                                      setEquipamentoEditando({
                                        ...equipamentoEditando,
                                        custo_hora: parseFloat(e.target.value),
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  />
                                </div>

                                <div className="flex justify-end gap-2 pt-2">
                                  <button
                                    onClick={() =>
                                      eliminarEquipamento(equipamento.id)
                                    }
                                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                                  >
                                    Eliminar
                                  </button>
                                  <button
                                    onClick={() =>
                                      guardarEquipamento(equipamento.id)
                                    }
                                    className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                                  >
                                    Guardar
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditandoId(null);
                                      setEquipamentoEditando(null);
                                    }}
                                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                {equipamento.descricao && (
                                  <p className="text-sm text-gray-600">
                                    <span className="font-semibold">
                                      Descrição:
                                    </span>{" "}
                                    {equipamento.descricao}
                                  </p>
                                )}
                                <div className="flex flex-wrap gap-4 text-sm">
                                  <p>
                                    <span className="font-semibold">
                                      Estado:
                                    </span>{" "}
                                    <span
                                      className={getEstadoCor(
                                        equipamento.estado,
                                      )}
                                    >
                                      {equipamento.estado}
                                    </span>
                                  </p>
                                  <p>
                                    <span className="font-semibold">
                                      Custo hora:
                                    </span>{" "}
                                    {equipamento.custo_hora} €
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

            {/* Modal Novo Equipamento */}
            {modalNovo.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">Novo Equipamento</h3>

                  {/* Toast dentro do modal */}
                  {toast.message && toast.equipamentoId === null && (
                    <div
                      className={`mb-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                    >
                      {toast.message}
                    </div>
                  )}

                  <div className="space-y-4">
                    {/* Nome */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Nome *
                      </label>
                      <input
                        type="text"
                        value={novoEquipamentoForm.nome}
                        onChange={(e) =>
                          setNovoEquipamentoForm({
                            ...novoEquipamentoForm,
                            nome: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        placeholder="Ex: Trator"
                      />
                    </div>

                    {/* Descrição */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Descrição
                      </label>
                      <textarea
                        value={novoEquipamentoForm.descricao}
                        onChange={(e) =>
                          setNovoEquipamentoForm({
                            ...novoEquipamentoForm,
                            descricao: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        rows="2"
                        placeholder="Descrição do equipamento"
                      />
                    </div>

                    {/* Estado */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Estado *
                      </label>
                      <select
                        value={novoEquipamentoForm.estado}
                        onChange={(e) =>
                          setNovoEquipamentoForm({
                            ...novoEquipamentoForm,
                            estado: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      >
                        <option value="operacional">operacional</option>
                        <option value="avariado">avariado</option>
                        <option value="manutenção">manutenção</option>
                      </select>
                    </div>

                    {/* Custo hora */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Custo hora (€) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={novoEquipamentoForm.custo_hora}
                        onChange={(e) =>
                          setNovoEquipamentoForm({
                            ...novoEquipamentoForm,
                            custo_hora: parseFloat(e.target.value),
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      onClick={criarEquipamento}
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                    >
                      Criar Equipamento
                    </button>
                    <button
                      onClick={() => {
                        setModalNovo({ open: false });
                        setNovoEquipamentoForm({
                          nome: "",
                          descricao: "",
                          estado: "operacional",
                          custo_hora: "",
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

export default AdminCatalogosEquipamentos;
