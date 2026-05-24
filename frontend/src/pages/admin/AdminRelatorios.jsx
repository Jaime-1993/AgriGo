import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import fundo from "../../assets/fundo.jpg";
import logo from "../../assets/logo.png";

function AdminRelatorios() {
  const navigate = useNavigate();
  const [abaAtiva, setAbaAtiva] = useState("rentabilidade");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "" });
  const [rentabilidadeServicos, setRentabilidadeServicos] = useState([]);
  const [carregandoRentabilidade, setCarregandoRentabilidade] = useState(false);

  const showToast = (message, type = "error") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "" }), 3000);
  };

  const aplicarFiltros = () => {
    buscarRentabilidadeServicos();
    // buscarRentabilidadeClientes(); // Fase 3
    // buscarEficienciaTarefas(); // Fase 4
    // buscarEficienciaServicos(); // Fase 5
    // buscarTopConsumiveis(); // Fase 6
  };

  const buscarRentabilidadeServicos = async () => {
    setCarregandoRentabilidade(true);
    try {
      const params = new URLSearchParams();
      if (dataInicio) params.append("dataInicio", dataInicio);
      if (dataFim) params.append("dataFim", dataFim);

      const res = await api.get(
        `/api/admin/relatorios/rentabilidade-servicos?${params.toString()}`,
      );
      setRentabilidadeServicos(res.data);
    } catch (err) {
      console.error(err);
      showToast("Erro ao carregar rentabilidade por serviço", "error");
      setRentabilidadeServicos([]);
    } finally {
      setCarregandoRentabilidade(false);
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
              Relatórios
            </h2>
          </div>

          {/* Botão Voltar */}
          <div className="px-6 pt-4">
            <button
              onClick={() => navigate("/administrador")}
              className="text-green-800 hover:underline flex items-center gap-1"
            >
              ← Voltar ao Dashboard
            </button>
          </div>

          {/* Toast */}
          {toast.message && (
            <div
              className={`mx-6 mt-4 p-3 rounded text-sm ${toast.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
            >
              {toast.message}
            </div>
          )}

          {/* Conteúdo principal */}
          <div className="p-6">
            <div>
              {/* Abas */}
              <div className="flex flex-wrap gap-2 border-b border-gray-200 mb-6">
                <button
                  onClick={() => setAbaAtiva("rentabilidade")}
                  className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
                    abaAtiva === "rentabilidade"
                      ? "bg-green-800 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Rentabilidade
                </button>
                <button
                  onClick={() => setAbaAtiva("eficiencia")}
                  className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
                    abaAtiva === "eficiencia"
                      ? "bg-green-800 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Eficiência
                </button>
                <button
                  onClick={() => setAbaAtiva("consumiveis")}
                  className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
                    abaAtiva === "consumiveis"
                      ? "bg-green-800 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Top Consumíveis
                </button>
              </div>

              {/* Filtros */}
              <div className="flex flex-wrap gap-4 items-end mb-6 p-4 bg-gray-50 rounded-lg">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Data início
                  </label>
                  <input
                    type="date"
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Data fim
                  </label>
                  <input
                    type="date"
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <button
                  onClick={aplicarFiltros}
                  className="bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg text-sm"
                >
                  Aplicar Filtros
                </button>
              </div>

              {/* Conteúdo da aba ativa */}
              <div className="mt-4">
                {abaAtiva === "rentabilidade" && (
                  <div>
                    {/* Tabela Rentabilidade por Serviço */}
                    <h3 className="font-semibold text-gray-800 mb-3">
                      Rentabilidade por Serviço
                    </h3>

                    {carregandoRentabilidade ? (
                      <p className="text-center text-gray-500 py-8">
                        A carregar dados...
                      </p>
                    ) : rentabilidadeServicos.length === 0 ? (
                      <p className="text-center text-gray-500 py-8">
                        Nenhum serviço concluído no período selecionado.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-full bg-white border border-gray-200 rounded-lg">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                Serviço
                              </th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                Cliente
                              </th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                Data Início
                              </th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                Data Fim
                              </th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                Valor Faturado
                              </th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                Custo MO
                              </th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                Custo Equip.
                              </th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                Custo Cons.
                              </th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                Custo Total
                              </th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                                Rentabilidade
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {rentabilidadeServicos.map((item, idx) => (
                              <tr key={idx} className="hover:bg-gray-50">
                                <td className="px-4 py-2 text-sm text-gray-800">
                                  #{item.servico_id}
                                </td>
                                <td className="px-4 py-2 text-sm text-gray-600">
                                  {item.cliente_nome}
                                </td>
                                <td className="px-4 py-2 text-sm text-gray-600">
                                  {item.data_inicio_real
                                    ? new Date(
                                        item.data_inicio_real,
                                      ).toLocaleDateString("pt-PT")
                                    : "-"}
                                </td>
                                <td className="px-4 py-2 text-sm text-gray-600">
                                  {item.data_fim_real
                                    ? new Date(
                                        item.data_fim_real,
                                      ).toLocaleDateString("pt-PT")
                                    : "-"}
                                </td>
                                <td className="px-4 py-2 text-sm text-right">
                                  {item.valor_faturado.toFixed(2)} €
                                </td>
                                <td className="px-4 py-2 text-sm text-right">
                                  {item.custo_mao_obra.toFixed(2)} €
                                </td>
                                <td className="px-4 py-2 text-sm text-right">
                                  {item.custo_equipamentos.toFixed(2)} €
                                </td>
                                <td className="px-4 py-2 text-sm text-right">
                                  {item.custo_consumiveis.toFixed(2)} €
                                </td>
                                <td className="px-4 py-2 text-sm text-right font-medium">
                                  {item.custo_total.toFixed(2)} €
                                </td>
                                <td
                                  className={`px-4 py-2 text-sm text-right font-bold ${item.rentabilidade >= 0 ? "text-green-600" : "text-red-600"}`}
                                >
                                  {item.rentabilidade.toFixed(2)} €
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
                {abaAtiva === "eficiencia" && (
                  <div className="text-gray-500 text-center py-8">
                    Conteúdo da aba Eficiência (Fases 4 e 5)
                  </div>
                )}
                {abaAtiva === "consumiveis" && (
                  <div className="text-gray-500 text-center py-8">
                    Conteúdo da aba Top Consumíveis (Fase 6)
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="bg-gray-50 px-6 py-4 text-center text-xs text-gray-500 border-t border-gray-200">
            Protótipo académico desenvolvido no âmbito do projeto final de
            curso...
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminRelatorios;
