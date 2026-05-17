import { Routes, Route, Navigate } from 'react-router-dom';
import { useContext } from 'react';
import AuthContext from './contexts/AuthContext';
import PrivateRoute from './components/PrivateRoute';

// Páginas públicas
import Login from './pages/Login';

// Páginas protegidas do cliente
import ClienteDashboard from './pages/cliente/ClienteDashboard';

// (Outras páginas serão importadas mais tarde)
// import Registo from './pages/Registo';
// import FuncionarioDashboard from './pages/funcionario/FuncionarioDashboard';
// import AdminDashboard from './pages/admin/AdminDashboard';

function App() {
  const { user } = useContext(AuthContext);

  return (
    <Routes>
      {/* Rotas públicas */}
      <Route path="/login" element={<Login />} />
      {/* <Route path="/registo" element={<Registo />} /> */}

      {/* Rotas do Cliente (protegidas) */}
      <Route
        path="/cliente"
        element={
          <PrivateRoute allowedProfiles={['cliente']} loginPath="/login">
            <ClienteDashboard />
          </PrivateRoute>
        }
      />

      {/* (Rotas de funcionário e admin serão adicionadas depois) */}
      {/* <Route path="/funcionario" element={...} /> */}
      {/* <Route path="/admin" element={...} /> */}

      {/* Rota padrão – redireciona conforme autenticação e perfil */}
      <Route
        path="*"
        element={
          user ? <Navigate to={`/${user.perfil}`} replace /> : <Navigate to="/login" replace />
        }
      />
    </Routes>
  );
}

export default App;