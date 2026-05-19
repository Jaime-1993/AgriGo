import { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthContext from '../../contexts/AuthContext';
import fundo from '../../assets/fundo.jpg';
import logo from '../../assets/logo.png';

function ClienteDashboard() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div
      className="relative min-h-screen bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${fundo})`, backgroundAttachment: 'fixed' }}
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
              Painel do Cliente
            </h2>
          </div>

          {/* Conteúdo */}
          <div className="p-6 space-y-6">
            {/* Saudação e logout */}
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
              <h3 className="text-2xl font-semibold text-gray-800 text-center sm:text-left">
                Bem‑vindo(a), {user?.nome || 'Cliente'}!
              </h3>
              <button
                onClick={handleLogout}
                className="bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-6 rounded-lg transition self-center sm:self-auto"
              >
                Logout
              </button>
            </div>

            {/* Cartões: altura menor em mobile (h-56), maior em desktop (md:h-72) */}
            <div className="flex flex-col md:flex-row justify-evenly items-center gap-y-4">
              <button
                onClick={() => navigate('/cliente/pedidos/novo')}
                className="w-full md:w-56 h-56 md:h-72 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl transition shadow-sm flex flex-col items-center justify-center"
              >
                <h4 className="text-xl font-semibold text-green-800">Criar Pedido</h4>
                <p className="text-gray-500 text-sm mt-1">Solicite um novo serviço</p>
              </button>
              <button
                onClick={() => navigate('/cliente/pedidos')}
                className="w-full md:w-56 h-56 md:h-72 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl transition shadow-sm flex flex-col items-center justify-center"
              >
                <h4 className="text-xl font-semibold text-green-800">Consultar Pedidos</h4>
                <p className="text-gray-500 text-sm mt-1">Acompanhe os seus pedidos</p>
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="bg-gray-50 px-6 py-4 text-center text-xs text-gray-500 border-t border-gray-200">
            Protótipo académico desenvolvido no âmbito do projeto final de curso
            de Licenciatura em Engenharia Informática para a Universidade Aberta.
          </div>
        </div>
      </div>
    </div>
  );
}

export default ClienteDashboard;