import { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import AuthContext from "../../contexts/AuthContext";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminDashboard() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [indicadores, setIndicadores] = useState({
    pedidosPendentes: 0,
    orcamentosAguardam: 0,
    orcamentosRejeitados: 0,
    servicosPorAgendar: 0,
    servicosAgendados: 0,
    servicosEmExecucao: 0,
  });
  const [anomalias, setAnomalias] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  // Carrega indicadores (contagens) e anomalias recentes ao montar o dashboard
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [indicadoresRes, anomaliasRes] = await Promise.all([
          api.get("/api/admin/indicadores"),
          api.get("/api/anomalias/recentes?limit=5"),
        ]);
        setIndicadores(indicadoresRes.data);
        setAnomalias(anomaliasRes.data);
      } catch (err) {
        console.error(err);
        setErro("Erro ao carregar dados do dashboard");
      } finally {
        setCarregando(false);
      }
    };
    fetchData();
  }, []);

  // Termina a sessão e redireciona para o login de staff
  const handleLogout = () => {
    logout();
    navigate("/login-staff");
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
              Painel do Administrador
            </h2>
          </div>

          <div className="p-6 space-y-6">
            {/* Saudação e logout */}
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
              <h3 className="text-2xl font-semibold text-gray-800">
                Bem‑vindo(a), {user?.nome || "Administrador"}!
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
                {/* Cartões de indicadores */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                  <div className="bg-stone-100 p-4 rounded-xl shadow text-center">
                    <div className="text-3xl font-bold text-stone-800">
                      {indicadores.pedidosPendentes}
                    </div>
                    <div className="text-sm text-stone-700">
                      Pedidos pendentes de orçamento
                    </div>
                  </div>
                  <div className="bg-stone-100 p-4 rounded-xl shadow text-center">
                    <div className="text-3xl font-bold text-stone-800">
                      {indicadores.orcamentosAguardam}
                    </div>
                    <div className="text-sm text-stone-700">
                      Orçamentos a aguardar aprovação
                    </div>
                  </div>
                  <div className="bg-stone-100 p-4 rounded-xl shadow text-center">
                    <div className="text-3xl font-bold text-stone-800">
                      {indicadores.orcamentosRejeitados}
                    </div>
                    <div className="text-sm text-stone-700">
                      Orçamentos rejeitados
                    </div>
                  </div>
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <button
                    onClick={() => navigate("/administrador/pedidos")}
                    className="bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition"
                  >
                    <h4 className="text-xl font-bold text-green-800">
                      Pedidos
                    </h4>
                    <p className="text-green-700">Gerir pedidos e orçamentos</p>
                  </button>
                  <button
                    onClick={() => navigate("/administrador/servicos")}
                    className="bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition"
                  >
                    <h4 className="text-xl font-bold text-green-800">
                      Serviços
                    </h4>
                    <p className="text-green-700">Gerir serviços e alocações</p>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                  <button
                    onClick={() => navigate("/administrador/catalogos")}
                    className="bg-green-100 hover:bg-green-200 p-4 rounded-xl shadow text-center transition"
                  >
                    <h4 className="font-bold text-green-800">Catálogos</h4>
                    <p className="text-sm text-green-700">
                      Serviços, tarefas, equipamentos...
                    </p>
                  </button>
                  <button
                    onClick={() => navigate("/administrador/funcionarios")}
                    className="bg-green-100 hover:bg-green-200 p-4 rounded-xl shadow text-center transition"
                  >
                    <h4 className="font-bold text-green-800">Funcionários</h4>
                    <p className="text-sm text-green-700">
                      Gestão de colaboradores
                    </p>
                  </button>
                  <button
                    onClick={() => navigate("/administrador/relatorios")}
                    className="bg-green-100 hover:bg-green-200 p-4 rounded-xl shadow text-center transition"
                  >
                    <h4 className="font-bold text-green-800">Relatórios</h4>
                    <p className="text-sm text-green-700">
                      Análises e estatísticas
                    </p>
                  </button>
                </div>

                {/* Alertas (anomalias) */}
                <div className="mt-6">
                  <h4 className="font-semibold text-gray-800 mb-2">Alertas:</h4>
                  {anomalias.length === 0 ? (
                    <p className="text-sm text-gray-500">Sem alertas.</p>
                  ) : (
                    <ul className="space-y-2">
                      {anomalias.map((anom) => (
                        <li
                          key={anom.id}
                          className="bg-red-50 p-3 rounded-lg text-sm"
                        >
                          <span className="font-medium">
                            Serviço #{anom.servico_id}
                          </span>{" "}
                          – {anom.justificacao}
                          <span className="block text-xs text-gray-500 mt-1">
                            {new Date(anom.data_hora).toLocaleString("pt-PT")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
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

export default AdminDashboard;
