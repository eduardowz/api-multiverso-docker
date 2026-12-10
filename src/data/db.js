// Base de datos simulada en memoria (se reinicia al reiniciar el servidor)
const heroes = [
  { id: 1, nombre: 'Spider-Man', alias: 'Peter Parker', universo: 'Tierra-616', poder: 82, icono: '🕷️', disponible: true },
  { id: 2, nombre: 'Spider-Gwen', alias: 'Gwen Stacy', universo: 'Tierra-65', poder: 78, icono: '🎸', disponible: true },
  { id: 3, nombre: 'Miles Morales', alias: 'Spin', universo: 'Tierra-1610', poder: 85, icono: '⚡', disponible: true },
  { id: 4, nombre: 'Doctor Strange', alias: 'Stephen Strange', universo: 'Tierra-616', poder: 95, icono: '🔮', disponible: true },
  { id: 5, nombre: 'Wanda Maximoff', alias: 'Bruja Escarlata', universo: 'Tierra-838', poder: 97, icono: '🌀', disponible: true },
  { id: 6, nombre: 'Loki', alias: 'Variante L1190', universo: 'TVA', poder: 88, icono: '🐍', disponible: true }
];

const misiones = [
  { id: 1, nombre: 'Cerrar la grieta de Nueva York', universo: 'Tierra-616', riesgo: 'alto', heroesAsignados: [], estado: 'pendiente' },
  { id: 2, nombre: 'Recuperar el Libro de Vishanti', universo: 'Tierra-838', riesgo: 'extremo', heroesAsignados: [], estado: 'pendiente' },
  { id: 3, nombre: 'Escoltar variantes a la TVA', universo: 'TVA', riesgo: 'medio', heroesAsignados: [], estado: 'pendiente' }
];

const artefactos = [
  { id: 1, nombre: 'Ojo de Agamotto', riesgo: 'extremo', poder: 99, icono: '👁️', custodioId: null },
  { id: 2, nombre: 'Darkhold', riesgo: 'extremo', poder: 96, icono: '📕', custodioId: null },
  { id: 3, nombre: 'Colider de Alchemax', riesgo: 'alto', poder: 90, icono: '⚛️', custodioId: null },
  { id: 4, nombre: 'Tempad de la TVA', riesgo: 'medio', poder: 70, icono: '⏱️', custodioId: null }
];

const siguienteId = (arr) => (arr.length ? Math.max(...arr.map(x => x.id)) + 1 : 1);

module.exports = { heroes, misiones, artefactos, siguienteId };
