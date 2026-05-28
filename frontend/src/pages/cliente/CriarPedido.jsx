import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import api from "../../services/api";

// Corrigir ícones do Leaflet (problema comum com Webpack/Vite)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

// Componente para capturar cliques no mapa e adicionar marcador
function LocationMarker({
  position,
  setPosition,
  setLocalizacao,
  onMoradaChange,
}) {
  const map = useMapEvents({
    click(e) {
      const { lat, lng } = e.latlng;
      setPosition(e.latlng);
      setLocalizacao(`${lat},${lng}`);
      if (onMoradaChange) onMoradaChange(lat, lng, true);
      map.flyTo(e.latlng, map.getZoom());
    },
  });
  return position === null ? null : (
    <Marker
      position={position}
      draggable={true}
      eventHandlers={{
        dragend: (e) => {
          const { lat, lng } = e.target.getLatLng();
          setPosition(e.target.getLatLng());
          setLocalizacao(`${lat},${lng}`);
          if (onMoradaChange) onMoradaChange(lat, lng, true);
        },
      }}
    />
  );
}

function CriarPedido() {
  const navigate = useNavigate();
  const [servicos, setServicos] = useState([]);
  const [selectedServicos, setSelectedServicos] = useState([]);
  const [outroSelecionado, setOutroSelecionado] = useState(false);
  const [outroDescricao, setOutroDescricao] = useState("");
  const [outroQuantidade, setOutroQuantidade] = useState(10);
  const [dataPreferencial, setDataPreferencial] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [localizacao, setLocalizacao] = useState(""); // coordenadas ou texto
  const [position, setPosition] = useState(null);
  const [enderecoPesquisa, setEnderecoPesquisa] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [erroLocalizacao, setErroLocalizacao] = useState("");
  const [erroData, setErroData] = useState("");
  const mapRef = useRef(null);
  const [morada, setMorada] = useState("");
  const [carregandoMorada, setCarregandoMorada] = useState(false);

  // Buscar serviços parametrizados (endpoint público – ajustar backend)
  useEffect(() => {
    const fetchServicos = async () => {
      try {
        const response = await api.get("/api/servicos-param");
        // Filtrar para remover o serviço personalizado (id=999)
        const servicosFiltrados = response.data.filter((s) => s.id !== 999);
        setServicos(servicosFiltrados);
      } catch (err) {
        console.error(err);
        // Fallback para dados estáticos
        setServicos([
          {
            id: 1,
            nome: "Limpeza de terreno",
            descricao:
              "Roçagem, limpeza de mato e preparação do solo - fallback",
          },
          {
            id: 2,
            nome: "Poda de oliveiras",
            descricao: "Poda de formação e manutenção de oliveiras - fallback",
          },
        ]);
      }
    };
    fetchServicos();
  }, []);

  const handleServicoChange = (servicoId, checked) => {
    if (checked) {
      setSelectedServicos([
        ...selectedServicos,
        { servico_parametrizado_id: servicoId, quantidade: 10 },
      ]);
    } else {
      setSelectedServicos(
        selectedServicos.filter(
          (s) => s.servico_parametrizado_id !== servicoId,
        ),
      );
    }
  };

  const handleQuantidadeChange = (servicoId, quantidade) => {
    setSelectedServicos(
      selectedServicos.map((s) =>
        s.servico_parametrizado_id === servicoId
          ? { ...s, quantidade: parseFloat(quantidade) }
          : s,
      ),
    );
  };

  const geocode = async () => {
    if (!enderecoPesquisa.trim()) return;
    setCarregando(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(enderecoPesquisa)}&limit=1`;
      const response = await fetch(url, {
        headers: { "User-Agent": "AgriGo/1.0 (projeto academico)" },
      });
      const data = await response.json();
      if (data && data.length > 0) {
        const { lat, lon } = data[0];
        const latlng = { lat: parseFloat(lat), lng: parseFloat(lon) };
        setPosition(latlng);
        setLocalizacao(`${lat},${lon}`);
        buscarMorada(parseFloat(lat), parseFloat(lon)); // ← ADICIONAR ESTA LINHA
        if (mapRef.current) {
          mapRef.current.flyTo(latlng, 15);
        }
      } else {
        setErroLocalizacao("Localização não encontrada. Tente outro termo.");
      }
    } catch (err) {
      console.error(err);
      setErroLocalizacao("Erro ao buscar localização. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  };

  const usarMinhaLocalizacao = () => {
    setCarregando(true);
    setErroLocalizacao("");
    if (!navigator.geolocation) {
      setErroLocalizacao("O seu navegador não suporta geolocalização.");
      setCarregando(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const latlng = { lat: latitude, lng: longitude };
        setPosition(latlng);
        setLocalizacao(`${latitude},${longitude}`);
        buscarMorada(latitude, longitude, true);
        if (mapRef.current) {
          mapRef.current.flyTo(latlng, 15);
        }
        setCarregando(false);
      },
      (err) => {
        console.error(err);
        let msg = "Não foi possível obter a sua localização.";
        if (err.code === 1) msg = "Permissão negada. Autorize a localização.";
        else if (err.code === 2) msg = "Localização indisponível.";
        else if (err.code === 3) msg = "Tempo limite excedido.";
        setErroLocalizacao(msg);
        setCarregando(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro("");

    // Validação: pelo menos um serviço parametrizado
    if (selectedServicos.length === 0 && !outroSelecionado) {
      setErro("Selecione pelo menos um serviço ou a opção 'Outro'.");
      return;
    }

    if (!dataPreferencial) {
      setErroData("Selecione uma data preferencial.");
      return;
    }

    // Validação da data
    const hoje = new Date().toISOString().slice(0, 10);
    if (dataPreferencial < hoje) {
      setErroData("A data preferencial não pode ser anterior ao dia atual.");
      return;
    }

    if (!localizacao && !position) {
      setErro("Selecione a localização no mapa ou pesquise uma morada.");
      return;
    }

    // Validação do serviço personalizado
    if (outroSelecionado && !outroDescricao.trim()) {
      setErro("Por favor, descreva o serviço personalizado.");
      return;
    }

    try {
      // Concatenar o serviço "Outro" às observações
      let observacoesFinais = observacoes;
      if (outroSelecionado && outroDescricao.trim()) {
        const customText = `Outro serviço: ${outroDescricao.trim()} Quantidade: ${outroQuantidade} m²`;
        observacoesFinais = observacoesFinais
          ? `${observacoesFinais}\n${customText}`
          : customText;
      }

      const payload = {
        data_preferencial: dataPreferencial,
        localizacao: localizacao,
        observacoes: observacoesFinais, // usar observações finais
        servicos: selectedServicos, // apenas os serviços parametrizados (não inclui "Outro")
      };
      await api.post("/api/pedidos", payload);
      navigate("/cliente/pedidos");
    } catch (err) {
      const mensagem =
        err.response?.data?.erro || "Erro ao criar pedido. Tente novamente.";
      setErro(mensagem);
    }
  };

  const buscarMorada = async (lat, lng, atualizarPesquisa = false) => {
    setCarregandoMorada(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=pt`,
      );
      const data = await response.json();
      const moradaEncontrada = data.display_name || `${lat}, ${lng}`;
      setMorada(moradaEncontrada);
      if (atualizarPesquisa) {
        setEnderecoPesquisa(moradaEncontrada);
      }
    } catch (err) {
      console.error(err);
      setMorada(`${lat}, ${lng}`);
      if (atualizarPesquisa) {
        setEnderecoPesquisa(`${lat}, ${lng}`);
      }
    } finally {
      setCarregandoMorada(false);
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
              Criar Pedido
            </h2>
          </div>

          {/* Formulário */}
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {erro && (
              <div className="bg-red-100 text-red-700 p-3 rounded">{erro}</div>
            )}

            {/* Serviços parametrizados */}
            <div>
              <label className="block text-gray-700 font-medium mb-2">
                Serviços
              </label>
              <div className="space-y-2">
                {servicos.map((servico) => {
                  const selected = selectedServicos.find(
                    (s) => s.servico_parametrizado_id === servico.id,
                  );
                  return (
                    <div key={servico.id} className="flex items-center gap-4">
                      <input
                        type="checkbox"
                        id={`servico-${servico.id}`}
                        checked={!!selected}
                        onChange={(e) =>
                          handleServicoChange(servico.id, e.target.checked)
                        }
                        className="h-5 w-5"
                      />
                      <label
                        htmlFor={`servico-${servico.id}`}
                        className="flex-1"
                      >
                        <span className="font-medium">{servico.nome}</span>
                        <span className="text-gray-500 text-sm ml-2">
                          {servico.descricao}
                        </span>
                      </label>
                      {selected && (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="1"
                            min="1"
                            value={selected.quantidade}
                            onChange={(e) =>
                              handleQuantidadeChange(servico.id, e.target.value)
                            }
                            className="w-24 border border-gray-300 rounded px-2 py-1 text-right"
                            required
                          />
                          <span className="text-sm text-gray-500">m²</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Opção "Outro" */}
            <div className="flex items-center gap-4">
              <input
                type="checkbox"
                id="servico-outro"
                checked={outroSelecionado}
                onChange={(e) => setOutroSelecionado(e.target.checked)}
                className="h-5 w-5"
              />
              <label htmlFor="servico-outro" className="flex-1">
                <span className="font-medium">Outro</span>
              </label>
            </div>

            {outroSelecionado && (
              <div className="ml-9 space-y-2">
                <div>
                  <label className="block text-gray-700 text-sm mb-1">
                    Descrição do serviço
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Lavagem de canil"
                    value={outroDescricao}
                    onChange={(e) => setOutroDescricao(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                    required
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-gray-700 text-sm">
                    Quantidade (m²)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={outroQuantidade}
                    onChange={(e) =>
                      setOutroQuantidade(parseInt(e.target.value) || 0)
                    }
                    className="w-32 border border-gray-300 rounded px-2 py-1"
                  />
                  <span className="text-sm text-gray-500">m²</span>
                </div>
              </div>
            )}

            {/* Data preferencial */}
            <div>
              <label className="block text-gray-700 font-medium mb-2">
                Data preferencial
              </label>
              <input
                type="date"
                value={dataPreferencial}
                onChange={(e) => {
                  setDataPreferencial(e.target.value);
                  setErroData(""); // limpa o erro quando o utilizador altera a data
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
                required
              />
              {erroData && (
                <div className="bg-red-100 text-red-700 p-2 rounded text-sm mt-2">
                  {erroData}
                </div>
              )}
            </div>

            {/* Localização com mapa */}
            <div>
              <label className="block text-gray-700 font-medium mb-2">
                Localização
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                <input
                  type="text"
                  placeholder="Pesquisar morada ou coordenadas"
                  value={enderecoPesquisa}
                  onChange={(e) => {
                    setEnderecoPesquisa(e.target.value);
                    setErroLocalizacao("");
                  }}
                  className="flex-1 min-w-[150px] border border-gray-300 rounded-lg px-3 py-2"
                />
                <button
                  type="button"
                  onClick={geocode}
                  disabled={carregando}
                  className="bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg"
                >
                  {carregando ? "A procurar..." : "Pesquisar"}
                </button>
                <button
                  type="button"
                  onClick={usarMinhaLocalizacao}
                  disabled={carregando}
                  className="w-full sm:w-auto bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-lg flex items-center justify-center gap-1"
                >
                  📍 Usar a minha localização
                </button>
              </div>
              {erroLocalizacao && (
                <div className="bg-red-100 text-red-700 p-2 rounded text-sm mb-2">
                  {erroLocalizacao}
                </div>
              )}
              <p className="text-sm text-gray-500 mb-2">
                Caso não encontre a localização exata, procure um ponto de
                referência, arraste o mapa e faça clique para colocar o
                marcador.
              </p>
              <div className="h-96 w-full rounded-lg overflow-hidden border border-gray-300">
                <MapContainer
                  ref={mapRef}
                  center={[38.7169, -9.1399]}
                  zoom={13}
                  style={{ height: "100%", width: "100%" }}
                >
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  />
                  <LocationMarker
                    position={position}
                    setPosition={setPosition}
                    setLocalizacao={setLocalizacao}
                    onMoradaChange={buscarMorada}
                    setEnderecoPesquisa={setEnderecoPesquisa}
                  />
                </MapContainer>
              </div>

              {/* Morada (reverse geocoding) */}
              {position && (
                <div className="mt-2">
                  {carregandoMorada ? (
                    <p className="text-sm text-gray-500">A obter morada...</p>
                  ) : morada ? (
                    <p className="text-sm text-gray-700">
                      <span className="font-semibold">Morada:</span> {morada}
                    </p>
                  ) : null}
                </div>
              )}

              {/* Coordenadas */}
              {position && (
                <p className="text-sm text-gray-500 mt-1">
                  Coordenadas: {position.lat.toFixed(5)},{" "}
                  {position.lng.toFixed(5)}
                </p>
              )}
            </div>

            {/* Observações */}
            <div>
              <label className="block text-gray-700 font-medium mb-2">
                Observações (opcional)
              </label>
              <textarea
                rows="3"
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
                placeholder="Informações adicionais..."
              />
            </div>

            <div className="flex flex-col gap-2 pt-4">
              <div className="flex justify-center sm:justify-end gap-3">
                <button
                  type="submit"
                  className="bg-green-800 hover:bg-green-900 text-white font-semibold py-2 px-6 rounded-lg transition"
                >
                  Submeter Pedido
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/cliente")}
                  className="border border-gray-300 text-gray-700 hover:bg-gray-50 font-semibold py-2 px-6 rounded-lg transition"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </form>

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

export default CriarPedido;
