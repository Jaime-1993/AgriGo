import { useState } from "react";
import AuthContext from "./AuthContext";
import api from "../services/api";

// Provider de autenticação (guarda user e disponibiliza login/logout)
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem("user");
    return storedUser ? JSON.parse(storedUser) : null;
  });

  // Autentica o utilizador na API e guarda token/user no localStorage
  const login = async (email, password, perfil) => {
    const response = await api.post("/api/auth/login", {
      email,
      password,
      perfil,
    });
    const { token, ...userData } = response.data;
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
    return response.data;
  };

  // Remove token/user do localStorage e do estado
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
