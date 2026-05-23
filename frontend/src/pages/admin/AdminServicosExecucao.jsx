import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminServicosExecucao() {
  const navigate = useNavigate();
  const [servicos, setServicos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    const fetchServicos = async () => {
      try {
        const res = await api.get("/api/servicos?estado=em execução");
        const servicosOrdenados = res.data.sort(
          (a, b) => new Date(a.data_inicio_real) - new Date(b.data_inicio_real),
        );
        setServicos(servicosOrdenados);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar serviços em execução");
      } finally {
        setCarregando(false);
      }
    };
    fetchServicos();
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
              Serviços em Execução
            </h2>
          </div>

          <div className="px-6 pt-4">
            <button
              onClick={() => navigate("/administrador/servicos")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
            </button>
          </div>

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
                Nenhum serviço em execução.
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
                      <div
                        className={`flex justify-between items-center p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? "bg-green-50" : ""}`}
                        onClick={() =>
                          setExpandedId(isExpanded ? null : servico.id)
                        }
                      >
                        <span className="font-semibold text-gray-800">
                          Serviço #{servico.id}
                        </span>
                        <span className="text-sm text-gray-500">
                          {servico.data_inicio_real
                            ? new Date(
                                servico.data_inicio_real,
                              ).toLocaleDateString("pt-PT")
                            : "—"}
                        </span>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          <p className="text-gray-500 text-sm">
                            Detalhes do serviço (Fase 2)
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-gray-50 px-6 py-4 text-center text-xs text-gray-500 border-t border-gray-200">
            Protótipo académico desenvolvido no âmbito do projeto final de
            curso...
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminServicosExecucao;
