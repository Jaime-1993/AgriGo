import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";
import { MapContainer, TileLayer, Marker } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import imageCompression from "browser-image-compression";

// Corrigir ícones do Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

const MiniMapa = ({ coordenadas }) => {
  if (!coordenadas) return null;

  const [lat, lng] = coordenadas.split(",").map(Number);
  const position = [lat, lng];

  return (
    <div className="rounded-lg overflow-hidden border border-gray-200 mb-2">
      <MapContainer
        center={position}
        zoom={15}
        style={{ height: "200px", width: "100%", zIndex: 0 }}
        dragging={false}
        zoomControl={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        attributionControl={false}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Marker position={position} />
      </MapContainer>
    </div>
  );
};

function FuncionarioServicoDia() {
  const navigate = useNavigate();
  const [servico, setServico] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [morada, setMorada] = useState("");
  const [carregandoMorada, setCarregandoMorada] = useState(false);
  const [moradasCache, setMoradasCache] = useState({});
  const [tarefaAtivaId, setTarefaAtivaId] = useState(null);
  const [tarefasConcluidas, setTarefasConcluidas] = useState([]);
  const [modalIniciar, setModalIniciar] = useState({
    open: false,
    tarefaId: null,
    tarefaNome: "",
  });
  const [fotoAntesPreview, setFotoAntesPreview] = useState(null);
  const [fotoAntesBase64, setFotoAntesBase64] = useState(null);
  const [carregandoFoto, setCarregandoFoto] = useState(false);
  const [pularConfirmado, setPularConfirmado] = useState(false);
  const [modalPausa, setModalPausa] = useState({
    open: false,
    tarefaId: null,
  });
  const [pausaAtiva, setPausaAtiva] = useState(false);
  const [pausaForm, setPausaForm] = useState({
    tipo: "almoço",
  });
  const [modalAnomalia, setModalAnomalia] = useState({
    open: false,
    tarefaId: null,
    tarefaNome: "",
  });
  const [anomaliaForm, setAnomaliaForm] = useState({
    justificacao: "",
    fotoBase64: null,
    fotoPreview: null,
    fotoUrlFake: null,
  });
  const [carregandoFotoAnomalia, setCarregandoFotoAnomalia] = useState(false);
  const [toastAnomalia, setToastAnomalia] = useState({
    open: false,
    message: "",
    type: "", // "success" ou "error"
  });
  const [modalConsumiveis, setModalConsumiveis] = useState({
    open: false,
    tarefaId: null,
    tarefaNome: "",
  });
  const [listaConsumiveis, setListaConsumiveis] = useState([]);
  const [quantidadesConsumiveis, setQuantidadesConsumiveis] = useState({});
  const [carregandoConsumiveis, setCarregandoConsumiveis] = useState(false);
  const [modalTerminar, setModalTerminar] = useState({
    open: false,
    tarefaId: null,
    tarefaNome: "",
  });
  const [fotoDepoisPreview, setFotoDepoisPreview] = useState(null);
  const [fotoDepoisBase64, setFotoDepoisBase64] = useState(null);
  const [fotoDepoisUrlFake, setFotoDepoisUrlFake] = useState(null);
  const [carregandoFotoDepois, setCarregandoFotoDepois] = useState(false);
  const [pularConfirmadoTerminar, setPularConfirmadoTerminar] = useState(false);
  const [servicoConcluido, setServicoConcluido] = useState(false);
  const [toast, setToast] = useState({
    open: false,
    message: "",
    type: "", // "success" ou "error"
  });
  const [toastConsumiveis, setToastConsumiveis] = useState({
    open: false,
    message: "",
    type: "",
  });
  const [carregandoCloudinary, setCarregandoCloudinary] = useState(false);
  const [toastIniciar, setToastIniciar] = useState({
    open: false,
    message: "",
    type: "", // "success", "error", "info"
  });
  const [registoDiarioId, setRegistoDiarioId] = useState(null);
  const [pausaId, setPausaId] = useState(null);
  const [registoTarefaId, setRegistoTarefaId] = useState(null);
  const [toastTerminar, setToastTerminar] = useState({
    open: false,
    message: "",
    type: "", // "success", "error", "info"
  });

  const abrirModalTerminar = (tarefaId, tarefaNome) => {
    setModalTerminar({
      open: true,
      tarefaId: tarefaId,
      tarefaNome: tarefaNome,
    });
    setFotoDepoisPreview(null);
    setFotoDepoisBase64(null);
    setFotoDepoisUrlFake(null);
    setPularConfirmadoTerminar(false);
  };

  const buscarMorada = useCallback(
    async (coordenadas) => {
      if (!coordenadas) return;
      if (moradasCache[coordenadas]) {
        setMorada(moradasCache[coordenadas]);
        return;
      }

      setCarregandoMorada(true);
      try {
        const [lat, lng] = coordenadas.split(",");
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=pt`,
        );
        const data = await response.json();
        const moradaEncontrada = data.display_name || coordenadas;
        setMorada(moradaEncontrada);
        setMoradasCache((prev) => ({
          ...prev,
          [coordenadas]: moradaEncontrada,
        }));
      } catch (err) {
        console.error(err);
        setMorada(coordenadas);
      } finally {
        setCarregandoMorada(false);
      }
    },
    [moradasCache],
  );

  const carregarEstadoTarefas = async (servicoId) => {
    try {
      const res = await api.get(`/api/estado-tarefas?servicoId=${servicoId}`);
      setTarefaAtivaId(res.data.tarefaAtivaId);
      setTarefasConcluidas(res.data.tarefasConcluidas);
    } catch (err) {
      console.error("Erro ao carregar estado das tarefas:", err);
    }
  };

  useEffect(() => {
    const fetchServico = async () => {
      try {
        const res = await api.get("/api/servicos/funcionario/proximo-completo");
        setServico(res.data);
        if (res.data?.localizacao) {
          buscarMorada(res.data.localizacao);
        }
        // Carregar estado das tarefas (tarefa ativa e concluídas)
        if (res.data?.id) {
          const servicoId = res.data.id;
          carregarEstadoTarefas(servicoId);

          // Buscar registo_tarefa_id ativo para esta tarefa
          try {
            const tarefaAtivaRes = await api.get(
              `/api/estado-tarefas?servicoId=${servicoId}`,
            );
            if (tarefaAtivaRes.data.tarefaAtivaId) {
              // Buscar o registo_tarefa_id a partir do tarefa_servico_id
              const registoTarefaRes = await api.get(
                `/api/registo-tarefa/ativo?tarefaServicoId=${tarefaAtivaRes.data.tarefaAtivaId}`,
              );
              if (registoTarefaRes.data.id) {
                setRegistoTarefaId(registoTarefaRes.data.id);
              }
            }
          } catch (err) {
            console.error("Erro ao buscar registo tarefa ativo:", err);
          }
        }

        // Carregar registo diário (para usar nas pausas)
        const registoRes = await api.get("/api/registo-diario/hoje");
        setRegistoDiarioId(registoRes.data.id);

        // Verificar se existe pausa ativa
        const pausaRes = await api.get("/api/registo-diario/pausa-ativa");
        if (pausaRes.data.ativa) {
          setPausaAtiva(true);
          setPausaId(pausaRes.data.pausa_id);
        }
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar serviço do dia");
      } finally {
        setCarregando(false);
      }
    };
    fetchServico();
  }, [buscarMorada]);

  useEffect(() => {
    // Verificar se o serviço existe e tem tarefas
    if (!servico || !servico.tarefas || servico.tarefas.length === 0) {
      return;
    }

    // Verificar se todas as tarefas estão concluídas
    const todasConcluidas = tarefasConcluidas.length === servico.tarefas.length;

    if (todasConcluidas && !servicoConcluido) {
      // Usar setTimeout para evitar o warning de setState dentro do effect
      setTimeout(() => {
        setServicoConcluido(true);
        setToast({
          open: true,
          message: "Serviço concluído com sucesso! A redirecionar...",
          type: "success",
        });
      }, 0);

      // Redirecionar após 3 segundos
      setTimeout(() => {
        navigate("/funcionario");
      }, 3000);
    }
  }, [tarefasConcluidas, servico, servicoConcluido, navigate]);

  const iniciarTarefa = (tarefaId, tarefaNome) => {
    if (tarefaAtivaId !== null) {
      alert("Já existe uma tarefa em execução. Termine-a primeiro.");
      return;
    }

    setModalIniciar({ open: true, tarefaId, tarefaNome });
    setPularConfirmado(false);

    setFotoAntesPreview(null);
    setFotoAntesBase64(null);
  };

  const tirarFoto = async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.capture = "environment";

    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      setCarregandoFoto(true);
      setPularConfirmado(false); // reset se já tinha clicado em pular

      try {
        const compressedFile = await imageCompression(file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1200,
          useWebWorker: true,
        });

        const previewUrl = URL.createObjectURL(compressedFile);

        const img = new Image();
        img.onload = () => {};
        img.src = previewUrl;

        setFotoAntesPreview(previewUrl);

        const reader = new FileReader();
        reader.onloadend = () => {
          setFotoAntesBase64(reader.result);
          setCarregandoFoto(false);
        };
        reader.readAsDataURL(compressedFile);
      } catch (err) {
        console.error(err);
        setCarregandoFoto(false);
      }
    };

    input.click();
  };

  // Confirmar início da tarefa
  const confirmarInicioTarefa = async () => {
    const { tarefaId } = modalIniciar;

    // Obter ou criar registo diário
    let registoDiarioId;
    try {
      const res = await api.get("/api/registo-diario/hoje");
      registoDiarioId = res.data.id;
      // Guardar no estado para usar nas pausas
      setRegistoDiarioId(registoDiarioId);
    } catch (err) {
      console.error("Erro ao obter registo diário:", err);
      setToastIniciar({
        open: true,
        message: "Erro ao obter registo diário. Tente novamente.",
        type: "error",
      });
      setTimeout(
        () => setToastIniciar({ open: false, message: "", type: "" }),
        3000,
      );
      return;
    }

    // Hora atual no formato HH:MM:SS
    const agora = new Date();
    const horaInicio = agora.toTimeString().slice(0, 8);

    const payload = {
      registo_diario_id: registoDiarioId,
      tarefa_servico_id: tarefaId,
      hora_inicio: horaInicio,
      foto_antes_base64: fotoAntesBase64,
    };

    setCarregandoCloudinary(true);
    setToastIniciar({
      open: true,
      message: "A processar foto...",
      type: "info",
    });

    try {
      const response = await api.post("/api/registo-tarefa/iniciar", payload);
      // console.log("Resposta do backend:", response.data);

      if (response.data.foto_url) {
        // console.log("URL da foto no Cloudinary:", response.data.foto_url);
      }

      // Guardar o registo_tarefa_id para usar nos consumos e terminar tarefa
      if (response.data.registo_tarefa_id) {
        setRegistoTarefaId(response.data.registo_tarefa_id);
      }

      setToastIniciar({
        open: true,
        message: "Tarefa iniciada com sucesso!",
        type: "success",
      });
      setTimeout(
        () => setToastIniciar({ open: false, message: "", type: "" }),
        2000,
      );

      fecharModal();
      setTarefaAtivaId(tarefaId);
    } catch (err) {
      console.error("Erro ao iniciar tarefa:", err.response?.data || err);

      setToastIniciar({
        open: true,
        message:
          "Erro ao processar foto. Clique em Pular para continuar sem foto.",
        type: "error",
      });
    } finally {
      setCarregandoCloudinary(false);
    }
  };

  const fecharModal = () => {
    setModalIniciar({ open: false, tarefaId: null, tarefaNome: "" });

    setFotoAntesPreview(null);
    setFotoAntesBase64(null);

    setPularConfirmado(false);
  };

  const pularFoto = () => {
    setPularConfirmado(true);
  };

  const abrirModalPausa = (tarefaId) => {
    setModalPausa({
      open: true,
      tarefaId: tarefaId,
    });
    // Reset do formulário
    setPausaForm({
      tipo: "almoço",
      observacao: "",
    });
  };

  const iniciarPausa = async () => {
    if (!registoDiarioId) {
      console.error("Sem registo diário");
      return;
    }

    try {
      const response = await api.post(
        `/api/registo-diario/${registoDiarioId}/pausas`,
        {
          tipo: pausaForm.tipo,
        },
      );

      // Guardar o ID da pausa para usar no retomar
      if (response.data.id) {
        setPausaId(response.data.id);
      }

      setPausaAtiva(true);
      setModalPausa({ open: false, tarefaId: null });
    } catch (err) {
      console.error("Erro ao iniciar pausa:", err);
    }
  };

  const retomarTarefa = async () => {
    if (!pausaId) {
      console.error("Sem pausa ativa");
      return;
    }

    try {
      await api.put(`/api/pausa/${pausaId}/retomar`);

      setPausaAtiva(false);
      setPausaId(null);
    } catch (err) {
      console.error("Erro ao terminar pausa:", err);
    }
  };

  const abrirModalAnomalia = (tarefaId, tarefaNome) => {
    setModalAnomalia({
      open: true,
      tarefaId: tarefaId,
      tarefaNome: tarefaNome,
    });
    // Reset do formulario
    setAnomaliaForm({
      justificacao: "",
      fotoBase64: null,
      fotoPreview: null,
      fotoUrlFake: null,
    });
  };

  const tirarFotoAnomalia = async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.capture = "environment";

    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      setCarregandoFotoAnomalia(true);

      try {
        const compressedFile = await imageCompression(file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1200,
          useWebWorker: true,
        });

        const previewUrl = URL.createObjectURL(compressedFile);

        const urlFake = `https://fakeimg.pl/1200x800/ff0000/ffffff?text=anomalia_${Date.now()}`;

        const reader = new FileReader();
        reader.onloadend = () => {
          setAnomaliaForm({
            ...anomaliaForm,
            fotoBase64: reader.result,
            fotoPreview: previewUrl,
            fotoUrlFake: urlFake,
          });
          setCarregandoFotoAnomalia(false);
        };
        reader.readAsDataURL(compressedFile);
      } catch (err) {
        console.error(err);
        setCarregandoFotoAnomalia(false);
      }
    };

    input.click();
  };

  const confirmarAnomalia = async () => {
    const { justificacao } = anomaliaForm;

    if (!justificacao.trim()) {
      setToastAnomalia({
        open: true,
        message: "A justificacao e obrigatoria.",
        type: "error",
      });
      return;
    }

    const servicoId = servico?.id;
    if (!servicoId) {
      console.error("Servico ID nao encontrado");
      setToastAnomalia({
        open: true,
        message: "Erro: Servico nao identificado.",
        type: "error",
      });
      return;
    }

    try {
      const response = await api.post("/api/anomalias", {
        servico_id: servicoId,
        justificacao: justificacao.trim(),
        foto_base64: anomaliaForm.fotoBase64 || null,
      });

      console.log("Anomalia registada:", response.data);

      setToastAnomalia({
        open: true,
        message: "Anomalia reportada com sucesso.",
        type: "success",
      });

      setTimeout(() => {
        setAnomaliaForm({
          justificacao: "",
          fotoBase64: null,
          fotoPreview: null,
          fotoUrlFake: null,
        });
        setModalAnomalia({ open: false, tarefaId: null, tarefaNome: "" });
        setToastAnomalia({ open: false, message: "", type: "" });
      }, 2000);

      // Opcional: recarregar a lista de anomalias ou atualizar o estado local
    } catch (err) {
      console.error("Erro ao reportar anomalia:", err);
      setToastAnomalia({
        open: true,
        message: err.response?.data?.erro || "Erro ao reportar anomalia",
        type: "error",
      });
    }
  };

  const buscarConsumiveis = async () => {
    setCarregandoConsumiveis(true);
    try {
      const res = await api.get("/api/consumiveis");

      const consumiveisOrdenados = res.data.sort((a, b) =>
        a.nome.localeCompare(b.nome),
      );
      setListaConsumiveis(consumiveisOrdenados);

      const quantidadesIniciais = {};
      consumiveisOrdenados.forEach((c) => {
        quantidadesIniciais[c.id] = 0;
      });
      setQuantidadesConsumiveis(quantidadesIniciais);
    } catch (err) {
      console.error("Erro ao buscar consumiveis:", err);
    } finally {
      setCarregandoConsumiveis(false);
    }
  };

  const abrirModalConsumiveis = async (tarefaId, tarefaNome) => {
    // Buscar consumiveis sempre (garantir dados frescos)
    await buscarConsumiveis();

    setModalConsumiveis({
      open: true,
      tarefaId: tarefaId,
      tarefaNome: tarefaNome,
    });
  };

  const atualizarQuantidadeConsumivel = (consumivelId, quantidade) => {
    const quantidadeNum = parseFloat(quantidade) || 0;
    setQuantidadesConsumiveis((prev) => ({
      ...prev,
      [consumivelId]: quantidadeNum,
    }));
  };

  const confirmarConsumos = async () => {
    const { tarefaId } = modalConsumiveis;

    // Filtrar consumiveis com quantidade > 0
    const consumosParaRegistar = Object.entries(quantidadesConsumiveis)
      .filter(([, quantidade]) => quantidade > 0)
      .map(([consumivelId, quantidade]) => {
        const consumivel = listaConsumiveis.find(
          (c) => c.id === parseInt(consumivelId),
        );
        return {
          consumivelId: parseInt(consumivelId),
          quantidade: quantidade,
          custoUnitario: consumivel?.custo_unitario || 0,
        };
      });

    // VALIDACAO: pelo menos um consumivel selecionado
    if (consumosParaRegistar.length === 0) {
      setToastConsumiveis({
        open: true,
        message: "Selecione pelo menos um consumivel ou clique em Pular.",
        type: "error",
      });
      setTimeout(() => {
        setToastConsumiveis({ open: false, message: "", type: "" });
      }, 3000);
      return;
    }

    // Precisamos do registo_tarefa_id (guardado ao iniciar a tarefa)
    if (!registoTarefaId) {
      console.error("Sem registo_tarefa_id");
      setToastConsumiveis({
        open: true,
        message: "Erro: Identificador da tarefa não encontrado.",
        type: "error",
      });
      setTimeout(() => {
        setToastConsumiveis({ open: false, message: "", type: "" });
      }, 3000);
      return;
    }

    try {
      // Registar cada consumo na API
      for (const consumo of consumosParaRegistar) {
        await api.post(`/api/registo-tarefa/${registoTarefaId}/consumo`, {
          consumivelId: consumo.consumivelId,
          quantidadeUsada: consumo.quantidade,
        });
      }

      // Fechar modal
      setModalConsumiveis({
        open: false,
        tarefaId: null,
        tarefaNome: "",
      });

      // Abrir modal para terminar tarefa (Fase 8)
      abrirModalTerminar(tarefaId, modalConsumiveis.tarefaNome);
    } catch (err) {
      console.error("Erro ao registar consumos:", err);
      setToastConsumiveis({
        open: true,
        message: err.response?.data?.erro || "Erro ao registar consumos",
        type: "error",
      });
      setTimeout(() => {
        setToastConsumiveis({ open: false, message: "", type: "" });
      }, 3000);
    }
  };

  const pularConsumiveis = () => {
    const { tarefaId, tarefaNome } = modalConsumiveis;

    // Fechar modal sem guardar nada
    setModalConsumiveis({
      open: false,
      tarefaId: null,
      tarefaNome: "",
    });

    // Abrir modal para terminar tarefa (Fase 8)
    abrirModalTerminar(tarefaId, tarefaNome);
  };

  const tirarFotoDepois = async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.capture = "environment";

    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      setCarregandoFotoDepois(true);
      setPularConfirmadoTerminar(false); // Reset se já tinha clicado em pular

      try {
        const compressedFile = await imageCompression(file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1200,
          useWebWorker: true,
        });

        const previewUrl = URL.createObjectURL(compressedFile);
        const urlFake = `https://fakeimg.pl/1200x800/00ff00/ffffff?text=depois_${Date.now()}`;

        const reader = new FileReader();
        reader.onloadend = () => {
          setFotoDepoisPreview(previewUrl);
          setFotoDepoisBase64(reader.result);
          setFotoDepoisUrlFake(urlFake);
          setCarregandoFotoDepois(false);
        };
        reader.readAsDataURL(compressedFile);
      } catch (err) {
        console.error(err);
        setCarregandoFotoDepois(false);
      }
    };

    input.click();
  };

  const confirmarTerminoTarefa = async () => {
    const { tarefaId } = modalTerminar;

    if (!registoTarefaId) {
      console.error("Sem registo tarefa id");
      return;
    }

    const agora = new Date();
    const horaFim = agora.toTimeString().slice(0, 8);

    // Mostrar toast de processamento
    setToastTerminar({
      open: true,
      message: "A processar imagem...",
      type: "info",
    });

    try {
      const response = await api.put(
        `/api/registo-tarefa/${registoTarefaId}/terminar`,
        {
          hora_fim: horaFim,
          foto_depois_base64: fotoDepoisBase64 || null,
        },
      );

      // console.log("Tarefa terminada:", response.data);

      // Atualizar estado local
      setTarefasConcluidas((prev) => [...prev, tarefaId]);
      setTarefaAtivaId(null);

      // Fechar modal e limpar estados
      setModalTerminar({ open: false, tarefaId: null, tarefaNome: "" });
      setFotoDepoisPreview(null);
      setFotoDepoisBase64(null);
      setFotoDepoisUrlFake(null);
      setPularConfirmadoTerminar(false);

      // Se o serviço foi concluído, terminar jornada, mostrar toast e redirecionar
      if (response.data.todas_tarefas_concluidas) {
        // Terminar jornada
        if (registoDiarioId) {
          try {
            await api.put(`/api/registo-diario/${registoDiarioId}/terminar`);
            // console.log("Jornada terminada com sucesso");
          } catch (err) {
            console.error("Erro ao terminar jornada:", err);
          }
        }

        setToastTerminar({
          open: true,
          message: "Serviço concluído com sucesso!",
          type: "success",
        });
        setTimeout(() => navigate("/funcionario"), 3000);
      } else {
        setToastTerminar({
          open: true,
          message: "Tarefa concluída com sucesso!",
          type: "success",
        });
        setTimeout(
          () => setToastTerminar({ open: false, message: "", type: "" }),
          2000,
        );
      }
    } catch (err) {
      console.error("Erro ao terminar tarefa:", err);
      setToastTerminar({
        open: true,
        message: err.response?.data?.erro || "Erro ao terminar tarefa",
        type: "error",
      });
      setTimeout(
        () => setToastTerminar({ open: false, message: "", type: "" }),
        3000,
      );
    }
  };

  const pularFotoDepois = () => {
    setPularConfirmadoTerminar(true);
    // Não avança ainda, só marca que o utilizador quer pular
  };

  const fecharModalTerminar = () => {
    setModalTerminar({ open: false, tarefaId: null, tarefaNome: "" });
    setFotoDepoisPreview(null);
    setFotoDepoisBase64(null);
    setFotoDepoisUrlFake(null);
    setPularConfirmadoTerminar(false);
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
              Iniciar Serviço
            </h2>
          </div>

          {/* Botão Voltar */}
          <div className="px-6 pt-4">
            <button
              onClick={() => navigate("/funcionario")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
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
              <p className="text-center text-gray-500">A carregar serviço...</p>
            ) : !servico ? (
              <p className="text-center text-gray-500">
                Nenhum serviço agendado para hoje.
              </p>
            ) : (
              <div className="space-y-2">
                {/* Acordeão sempre aberto */}
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  {/* Cabeçalho do acordeão (sempre aberto) */}
                  <div className="bg-green-50 p-4 border-b border-gray-200">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <div className="flex flex-col">
                        <span className="font-semibold text-gray-800">
                          Serviço #{servico.id} - {servico.cliente_nome}
                        </span>
                        <span className="text-sm text-gray-500">
                          {new Date(
                            servico.data_inicio_prevista,
                          ).toLocaleDateString("pt-PT")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Conteúdo do acordeão (sempre visível) */}
                  <div className="p-4 bg-gray-50 space-y-4">
                    {/* Dados do cliente */}
                    <div>
                      <h4 className="font-semibold text-gray-800">Cliente</h4>
                      <p className="text-sm">{servico.cliente_nome}</p>
                      <p className="text-sm text-gray-600">
                        Email: {servico.cliente_email}
                      </p>
                      <p className="text-sm text-gray-600">
                        Telefone: {servico.cliente_telefone}
                      </p>
                    </div>

                    {/* Equipamentos alocados */}
                    {servico.equipamentos &&
                      servico.equipamentos.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-gray-800 mb-2">
                            Equipamentos alocados
                          </h4>
                          <ul className="list-disc pl-5 text-sm space-y-1">
                            {servico.equipamentos.map((eq) => (
                              <li key={eq.id}>
                                {eq.nome} - {eq.horas_utilizadas} horas
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                    {/* Consumíveis alocados */}
                    {servico.consumiveis && servico.consumiveis.length > 0 && (
                      <div>
                        <h4 className="font-semibold text-gray-800 mb-2">
                          Consumíveis alocados
                        </h4>
                        <ul className="list-disc pl-5 text-sm space-y-1">
                          {servico.consumiveis.map((cons) => (
                            <li key={cons.id}>
                              {cons.nome}: {cons.quantidade_usada}{" "}
                              {cons.unidade}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Localização (Fase 2) */}
                    <div>
                      <h4 className="font-semibold text-gray-800 mb-2">
                        Localização
                      </h4>

                      {/* Mini mapa */}
                      <MiniMapa coordenadas={servico.localizacao} />

                      {/* Morada */}
                      {carregandoMorada ? (
                        <p className="text-sm text-gray-500">
                          A obter morada...
                        </p>
                      ) : morada ? (
                        <p className="text-sm text-gray-700 mb-2">
                          <span className="font-semibold">Morada:</span>{" "}
                          {morada}
                        </p>
                      ) : (
                        <p className="text-sm text-gray-500 mb-2">
                          Coordenadas: {servico.localizacao || "—"}
                        </p>
                      )}

                      {/* Botão Google Maps */}
                      {servico.localizacao && (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${servico.localizacao}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block mt-2 w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg transition text-center"
                        >
                          Abrir no Google Maps
                        </a>
                      )}
                    </div>

                    {toast.open && (
                      <div
                        className={`mb-4 p-3 rounded text-sm ${
                          toast.type === "success"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {toast.message}
                      </div>
                    )}

                    {/* Tarefas */}
                    <div className="space-y-2">
                      {servico.tarefas && servico.tarefas.length > 0 ? (
                        servico.tarefas.map((tarefa) => {
                          const isConcluida = tarefasConcluidas.includes(
                            tarefa.id,
                          );
                          const isAtiva = tarefaAtivaId === tarefa.id;

                          return (
                            <div
                              key={tarefa.id}
                              className={`border rounded-lg p-3 bg-white flex justify-between items-center ${
                                isConcluida
                                  ? "bg-green-50 border-green-300"
                                  : ""
                              } ${isAtiva ? "bg-blue-50 border-blue-300" : ""}`}
                            >
                              <div>
                                <p className="font-medium">
                                  {tarefa.descricao}
                                </p>
                                <p className="text-sm text-gray-500">
                                  {tarefa.horas_previstas} horas
                                  {isAtiva && (
                                    <span className="ml-2 text-blue-600">
                                      (Em execução)
                                    </span>
                                  )}
                                  {isConcluida && (
                                    <span className="ml-2 text-green-600">
                                      (Concluída)
                                    </span>
                                  )}
                                </p>
                              </div>
                              <div className="flex flex-col sm:flex-row gap-2">
                                {!isConcluida && !isAtiva && (
                                  <button
                                    onClick={() =>
                                      iniciarTarefa(tarefa.id, tarefa.descricao)
                                    }
                                    disabled={
                                      tarefaAtivaId !== null || servicoConcluido
                                    }
                                    className={`bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm ${
                                      tarefaAtivaId !== null || servicoConcluido
                                        ? "opacity-50 cursor-not-allowed"
                                        : ""
                                    }`}
                                  >
                                    Iniciar
                                  </button>
                                )}
                                {isAtiva && (
                                  <div className="flex flex-col sm:flex-row gap-2">
                                    {!pausaAtiva ? (
                                      <>
                                        <button
                                          onClick={() =>
                                            abrirModalPausa(tarefa.id)
                                          }
                                          disabled={servicoConcluido}
                                          className={`bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg text-sm ${
                                            servicoConcluido
                                              ? "opacity-50 cursor-not-allowed"
                                              : ""
                                          }`}
                                        >
                                          Pausa
                                        </button>
                                        <button
                                          onClick={() =>
                                            abrirModalAnomalia(
                                              tarefa.id,
                                              tarefa.descricao,
                                            )
                                          }
                                          disabled={servicoConcluido}
                                          className={`bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm ${
                                            servicoConcluido
                                              ? "opacity-50 cursor-not-allowed"
                                              : ""
                                          }`}
                                        >
                                          Anomalia
                                        </button>
                                        <button
                                          onClick={() =>
                                            abrirModalConsumiveis(
                                              tarefa.id,
                                              tarefa.descricao,
                                            )
                                          }
                                          disabled={servicoConcluido}
                                          className={`bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm ${
                                            servicoConcluido
                                              ? "opacity-50 cursor-not-allowed"
                                              : ""
                                          }`}
                                        >
                                          Concluir
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          onClick={retomarTarefa}
                                          disabled={servicoConcluido}
                                          className={`bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm ${
                                            servicoConcluido
                                              ? "opacity-50 cursor-not-allowed"
                                              : ""
                                          }`}
                                        >
                                          Retomar
                                        </button>
                                        <button
                                          onClick={() =>
                                            abrirModalAnomalia(
                                              tarefa.id,
                                              tarefa.descricao,
                                            )
                                          }
                                          disabled={servicoConcluido}
                                          className={`bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm ${
                                            servicoConcluido
                                              ? "opacity-50 cursor-not-allowed"
                                              : ""
                                          }`}
                                        >
                                          Anomalia
                                        </button>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-sm text-gray-500">
                          Nenhuma tarefa associada.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Iniciar Tarefa - Foto Antes */}
            {modalIniciar.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">
                    Iniciar {modalIniciar.tarefaNome}
                  </h3>

                  {toastIniciar.open && (
                    <div
                      className={`mb-4 p-3 rounded text-sm ${
                        toastIniciar.type === "success"
                          ? "bg-green-100 text-green-700"
                          : toastIniciar.type === "error"
                            ? "bg-red-100 text-red-700"
                            : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {toastIniciar.message}
                    </div>
                  )}

                  {/* Preview da foto */}
                  <div className="mb-4 flex justify-center">
                    {carregandoFoto ? (
                      <div className="w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center">
                        <p className="text-gray-500">A processar imagem...</p>
                      </div>
                    ) : fotoAntesPreview ? (
                      <img
                        src={fotoAntesPreview}
                        alt="Preview"
                        className="rounded-lg max-w-full max-h-96 object-contain"
                        style={{ display: "block" }}
                      />
                    ) : pularConfirmado ? (
                      <div className="w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center text-red-500 font-medium">
                        ⚠️ Iniciar sem foto
                      </div>
                    ) : (
                      <div className="w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400">
                        Sem foto
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 mb-4">
                    <button
                      onClick={tirarFoto}
                      disabled={carregandoFoto || pularConfirmado}
                      className={`flex-1 py-2 rounded-lg ${
                        pularConfirmado
                          ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                          : "bg-blue-600 hover:bg-blue-700 text-white"
                      }`}
                    >
                      Tirar foto
                    </button>
                    <button
                      onClick={pularFoto}
                      disabled={pularConfirmado}
                      className={`flex-1 py-2 rounded-lg ${
                        pularConfirmado
                          ? "bg-red-100 text-red-600 cursor-default"
                          : "bg-gray-200 hover:bg-gray-300 text-gray-800"
                      }`}
                    >
                      {pularConfirmado ? "✓ Sem foto" : "Pular"}
                    </button>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      onClick={fecharModal}
                      className="px-4 py-2 border border-gray-300 rounded-lg"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={confirmarInicioTarefa}
                      disabled={
                        (!fotoAntesBase64 && !pularConfirmado) ||
                        carregandoCloudinary
                      }
                      className={`px-4 py-2 bg-green-800 text-white rounded-lg ${
                        (!fotoAntesBase64 && !pularConfirmado) ||
                        carregandoCloudinary
                          ? "opacity-50 cursor-not-allowed"
                          : "hover:bg-green-900"
                      }`}
                    >
                      {carregandoCloudinary
                        ? "A processar..."
                        : "Iniciar Tarefa"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Pausa */}
            {modalPausa.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[110] p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">Registar Pausa</h3>

                  <div className="space-y-4">
                    {/* Opções de pausa */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Tipo de pausa *
                      </label>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setPausaForm({ ...pausaForm, tipo: "almoço" })
                          }
                          className={`flex-1 py-2 rounded-lg transition ${
                            pausaForm.tipo === "almoço"
                              ? "bg-green-800 text-white"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                          }`}
                        >
                          Almoço
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPausaForm({ ...pausaForm, tipo: "lanche" })
                          }
                          className={`flex-1 py-2 rounded-lg transition ${
                            pausaForm.tipo === "lanche"
                              ? "bg-green-800 text-white"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                          }`}
                        >
                          Lanche
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPausaForm({ ...pausaForm, tipo: "descanso" })
                          }
                          className={`flex-1 py-2 rounded-lg transition ${
                            pausaForm.tipo === "descanso"
                              ? "bg-green-800 text-white"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                          }`}
                        >
                          Descanso
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Botões */}
                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      onClick={() =>
                        setModalPausa({ open: false, tarefaId: null })
                      }
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={iniciarPausa}
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                    >
                      Iniciar Pausa
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Anomalia */}
            {modalAnomalia.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[120] p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">
                    Reportar Anomalia - {modalAnomalia.tarefaNome}
                  </h3>

                  {/* Toast dentro do modal */}
                  {toastAnomalia.open && (
                    <div
                      className={`mb-4 p-3 rounded text-sm ${
                        toastAnomalia.type === "success"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {toastAnomalia.message}
                    </div>
                  )}

                  <div className="space-y-4">
                    {/* Preview da foto */}
                    <div className="flex justify-center">
                      {carregandoFotoAnomalia ? (
                        <div className="w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center">
                          <p className="text-gray-500">A processar imagem...</p>
                        </div>
                      ) : anomaliaForm.fotoPreview ? (
                        <img
                          src={anomaliaForm.fotoPreview}
                          alt="Preview"
                          className="rounded-lg max-w-full max-h-96 object-contain"
                          style={{ display: "block" }}
                        />
                      ) : (
                        <div className="w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400">
                          Sem foto
                        </div>
                      )}
                    </div>

                    {/* Botao da foto */}
                    <div>
                      <button
                        onClick={tirarFotoAnomalia}
                        disabled={carregandoFotoAnomalia}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg disabled:opacity-50"
                      >
                        Tirar foto (opcional)
                      </button>
                    </div>

                    {/* Justificacao (obrigatoria) */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Justificacao *
                      </label>
                      <textarea
                        value={anomaliaForm.justificacao}
                        onChange={(e) =>
                          setAnomaliaForm({
                            ...anomaliaForm,
                            justificacao: e.target.value,
                          })
                        }
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        rows="3"
                        placeholder="Descreva o problema ocorrido..."
                      />
                    </div>
                  </div>

                  {/* Botoes do modal */}
                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      onClick={() => {
                        setModalAnomalia({
                          open: false,
                          tarefaId: null,
                          tarefaNome: "",
                        });
                        setToastAnomalia({
                          open: false,
                          message: "",
                          type: "",
                        });
                      }}
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={confirmarAnomalia}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                    >
                      Reportar
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Consumiveis */}
            {modalConsumiveis.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[130] p-4">
                <div className="bg-white rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-auto">
                  <h3 className="text-xl font-bold mb-4">
                    Registar Consumiveis - {modalConsumiveis.tarefaNome}
                  </h3>

                  {/* Toast dentro do modal */}
                  {toastConsumiveis.open && (
                    <div
                      className={`mb-4 p-3 rounded text-sm ${
                        toastConsumiveis.type === "success"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {toastConsumiveis.message}
                    </div>
                  )}

                  {carregandoConsumiveis ? (
                    <p className="text-center text-gray-500 py-8">
                      A carregar consumiveis...
                    </p>
                  ) : listaConsumiveis.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">
                      Nenhum consumivel disponivel.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {listaConsumiveis.map((consumivel) => (
                        <div
                          key={consumivel.id}
                          className="flex items-center justify-between gap-4 p-3 border border-gray-200 rounded-lg"
                        >
                          <div className="flex-1">
                            <p className="font-medium text-gray-800">
                              {consumivel.nome}
                            </p>
                            <p className="text-xs text-gray-500">
                              Stock: {consumivel.quantidade_stock}{" "}
                              {consumivel.unidade}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={quantidadesConsumiveis[consumivel.id] || 0}
                              onChange={(e) =>
                                atualizarQuantidadeConsumivel(
                                  consumivel.id,
                                  e.target.value,
                                )
                              }
                              className="w-24 border border-gray-300 rounded-lg px-2 py-1 text-sm text-right"
                            />
                            <span className="text-sm text-gray-500 w-16">
                              {consumivel.unidade}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Botoes do modal */}
                  <div className="flex justify-end gap-2 mt-6">
                    <button
                      onClick={pularConsumiveis}
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Pular
                    </button>
                    <button
                      onClick={confirmarConsumos}
                      className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-900"
                    >
                      Registar Consumos
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Terminar Tarefa */}
            {modalTerminar.open && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[140] p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-bold mb-4">
                    Concluir Tarefa - {modalTerminar.tarefaNome}
                  </h3>

                  {toastTerminar.open && (
                    <div
                      className={`mb-4 p-3 rounded text-sm ${
                        toastTerminar.type === "success"
                          ? "bg-green-100 text-green-700"
                          : toastTerminar.type === "error"
                            ? "bg-red-100 text-red-700"
                            : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {toastTerminar.message}
                    </div>
                  )}

                  {/* Preview da foto */}
                  <div className="flex justify-center mb-4">
                    {carregandoFotoDepois ? (
                      <div className="w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center">
                        <p className="text-gray-500">A processar imagem...</p>
                      </div>
                    ) : fotoDepoisPreview ? (
                      <img
                        src={fotoDepoisPreview}
                        alt="Preview"
                        className="rounded-lg max-w-full max-h-96 object-contain"
                      />
                    ) : pularConfirmadoTerminar ? (
                      <div className="w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center text-red-500 font-medium">
                        ⚠️ Concluir sem foto
                      </div>
                    ) : (
                      <div className="w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400">
                        Sem foto
                      </div>
                    )}
                  </div>

                  {/* Botoes da foto */}
                  <div className="flex gap-2 mb-4">
                    <button
                      onClick={tirarFotoDepois}
                      disabled={carregandoFotoDepois || pularConfirmadoTerminar}
                      className={`flex-1 py-2 rounded-lg ${
                        pularConfirmadoTerminar
                          ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                          : "bg-blue-600 hover:bg-blue-700 text-white"
                      }`}
                    >
                      Tirar foto
                    </button>
                    <button
                      onClick={pularFotoDepois}
                      disabled={pularConfirmadoTerminar}
                      className={`flex-1 py-2 rounded-lg ${
                        pularConfirmadoTerminar
                          ? "bg-red-100 text-red-600 cursor-default"
                          : "bg-gray-200 hover:bg-gray-300 text-gray-800"
                      }`}
                    >
                      {pularConfirmadoTerminar ? "✓ Sem foto" : "Pular"}
                    </button>
                  </div>

                  {/* Botoes do modal */}
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={fecharModalTerminar}
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={confirmarTerminoTarefa}
                      disabled={!fotoDepoisUrlFake && !pularConfirmadoTerminar}
                      className={`px-4 py-2 bg-green-800 text-white rounded-lg ${
                        !fotoDepoisUrlFake && !pularConfirmadoTerminar
                          ? "opacity-50 cursor-not-allowed"
                          : "hover:bg-green-900"
                      }`}
                    >
                      Concluir Tarefa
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

export default FuncionarioServicoDia;
