import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";
import { MapContainer, TileLayer, Marker } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

function FuncionarioProximosServicos() {
  const navigate = useNavigate();
  const [servicos, setServicos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [detalhesServicos, setDetalhesServicos] = useState({});
  const [carregandoDetalhe, setCarregandoDetalhe] = useState({});
  const [moradasCache, setMoradasCache] = useState({});
  const [carregandoMorada, setCarregandoMorada] = useState({});

  // Carrega a lista de próximos serviços do funcionário ao montar o componente
  useEffect(() => {
    const fetchServicos = async () => {
      try {
        const res = await api.get("/api/servicos/funcionario/proximos");
        setServicos(res.data);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar próximos serviços");
      } finally {
        setCarregando(false);
      }
    };
    fetchServicos();
  }, []);

  // Busca detalhes de um serviço (tarefas, equipamentos, consumíveis) ao expandir o acordeão
  const buscarDetalhesServico = async (servicoId) => {
    if (detalhesServicos[servicoId]) return; // já carregou

    setCarregandoDetalhe((prev) => ({ ...prev, [servicoId]: true }));
    try {
      const res = await api.get(`/api/servicos/${servicoId}`);
      setDetalhesServicos((prev) => ({ ...prev, [servicoId]: res.data }));
    } catch (err) {
      console.error(err);
    } finally {
      setCarregandoDetalhe((prev) => ({ ...prev, [servicoId]: false }));
    }
  };

  // Obtém morada a partir de coordenadas (reverse geocoding) com cache
  const buscarMorada = async (coordenadas) => {
    if (!coordenadas) return;
    if (moradasCache[coordenadas]) return;

    setCarregandoMorada((prev) => ({ ...prev, [coordenadas]: true }));

    try {
      const [lat, lng] = coordenadas.split(",");
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=pt`,
      );
      const data = await response.json();
      const morada = data.display_name || coordenadas;

      setMoradasCache((prev) => ({ ...prev, [coordenadas]: morada }));
    } catch (err) {
      console.error(err);
      setMoradasCache((prev) => ({ ...prev, [coordenadas]: coordenadas }));
    } finally {
      setCarregandoMorada((prev) => ({ ...prev, [coordenadas]: false }));
    }
  };

  // Exibe um mini mapa estático com marcador para as coordenadas dadas
  const MiniMapa = ({ coordenadas }) => {
    if (!coordenadas) return null;

    const [lat, lng] = coordenadas.split(",").map(Number);
    const position = [lat, lng];

    return (
      <div className="rounded-lg overflow-hidden border border-gray-200 mt-2">
        <MapContainer
          center={position}
          zoom={15}
          style={{ height: "200px", width: "100%" }}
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

  // Gera link para abrir as coordenadas no Google Maps
  const getNavegacaoLink = (coordenadas) => {
    if (!coordenadas) return "#";
    const [lat, lng] = coordenadas.split(",");
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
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
              Próximos Serviços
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
              <p className="text-center text-gray-500">
                A carregar serviços...
              </p>
            ) : servicos.length === 0 ? (
              <p className="text-center text-gray-500">
                Nenhum serviço agendado.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="space-y-2">
                  {servicos.map((servico) => {
                    const isExpanded = expandedId === servico.id;
                    return (
                      <div
                        key={servico.id}
                        className="border border-gray-200 rounded-lg overflow-hidden"
                      >
                        {/* Cabeçalho do acordeão */}
                        <div
                          className={`flex flex-wrap justify-between items-center gap-2 p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                          onClick={() => {
                            if (!isExpanded) {
                              buscarDetalhesServico(servico.id);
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
                                Serviço #{servico.id}
                              </span>
                              <span className="text-sm text-gray-500">
                                {servico.cliente_nome}
                              </span>
                            </div>
                          </div>
                          <div className="text-sm text-gray-500">
                            {new Date(
                              servico.data_inicio_prevista,
                            ).toLocaleDateString("pt-PT")}
                          </div>
                        </div>

                        {/* Conteúdo do acordeão (expansível) */}
                        {isExpanded && (
                          <div className="border-t border-gray-200 p-4 bg-gray-50">
                            {carregandoDetalhe[servico.id] ? (
                              <p className="text-center text-gray-500 py-4">
                                A carregar detalhes...
                              </p>
                            ) : (
                              (() => {
                                const detalhe = detalhesServicos[servico.id];
                                if (!detalhe)
                                  return (
                                    <p className="text-gray-500">
                                      Erro ao carregar detalhes
                                    </p>
                                  );

                                const servicoData = detalhe.servico;
                                const tarefas = detalhe.tarefas || [];

                                return (
                                  <div className="space-y-3">
                                    {/* Cliente */}
                                    <div>
                                      <h4 className="font-semibold text-gray-800">
                                        Cliente
                                      </h4>
                                      <p className="text-sm">
                                        {servicoData.cliente_nome || "—"}
                                      </p>
                                      <p className="text-sm text-gray-600">
                                        Email:{" "}
                                        {servicoData.cliente_email || "—"}
                                      </p>
                                      <p className="text-sm text-gray-600">
                                        Telefone:{" "}
                                        {servicoData.cliente_telefone || "—"}
                                      </p>
                                    </div>

                                    {/* Tarefas */}
                                    {tarefas.length > 0 && (
                                      <div>
                                        <h4 className="font-semibold text-gray-800">
                                          Tarefas
                                        </h4>
                                        <ul className="list-disc pl-5 text-sm space-y-1">
                                          {tarefas.map((tarefa) => (
                                            <li key={tarefa.id}>
                                              {tarefa.descricao} -{" "}
                                              {tarefa.horas_previstas} horas
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}

                                    {/* Observações */}
                                    {servicoData.observacoes && (
                                      <div>
                                        <h4 className="font-semibold text-gray-800">
                                          Observações
                                        </h4>
                                        <p className="text-sm text-gray-600">
                                          {servicoData.observacoes}
                                        </p>
                                      </div>
                                    )}

                                    {/* Localização com mapa */}
                                    <div className="text-sm text-gray-500">
                                      <p className="font-semibold text-gray-800 mb-1">
                                        Localização
                                      </p>
                                      {servicoData.localizacao ? (
                                        <div>
                                          {(() => {
                                            const coordenadas =
                                              servicoData.localizacao;
                                            const morada =
                                              moradasCache[coordenadas];
                                            const carregando =
                                              carregandoMorada[coordenadas];

                                            setTimeout(() => {
                                              if (
                                                coordenadas &&
                                                !morada &&
                                                !carregando
                                              ) {
                                                buscarMorada(coordenadas);
                                              }
                                            }, 0);

                                            if (carregando) {
                                              return (
                                                <p className="text-gray-400 mb-2">
                                                  A obter morada...
                                                </p>
                                              );
                                            }
                                            if (morada) {
                                              return (
                                                <p className="text-gray-700 mb-2">
                                                  {morada}
                                                </p>
                                              );
                                            }
                                            return (
                                              <p className="text-gray-500 mb-2">
                                                Coordenadas: {coordenadas}
                                              </p>
                                            );
                                          })()}

                                          {/* Mini mapa estático */}
                                          <MiniMapa
                                            coordenadas={
                                              servicoData.localizacao
                                            }
                                          />

                                          {/* Botão de navegação */}
                                          <a
                                            href={getNavegacaoLink(
                                              servicoData.localizacao,
                                            )}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-block mt-3 w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg transition text-center"
                                          >
                                            Abrir no Google Maps
                                          </a>
                                        </div>
                                      ) : (
                                        <p className="text-gray-500">
                                          Coordenadas: —
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                );
                              })()
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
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

export default FuncionarioProximosServicos;
