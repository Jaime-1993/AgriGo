import { useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import AuthContext from "../contexts/AuthContext";
import fundo from "../assets/fundo.jpg";

function LoginStaff() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [perfil, setPerfil] = useState("funcionario"); // pré-selecionado
  const [erro, setErro] = useState("");
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro("");
    try {
      await login(email, password, perfil);
      // redireciona para o dashboard conforme o perfil
      navigate(`/${perfil}`);
    } catch (err) {
      const mensagem =
        err.response?.data?.erro || "Erro no login. Tente novamente.";
      setErro(mensagem);
    }
  };

  return (
    <div
      className="relative min-h-screen bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${fundo})`, backgroundAttachment: 'fixed' }}
    >
      <div className="absolute inset-0 bg-black/50"></div>

      <div className="relative z-10 flex flex-col items-center justify-start pt-16 pb-8 px-4">
        <div className="text-center mb-4">
          <h1 className="text-5xl md:text-6xl font-bold text-white drop-shadow-lg">
            AgriGo
          </h1>
          <p className="text-xl md:text-2xl text-white/90 mt-2 drop-shadow">
            Acesso Profissional
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm mt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {erro && (
              <div className="bg-red-100 text-red-700 p-2 rounded text-sm">
                {erro}
              </div>
            )}

            {/* Botões de seleção de perfil */}
            <div className="flex rounded-md shadow-sm" role="group">
              <button
                type="button"
                onClick={() => setPerfil("funcionario")}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-l-md border ${
                  perfil === "funcionario"
                    ? "bg-green-800 text-white border-green-800"
                    : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                }`}
              >
                Funcionário
              </button>
              <button
                type="button"
                onClick={() => setPerfil("administrador")}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-r-md border-t border-b border-r ${
                  perfil === "administrador"
                    ? "bg-green-800 text-white border-green-800"
                    : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                }`}
              >
                Administrador
              </button>
            </div>

            <div>
              <label className="block text-gray-700 font-medium mb-1">
                Email
              </label>
              <input
                type="email"
                placeholder="seu@email.com"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-800"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-gray-700 font-medium mb-1">
                Password
              </label>
              <input
                type="password"
                placeholder="********"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-800"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="w-full bg-green-800 hover:bg-green-900 text-white font-semibold py-2 rounded-lg transition"
            >
              Login
            </button>
          </form>
          <p className="text-xs text-center text-gray-500 mt-6 pt-2 border-t border-gray-200">
            Protótipo académico desenvolvido no âmbito do projeto final de curso
            de Licenciatura em Engenharia Informática para a Universidade
            Aberta.
          </p>
        </div>
      </div>
    </div>
  );
}

export default LoginStaff;
