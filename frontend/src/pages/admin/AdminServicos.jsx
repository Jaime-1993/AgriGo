import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminServicos() {
  const navigate = useNavigate();
  const [indicadores, setIndicadores] = useState({
    servicosPorAgendar: 0,
    servicosAgendados: 0,
    servicosEmExecucao: 0,
  });
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  // Carrega indicadores (serviços por agendar, agendados, em execução) ao montar o componente
  useEffect(() => {
    const fetchIndicadores = async () => {
      try {
        const res = await api.get("/api/admin/indicadores");
        setIndicadores({
          servicosPorAgendar: res.data.servicosPorAgendar,
          servicosAgendados: res.data.servicosAgendados || 0,
          servicosEmExecucao: res.data.servicosEmExecucao,
        });
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar indicadores");
      } finally {
        setCarregando(false);
      }
    };
    fetchIndicadores();
  }, []);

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
          <div className="flex flex-col sm:flex-row justify-between items-center px-6 py-4 border-b border-gray-200">
            <div className="flex items-center gap-2">
              <img src={logo} alt="AgriGo" className="h-8 w-auto" />
              <span className="text-2xl font-bold text-green-800">AgriGo</span>
            </div>
            <h2 className="text-2xl font-bold text-green-800 mt-2 sm:mt-0">
              Gestão de Serviços
            </h2>
          </div>

          <div className="px-6 pt-4">
            <button
              onClick={() => navigate("/administrador")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar ao Dashboard
            </button>
          </div>

          <div className="p-6 space-y-6">
            {erro && (
              <div className="bg-red-100 text-red-700 p-3 rounded">{erro}</div>
            )}
            {carregando ? (
              <p className="text-center text-gray-500">
                A carregar indicadores...
              </p>
            ) : (
              <>
                {/* Cartões de indicadores */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="bg-stone-100 p-4 rounded-xl shadow text-center">
                    <div className="text-3xl font-bold text-stone-800">
                      {indicadores.servicosPorAgendar}
                    </div>
                    <div className="text-sm text-stone-700">
                      Serviços por agendar
                    </div>
                  </div>
                  <div className="bg-stone-100 p-4 rounded-xl shadow text-center">
                    <div className="text-3xl font-bold text-stone-800">
                      {indicadores.servicosAgendados}
                    </div>
                    <div className="text-sm text-stone-700">
                      Serviços agendados
                    </div>
                  </div>
                  <div className="bg-stone-100 p-4 rounded-xl shadow text-center">
                    <div className="text-3xl font-bold text-stone-800">
                      {indicadores.servicosEmExecucao}
                    </div>
                    <div className="text-sm text-stone-700">
                      Serviços em execução
                    </div>
                  </div>
                </div>

                {/* Botões de navegação */}
                <div className="flex flex-col sm:flex-row gap-4 mt-4">
                  <button
                    onClick={() => navigate("/administrador/servicos/agendar")}
                    className="flex-1 bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition"
                  >
                    <h4 className="text-xl font-bold text-green-800">
                      Agendar serviço
                    </h4>
                    <p className="text-green-700">
                      Criar serviço a partir de pedidos
                    </p>
                  </button>

                  <button
                    onClick={() =>
                      navigate("/administrador/servicos/agendados")
                    }
                    className="flex-1 bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition"
                  >
                    <h4 className="text-xl font-bold text-green-800">
                      Serviços agendados
                    </h4>
                    <p className="text-green-700">
                      Consultar serviços agendados
                    </p>
                  </button>

                  <button
                    onClick={() => navigate("/administrador/servicos/execucao")}
                    className="flex-1 bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition"
                  >
                    <h4 className="text-xl font-bold text-green-800">
                      Serviços em execução
                    </h4>
                    <p className="text-green-700">Acompanhar serviços ativos</p>
                  </button>
                </div>
              </>
            )}
          </div>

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

export default AdminServicos;
