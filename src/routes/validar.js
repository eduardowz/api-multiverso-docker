const RIESGOS = ['bajo', 'medio', 'alto', 'extremo'];

const esTextoValido = (v) => typeof v === 'string' && v.trim().length >= 2;
const esPoderValido = (v) => Number.isInteger(v) && v >= 1 && v <= 100;

function idValido(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'El id debe ser un número entero positivo' });
    return null;
  }
  return id;
}

module.exports = { RIESGOS, esTextoValido, esPoderValido, idValido };
