const router = require('express').Router();
const { heroes, siguienteId } = require('../data/db');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { esTextoValido, esPoderValido, idValido } = require('./validar');

function validarHeroe(body, parcial = false) {
  const errores = [];
  const { nombre, alias, universo, poder } = body;
  if ((!parcial || nombre !== undefined) && !esTextoValido(nombre)) errores.push('nombre es obligatorio (mínimo 2 caracteres)');
  if ((!parcial || universo !== undefined) && !esTextoValido(universo)) errores.push('universo es obligatorio (mínimo 2 caracteres)');
  if ((!parcial || poder !== undefined) && !esPoderValido(poder)) errores.push('poder debe ser un entero entre 1 y 100');
  if (alias !== undefined && typeof alias !== 'string') errores.push('alias debe ser texto');
  return errores;
}

// Cualquier usuario autenticado puede consultar
router.get('/', verificarToken, (req, res) => res.json(heroes));

router.get('/:id', verificarToken, (req, res) => {
  const id = idValido(req, res); if (id === null) return;
  const heroe = heroes.find(h => h.id === id);
  if (!heroe) return res.status(404).json({ error: `Héroe ${id} no encontrado` });
  res.json(heroe);
});

// Solo director puede crear o editar héroes
router.post('/', verificarToken, permitirRoles('director'), (req, res) => {
  const errores = validarHeroe(req.body || {});
  if (errores.length) return res.status(400).json({ error: 'Datos inválidos', errores });
  const { nombre, alias = '', universo, poder, icono = '🦸' } = req.body;
  const nuevo = { id: siguienteId(heroes), nombre: nombre.trim(), alias, universo: universo.trim(), poder, icono, disponible: true };
  heroes.push(nuevo);
  res.status(201).json({ mensaje: 'Héroe creado', heroe: nuevo, creadoPor: req.usuario.usuario });
});

router.put('/:id', verificarToken, permitirRoles('director'), (req, res) => {
  const id = idValido(req, res); if (id === null) return;
  const heroe = heroes.find(h => h.id === id);
  if (!heroe) return res.status(404).json({ error: `Héroe ${id} no encontrado` });
  const errores = validarHeroe(req.body || {}, true);
  if (errores.length) return res.status(400).json({ error: 'Datos inválidos', errores });
  ['nombre', 'alias', 'universo', 'poder', 'icono', 'disponible'].forEach(k => {
    if (req.body[k] !== undefined) heroe[k] = req.body[k];
  });
  res.json({ mensaje: 'Héroe actualizado', heroe });
});

module.exports = router;
