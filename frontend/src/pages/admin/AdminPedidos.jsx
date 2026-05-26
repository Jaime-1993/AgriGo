import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminPedidos() {
  const navigate = useNavigate();
  const [indicadores, setIndicadores] = useState({
    pedidosPendentes: 0,
    orcamentosAguardam: 0,
    orcamentosRejeitados: 0,
  });
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    const fetchIndicadores = async () => {
      try {
        const res = await api.get("/api/admin/indicadores");
        setIndicadores({
          pedidosPendentes: res.data.pedidosPendentes,
          orcamentosAguardam: res.data.orcamentosAguardam,
          orcamentosRejeitados: res.data.orcamentosRejeitados || 0, // fallback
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
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-center px-6 py-4 border-b border-gray-200">
            <div className="flex items-center gap-2">
              <img src={logo} alt="AgriGo" className="h-8 w-auto" />
              <span className="text-2xl font-bold text-green-800">AgriGo</span>
            </div>
            <h2 className="text-2xl font-bold text-green-800 mt-2 sm:mt-0">
              Gestão de Pedidos
            </h2>
          </div>

          <div className="p-6 space-y-6">
            {/* Botão voltar */}
            <div>
              <button
                onClick={() => navigate("/administrador")}
                className="text-green-800 hover:underline flex items-center gap-1"
              >
                ← Voltar ao Dashboard
              </button>
            </div>

            {erro && (
              <div className="bg-red-100 text-red-700 p-3 rounded">{erro}</div>
            )}
            {carregando ? (
              <p className="text-center text-gray-500">A carregar...</p>
            ) : (
              <>
                {/* Três cartões lado a lado (desktop) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                </div>

                {/* Três botões lado a lado (desktop) */}
                <div className="flex flex-col sm:flex-row gap-4 mt-4">
                  <button
                    onClick={() => navigate("/administrador/pedidos/pendentes")}
                    className="flex-1 bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition"
                  >
                    <h4 className="text-xl font-bold text-green-800">
                      Pedidos pendentes
                    </h4>
                    <p className="text-green-700">Criar orçamentos</p>
                  </button>
                  <button
                    onClick={() =>
                      navigate("/administrador/pedidos/aguardam-aprovacao")
                    }
                    className="flex-1 bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition"
                  >
                    <h4 className="text-xl font-bold text-green-800">
                      Orçamentos pendentes
                    </h4>
                    <p className="text-green-700">Acompanhar aprovação</p>
                  </button>
                  <button
                    onClick={() =>
                      navigate("/administrador/pedidos/rejeitados")
                    }
                    className="flex-1 bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition"
                  >
                    <h4 className="text-xl font-bold text-green-800">
                      Orçamentos rejeitados
                    </h4>
                    <p className="text-green-700">Revisitar propostas</p>
                  </button>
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

export default AdminPedidos;
