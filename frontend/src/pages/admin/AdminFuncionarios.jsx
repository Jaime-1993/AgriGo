import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminFuncionarios() {
  const navigate = useNavigate();
  const [funcionarios, setFuncionarios] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [editandoId, setEditandoId] = useState(null);
  const [funcionarioEditando, setFuncionarioEditando] = useState(null);
  const [modalNovo, setModalNovo] = useState({ open: false });
  const [novoFuncionarioForm, setNovoFuncionarioForm] = useState({
    nome: "",
    email: "",
    telefone: "",
    custo_hora: "",
  });
  const [toast, setToast] = useState({
    message: "",
    type: "",
    funcionarioId: null,
  });
  const [modalPassword, setModalPassword] = useState({
    open: false,
    funcionarioNome: "",
    novaPassword: "",
  });
  const [modalPasswordCriacao, setModalPasswordCriacao] = useState({
    open: false,
    funcionarioNome: "",
    novaPassword: "",
  });
  const [toastModal, setToastModal] = useState({ message: "", type: "" });

  // Exibe uma notificação temporária associada a um funcionário específico (ou geral)
  const showToast = (message, type = "success", funcionarioId = null) => {
    setToast({ message, type, funcionarioId });
    setTimeout(
      () => setToast({ message: "", type: "", funcionarioId: null }),
      3000,
    );
  };

  // Carrega a lista de funcionários (ordenada por nome) ao montar o componente
  useEffect(() => {
    const fetchFuncionarios = async () => {
      try {
        const res = await api.get("/api/admin/funcionarios");

        const funcionariosOrdenados = res.data.sort((a, b) =>
          a.nome.localeCompare(b.nome),
        );
        setFuncionarios(funcionariosOrdenados);
      } catch (err) {
        console.error(err);
        showToast("Erro ao carregar funcionários", "error");
      } finally {
        setCarregando(false);
      }
    };
    fetchFuncionarios();
  }, []);

  // Formata data ISO para DD/MM/YYYY
  const formatarData = (dataISO) => {
    if (!dataISO) return "";
    const d = new Date(dataISO);
    return d.toLocaleDateString("pt-PT");
  };

  // Guarda as alterações de um funcionário (nome, email, telefone, custo hora)
  const guardarFuncionario = async (funcionarioId) => {
    if (!funcionarioEditando.nome.trim()) {
      showToast("O nome do funcionário é obrigatório.", "error", funcionarioId);
      return;
    }
    if (!funcionarioEditando.email.trim()) {
      showToast(
        "O email do funcionário é obrigatório.",
        "error",
        funcionarioId,
      );
      return;
    }
    if (!funcionarioEditando.telefone.trim()) {
      showToast(
        "O telefone do funcionário é obrigatório.",
        "error",
        funcionarioId,
      );
      return;
    }
    if (
      !funcionarioEditando.custo_hora ||
      funcionarioEditando.custo_hora <= 0
    ) {
      showToast(
        "O custo hora deve ser maior que zero.",
        "error",
        funcionarioId,
      );
      return;
    }

    try {
      await api.put(`/api/admin/funcionarios/${funcionarioId}`, {
        nome: funcionarioEditando.nome,
        email: funcionarioEditando.email,
        telefone: funcionarioEditando.telefone,
        custo_hora: funcionarioEditando.custo_hora,
      });

      const res = await api.get("/api/admin/funcionarios");
      const funcionariosOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setFuncionarios(funcionariosOrdenados);

      setEditandoId(null);
      setFuncionarioEditando(null);
      showToast(
        "Funcionário atualizado com sucesso!",
        "success",
        funcionarioId,
      );
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao guardar funcionário",
        "error",
        funcionarioId,
      );
    }
  };

  // Elimina um funcionário (apenas se não estiver alocado a tarefas)
  const eliminarFuncionario = async (funcionarioId) => {
    try {
      await api.delete(`/api/admin/funcionarios/${funcionarioId}`);

      const res = await api.get("/api/admin/funcionarios");
      const funcionariosOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setFuncionarios(funcionariosOrdenados);

      setEditandoId(null);
      setFuncionarioEditando(null);
      showToast("Funcionário eliminado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao eliminar funcionário",
        "error",
        funcionarioId,
      );
    }
  };

  // Gera nova password temporária para um funcionário e exibe no modal
  const resetPassword = async (funcionarioId, funcionarioNome) => {
    try {
      const res = await api.post(
        `/api/admin/funcionarios/${funcionarioId}/reset-password`,
      );
      const novaPassword = res.data.nova_password;

      setModalPassword({
        open: true,
        funcionarioNome: funcionarioNome,
        novaPassword: novaPassword,
      });

      showToast("Password redefinida com sucesso!", "success", funcionarioId);
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao redefinir password",
        "error",
        funcionarioId,
      );
    }
  };

  // Cria um novo funcionário, gera password temporária e exibe no modal
  const criarFuncionario = async () => {
    if (!novoFuncionarioForm.nome.trim()) {
      showToastModal("O nome do funcionário é obrigatório.", "error");
      return;
    }
    if (!novoFuncionarioForm.email.trim()) {
      showToastModal("O email do funcionário é obrigatório.", "error");
      return;
    }
    if (!novoFuncionarioForm.telefone.trim()) {
      showToastModal("O telefone do funcionário é obrigatório.", "error");
      return;
    }
    if (
      !novoFuncionarioForm.custo_hora ||
      novoFuncionarioForm.custo_hora <= 0
    ) {
      showToastModal("O custo hora deve ser maior que zero.", "error");
      return;
    }

    try {
      const res = await api.post("/api/admin/funcionarios", {
        nome: novoFuncionarioForm.nome,
        email: novoFuncionarioForm.email,
        telefone: novoFuncionarioForm.telefone,
        custo_hora: novoFuncionarioForm.custo_hora,
      });

      const novoFuncionario = res.data.funcionario;
      const novaPassword = res.data.password_temporaria;

      setModalNovo({ open: false });
      setNovoFuncionarioForm({
        nome: "",
        email: "",
        telefone: "",
        custo_hora: "",
      });
      setToastModal({ message: "", type: "" });

      const fetchRes = await api.get("/api/admin/funcionarios");
      const funcionariosOrdenados = fetchRes.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setFuncionarios(funcionariosOrdenados);

      setModalPasswordCriacao({
        open: true,
        funcionarioNome: novoFuncionario.nome,
        novaPassword: novaPassword,
      });

      showToast("Funcionário criado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToastModal(
        err.response?.data?.erro || "Erro ao criar funcionário",
        "error",
      );
    }
  };

  // Exibe uma notificação temporária dentro do modal de criação de funcionário
  const showToastModal = (message, type = "error") => {
    setToastModal({ message, type });
    setTimeout(() => setToastModal({ message: "", type: "" }), 3000);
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
              Funcionários
            </h2>
          </div>

          {/* Toast global */}
          {toast.message && toast.funcionarioId === null && (
            <div
              className={`mx-6 mt-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
            >
              {toast.message}
            </div>
          )}

          {/* Botões do topo */}
          <div className="px-6 pt-4 flex flex-wrap justify-between items-center gap-4">
            <button
              onClick={() => navigate("/administrador")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
            </button>
            <button
              onClick={() => setModalNovo({ open: true })}
              className="bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg text-sm"
            >
              + Novo Funcionário
            </button>
          </div>

          {/* Conteúdo principal */}
          <div className="p-6">
            {carregando ? (
              <p className="text-center text-gray-500">
                A carregar funcionários...
              </p>
            ) : funcionarios.length === 0 ? (
              <p className="text-center text-gray-500">
                Nenhum funcionário encontrado.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="space-y-2">
                  {funcionarios.map((funcionario) => {
                    const isExpanded = expandedId === funcionario.id;
                    return (
                      <div
                        key={funcionario.id}
                        className="border border-gray-200 rounded-lg overflow-hidden"
                      >
                        {/* Cabeçalho do acordeão */}
                        <div
                          className={`flex flex-wrap justify-between items-center gap-2 p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                          onClick={() =>
                            setExpandedId(isExpanded ? null : funcionario.id)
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
                                {funcionario.nome}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-400">
                              ID: {funcionario.id}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditandoId(funcionario.id);
                                setFuncionarioEditando({ ...funcionario });
                                if (!isExpanded) {
                                  setExpandedId(funcionario.id);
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
                            {/* Toast dentro do funcionário */}
                            {toast.message &&
                              toast.funcionarioId === funcionario.id && (
                                <div
                                  className={`mb-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                                >
                                  {toast.message}
                                </div>
                              )}

                            {editandoId === funcionario.id ? (
                              <div className="space-y-3">
                                {/* Nome */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Nome
                                  </label>
                                  <input
                                    type="text"
                                    value={funcionarioEditando?.nome || ""}
                                    onChange={(e) =>
                                      setFuncionarioEditando({
                                        ...funcionarioEditando,
                                        nome: e.target.value,
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  />
                                </div>

                                {/* Email */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Email
                                  </label>
                                  <input
                                    type="email"
                                    value={funcionarioEditando?.email || ""}
                                    onChange={(e) =>
                                      setFuncionarioEditando({
                                        ...funcionarioEditando,
                                        email: e.target.value,
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  />
                                </div>

                                {/* Telefone */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Telefone
                                  </label>
                                  <input
                                    type="text"
                                    value={funcionarioEditando?.telefone || ""}
                                    onChange={(e) =>
                                      setFuncionarioEditando({
                                        ...funcionarioEditando,
                                        telefone: e.target.value,
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  />
                                </div>

                                {/* Custo hora */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Custo hora (€)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={
                                      funcionarioEditando?.custo_hora || ""
                                    }
                                    onChange={(e) =>
                                      setFuncionarioEditando({
                                        ...funcionarioEditando,
                                        custo_hora: parseFloat(e.target.value),
                                      })
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  />
                                </div>

                                {/* Botões */}
                                <div className="flex flex-wrap justify-end gap-2 pt-2">
                                  <button
                                    onClick={() =>
                                      resetPassword(
                                        funcionario.id,
                                        funcionario.nome,
                                      )
                                    }
                                    className="px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg"
                                  >
                                    Reset Password
                                  </button>
                                  <button
                                    onClick={() =>
                                      eliminarFuncionario(funcionario.id)
                                    }
                                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                                  >
                                    Eliminar
                                  </button>
                                  <button
                                    onClick={() =>
                                      guardarFuncionario(funcionario.id)
                                    }
                                    className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                                  >
                                    Guardar
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditandoId(null);
                                      setFuncionarioEditando(null);
                                    }}
                                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <p className="text-sm text-gray-600">
                                  <span className="font-semibold">Email:</span>{" "}
                                  {funcionario.email}
                                </p>
                                <p className="text-sm text-gray-600">
                                  <span className="font-semibold">
                                    Telefone:
                                  </span>{" "}
                                  {funcionario.telefone}
                                </p>
                                <p className="text-sm text-gray-600">
                                  <span className="font-semibold">
                                    Custo hora:
                                  </span>{" "}
                                  {funcionario.custo_hora} €
                                </p>
                                <p className="text-sm text-gray-600">
                                  <span className="font-semibold">
                                    Data registo:
                                  </span>{" "}
                                  {formatarData(funcionario.data_registo)}
                                </p>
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

            {/* Modal de Password Gerada */}
            {modalPassword.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">
                    Password Redefinida
                  </h3>

                  <div className="space-y-4">
                    <p className="text-sm text-gray-600">
                      A nova password para o funcionário{" "}
                      <strong>{modalPassword.funcionarioNome}</strong> é:
                    </p>

                    <div className="bg-gray-100 p-3 rounded-lg text-center">
                      <code className="text-lg font-mono font-bold text-green-800">
                        {modalPassword.novaPassword}
                      </code>
                    </div>

                    <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                      <p className="text-sm text-yellow-800">
                        ⚠️ Guarde esta password e entregue ao funcionário. Esta
                        é a única vez que será exibida.
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end mt-6">
                    <button
                      onClick={() =>
                        setModalPassword({
                          open: false,
                          funcionarioNome: "",
                          novaPassword: "",
                        })
                      }
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                    >
                      Entendi
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Novo Funcionário */}
            {modalNovo.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">Novo Funcionário</h3>

                  {toastModal.message && (
                    <div
                      className={`mb-4 p-3 rounded text-sm ${toastModal.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                    >
                      {toastModal.message}
                    </div>
                  )}

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Nome *
                      </label>
                      <input
                        type="text"
                        value={novoFuncionarioForm.nome}
                        onChange={(e) =>
                          setNovoFuncionarioForm({
                            ...novoFuncionarioForm,
                            nome: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Email *
                      </label>
                      <input
                        type="email"
                        value={novoFuncionarioForm.email}
                        onChange={(e) =>
                          setNovoFuncionarioForm({
                            ...novoFuncionarioForm,
                            email: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Telefone *
                      </label>
                      <input
                        type="text"
                        value={novoFuncionarioForm.telefone}
                        onChange={(e) =>
                          setNovoFuncionarioForm({
                            ...novoFuncionarioForm,
                            telefone: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Custo hora (€) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={novoFuncionarioForm.custo_hora}
                        onChange={(e) =>
                          setNovoFuncionarioForm({
                            ...novoFuncionarioForm,
                            custo_hora: parseFloat(e.target.value),
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      onClick={criarFuncionario}
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                    >
                      Criar Funcionário
                    </button>
                    <button
                      onClick={() => {
                        setModalNovo({ open: false });
                        setNovoFuncionarioForm({
                          nome: "",
                          email: "",
                          telefone: "",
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

            {/* Modal de Password Gerada (após criar funcionário) */}
            {modalPasswordCriacao.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">Funcionário Criado</h3>

                  <div className="space-y-4">
                    <p className="text-sm text-gray-600">
                      O funcionário{" "}
                      <strong>{modalPasswordCriacao.funcionarioNome}</strong>{" "}
                      foi criado com sucesso!
                    </p>

                    <p className="text-sm text-gray-600">
                      A password temporária é:
                    </p>

                    <div className="bg-gray-100 p-3 rounded-lg text-center">
                      <code className="text-lg font-mono font-bold text-green-800">
                        {modalPasswordCriacao.novaPassword}
                      </code>
                    </div>

                    <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                      <p className="text-sm text-yellow-800">
                        ⚠️ Guarde esta password e entregue ao funcionário. Esta
                        é a única vez que será exibida.
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end mt-6">
                    <button
                      onClick={() =>
                        setModalPasswordCriacao({
                          open: false,
                          funcionarioNome: "",
                          novaPassword: "",
                        })
                      }
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                    >
                      Entendi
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

export default AdminFuncionarios;
