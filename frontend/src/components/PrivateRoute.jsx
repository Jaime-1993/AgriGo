import { Navigate } from 'react-router-dom';
import { useContext } from 'react';
import AuthContext from '../contexts/AuthContext';

// Componente para proteger rotas que exigem login e perfil específico
const PrivateRoute = ({ children, allowedProfiles, loginPath = '/login' }) => {
  // Obtém o utilizador autenticado do contexto
  const { user } = useContext(AuthContext);

  // Se não está autenticado, redireciona para o ecrã de login adequado
  if (!user) {
    return <Navigate to={loginPath} replace />;
  }

  // Se está autenticado mas o perfil não é permitido nesta rota
  // redireciona para o dashboard do seu próprio perfil (ex: /cliente, /funcionario, /admin)
  if (!allowedProfiles.includes(user.perfil)) {
    return <Navigate to={`/${user.perfil}`} replace />;
  }

  return children;
};

export default PrivateRoute;