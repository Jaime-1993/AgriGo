import { useNavigate } from "react-router-dom";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminCatalogosConsumiveis() {
  const navigate = useNavigate();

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
              Consumíveis
            </h2>
          </div>

          {/* Botão Voltar */}
          <div className="px-6 pt-4">
            <button
              onClick={() => navigate("/administrador/catalogos")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar
            </button>
          </div>

          {/* Conteúdo principal - 4 botões */}
          <div className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={() =>
                  navigate("/administrador/catalogos/consumiveis/rececionar")
                }
                className="bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition w-full"
              >
                <h4 className="text-xl font-bold text-green-800">
                  Rececionar Encomenda
                </h4>
                <p className="text-green-700">
                  Adicionar vários produtos de uma vez com fatura
                </p>
              </button>

              <button
                onClick={() =>
                  navigate("/administrador/catalogos/consumiveis/acertar")
                }
                className="bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition w-full"
              >
                <h4 className="text-xl font-bold text-green-800">
                  Acertar Stock
                </h4>
                <p className="text-green-700">
                  Corrigir stock de um único produto (quebra/sobra)
                </p>
              </button>

              <button
                onClick={() =>
                  navigate("/administrador/catalogos/consumiveis/movimentos")
                }
                className="bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition w-full"
              >
                <h4 className="text-xl font-bold text-green-800">
                  Consultar Movimentos
                </h4>
                <p className="text-green-700">
                  Ver histórico de stock por produto
                </p>
              </button>

              <button
                onClick={() =>
                  navigate("/administrador/catalogos/consumiveis/gerir")
                }
                className="bg-green-100 hover:bg-green-200 p-6 rounded-xl shadow text-center transition w-full"
              >
                <h4 className="text-xl font-bold text-green-800">
                  Gerir Produtos
                </h4>
                <p className="text-green-700">
                  Adicionar, editar ou eliminar produtos
                </p>
              </button>
            </div>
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

export default AdminCatalogosConsumiveis;
