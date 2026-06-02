import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function FuncionarioDashboard() {
  const navigate = useNavigate();
  const [proximoServico, setProximoServico] = useState(null);
  const [totalAgendados, setTotalAgendados] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  useEffect(() => {
    const fetchDados = async () => {
      try {
        const [proximoRes, agendadosRes] = await Promise.all([
          api.get("/api/servicos/funcionario/proximo-simples"),
          api.get("/api/servicos/funcionario/agendados"),
        ]);
        setProximoServico(proximoRes.data);
        setTotalAgendados(agendadosRes.data.total || 0);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar dados do dashboard");
      } finally {
        setCarregando(false);
      }
    };
    fetchDados();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login-staff");
  };

  // Determinar se o botão deve estar habilitado e os textos
  let botaoEsquerdoHabilitado = false;
  let tituloEsquerdo = "Iniciar Serviço";
  let subtituloEsquerdo = "Começar jornada de trabalho";

  if (proximoServico) {
    if (proximoServico.estado === "em execução") {
      // Serviço em execução: sempre pode continuar
      botaoEsquerdoHabilitado = true;
      tituloEsquerdo = "Continuar Serviço";
      subtituloEsquerdo = "Continuar trabalho em andamento";
    } else {
      // Serviço agendado: só pode iniciar na data prevista ou após
      const hoje = new Date().toISOString().slice(0, 10);
      const dataServico = proximoServico.data;
      if (dataServico && dataServico <= hoje) {
        botaoEsquerdoHabilitado = true;
      } else {
        botaoEsquerdoHabilitado = false;
        subtituloEsquerdo = "Aguarde a data do serviço";
      }
    }
  }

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
              Painel do Funcionário
            </h2>
          </div>

          <div className="p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
              <h3 className="text-2xl font-semibold text-gray-800">
                Bem‑vindo, {user?.nome || "Funcionário"}!
              </h3>
              <button
                onClick={handleLogout}
                className="bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-6 rounded-lg transition self-center sm:self-auto"
              >
                Logout
              </button>
            </div>

            {erro && (
              <div className="bg-red-100 text-red-700 p-3 rounded">{erro}</div>
            )}

            {carregando ? (
              <p className="text-center text-gray-500">A carregar dados...</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-stone-100 p-4 rounded-xl shadow text-center">
                    {proximoServico ? (
                      <>
                        <div className="text-sm text-stone-700 mb-1">
                          Próximo serviço
                        </div>
                        <div className="text-xl font-bold text-stone-800">
                          {proximoServico.nome ||
                            `Serviço #${proximoServico.id}`}
                        </div>
                        <div className="text-sm text-stone-700">
                          {new Date(proximoServico.data).toLocaleDateString(
                            "pt-PT",
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-xl font-bold text-stone-800">
                          —
                        </div>
                        <div className="text-sm text-stone-700">
                          Sem serviços pendentes
                        </div>
                      </>
                    )}
                  </div>

                  <div className="bg-stone-100 p-4 rounded-xl shadow text-center">
                    <div className="text-3xl font-bold text-stone-800">
                      {totalAgendados}
                    </div>
                    <div className="text-sm text-stone-700">
                      Serviços agendados
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 mt-4">
                  <button
                    onClick={() => {
                      if (botaoEsquerdoHabilitado)
                        navigate("/funcionario/servico/dia");
                    }}
                    disabled={!botaoEsquerdoHabilitado}
                    className={`flex-1 p-6 rounded-xl shadow text-center transition ${
                      botaoEsquerdoHabilitado
                        ? "bg-green-100 hover:bg-green-200 cursor-pointer"
                        : "bg-stone-200 text-stone-500 cursor-not-allowed"
                    }`}
                  >
                    <h4 className="text-xl font-bold">{tituloEsquerdo}</h4>
                    <p>{subtituloEsquerdo}</p>
                  </button>

                  <button
                    onClick={() => navigate("/funcionario/servicos")}
                    className="flex-1 bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition"
                  >
                    <h4 className="text-xl font-bold text-green-800">
                      Ver próximos serviços
                    </h4>
                    <p className="text-green-700">
                      Consultar agenda de serviços futuros
                    </p>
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

export default FuncionarioDashboard;
