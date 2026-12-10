const router = require('express').Router();
const { misiones, heroes, siguienteId } = require('../data/db');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { RIESGOS, esTextoValido, idValido } = require('./validar');

router.get('/', verificarToken, (req, res) => res.json(misiones));

router.get('/:id', verificarToken, (req, res) => {
  const id = idValido(req, res); if (id === null) return;
  const mision = misiones.find(m => m.id === id);
  if (!mision) return res.status(404).json({ error: `Misión ${id} no encontrada` });
  res.json(mision);
});

// Comandante o director pueden crear misiones
router.post('/', verificarToken, permitirRoles('comandante', 'director'), (req, res) => {
  const { nombre, universo, riesgo } = req.body || {};
  const errores = [];
  if (!esTextoValido(nombre)) errores.push('nombre es obligatorio (mínimo 2 caracteres)');
  if (!esTextoValido(universo)) errores.push('universo es obligatorio (mínimo 2 caracteres)');
  if (!RIESGOS.includes(riesgo)) errores.push(`riesgo debe ser uno de: ${RIESGOS.join(', ')}`);
  if (errores.length) return res.status(400).json({ error: 'Datos inválidos', errores });

  const nueva = { id: siguienteId(misiones), nombre: nombre.trim(), universo: universo.trim(), riesgo, heroesAsignados: [], estado: 'pendiente' };
  misiones.push(nueva);
  res.status(201).json({ mensaje: 'Misión creada', mision: nueva, creadaPor: req.usuario.usuario });
});

// Asignar (desplegar) héroes a una misión
router.patch('/:id/asignar', verificarToken, permitirRoles('comandante', 'director'), (req, res) => {
  const id = idValido(req, res); if (id === null) return;
  const mision = misiones.find(m => m.id === id);
  if (!mision) return res.status(404).json({ error: `Misión ${id} no encontrada` });

  const ids = (req.body || {}).heroes;
  if (!Array.isArray(ids) || ids.length === 0 || !ids.every(Number.isInteger)) {
    return res.status(400).json({ error: 'Envía { "heroes": [ids numéricos] } con al menos un héroe' });
  }
  const inexistentes = ids.filter(hid => !heroes.some(h => h.id === hid));
  if (inexistentes.length) return res.status(404).json({ error: 'Héroes no encontrados', ids: inexistentes });

  ids.forEach(hid => {
    if (!mision.heroesAsignados.includes(hid)) mision.heroesAsignados.push(hid);
    heroes.find(h => h.id === hid).disponible = false;
  });
  mision.estado = 'en curso';
  const poderTotal = mision.heroesAsignados.reduce((s, hid) => s + heroes.find(h => h.id === hid).poder, 0);
  res.json({ mensaje: 'Despliegue confirmado', mision, poderTotal, autorizadoPor: `${req.usuario.usuario} (${req.usuario.rol})` });
});

module.exports = router;
