const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// ---------- Middlewares globais
app.use(cors()); // permite pedidos de outras origens (frontend)
app.use(express.json({ limit: "5mb" })); // transforma JSON do body em objeto JS (limite 5MB para fotos)
app.use(morgan("dev")); // logging de pedidos no console

// Rotas públicas (não requerem autenticação)
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date() });
});

const publicRoutes = require("./src/routes/publicRoutes");
app.use("/api", publicRoutes);

const publicCatalogRoutes = require("./src/routes/publicCatalogRoutes");
app.use("/api/servicos-param", publicCatalogRoutes);

// Rotas de autenticação (registo, login, logout)
const authRoutes = require("./src/routes/authRoutes");
app.use("/api/auth", authRoutes);

// Rotas de pedidos
const pedidoRoutes = require("./src/routes/pedidoRoutes");
app.use("/api/pedidos", pedidoRoutes);

// Rotas de orçamento
const orcamentoRoutes = require("./src/routes/orcamentoRoutes");
app.use("/api/orcamentos", orcamentoRoutes);

// Rotas de serviços
const servicoRoutes = require("./src/routes/servicoRoutes");
app.use("/api/servicos", servicoRoutes);

// Rotas de funcionário
const funcionarioRoutes = require("./src/routes/funcionarioRoutes");
app.use("/api", funcionarioRoutes);

// Rotas para anomalias
const anomaliaRoutes = require("./src/routes/anomaliaRoutes");
app.use("/api/anomalias", anomaliaRoutes);

// Rotas para administração
const adminRoutes = require("./src/routes/adminRoutes");
app.use("/api/admin", adminRoutes);

// Rotas para relatórios
const relatorioRoutes = require("./src/routes/relatorioRoutes");
app.use("/api/admin/relatorios", relatorioRoutes);

//Rotas para avaliações
const avaliacaoRoutes = require("./src/routes/avaliacaoRoutes");
app.use("/api/avaliacoes", avaliacaoRoutes);

// Rotas de estatísticas para administrador
const adminStatsRoutes = require("./src/routes/adminStatsRoutes");
app.use("/api/admin", adminStatsRoutes);

// ---------- Middleware de autenticação (protege rotas privadas)
const authenticateToken = require("./src/middlewares/authMiddleware");

// ---------- Rotas privadas (exigem token válido)
// Exemplo de rota protegida que devolve dados do utilizador autenticado
app.get("/api/protegido", authenticateToken, (req, res) => {
  res.json({
    mensagem: `Olá, ${req.user.nome}! Este é um conteúdo protegido.`,
  });
});

// ---------- Início do servidor
app.listen(PORT, () => {
  console.log(`✅ Servidor backend a correr na porta ${PORT}`);
});
