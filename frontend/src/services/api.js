import axios from 'axios';

// Cria uma instância do Axios com a baseURL (usa a variável de ambiente ou fallback)
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5001',
});

// Interceptor: antes de cada pedido, adiciona o token se existir
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api