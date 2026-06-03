import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import fundo from "../assets/fundo.jpg";
import logo from "../assets/logo.png";

function Registo() {
  const [form, setForm] = useState({
    nome: "",
    email: "",
    confirmarEmail: "",
    telefone: "",
    morada: "",
    password: "",
    confirmarPassword: "",
  });

  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Submete o formulário de registo e redireciona para login
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro("");
    setSucesso("");

    if (form.email !== form.confirmarEmail) {
      setErro("Os emails não coincidem");
      return;
    }
    if (form.password !== form.confirmarPassword) {
      setErro("As passwords não coincidem");
      return;
    }
    if (form.password.length < 6) {
      setErro("A password deve ter pelo menos 6 caracteres");
      return;
    }

    try {
      const payload = {
        nome: form.nome,
        email: form.email,
        telefone: form.telefone,
        morada: form.morada || null,
        password: form.password,
      };
      await api.post("/api/auth/register", payload);
      setSucesso("Registo efectuado! Redireccionando para o login...");
      setTimeout(() => navigate("/login"), 2000);
    } catch (err) {
      const mensagem =
        err.response?.data?.erro || "Erro no registo, tente novamente";
      setErro(mensagem);
    }
  };

  const handleCancelar = () => {
    navigate("/login");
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
              <img src={logo} alt="AgriGo" className="h-7 w-auto" />
              <span className="text-2xl font-bold text-green-800">AgriGo</span>
            </div>
            <h2 className="text-2xl font-bold text-green-800 mt-2 sm:mt-0">
              Criar conta
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {erro && (
              <div className="bg-red-100 text-red-700 p-3 rounded text-sm">
                {erro}
              </div>
            )}
            {sucesso && (
              <div className="bg-green-100 text-green-700 p-3 rounded text-sm">
                {sucesso}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-700 font-medium mb-1">
                  Nome completo *
                </label>
                <input
                  type="text"
                  name="nome"
                  value={form.nome}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-800"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 font-medium mb-1">
                  Telefone *
                </label>
                <input
                  type="tel"
                  name="telefone"
                  value={form.telefone}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-800"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 font-medium mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-800"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 font-medium mb-1">
                  Confirmar email *
                </label>
                <input
                  type="email"
                  name="confirmarEmail"
                  value={form.confirmarEmail}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-800"
                  required
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-gray-700 font-medium mb-1">
                  Morada (opcional)
                </label>
                <input
                  type="text"
                  name="morada"
                  value={form.morada}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-800"
                />
              </div>
              <div>
                <label className="block text-gray-700 font-medium mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-800"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 font-medium mb-1">
                  Confirmar password *
                </label>
                <input
                  type="password"
                  name="confirmarPassword"
                  value={form.confirmarPassword}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-800"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-4">
              <div className="flex justify-center sm:justify-end gap-3">
                <button
                  type="submit"
                  className="bg-green-800 hover:bg-green-900 text-white font-semibold py-2 px-6 rounded-lg transition"
                >
                  Registar
                </button>
                <button
                  type="button"
                  onClick={handleCancelar}
                  className="border border-green-800 text-green-800 hover:bg-gray-100 font-semibold py-2 px-6 rounded-lg transition"
                >
                  Cancelar
                </button>
              </div>
              <div className="text-center sm:text-right text-sm">
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="text-green-800 hover:underline"
                >
                  Já tem conta? Faça login
                </button>
              </div>
            </div>
          </form>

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

export default Registo;
