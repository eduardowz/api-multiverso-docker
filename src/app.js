require('dotenv').config();
const express = require('express');
const path = require('path');
const { verificarToken } = require('./middlewares/auth');

if (!process.env.SECRET_KEY) {
  console.error('❌ Falta SECRET_KEY en el archivo .env');
  process.exit(1);
}

const app = express();

// Registro de cada petición (visible con "docker logs").
// No se registra la query ni las cabeceras para no exponer tokens ni códigos OAuth.
app.use((req, res, next) => {
  const inicio = Date.now();
  const ruta = req.originalUrl.split('?')[0];
  res.on('finish', () => {
    console.log(`${new Date().toISOString()} ${req.method} ${ruta} ${res.statusCode} ${Date.now() - inicio}ms`);
  });
  next();
});

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// v1.1: estado del servicio (público)
app.get('/api/health', (req, res) => res.json({ status: 'ok', version: '1.1' }));

app.use('/auth', require('./routes/auth.routes'));

// Perfil del usuario dueño del token (lo usa la interfaz al cargar)
app.get('/api/perfil', verificarToken, (req, res) => res.json({ usuario: req.usuario }));

app.use('/api/heroes', require('./routes/heroes.routes'));
app.use('/api/misiones', require('./routes/misiones.routes'));
app.use('/api/artefactos', require('./routes/artefactos.routes'));

app.use('/api', (req, res) => res.status(404).json({ error: `Ruta ${req.method} ${req.originalUrl} no existe` }));

// JSON mal formado -> 400 ; cualquier otro error -> 500
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El cuerpo no es un JSON válido' });
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🌀 API del Multiverso en http://localhost:${PORT}`));