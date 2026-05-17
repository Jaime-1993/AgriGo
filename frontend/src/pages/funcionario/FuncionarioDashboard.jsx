import { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthContext from '../../contexts/AuthContext';

function FuncionarioDashboard() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login-staff');
  };

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">Bem-vindo, {user?.nome || 'Funcionário'}!</h1>
      <p>Dashboard do funcionário (em construção).</p>
      <button onClick={handleLogout} className="mt-4 bg-red-600 text-white px-4 py-2 rounded">Logout</button>
    </div>
  );
}
export default FuncionarioDashboard;