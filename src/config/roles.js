// Asigna rol según el usuario autenticado con el proveedor externo.
// director   -> todo (crear/editar héroes y artefactos, misiones, asignar)
// comandante -> crear misiones y asignar héroes/artefactos
// agente     -> solo consultar
const lista = (v) => (v || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

function asignarRol(identificador) {
  const id = String(identificador || '').toLowerCase();
  if (lista(process.env.DIRECTORES).includes(id)) return 'director';
  if (lista(process.env.COMANDANTES).includes(id)) return 'comandante';
  return 'agente';
}

module.exports = { asignarRol };
