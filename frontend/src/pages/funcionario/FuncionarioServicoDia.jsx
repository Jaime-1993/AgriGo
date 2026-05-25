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
  const [fotoAntes, setFotoAntes] = useState(null);
  const [fotoAntesPreview, setFotoAntesPreview] = useState(null);
  const [fotoAntesBase64, setFotoAntesBase64] = useState(null);
  const [carregandoFoto, setCarregandoFoto] = useState(false);
  const [fotoAspectRatio, setFotoAspectRatio] = useState(null);
  const [pularConfirmado, setPularConfirmado] = useState(false);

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

  useEffect(() => {
    const fetchServico = async () => {
      try {
        const res = await api.get("/api/servicos/funcionario/proximo-completo");
        setServico(res.data);
        if (res.data?.localizacao) {
          buscarMorada(res.data.localizacao);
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

  const iniciarTarefa = (tarefaId, tarefaNome) => {
    if (tarefaAtivaId !== null) {
      alert("Já existe uma tarefa em execução. Termine-a primeiro.");
      return;
    }

    // Abrir modal para tirar foto
    setModalIniciar({
      open: true,
      tarefaId,
      tarefaNome,
    });
  };

  const concluirTarefa = (tarefaId) => {
    // TODO: Abrir modal de consumíveis e foto depois
    setTarefasConcluidas((prev) => [...prev, tarefaId]);
    setTarefaAtivaId(null);
    console.log("Tarefa concluída:", tarefaId);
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

      try {
        const compressedFile = await imageCompression(file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1200,
          useWebWorker: true,
        });

        const previewUrl = URL.createObjectURL(compressedFile);

        // Calcular aspect ratio
        const img = new Image();
        img.onload = () => {
          const aspectRatio = img.width / img.height;
          setFotoAspectRatio(aspectRatio);
        };
        img.src = previewUrl;

        setFotoAntesPreview(previewUrl);
        setFotoAntes(compressedFile);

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

  const confirmarInicioTarefa = async () => {
    const { tarefaId, tarefaNome } = modalIniciar;

    try {
      console.log("Iniciar tarefa:", tarefaId, "com foto:", !!fotoAntesBase64);

      // Fechar modal e limpar tudo
      fecharModal(); // ← usar a função fecharModal

      // Atualizar estado local
      setTarefaAtivaId(tarefaId);
    } catch (err) {
      console.error(err);
      alert("Erro ao iniciar tarefa");
    }
  };

  const pularFoto = () => {
    setPularConfirmado(true);
    // Não fechar o modal
  };

  const fecharModal = () => {
    setModalIniciar({ open: false, tarefaId: null, tarefaNome: "" });
    setFotoAntes(null);
    setFotoAntesPreview(null);
    setFotoAntesBase64(null);
    setFotoAspectRatio(null);
    setPularConfirmado(false);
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
                        <p className="text-sm text-gray-700 mb-2">{morada}</p>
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
                              <div className="flex gap-2">
                                {!isConcluida && !isAtiva && (
                                  <button
                                    onClick={() =>
                                      iniciarTarefa(tarefa.id, tarefa.descricao)
                                    }
                                    disabled={tarefaAtivaId !== null}
                                    className={`bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm ${
                                      tarefaAtivaId !== null
                                        ? "opacity-50 cursor-not-allowed"
                                        : ""
                                    }`}
                                  >
                                    Iniciar
                                  </button>
                                )}
                                {isAtiva && (
                                  <button
                                    onClick={() => concluirTarefa(tarefa.id)}
                                    className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm"
                                  >
                                    Concluir
                                  </button>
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

                  {/* Preview da foto */}
                  <div className="mb-4">
                    <div
                      className="bg-gray-100 rounded-lg overflow-hidden"
                      style={
                        fotoAspectRatio
                          ? { aspectRatio: fotoAspectRatio }
                          : { height: "192px" }
                      }
                    >
                      {carregandoFoto ? (
                        <div className="w-full h-full flex items-center justify-center">
                          <p className="text-gray-500">A processar imagem...</p>
                        </div>
                      ) : fotoAntesPreview ? (
                        <img
                          src={fotoAntesPreview}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                      ) : pularConfirmado ? (
                        <div className="w-full h-full flex items-center justify-center text-red-500 font-medium">
                          ⚠️ Iniciar sem foto
                        </div>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          Sem foto
                        </div>
                      )}
                    </div>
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
                      📷 Tirar foto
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
                      disabled={!fotoAntesBase64 && !pularConfirmado}
                      className={`px-4 py-2 bg-green-800 text-white rounded-lg ${
                        !fotoAntesBase64 && !pularConfirmado
                          ? "opacity-50 cursor-not-allowed"
                          : "hover:bg-green-900"
                      }`}
                    >
                      Iniciar Tarefa
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="bg-gray-50 px-6 py-4 text-center text-xs text-gray-500 border-t border-gray-200">
            Protótipo académico desenvolvido no âmbito do projeto final de
            curso...
          </div>
        </div>
      </div>
    </div>
  );
}

export default FuncionarioServicoDia;
