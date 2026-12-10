// Pruebas de integración contra el contenedor.
// Uso: node tests/pruebas.js            (pruebas base)
//      node tests/pruebas.js --salud    (base + endpoint nuevo /api/health)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const env = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
const CLAVE = (env.match(/^SECRET_KEY=(.*)$/m) || [])[1]?.trim();
if (!CLAVE) { console.error('Falta SECRET_KEY en .env'); process.exit(1); }

// Firma JWT de prueba (HS256) sin dependencias externas
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function firmar(rol, { clave = CLAVE, segundos = 300 } = {}) {
  const ahora = Math.floor(Date.now() / 1000);
  const datos = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ usuario: `prueba-${rol}`, rol, iat: ahora - 600, exp: ahora + segundos })}`;
  return `${datos}.${crypto.createHmac('sha256', clave).update(datos).digest('base64url')}`;
}

const agente = firmar('agente');
const comandante = firmar('comandante');
const director = firmar('director');
const [cab, , firma] = agente.split('.');
const alterado = `${cab}.${b64({ usuario: 'intruso', rol: 'director' })}.${firma}`;

async function pedir(metodo, ruta, { token, body, crudo, auth } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (auth) headers.Authorization = auth;
  const r = await fetch(BASE + ruta, { method: metodo, headers, body: crudo ?? (body && JSON.stringify(body)) });
  await r.arrayBuffer();
  return r.status;
}

const mision = { nombre: 'Defender el Nexo', universo: 'Tierra-616', riesgo: 'alto' };
const heroe = { nombre: 'Spider-Punk', universo: 'Tierra-138', poder: 80 };

const casos = [
  ['La interfaz web responde',          200, 'GET',   '/'],
  ['Sin token',                         401, 'GET',   '/api/heroes'],
  ['Formato de cabecera inválido',      401, 'GET',   '/api/heroes', { auth: 'Token abc' }],
  ['Token alterado',                    401, 'GET',   '/api/heroes', { token: alterado }],
  ['Token expirado',                    401, 'GET',   '/api/heroes', { token: firmar('agente', { segundos: -60 }) }],
  ['Token firmado con otra clave',      401, 'GET',   '/api/heroes', { token: firmar('director', { clave: 'otra' }) }],
  ['Perfil con token válido',           200, 'GET',   '/api/perfil', { token: agente }],
  ['Agente consulta héroes',            200, 'GET',   '/api/heroes', { token: agente }],
  ['Agente consulta misiones',          200, 'GET',   '/api/misiones', { token: agente }],
  ['Agente consulta artefactos',        200, 'GET',   '/api/artefactos', { token: agente }],
  ['Agente NO puede crear misión',      403, 'POST',  '/api/misiones', { token: agente, body: mision }],
  ['Comandante NO puede crear héroe',   403, 'POST',  '/api/heroes', { token: comandante, body: heroe }],
  ['Comandante crea misión',            201, 'POST',  '/api/misiones', { token: comandante, body: mision }],
  ['Comandante despliega héroes',       200, 'PATCH', '/api/misiones/1/asignar', { token: comandante, body: { heroes: [1, 3] } }],
  ['Director crea héroe',               201, 'POST',  '/api/heroes', { token: director, body: heroe }],
  ['Datos inválidos',                   400, 'POST',  '/api/misiones', { token: comandante, body: { nombre: '', riesgo: 'x' } }],
  ['JSON mal formado',                  400, 'POST',  '/api/misiones', { token: comandante, crudo: '{mal' }],
  ['Id no numérico',                    400, 'GET',   '/api/heroes/abc', { token: agente }],
  ['Héroe inexistente',                 404, 'GET',   '/api/heroes/999', { token: agente }],
  ['Ruta inexistente',                  404, 'GET',   '/api/nada'],
];
if (process.argv.includes('--salud')) casos.push(['NUEVO: estado del servicio', 200, 'GET', '/api/health']);

(async () => {
  console.log(`Probando ${BASE}\n`);
  let fallos = 0;
  for (const [nombre, esperado, metodo, ruta, opciones] of casos) {
    const obtenido = await pedir(metodo, ruta, opciones);
    const ok = obtenido === esperado;
    if (!ok) fallos++;
    console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre.padEnd(34)} esperado ${esperado} obtenido ${obtenido}`);
  }

  // Carga básica: 200 peticiones, 20 simultáneas
  const tiempos = [];
  let errores = 0;
  for (let lote = 0; lote < 10; lote++) {
    await Promise.all(Array.from({ length: 20 }, async () => {
      const t = performance.now();
      if (await pedir('GET', '/api/heroes', { token: agente }) !== 200) errores++;
      tiempos.push(performance.now() - t);
    }));
  }
  tiempos.sort((a, b) => a - b);
  const promedio = tiempos.reduce((s, t) => s + t, 0) / tiempos.length;
  console.log(`\nCarga: ${tiempos.length} peticiones, ${errores} errores, promedio ${promedio.toFixed(1)} ms, p95 ${tiempos[189].toFixed(1)} ms, máx ${tiempos[199].toFixed(1)} ms`);
  console.log(`Resultado: ${casos.length - fallos}/${casos.length} pruebas correctas`);
  process.exit(fallos || errores ? 1 : 0);
})().catch((e) => { console.error('No se pudo conectar:', e.cause?.code || e.message); process.exit(1); });
