import { Routes, Route, Navigate } from "react-router-dom";
import { useContext } from "react";
import AuthContext from "./contexts/AuthContext";
import PrivateRoute from "./components/PrivateRoute";

// Páginas públicas
import Login from "./pages/Login";
import LoginStaff from "./pages/LoginStaff";
import Registo from "./pages/Registo";

// Páginas protegidas do cliente
import ClienteDashboard from "./pages/cliente/ClienteDashboard";
import CriarPedido from "./pages/cliente/CriarPedido";
import ConsultarPedidos from "./pages/cliente/ConsultarPedidos";

// Páginas protegidas do funcionário
import FuncionarioDashboard from "./pages/funcionario/FuncionarioDashboard";
import FuncionarioProximosServicos from "./pages/funcionario/FuncionarioProximosServicos";
import FuncionarioServicoDia from "./pages/funcionario/FuncionarioServicoDia";

// Páginas protegidas do administrador
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminPedidos from "./pages/admin/AdminPedidos";
import AdminPedidosPendentes from "./pages/admin/AdminPedidosPendentes";
import AdminPedidosAguardamAprovacao from "./pages/admin/AdminPedidosAguardamAprovacao";
import AdminPedidosRejeitados from "./pages/admin/AdminPedidosRejeitados";
import AdminServicos from "./pages/admin/AdminServicos";
import AdminAgendarServico from "./pages/admin/AdminAgendarServico";
import AdminServicosAgendados from "./pages/admin/AdminServicosAgendados";
import AdminServicosExecucao from "./pages/admin/AdminServicosExecucao";
import AdminCatalogos from "./pages/admin/AdminCatalogos";
import AdminCatalogosServicos from "./pages/admin/AdminCatalogosServicos";
import AdminCatalogosEquipamentos from "./pages/admin/AdminCatalogosEquipamentos";
import AdminCatalogosConsumiveis from "./pages/admin/AdminCatalogosConsumiveis";
import ConsumiveisRececionar from "./pages/admin/consumiveis/ConsumiveisRececionar";
import ConsumiveisAcertar from "./pages/admin/consumiveis/ConsumiveisAcertar";
import ConsumiveisMovimentos from "./pages/admin/consumiveis/ConsumiveisMovimentos";
import ConsumiveisGerir from "./pages/admin/consumiveis/ConsumiveisGerir";
import AdminCatalogosAvaliacoes from "./pages/admin/AdminCatalogosAvaliacoes";
import AdminFuncionarios from "./pages/admin/AdminFuncionarios";
import AdminRelatorios from "./pages/admin/AdminRelatorios";

// (Outras páginas serão importadas mais tarde)
// import Registo from './pages/Registo';

function App() {
  const { user } = useContext(AuthContext);

  return (
    <Routes>
      {/* Rotas públicas */}
      <Route path="/login" element={<Login />} />
      <Route path="/login-staff" element={<LoginStaff />} />
      <Route path="/registo" element={<Registo />} />

      {/* Rotas do Cliente (protegidas) */}
      <Route
        path="/cliente"
        element={
          <PrivateRoute allowedProfiles={["cliente"]} loginPath="/login">
            <ClienteDashboard />
          </PrivateRoute>
        }
      />
      <Route
        path="/cliente/pedidos/novo"
        element={
          <PrivateRoute allowedProfiles={["cliente"]} loginPath="/login">
            <CriarPedido />
          </PrivateRoute>
        }
      />
      <Route
        path="/cliente/pedidos"
        element={
          <PrivateRoute allowedProfiles={["cliente"]} loginPath="/login">
            <ConsultarPedidos />
          </PrivateRoute>
        }
      />

      {/* Rotas do Funcionário (protegidas) */}
      <Route
        path="/funcionario"
        element={
          <PrivateRoute
            allowedProfiles={["funcionario"]}
            loginPath="/login-staff"
          >
            <FuncionarioDashboard />
          </PrivateRoute>
        }
      />
      <Route
        path="/funcionario/servicos"
        element={
          <PrivateRoute
            allowedProfiles={["funcionario"]}
            loginPath="/login-staff"
          >
            <FuncionarioProximosServicos />
          </PrivateRoute>
        }
      />
      <Route
        path="/funcionario/servico/dia"
        element={
          <PrivateRoute
            allowedProfiles={["funcionario"]}
            loginPath="/login-staff"
          >
            <FuncionarioServicoDia />
          </PrivateRoute>
        }
      />

      {/* Rotas do Administrador (protegidas) */}
      <Route
        path="/administrador"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminDashboard />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/pedidos"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminPedidos />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/pedidos/pendentes"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminPedidosPendentes />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/pedidos/aguardam-aprovacao"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminPedidosAguardamAprovacao />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/pedidos/rejeitados"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminPedidosRejeitados />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/servicos"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminServicos />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/servicos/agendar"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminAgendarServico />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/servicos/agendados"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminServicosAgendados />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/servicos/execucao"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminServicosExecucao />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/catalogos"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminCatalogos />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/catalogos/servicos"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminCatalogosServicos />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/catalogos/equipamentos"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminCatalogosEquipamentos />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/catalogos/consumiveis"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminCatalogosConsumiveis />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/catalogos/consumiveis/rececionar"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <ConsumiveisRececionar />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/catalogos/consumiveis/acertar"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <ConsumiveisAcertar />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/catalogos/consumiveis/movimentos"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <ConsumiveisMovimentos />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/catalogos/consumiveis/gerir"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <ConsumiveisGerir />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/catalogos/avaliacoes"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminCatalogosAvaliacoes />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/funcionarios"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminFuncionarios />
          </PrivateRoute>
        }
      />
      <Route
        path="/administrador/relatorios"
        element={
          <PrivateRoute
            allowedProfiles={["administrador"]}
            loginPath="/login-staff"
          >
            <AdminRelatorios />
          </PrivateRoute>
        }
      />

      {/* Rota padrão – redireciona conforme autenticação e perfil */}
      <Route
        path="*"
        element={
          user ? (
            <Navigate to={`/${user.perfil}`} replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
    </Routes>
  );
}

export default App;
