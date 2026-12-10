const router = require('express').Router();
const { artefactos, heroes, siguienteId } = require('../data/db');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { RIESGOS, esTextoValido, esPoderValido, idValido } = require('./validar');

router.get('/', verificarToken, (req, res) => res.json(artefactos));

router.get('/:id', verificarToken, (req, res) => {
  const id = idValido(req, res); if (id === null) return;
  const art = artefactos.find(a => a.id === id);
  if (!art) return res.status(404).json({ error: `Artefacto ${id} no encontrado` });
  res.json(art);
});

// Solo director registra artefactos nuevos
router.post('/', verificarToken, permitirRoles('director'), (req, res) => {
  const { nombre, riesgo, poder, icono = '💠' } = req.body || {};
  const errores = [];
  if (!esTextoValido(nombre)) errores.push('nombre es obligatorio (mínimo 2 caracteres)');
  if (!RIESGOS.includes(riesgo)) errores.push(`riesgo debe ser uno de: ${RIESGOS.join(', ')}`);
  if (!esPoderValido(poder)) errores.push('poder debe ser un entero entre 1 y 100');
  if (errores.length) return res.status(400).json({ error: 'Datos inválidos', errores });

  const nuevo = { id: siguienteId(artefactos), nombre: nombre.trim(), riesgo, poder, icono, custodioId: null };
  artefactos.push(nuevo);
  res.status(201).json({ mensaje: 'Artefacto registrado', artefacto: nuevo });
});

// Entregar un artefacto a un héroe
router.patch('/:id/asignar', verificarToken, permitirRoles('comandante', 'director'), (req, res) => {
  const id = idValido(req, res); if (id === null) return;
  const art = artefactos.find(a => a.id === id);
  if (!art) return res.status(404).json({ error: `Artefacto ${id} no encontrado` });

  const { heroeId } = req.body || {};
  if (!Number.isInteger(heroeId)) return res.status(400).json({ error: 'Envía { "heroeId": número }' });
  const heroe = heroes.find(h => h.id === heroeId);
  if (!heroe) return res.status(404).json({ error: `Héroe ${heroeId} no encontrado` });

  art.custodioId = heroeId;
  res.json({ mensaje: `${art.nombre} asignado a ${heroe.nombre}`, artefacto: art });
});

module.exports = router;
