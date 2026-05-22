import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import fundo from '../../assets/fundo.jpg';
import logo from '../../assets/logo.png';

function AdminAgendarServico() {
  const navigate = useNavigate();
  const [pedidos, setPedidos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [funcionarios, setFuncionarios] = useState([]);
  const [equipamentos, setEquipamentos] = useState([]);

  // Estado para os dados de agendamento de cada pedido/tarefa
  // Estrutura: agendamento[pedidoId][tarefaId] = { data, horaInicio, horaFim, funcionario_id, equipamento_id, consumiveis }
  const [agendamento, setAgendamento] = useState({});

  useEffect(() => {
    const fetchFuncionarios = async () => {
      try {
        const res = await api.get('/api/admin/funcionarios');
        setFuncionarios(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    const fetchEquipamentos = async () => {
      try {
        const res = await api.get('/api/admin/equipamentos');
        setEquipamentos(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchFuncionarios();
    fetchEquipamentos();
  }, []);

  useEffect(() => {
    const fetchPedidos = async () => {
      try {
        const res = await api.get('/api/pedidos/admin/para-agendar');
        setPedidos(res.data);
        // Inicializar estado de agendamento vazio para cada pedido
        const novoAgendamento = {};
        for (let pedido of res.data) {
          novoAgendamento[pedido.id] = {};
          // Buscar tarefas reais para cada serviço do pedido
          for (let servico of pedido.servicos || []) {
            try {
              const tarefasRes = await api.get(`/api/servicos-param/${servico.servico_parametrizado_id}/tarefas`);
              for (let tarefa of tarefasRes.data) {
                novoAgendamento[pedido.id][tarefa.id] = {
                  tarefa_id: tarefa.id,
                  nome: tarefa.nome,
                  data: '',
                  horaInicio: '',
                  horaFim: '',
                  funcionario_id: '',
                  equipamento_id: '',
                  consumiveis: [],
                };
              }
            } catch (err) {
              console.error(`Erro ao buscar tarefas para serviço ${servico.servico_parametrizado_id}`, err);
            }
          }
        }
        setAgendamento(novoAgendamento);
      } catch (err) {
        console.error(err);
        setErro('Erro ao carregar pedidos para agendamento');
      } finally {
        setCarregando(false);
      }
    };
    fetchPedidos();
  }, []);

  const formatarData = (dataISO) => {
    if (!dataISO) return '';
    const d = new Date(dataISO);
    return d.toLocaleDateString('pt-PT');
  };

  const handleAgendamentoChange = (pedidoId, tarefaId, campo, valor) => {
    setAgendamento(prev => ({
      ...prev,
      [pedidoId]: {
        ...prev[pedidoId],
        [tarefaId]: {
          ...prev[pedidoId]?.[tarefaId],
          [campo]: valor,
        },
      },
    }));
  };

  // Verificar se todas as tarefas de um pedido estão preenchidas (data, horaInicio, horaFim, funcionario)
  const isPedidoPronto = (pedidoId) => {
    const tarefas = agendamento[pedidoId];
    if (!tarefas) return false;
    for (let tarefaId in tarefas) {
      const t = tarefas[tarefaId];
      if (!t.data || !t.horaInicio || !t.horaFim || !t.funcionario_id) return false;
      // Validar que hora fim > hora início
      if (t.horaInicio >= t.horaFim) return false;
    }
    return Object.keys(tarefas).length > 0;
  };

  const handleAgendar = async (pedidoId) => {
    const tarefasData = Object.values(agendamento[pedidoId]);
    // Calcular dataInicioPrevista (mínimo) e dataFimPrevista (máximo)
    const datas = tarefasData.map(t => t.data).filter(d => d);
    if (datas.length === 0) return;
    const dataInicioPrevista = datas.reduce((a, b) => a < b ? a : b);
    const dataFimPrevista = datas.reduce((a, b) => a > b ? a : b);

    const payload = {
      pedidoId,
      dataInicioPrevista,
      dataFimPrevista,
      tarefas: tarefasData.map(t => ({
        tarefa_parametrizada_id: t.tarefa_id,
        data: t.data,
        horaInicio: t.horaInicio,
        horaFim: t.horaFim,
        funcionario_id: t.funcionario_id,
        equipamento_id: t.equipamento_id || null,
        consumiveis: t.consumiveis || [],
      })),
    };

    try {
      await api.post('/api/servicos/com-tarefas', payload);
      alert('Serviço agendado com sucesso!');
      // Remover pedido da lista
      setPedidos(prev => prev.filter(p => p.id !== pedidoId));
    } catch (err) {
      alert(err.response?.data?.erro || 'Erro ao agendar serviço');
    }
  };

  return (
    <div
      className="relative min-h-screen bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${fundo})`, backgroundAttachment: 'fixed' }}
    >
      <div className="absolute inset-0 bg-black/50"></div>

      <div className="relative z-10 min-h-screen flex items-center justify-center p-4 md:p-8">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl mx-auto overflow-hidden">
          <div className="flex flex-col sm:flex-row justify-between items-center px-6 py-4 border-b border-gray-200">
            <div className="flex items-center gap-2">
              <img src={logo} alt="AgriGo" className="h-8 w-auto" />
              <span className="text-2xl font-bold text-green-800">AgriGo</span>
            </div>
            <h2 className="text-2xl font-bold text-green-800 mt-2 sm:mt-0">Agendar Serviço</h2>
          </div>

          <div className="px-6 pt-4">
            <button onClick={() => navigate('/administrador/servicos')} className="text-green-800 hover:underline flex items-center gap-1">← Voltar</button>
          </div>

          <div className="p-6">
            {erro && <div className="bg-red-100 text-red-700 p-3 rounded mb-4">{erro}</div>}
            {carregando ? (
              <p className="text-center text-gray-500">A carregar pedidos...</p>
            ) : pedidos.length === 0 ? (
              <p className="text-center text-gray-500">Não há pedidos aprovados pendentes de agendamento.</p>
            ) : (
              <div className="space-y-2">
                {pedidos.map(pedido => {
                  const isExpanded = expandedId === pedido.id;
                  const tarefas = agendamento[pedido.id] ? Object.values(agendamento[pedido.id]) : [];
                  const pronto = isPedidoPronto(pedido.id);

                  return (
                    <div key={pedido.id} className="border border-gray-200 rounded-lg overflow-hidden">
                      <div
                        className={`flex flex-wrap justify-between items-center p-4 cursor-pointer hover:bg-gray-50 transition ${isExpanded ? 'bg-green-50' : ''}`}
                        onClick={() => setExpandedId(isExpanded ? null : pedido.id)}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <span className="font-semibold text-gray-800">Pedido #{pedido.id}</span>
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">aprovado</span>
                        </div>
                        <div className="text-sm text-gray-500">{formatarData(pedido.data_criacao)}</div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          <div className="space-y-4">
                            <div>
                              <h4 className="font-semibold text-gray-800">Cliente</h4>
                              <p>{pedido.cliente_nome}</p>
                              <p className="text-sm text-gray-600">Email: {pedido.cliente_email}</p>
                              <p className="text-sm text-gray-600">Telefone: {pedido.cliente_telefone}</p>
                            </div>
                            <div>
                              <h4 className="font-semibold text-gray-800">Serviços solicitados</h4>
                              <ul className="list-disc pl-5">
                                {pedido.servicos?.map(s => <li key={s.servico_parametrizado_id}>{s.nome} – {s.quantidade} m²</li>)}
                              </ul>
                            </div>
                            {pedido.observacoes && <div><h4 className="font-semibold">Observações</h4><p>{pedido.observacoes}</p></div>}

                            <div>
                              <h4 className="font-semibold text-gray-800 mb-2">Tarefas a executar</h4>
                              {tarefas.length === 0 ? (
                                <p className="text-gray-500">Nenhuma tarefa associada.</p>
                              ) : (
                                <div className="space-y-4">
                                  {tarefas.map(tarefa => (
                                    <div key={tarefa.tarefa_id} className="border rounded-lg p-3 bg-white">
                                      <h5 className="font-semibold">{tarefa.nome}</h5>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mt-2">
                                        <div>
                                          <label className="block text-sm text-gray-600">Data</label>
                                          <input
                                            type="date"
                                            value={tarefa.data}
                                            onChange={(e) => handleAgendamentoChange(pedido.id, tarefa.tarefa_id, 'data', e.target.value)}
                                            className="w-full border rounded px-2 py-1"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-sm text-gray-600">Hora início</label>
                                          <input
                                            type="time"
                                            value={tarefa.horaInicio}
                                            onChange={(e) => handleAgendamentoChange(pedido.id, tarefa.tarefa_id, 'horaInicio', e.target.value)}
                                            className="w-full border rounded px-2 py-1"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-sm text-gray-600">Hora fim</label>
                                          <input
                                            type="time"
                                            value={tarefa.horaFim}
                                            onChange={(e) => handleAgendamentoChange(pedido.id, tarefa.tarefa_id, 'horaFim', e.target.value)}
                                            className="w-full border rounded px-2 py-1"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-sm text-gray-600">Funcionário</label>
                                          <select
                                            value={tarefa.funcionario_id}
                                            onChange={(e) => handleAgendamentoChange(pedido.id, tarefa.tarefa_id, 'funcionario_id', e.target.value)}
                                            className="w-full border rounded px-2 py-1"
                                          >
                                            <option value="">Selecionar</option>
                                            {funcionarios.map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
                                          </select>
                                        </div>
                                        <div>
                                          <label className="block text-sm text-gray-600">Equipamento (opcional)</label>
                                          <select
                                            value={tarefa.equipamento_id}
                                            onChange={(e) => handleAgendamentoChange(pedido.id, tarefa.tarefa_id, 'equipamento_id', e.target.value)}
                                            className="w-full border rounded px-2 py-1"
                                          >
                                            <option value="">Nenhum</option>
                                            {equipamentos.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
                                          </select>
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="pt-4">
                              <button
                                onClick={() => handleAgendar(pedido.id)}
                                disabled={!pronto}
                                className={`px-6 py-2 rounded-lg text-white ${pronto ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-400 cursor-not-allowed'}`}
                              >
                                Agendar Serviço
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-gray-50 px-6 py-4 text-center text-xs text-gray-500 border-t border-gray-200">
            Protótipo académico desenvolvido no âmbito do projeto final de curso...
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminAgendarServico;