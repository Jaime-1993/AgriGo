import { Navigate } from "react-router-dom";
import { useContext } from "react";
import AuthContext from "../contexts/AuthContext";

// Protege rotas: exige autenticação e perfil permitido (usado nas rotas privadas do router)
const PrivateRoute = ({ children, allowedProfiles, loginPath = "/login" }) => {
  const { user } = useContext(AuthContext);

  if (!user) {
    return <Navigate to={loginPath} replace />;
  }

  if (!allowedProfiles.includes(user.perfil)) {
    return <Navigate to={`/${user.perfil}`} replace />;
  }

  return children;
};

export default PrivateRoute;
