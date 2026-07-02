import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminCatalogosServicos() {
  const navigate = useNavigate();
  const [servicos, setServicos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [tarefasPorServico, setTarefasPorServico] = useState({});
  const [carregandoTarefas, setCarregandoTarefas] = useState({});
  const [editandoId, setEditandoId] = useState(null);
  const [servicoEditando, setServicoEditando] = useState(null);
  const [toast, setToast] = useState({
    message: "",
    type: "",
    servicoId: null,
  });
  const [toastGlobal, setToastGlobal] = useState({ message: "", type: "" });
  const [modalAdicionarTarefa, setModalAdicionarTarefa] = useState({
    open: false,
    servicoId: null,
    servicoNome: "",
  });
  const [todasTarefas, setTodasTarefas] = useState([]);
  const [tarefasSelecionadas, setTarefasSelecionadas] = useState({});
  const [modalNovoServico, setModalNovoServico] = useState({
    open: false,
  });
  const [novoServicoForm, setNovoServicoForm] = useState({
    nome: "",
    descricao: "",
  });
  const [novoServicoTarefas, setNovoServicoTarefas] = useState({});
  const [carregandoCriacao, setCarregandoCriacao] = useState(false);
  const [modalTarefas, setModalTarefas] = useState({
    open: false,
  });
  const [listaTarefas, setListaTarefas] = useState([]);
  const [editandoTarefaId, setEditandoTarefaId] = useState(null);
  const [tarefaEditando, setTarefaEditando] = useState(null);
  const [carregandoTarefasModal, setCarregandoTarefasModal] = useState(false);
  const [toastTarefas, setToastTarefas] = useState({ message: "", type: "" });
  const [tempDuracao, setTempDuracao] = useState("");
  const [tempCusto, setTempCusto] = useState("");

  const UNIDADE_DURACAO = "h/100m²";
  const UNIDADE_CUSTO = "€/100m²";

  // Converte valor por m² para valor por 100m² (usado na exibição)
  const formatarPara100 = (valorPorM2) => {
    if (valorPorM2 === undefined || valorPorM2 === null) return "0.00";
    return (valorPorM2 * 100).toFixed(2);
  };

  // Converte valor por 100m² para valor por m² (usado no parse do formulário)
  const parseDe100 = (valorPor100) => {
    if (!valorPor100) return 0;
    return parseFloat(valorPor100) / 100;
  };

  // Obtém a lista de tarefas associadas a um serviço parametrizado (com cache)
  const buscarTarefasDoServico = async (servicoId) => {
    if (tarefasPorServico[servicoId]) return tarefasPorServico[servicoId];
    setCarregandoTarefas((prev) => ({ ...prev, [servicoId]: true }));
    try {
      const res = await api.get(`/api/servicos-param/${servicoId}/tarefas`);
      setTarefasPorServico((prev) => ({ ...prev, [servicoId]: res.data }));
      return res.data;
    } catch (err) {
      console.error(err);
      return [];
    } finally {
      setCarregandoTarefas((prev) => ({ ...prev, [servicoId]: false }));
    }
  };

  // Carrega a lista completa de tarefas parametrizadas (usada nos modais)
  const buscarTodasTarefas = async () => {
    try {
      const res = await api.get("/api/admin/tarefas-param");
      setTodasTarefas(res.data);
    } catch (err) {
      console.error(err);
      showToastGlobal("Erro ao carregar tarefas", "error");
    }
  };

  // Exibe uma notificação temporária associada a um serviço específico (ou geral)
  const showToast = (message, type = "success", servicoId = null) => {
    setToast({ message, type, servicoId });
    setTimeout(
      () => setToast({ message: "", type: "", servicoId: null }),
      3000,
    );
  };

  // Exibe uma notificação global (não associada a um serviço específico)
  const showToastGlobal = (message, type = "success") => {
    setToastGlobal({ message, type });
    setTimeout(() => setToastGlobal({ message: "", type: "" }), 3000);
  };

  // Carrega serviços parametrizados (exclui id 999) e respectivas tarefas ao montar o componente
  useEffect(() => {
    const buscarTarefasDoServico = async (servicoId) => {
      if (tarefasPorServico[servicoId]) return tarefasPorServico[servicoId];
      setCarregandoTarefas((prev) => ({ ...prev, [servicoId]: true }));
      try {
        const res = await api.get(`/api/servicos-param/${servicoId}/tarefas`);
        setTarefasPorServico((prev) => ({ ...prev, [servicoId]: res.data }));
        return res.data;
      } catch (err) {
        console.error(err);
        return [];
      } finally {
        setCarregandoTarefas((prev) => ({ ...prev, [servicoId]: false }));
      }
    };

    const buscarTodasTarefas = async () => {
      try {
        const res = await api.get("/api/admin/tarefas-param");
        setTodasTarefas(res.data);
      } catch (err) {
        console.error(err);
        showToastGlobal("Erro ao carregar tarefas", "error");
      }
    };

    const fetchServicos = async () => {
      try {
        const res = await api.get("/api/admin/servicos-param");
        const servicosFiltrados = res.data.filter((s) => s.id !== 999);
        const servicosOrdenados = servicosFiltrados.sort((a, b) =>
          a.nome.localeCompare(b.nome),
        );
        setServicos(servicosOrdenados);

        const promises = servicosOrdenados.map((servico) =>
          buscarTarefasDoServico(servico.id),
        );
        await Promise.all(promises);
        await buscarTodasTarefas();
      } catch (err) {
        console.error(err);
      } finally {
        setCarregando(false);
      }
    };

    fetchServicos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Prepara os dados para edição de um serviço (inclui tarefas associadas)
  const iniciarEdicao = async (servico) => {
    if (!tarefasPorServico[servico.id]) {
      await buscarTarefasDoServico(servico.id);
    }

    setEditandoId(servico.id);
    setServicoEditando({
      id: servico.id,
      nome: servico.nome,
      descricao: servico.descricao || "",
      tarefas: (tarefasPorServico[servico.id] || []).map((t) => ({
        ...t,
        quantidade_necessaria: t.quantidade_necessaria || 1,
      })),
    });

    if (expandedId !== servico.id) {
      setExpandedId(servico.id);
    }
  };

  // Guarda as alterações de um serviço (nome, descrição e lista de tarefas com quantidades)
  const guardarServico = async () => {
    if (!servicoEditando) {
      showToast("Erro: Nenhum serviço em edição.", "error");
      return;
    }

    if (!servicoEditando.tarefas || servicoEditando.tarefas.length === 0) {
      showToast(
        "Não é possível guardar: o serviço precisa ter pelo menos uma tarefa associada.",
        "error",
        servicoEditando.id,
      );
      return;
    }

    try {
      await api.put(`/api/admin/servicos-param/${servicoEditando.id}`, {
        nome: servicoEditando.nome,
        descricao: servicoEditando.descricao,
      });

      const assocRes = await api.get(
        `/api/servicos-param/${servicoEditando.id}/tarefas`,
      );
      const assocExistentes = assocRes.data;

      const tarefasValidas = servicoEditando.tarefas.filter((t) => t && t.id);
      if (tarefasValidas.length !== servicoEditando.tarefas.length) {
        showToast(
          "Erro: Algumas tarefas são inválidas.",
          "error",
          servicoEditando.id,
        );
        return;
      }

      for (const existente of assocExistentes) {
        const aindaExiste = servicoEditando.tarefas.some(
          (t) => t.id === existente.id,
        );
        if (!aindaExiste) {
          await api.delete(
            `/api/admin/servico-param-tarefas/${servicoEditando.id}/${existente.id}`,
          );
        }
      }

      for (const tarefa of servicoEditando.tarefas) {
        const jaExiste = assocExistentes.some((t) => t.id === tarefa.id);
        if (jaExiste) {
          await api.put(
            `/api/admin/servico-param-tarefas/${servicoEditando.id}/${tarefa.id}`,
            {
              quantidade_necessaria: tarefa.quantidade_necessaria,
            },
          );
        } else {
          await api.post("/api/admin/servico-param-tarefas", {
            servicoParametrizadoId: servicoEditando.id,
            tarefaParametrizadaId: tarefa.id,
            quantidadeNecessaria: tarefa.quantidade_necessaria,
          });
        }
      }

      const res = await api.get("/api/admin/servicos-param");
      const servicosFiltrados = res.data.filter((s) => s.id !== 999);
      const servicosOrdenados = servicosFiltrados.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setServicos(servicosOrdenados);

      const novasTarefas = await api.get(
        `/api/servicos-param/${servicoEditando.id}/tarefas`,
      );
      setTarefasPorServico((prev) => ({
        ...prev,
        [servicoEditando.id]: novasTarefas.data,
      }));

      setEditandoId(null);
      setServicoEditando(null);
      showToast(
        "Serviço atualizado com sucesso!",
        "success",
        servicoEditando.id,
      );
    } catch (err) {
      console.error(err);
      showToast(
        err.response?.data?.erro || "Erro ao guardar serviço",
        "error",
        servicoEditando?.id,
      );
    }
  };

  // Elimina um serviço parametrizado (apenas se não tiver dependências)
  const eliminarServico = async (servicoId) => {
    const id = servicoId || servicoEditando?.id;

    if (!id) {
      showToast("Erro: Serviço não identificado.", "error", id);
      return;
    }

    try {
      await api.delete(`/api/admin/servicos-param/${id}`);

      const res = await api.get("/api/admin/servicos-param");
      const servicosFiltrados = res.data.filter((s) => s.id !== 999);
      const servicosOrdenados = servicosFiltrados.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setServicos(servicosOrdenados);

      if (servicoEditando?.id === id) {
        setEditandoId(null);
        setServicoEditando(null);
      }

      showToastGlobal("Serviço eliminado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      const mensagemErro =
        err.response?.data?.erro || "Erro ao eliminar serviço";

      showToast(mensagemErro, "error", id);
    }
  };

  // Marca/desmarca uma tarefa para adicionar a um serviço
  const toggleSelecionarTarefa = (tarefaId) => {
    setTarefasSelecionadas((prev) => ({
      ...prev,
      [tarefaId]: !prev[tarefaId],
    }));
  };

  // Adiciona as tarefas seleccionadas ao serviço em edição
  const adicionarTarefasAoServico = () => {
    const idsSelecionados = Object.keys(tarefasSelecionadas).filter(
      (id) => tarefasSelecionadas[id] === true,
    );

    if (idsSelecionados.length === 0) {
      showToast(
        "Selecione pelo menos uma tarefa.",
        "error",
        modalAdicionarTarefa.servicoId,
      );
      return;
    }

    const tarefasParaAdicionar = idsSelecionados.map((id) => {
      const tarefa = todasTarefas.find((t) => t.id === parseInt(id));
      return {
        ...tarefa,
        quantidade_necessaria: 1,
      };
    });

    setServicoEditando((prev) => ({
      ...prev,
      tarefas: [...prev.tarefas, ...tarefasParaAdicionar],
    }));

    setModalAdicionarTarefa({ open: false, servicoId: null, servicoNome: "" });
    setTarefasSelecionadas({});
  };

  // Marca/desmarca uma tarefa para um novo serviço (no modal de criação)
  const toggleNovoServicoTarefa = (tarefaId) => {
    setNovoServicoTarefas((prev) => ({
      ...prev,
      [tarefaId]: !prev[tarefaId],
    }));
  };

  // Cria um novo serviço parametrizado com as tarefas seleccionadas
  const criarNovoServico = async () => {
    if (!novoServicoForm.nome.trim()) {
      showToastGlobal("O nome do serviço é obrigatório.", "error");
      return;
    }

    const idsSelecionados = Object.keys(novoServicoTarefas).filter(
      (id) => novoServicoTarefas[id] === true,
    );

    if (idsSelecionados.length === 0) {
      showToastGlobal(
        "Selecione pelo menos uma tarefa para o serviço.",
        "error",
      );
      return;
    }

    setCarregandoCriacao(true);

    try {
      const servicoRes = await api.post("/api/admin/servicos-param", {
        nome: novoServicoForm.nome,
        descricao: novoServicoForm.descricao || null,
      });
      const novoServicoId = servicoRes.data.id;

      for (const tarefaId of idsSelecionados) {
        await api.post("/api/admin/servico-param-tarefas", {
          servicoParametrizadoId: novoServicoId,
          tarefaParametrizadaId: parseInt(tarefaId),
          quantidadeNecessaria: 1,
        });
      }

      setModalNovoServico({ open: false });
      setNovoServicoForm({ nome: "", descricao: "" });
      setNovoServicoTarefas({});

      const res = await api.get("/api/admin/servicos-param");
      const servicosFiltrados = res.data.filter((s) => s.id !== 999);
      const servicosOrdenados = servicosFiltrados.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setServicos(servicosOrdenados);

      await buscarTarefasDoServico(novoServicoId);

      showToastGlobal("Serviço criado com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToastGlobal(
        err.response?.data?.erro || "Erro ao criar serviço",
        "error",
      );
    } finally {
      setCarregandoCriacao(false);
    }
  };

  // Exibe uma notificação temporária no modal de gestão de tarefas
  const showToastTarefas = (message, type = "success") => {
    setToastTarefas({ message, type });
    setTimeout(() => setToastTarefas({ message: "", type: "" }), 3000);
  };

  // Carrega a lista de tarefas para o modal de gestão
  const buscarTarefasParaModal = async () => {
    setCarregandoTarefasModal(true);
    try {
      const res = await api.get("/api/admin/tarefas-param");
      setListaTarefas(res.data);
    } catch (err) {
      console.error(err);
      showToastTarefas("Erro ao carregar tarefas", "error");
    } finally {
      setCarregandoTarefasModal(false);
    }
  };

  // Prepara os dados de uma tarefa para edição no modal
  const iniciarEdicaoTarefa = (tarefa) => {
    setEditandoTarefaId(tarefa.id);
    setTarefaEditando({
      id: tarefa.id,
      nome: tarefa.nome,
      descricao: tarefa.descricao || "",
      duracao_estimada_horas: tarefa.duracao_estimada_horas,
      custo_estimado: tarefa.custo_estimado,
    });
    setTempDuracao(formatarPara100(tarefa.duracao_estimada_horas));
    setTempCusto(formatarPara100(tarefa.custo_estimado));
  };

  // Cancela a edição de uma tarefa no modal
  const cancelarEdicaoTarefa = () => {
    setEditandoTarefaId(null);
    setTarefaEditando(null);
    setTempDuracao("");
    setTempCusto("");
  };

  // Guarda as alterações de uma tarefa no modal
  const guardarTarefa = async () => {
    if (!tarefaEditando.nome.trim()) {
      showToastTarefas("O nome da tarefa é obrigatório.", "error");
      return;
    }

    try {
      await api.put(`/api/admin/tarefas-param/${tarefaEditando.id}`, {
        nome: tarefaEditando.nome,
        descricao: tarefaEditando.descricao,
        duracao_estimada_horas: tarefaEditando.duracao_estimada_horas,
        custo_estimado: tarefaEditando.custo_estimado,
      });

      await buscarTarefasParaModal();
      setEditandoTarefaId(null);
      setTarefaEditando(null);
      setTempDuracao("");
      setTempCusto("");
      showToastTarefas("Tarefa atualizada com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToastTarefas(
        err.response?.data?.erro || "Erro ao guardar tarefa",
        "error",
      );
    }
  };

  // Elimina uma tarefa (apenas se não estiver associada a serviços ou tarefas reais)
  const eliminarTarefa = async (tarefaId) => {
    try {
      await api.delete(`/api/admin/tarefas-param/${tarefaId}`);
      await buscarTarefasParaModal();
      showToastTarefas("Tarefa eliminada com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToastTarefas(
        err.response?.data?.erro || "Erro ao eliminar tarefa",
        "error",
      );
    }
  };

  const [modalNovaTarefa, setModalNovaTarefa] = useState({
    open: false,
  });
  const [novaTarefaForm, setNovaTarefaForm] = useState({
    nome: "",
    descricao: "",
    duracao_estimada_horas: "",
    custo_estimado: "",
  });

  // Cria uma nova tarefa parametrizada (valores são guardados por m², mas formulário usa valores por 100m²)
  const criarNovaTarefa = async () => {
    if (!novaTarefaForm.nome.trim()) {
      showToastTarefas("O nome da tarefa é obrigatório.", "error");
      return;
    }

    try {
      await api.post("/api/admin/tarefas-param", {
        nome: novaTarefaForm.nome,
        descricao: novaTarefaForm.descricao || null,
        duracao_estimada_horas: parseDe100(
          novaTarefaForm.duracao_estimada_horas,
        ),
        custo_estimado: parseDe100(novaTarefaForm.custo_estimado),
      });

      setModalNovaTarefa({ open: false });
      setNovaTarefaForm({
        nome: "",
        descricao: "",
        duracao_estimada_horas: "",
        custo_estimado: "",
      });
      await buscarTarefasParaModal();
      showToastTarefas("Tarefa criada com sucesso!", "success");
    } catch (err) {
      console.error(err);
      showToastTarefas(
        err.response?.data?.erro || "Erro ao criar tarefa",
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
              Serviços e Tarefas
            </h2>
          </div>

          {/* Toast global (topo da página) */}
          {toastGlobal.message && (
            <div
              className={`mx-6 mt-4 p-3 rounded text-sm ${toastGlobal.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
            >
              {toastGlobal.message}
            </div>
          )}

          <div className="px-6 pt-4 flex flex-wrap justify-between items-center gap-4">
            <button
              onClick={() => navigate("/administrador/catalogos")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
            </button>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setNovoServicoForm({ nome: "", descricao: "" });
                  setNovoServicoTarefas({});
                  setModalNovoServico({ open: true });
                }}
                className="bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg text-sm"
              >
                + Novo Serviço
              </button>
              <button
                onClick={async () => {
                  await buscarTarefasParaModal();
                  setModalTarefas({ open: true });
                }}
                className="bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg text-sm"
              >
                Editar Tarefas
              </button>
            </div>
          </div>

          {/* Conteúdo principal */}
          <div className="p-6">
            {carregando ? (
              <p className="text-center text-gray-500">
                A carregar serviços...
              </p>
            ) : servicos.length === 0 ? (
              <p className="text-center text-gray-500">
                Nenhum serviço encontrado.
              </p>
            ) : (
              <div className="space-y-2">
                {servicos.map((servico) => {
                  const isExpanded = expandedId === servico.id;
                  return (
                    <div
                      key={servico.id}
                      className="border border-gray-200 rounded-lg overflow-hidden"
                    >
                      {/* Cabeçalho do acordeão - Modo Visual */}
                      {editandoId !== servico.id && (
                        <div
                          className={`flex flex-wrap justify-between items-center gap-2 p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                          onClick={() => {
                            if (!isExpanded) {
                              buscarTarefasDoServico(servico.id);
                            }
                            setExpandedId(isExpanded ? null : servico.id);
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
                            <div className="flex flex-col">
                              <span className="font-semibold text-gray-800">
                                {servico.nome}
                              </span>
                              {servico.descricao && (
                                <span className="text-sm text-gray-500">
                                  {servico.descricao}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-400">
                              ID: {servico.id}
                            </span>
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                await iniciarEdicao(servico);
                              }}
                              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-lg text-sm"
                            >
                              Editar
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Cabeçalho do acordeão - Modo Edição */}
                      {editandoId === servico.id && (
                        <div className="p-4 bg-green-50 border-b border-gray-200">
                          <div className="space-y-3">
                            <input
                              type="text"
                              value={servicoEditando?.nome || ""}
                              onChange={(e) =>
                                setServicoEditando({
                                  ...servicoEditando,
                                  nome: e.target.value,
                                })
                              }
                              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                              placeholder="Nome do serviço"
                            />
                            <textarea
                              value={servicoEditando?.descricao || ""}
                              onChange={(e) =>
                                setServicoEditando({
                                  ...servicoEditando,
                                  descricao: e.target.value,
                                })
                              }
                              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                              rows="2"
                              placeholder="Descrição do serviço"
                            />
                          </div>
                        </div>
                      )}

                      {/* Conteúdo do acordeão (expansível) */}
                      {isExpanded && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          {/* Toast dentro do serviço, antes das tarefas */}
                          {toast.message && toast.servicoId === servico.id && (
                            <div
                              className={`mb-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                            >
                              {toast.message}
                            </div>
                          )}

                          {editandoId === servico.id ? (
                            <div className="space-y-3">
                              <div className="flex justify-between items-center">
                                <h4 className="font-semibold text-gray-800">
                                  Tarefas associadas
                                </h4>
                                <button
                                  onClick={async () => {
                                    await buscarTodasTarefas();
                                    setModalAdicionarTarefa({
                                      open: true,
                                      servicoId: servicoEditando.id,
                                      servicoNome: servicoEditando.nome,
                                    });
                                    setTarefasSelecionadas({});
                                  }}
                                  className="bg-green-800 hover:bg-green-900 text-white px-3 py-1 rounded-lg text-sm"
                                >
                                  + Adicionar tarefa
                                </button>
                              </div>

                              {servicoEditando?.tarefas?.length === 0 ? (
                                <p className="text-sm text-gray-500">
                                  Nenhuma tarefa associada.
                                </p>
                              ) : (
                                <div className="space-y-2">
                                  {servicoEditando?.tarefas?.map(
                                    (tarefa, idx) => (
                                      <div
                                        key={tarefa.id}
                                        className="border rounded-lg p-3 bg-white"
                                      >
                                        <div className="flex justify-between items-start">
                                          <div className="flex-1">
                                            <p className="font-medium">
                                              {tarefa.nome}
                                            </p>
                                            {tarefa.descricao && (
                                              <p className="text-xs text-gray-500 mt-0.5">
                                                {tarefa.descricao}
                                              </p>
                                            )}
                                          </div>
                                          <button
                                            onClick={() => {
                                              const novasTarefas =
                                                servicoEditando.tarefas.filter(
                                                  (_, i) => i !== idx,
                                                );
                                              setServicoEditando({
                                                ...servicoEditando,
                                                tarefas: novasTarefas,
                                              });
                                            }}
                                            className="text-red-500 hover:text-red-700 text-sm font-bold px-2"
                                          >
                                            ✕
                                          </button>
                                        </div>
                                      </div>
                                    ),
                                  )}
                                </div>
                              )}

                              <div className="flex justify-end gap-2 pt-4 border-t">
                                <button
                                  onClick={() => {
                                    console.log(
                                      "Botão Eliminar clicado para serviço:",
                                      servico.id,
                                    );
                                    eliminarServico(servico.id);
                                  }}
                                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                                >
                                  Eliminar serviço
                                </button>
                                <button
                                  onClick={() => guardarServico(servico.id)}
                                  className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                                >
                                  Guardar
                                </button>
                                <button
                                  onClick={() => {
                                    setEditandoId(null);
                                    setServicoEditando(null);
                                  }}
                                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <h4 className="font-semibold text-gray-800">
                                Tarefas associadas
                              </h4>
                              {carregandoTarefas[servico.id] ? (
                                <p className="text-sm text-gray-500">
                                  A carregar tarefas...
                                </p>
                              ) : tarefasPorServico[servico.id]?.length ===
                                0 ? (
                                <p className="text-sm text-gray-500">
                                  Nenhuma tarefa associada a este serviço.
                                </p>
                              ) : (
                                <div className="space-y-2">
                                  {tarefasPorServico[servico.id]?.map(
                                    (tarefa) => (
                                      <div
                                        key={tarefa.id}
                                        className="border rounded-lg p-3 bg-white"
                                      >
                                        <div className="flex justify-between items-start">
                                          <div>
                                            <p className="font-medium">
                                              {tarefa.nome}
                                            </p>
                                            {tarefa.descricao && (
                                              <p className="text-xs text-gray-500 mt-0.5">
                                                {tarefa.descricao}
                                              </p>
                                            )}
                                          </div>
                                          <div className="text-right text-sm">
                                            <p>
                                              <span className="text-gray-500">
                                                Duração:
                                              </span>{" "}
                                              {formatarPara100(
                                                tarefa.duracao_estimada_horas,
                                              )}{" "}
                                              {UNIDADE_DURACAO}
                                            </p>
                                            <p>
                                              <span className="text-gray-500">
                                                Custo:
                                              </span>{" "}
                                              {formatarPara100(
                                                tarefa.custo_estimado,
                                              )}{" "}
                                              {UNIDADE_CUSTO}
                                            </p>
                                          </div>
                                        </div>
                                      </div>
                                    ),
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Modal Adicionar Tarefa */}
            {modalAdicionarTarefa.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-auto">
                  <h3 className="text-xl font-bold mb-4">
                    Adicionar tarefas a "{modalAdicionarTarefa.servicoNome}"
                  </h3>

                  <div className="space-y-3 max-h-96 overflow-auto">
                    {todasTarefas
                      .filter((tarefa) => {
                        if (tarefa.id === 999) return false;

                        const jaAssociada = servicoEditando?.tarefas?.some(
                          (t) => t.id === tarefa.id,
                        );
                        return !jaAssociada;
                      })
                      .map((tarefa) => (
                        <div
                          key={tarefa.id}
                          className="flex items-center gap-3 p-2 border rounded"
                        >
                          <input
                            type="checkbox"
                            checked={tarefasSelecionadas[tarefa.id] || false}
                            onChange={() => toggleSelecionarTarefa(tarefa.id)}
                            className="h-4 w-4"
                          />
                          <div className="flex-1">
                            <p className="font-medium">{tarefa.nome}</p>
                            {tarefa.descricao && (
                              <p className="text-xs text-gray-500">
                                {tarefa.descricao}
                              </p>
                            )}
                          </div>
                          <div className="text-right text-xs text-gray-400">
                            <p>
                              {formatarPara100(tarefa.duracao_estimada_horas)}{" "}
                              {UNIDADE_DURACAO}
                            </p>
                            <p>
                              {formatarPara100(tarefa.custo_estimado)}{" "}
                              {UNIDADE_CUSTO}
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>

                  <div className="flex justify-end gap-2 mt-4">
                    <button
                      onClick={adicionarTarefasAoServico}
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                    >
                      Adicionar
                    </button>
                    <button
                      onClick={() => {
                        setModalAdicionarTarefa({
                          open: false,
                          servicoId: null,
                          servicoNome: "",
                        });
                        setTarefasSelecionadas({});
                      }}
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Novo Serviço */}
            {modalNovoServico.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-auto">
                  <h3 className="text-xl font-bold mb-4">Novo Serviço</h3>

                  {/* Toast dentro do modal */}
                  {toastGlobal.message && (
                    <div
                      className={`mb-4 p-3 rounded text-sm ${toastGlobal.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                    >
                      {toastGlobal.message}
                    </div>
                  )}

                  <div className="space-y-4">
                    {/* Nome do serviço */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Nome do serviço *
                      </label>
                      <input
                        type="text"
                        value={novoServicoForm.nome}
                        onChange={(e) =>
                          setNovoServicoForm({
                            ...novoServicoForm,
                            nome: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        placeholder="Ex: Limpeza de terreno"
                      />
                    </div>

                    {/* Descrição */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Descrição
                      </label>
                      <textarea
                        value={novoServicoForm.descricao}
                        onChange={(e) =>
                          setNovoServicoForm({
                            ...novoServicoForm,
                            descricao: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        rows="2"
                        placeholder="Descrição do serviço"
                      />
                    </div>

                    {/* Tarefas */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Tarefas associadas *
                      </label>
                      <div className="space-y-2 max-h-60 overflow-auto border rounded-lg p-2">
                        {todasTarefas
                          .filter((t) => t.id !== 999)
                          .map((tarefa) => (
                            <div
                              key={tarefa.id}
                              className="flex items-center gap-3 p-2 border rounded"
                            >
                              <input
                                type="checkbox"
                                checked={novoServicoTarefas[tarefa.id] || false}
                                onChange={() =>
                                  toggleNovoServicoTarefa(tarefa.id)
                                }
                                className="h-4 w-4"
                              />
                              <div className="flex-1">
                                <p className="font-medium">{tarefa.nome}</p>
                                {tarefa.descricao && (
                                  <p className="text-xs text-gray-500">
                                    {tarefa.descricao}
                                  </p>
                                )}
                              </div>
                              <div className="text-right text-xs text-gray-400">
                                <p>
                                  {formatarPara100(
                                    tarefa.duracao_estimada_horas,
                                  )}{" "}
                                  {UNIDADE_DURACAO}
                                </p>
                                <p>
                                  {formatarPara100(tarefa.custo_estimado)}{" "}
                                  {UNIDADE_CUSTO}
                                </p>
                              </div>
                            </div>
                          ))}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Selecione pelo menos uma tarefa.
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      onClick={criarNovoServico}
                      disabled={carregandoCriacao}
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900 disabled:opacity-50"
                    >
                      {carregandoCriacao ? "A criar..." : "Criar Serviço"}
                    </button>
                    <button
                      onClick={() => {
                        setModalNovoServico({ open: false });
                        setNovoServicoForm({ nome: "", descricao: "" });
                        setNovoServicoTarefas({});
                      }}
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Editar Tarefas */}
            {modalTarefas.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
                  {/* Cabeçalho fixo */}
                  <div className="p-6 pb-0">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-xl font-bold">Editar Tarefas</h3>
                      <button
                        onClick={() => setModalNovaTarefa({ open: true })}
                        className="bg-green-800 hover:bg-green-900 text-white px-3 py-1 rounded-lg text-sm"
                      >
                        + Nova Tarefa
                      </button>
                    </div>

                    {toastTarefas.message && (
                      <div
                        className={`mb-4 p-3 rounded text-sm ${toastTarefas.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                      >
                        {toastTarefas.message}
                      </div>
                    )}
                  </div>

                  {/* Lista de tarefas com scroll */}
                  <div className="flex-1 overflow-auto px-6 pb-2">
                    {carregandoTarefasModal ? (
                      <p className="text-center text-gray-500">
                        A carregar tarefas...
                      </p>
                    ) : listaTarefas.length === 0 ? (
                      <p className="text-center text-gray-500">
                        Nenhuma tarefa encontrada.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {listaTarefas
                          .filter((t) => t.id !== 999)
                          .map((tarefa) => (
                            <div
                              key={tarefa.id}
                              className="border rounded-lg p-3 bg-gray-50"
                            >
                              {editandoTarefaId === tarefa.id ? (
                                <div className="space-y-3">
                                  <div>
                                    <label className="block text-xs text-gray-500 mb-1">
                                      Nome
                                    </label>
                                    <input
                                      type="text"
                                      value={tarefaEditando?.nome || ""}
                                      onChange={(e) =>
                                        setTarefaEditando({
                                          ...tarefaEditando,
                                          nome: e.target.value,
                                        })
                                      }
                                      className="w-full border rounded px-2 py-1 text-sm"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs text-gray-500 mb-1">
                                      Descrição
                                    </label>
                                    <textarea
                                      value={tarefaEditando?.descricao || ""}
                                      onChange={(e) =>
                                        setTarefaEditando({
                                          ...tarefaEditando,
                                          descricao: e.target.value,
                                        })
                                      }
                                      className="w-full border rounded px-2 py-1 text-sm"
                                      rows="2"
                                    />
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div>
                                      <label className="block text-xs text-gray-500 mb-1">
                                        Duração (h/100m²)
                                      </label>
                                      <input
                                        type="number"
                                        step="0.01"
                                        value={tempDuracao}
                                        onChange={(e) => {
                                          setTempDuracao(e.target.value);
                                          const valorPor100 = parseFloat(
                                            e.target.value,
                                          );
                                          const valorPorM2 = isNaN(valorPor100)
                                            ? 0
                                            : valorPor100 / 100;
                                          setTarefaEditando({
                                            ...tarefaEditando,
                                            duracao_estimada_horas: valorPorM2,
                                          });
                                        }}
                                        className="w-full border rounded px-2 py-1 text-sm"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-xs text-gray-500 mb-1">
                                        Custo (€/100m²)
                                      </label>
                                      <input
                                        type="number"
                                        step="0.01"
                                        value={tempCusto}
                                        onChange={(e) => {
                                          setTempCusto(e.target.value);
                                          const valorPor100 = parseFloat(
                                            e.target.value,
                                          );
                                          const valorPorM2 = isNaN(valorPor100)
                                            ? 0
                                            : valorPor100 / 100;
                                          setTarefaEditando({
                                            ...tarefaEditando,
                                            custo_estimado: valorPorM2,
                                          });
                                        }}
                                        className="w-full border rounded px-2 py-1 text-sm"
                                      />
                                    </div>
                                  </div>
                                  <div className="flex justify-end gap-2 mt-2">
                                    <button
                                      onClick={guardarTarefa}
                                      className="px-3 py-1 bg-green-800 text-white rounded text-sm"
                                    >
                                      Guardar
                                    </button>
                                    <button
                                      onClick={cancelarEdicaoTarefa}
                                      className="px-3 py-1 border rounded text-sm"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <p className="font-semibold">
                                        {tarefa.nome}
                                      </p>
                                      {tarefa.descricao && (
                                        <p className="text-xs text-gray-500 mt-0.5">
                                          {tarefa.descricao}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex gap-2">
                                      <button
                                        onClick={() =>
                                          iniciarEdicaoTarefa(tarefa)
                                        }
                                        className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-lg text-sm"
                                      >
                                        Editar
                                      </button>
                                      <button
                                        onClick={() =>
                                          eliminarTarefa(tarefa.id, tarefa.nome)
                                        }
                                        className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded-lg text-sm"
                                      >
                                        Eliminar
                                      </button>
                                    </div>
                                  </div>
                                  <div className="mt-2 text-xs text-gray-500">
                                    Duração:{" "}
                                    {formatarPara100(
                                      tarefa.duracao_estimada_horas,
                                    )}{" "}
                                    {UNIDADE_DURACAO} | Custo:{" "}
                                    {formatarPara100(tarefa.custo_estimado)}{" "}
                                    {UNIDADE_CUSTO}
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                      </div>
                    )}
                  </div>

                  {/* Botão Fechar fixo */}
                  <div className="p-6 pt-4 border-t">
                    <div className="flex justify-end">
                      <button
                        onClick={() => setModalTarefas({ open: false })}
                        className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                      >
                        Fechar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Nova Tarefa */}
            {modalNovaTarefa.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">Nova Tarefa</h3>

                  <div className="space-y-4">
                    {/* Nome da tarefa */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Nome da tarefa *
                      </label>
                      <input
                        type="text"
                        value={novaTarefaForm.nome}
                        onChange={(e) =>
                          setNovaTarefaForm({
                            ...novaTarefaForm,
                            nome: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        placeholder="Ex: Roçagem"
                      />
                    </div>

                    {/* Descrição */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Descrição
                      </label>
                      <textarea
                        value={novaTarefaForm.descricao}
                        onChange={(e) =>
                          setNovaTarefaForm({
                            ...novaTarefaForm,
                            descricao: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        rows="2"
                        placeholder="Descrição detalhada da tarefa"
                      />
                    </div>

                    {/* Duração e Custo */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Duração (h/100m²)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={novaTarefaForm.duracao_estimada_horas}
                          onChange={(e) =>
                            setNovaTarefaForm({
                              ...novaTarefaForm,
                              duracao_estimada_horas: parseFloat(
                                e.target.value,
                              ),
                            })
                          }
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                          placeholder="0.00"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Custo (€/100m²)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={novaTarefaForm.custo_estimado}
                          onChange={(e) =>
                            setNovaTarefaForm({
                              ...novaTarefaForm,
                              custo_estimado: parseFloat(e.target.value),
                            })
                          }
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                          placeholder="0.00"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      onClick={() => setModalNovaTarefa({ open: false })}
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={criarNovaTarefa}
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                    >
                      Criar Tarefa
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

export default AdminCatalogosServicos;
