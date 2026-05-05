require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const routes = require('./routes');
const { startAlertCron } = require('./services/alertService');

const app = express();
const PORT = process.env.PORT || 3001;

// ─── MIDDLEWARES ──────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve uploads estáticos
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// ─── ROUTES ───────────────────────────────────────────────────────────────
app.use('/api', routes);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// 404
app.use((req, res) => res.status(404).json({ error: 'Rota não encontrada' }));

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Arquivo muito grande (máx 5MB)' });
  res.status(500).json({ error: err.message || 'Erro interno' });
});

// ─── START ────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 FleetOS Backend rodando na porta ${PORT}`);
  console.log(`📍 API: http://localhost:${PORT}/api`);
  startAlertCron();
});
