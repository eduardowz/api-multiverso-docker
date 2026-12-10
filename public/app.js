const CLAVE = 'jwt_multiverso';
const $ = (s) => document.querySelector(s);
const estado = { usuario: null, heroes: [], misiones: [], artefactos: [], seleccion: new Set(), tab: 'heroes' };

const getToken = () => localStorage.getItem(CLAVE);

/* 1) Captura automática del token que el backend envía en la URL tras el login */
function capturarDeURL() {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('token')) localStorage.setItem(CLAVE, hash.get('token'));
  const error = hash.get('error');
  if (location.hash) history.replaceState(null, '', location.pathname);
  return error;
}

/* 2) Todas las peticiones protegidas adjuntan Authorization: Bearer <token> */
async function api(ruta, { method = 'GET', body, token = getToken(), manejar401 = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(ruta, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && manejar401) {
    cerrarSesion(data.error || 'Tu sesión no es válida. Inicia sesión de nuevo.');
    throw new Error('401');
  }
  return { status: r.status, data };
}

function decodificar(t) {
  try {
    const b64 = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(b64))));
  } catch { return null; }
}
const aBase64Url = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function aviso(msg, tipo = 'ok') {
  const t = $('#toast');
  t.textContent = msg; t.className = `toast ${tipo}`;
  clearTimeout(aviso.timer);
  aviso.timer = setTimeout(() => t.classList.add('oculto'), 3500);
}

/* ---------- Login / sesión ---------- */
async function mostrarLogin(mensaje) {
  $('#vista-app').classList.add('oculto');
  $('#vista-login').classList.remove('oculto');
  const avisoEl = $('#login-aviso');
  avisoEl.textContent = mensaje || '';
  avisoEl.classList.toggle('oculto', !mensaje);
  const cont = $('#botones-proveedor');
  try {
    const prov = await (await fetch('/auth/proveedores')).json();
    cont.innerHTML = '';
    if (prov.github) cont.innerHTML += '<a href="/auth/github">Continuar con GitHub</a>';
    if (prov.google) cont.innerHTML += '<a href="/auth/google">Continuar con Google</a>';
    if (!cont.innerHTML) cont.innerHTML = '<p class="aviso">No hay proveedores configurados. Revisa CLIENT_ID y CLIENT_SECRET en .env.</p>';
  } catch { cont.innerHTML = '<p class="aviso">No se pudo contactar con el servidor.</p>'; }
}

function cerrarSesion(mensaje) {
  localStorage.removeItem(CLAVE);
  estado.seleccion.clear();
  mostrarLogin(mensaje);
}

async function iniciar() {
  const error = capturarDeURL();
  if (error) return cerrarSesion(error);
  if (!getToken()) return mostrarLogin();
  try {
    const { data } = await api('/api/perfil');
    estado.usuario = data.usuario;
    $('#vista-login').classList.add('oculto');
    $('#vista-app').classList.remove('oculto');
    $('#u-nombre').textContent = data.usuario.nombre;
    $('#u-rol').textContent = `${data.usuario.rol} vía ${data.usuario.proveedor}`;
    $('#u-avatar').src = data.usuario.avatar || '';
    await cargarDatos();
    actualizarDiag();
  } catch { /* el 401 ya se manejó en api() */ }
}

async function cargarDatos() {
  const [h, m, a] = await Promise.all([api('/api/heroes'), api('/api/misiones'), api('/api/artefactos')]);
  estado.heroes = h.data; estado.misiones = m.data; estado.artefactos = a.data;
  render();
}

/* ---------- Tarjetas ---------- */
const nombreHeroe = (id) => (estado.heroes.find(h => h.id === id) || {}).nombre || '—';

function render() {
  const g = $('#grid');
  if (estado.tab === 'heroes') {
    g.innerHTML = estado.heroes.map(h => `
      <article class="tarjeta ${estado.seleccion.has(h.id) ? 'sel' : ''}">
        <div class="icono">${h.icono}</div>
        <h4>${h.nombre}</h4>
        <p class="meta">${h.alias} · ${h.universo}</p>
        <p class="meta">Poder ${h.poder}</p>
        <div class="medidor"><span style="width:${h.poder}%"></span></div>
        <p class="meta">${h.disponible ? 'Disponible' : 'En misión'}</p>
        <button class="btn ${estado.seleccion.has(h.id) ? 'sec' : ''}" data-heroe="${h.id}">
          ${estado.seleccion.has(h.id) ? 'Quitar' : 'Seleccionar'}</button>
      </article>`).join('');
  } else if (estado.tab === 'misiones') {
    g.innerHTML = estado.misiones.map(m => `
      <article class="tarjeta">
        <div class="icono">🎯</div>
        <h4>${m.nombre}</h4>
        <p class="meta">${m.universo} · ${m.estado}</p>
        <span class="riesgo ${m.riesgo}">Riesgo ${m.riesgo}</span>
        <p class="meta">Equipo: ${m.heroesAsignados.map(nombreHeroe).join(', ') || 'sin asignar'}</p>
        <button class="btn sec" data-destino="${m.id}">Usar como destino</button>
      </article>`).join('');
  } else {
    g.innerHTML = estado.artefactos.map(a => `
      <article class="tarjeta">
        <div class="icono">${a.icono}</div>
        <h4>${a.nombre}</h4>
        <span class="riesgo ${a.riesgo}">Riesgo ${a.riesgo}</span>
        <p class="meta">Poder ${a.poder} · Custodio: ${a.custodioId ? nombreHeroe(a.custodioId) : 'ninguno'}</p>
        <button class="btn" data-artefacto="${a.id}">Entregar al héroe seleccionado</button>
      </article>`).join('');
  }
  renderPanel();
}

function renderPanel() {
  const sel = [...estado.seleccion].map(id => estado.heroes.find(h => h.id === id)).filter(Boolean);
  $('#contador').textContent = sel.length;
  $('#poder-total').textContent = sel.reduce((s, h) => s + h.poder, 0);
  $('#lista-sel').innerHTML = sel.length
    ? sel.map(h => `<li><span>${h.icono} ${h.nombre}</span><span>${h.poder}</span></li>`).join('')
    : '<li class="vacio">Selecciona héroes en sus tarjetas</li>';
  const actual = $('#sel-mision').value;
  $('#sel-mision').innerHTML = estado.misiones.map(m => `<option value="${m.id}">${m.nombre}</option>`).join('');
  if (actual) $('#sel-mision').value = actual;
}

/* ---------- Acciones protegidas ---------- */
async function confirmarDespliegue() {
  if (!estado.seleccion.size) return aviso('Selecciona al menos un héroe', 'error');
  const id = $('#sel-mision').value;
  try {
    const { status, data } = await api(`/api/misiones/${id}/asignar`, { method: 'PATCH', body: { heroes: [...estado.seleccion] } });
    if (status === 200) {
      aviso(`${status} · Despliegue confirmado. Poder total ${data.poderTotal}`);
      estado.seleccion.clear();
      await cargarDatos();
    } else {
      aviso(`${status} · ${data.error}${data.tuRol ? ` (tu rol: ${data.tuRol})` : ''}`, 'error');
    }
  } catch { /* 401 manejado */ }
}

async function entregarArtefacto(id) {
  const heroeId = [...estado.seleccion][0];
  if (!heroeId) return aviso('Primero selecciona un héroe en la pestaña Héroes', 'error');
  try {
    const { status, data } = await api(`/api/artefactos/${id}/asignar`, { method: 'PATCH', body: { heroeId } });
    aviso(`${status} · ${data.mensaje || data.error}`, status === 200 ? 'ok' : 'error');
    if (status === 200) await cargarDatos();
  } catch { /* 401 manejado */ }
}

/* ---------- Modo diagnóstico ---------- */
function actualizarDiag() {
  const p = decodificar(getToken() || '');
  $('#diag-payload').textContent = p ? JSON.stringify(p, null, 2) : 'Sin token';
  if (p && p.exp) {
    const s = p.exp - Math.floor(Date.now() / 1000);
    $('#diag-exp').textContent = s > 0 ? `${Math.floor(s / 60)} min ${s % 60} s` : 'expirado';
  }
}

async function probar(tipo) {
  const out = $('#diag-resultado');
  let token = getToken();
  let titulo = '';
  if (tipo === 'sin') { token = null; titulo = 'Petición sin cabecera Authorization'; }
  if (tipo === 'alterado') {
    const partes = token.split('.');
    const payload = decodificar(token);
    payload.rol = 'director';                 // intento de escalar privilegios
    partes[1] = aBase64Url(payload);          // pero la firma sigue siendo la original
    token = partes.join('.');
    titulo = 'Payload modificado (rol: director) sin re-firmar';
  }
  if (tipo === 'expirado') {
    const r = await api('/auth/diag/token-expirado', { manejar401: false });
    if (r.status !== 200) { out.textContent = `HTTP ${r.status}\n${JSON.stringify(r.data, null, 2)}`; return; }
    token = r.data.token;
    titulo = 'Token con firma válida pero exp en el pasado';
  }
  if (tipo === 'valido') titulo = 'Token actual sin cambios';

  const { status, data } = await api('/api/perfil', { token, manejar401: false });
  out.textContent = `${titulo}\nGET /api/perfil → HTTP ${status}\n\n${JSON.stringify(data, null, 2)}`;
}

/* ---------- Eventos ---------- */
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tab) {
    estado.tab = b.dataset.tab;
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('activo', x === b));
    render();
  }
  if (b.dataset.heroe) {
    const id = Number(b.dataset.heroe);
    estado.seleccion.has(id) ? estado.seleccion.delete(id) : estado.seleccion.add(id);
    render();
  }
  if (b.dataset.destino) { $('#sel-mision').value = b.dataset.destino; aviso('Misión destino seleccionada'); }
  if (b.dataset.artefacto) entregarArtefacto(Number(b.dataset.artefacto));
  if (b.dataset.prueba) probar(b.dataset.prueba);
});
$('#btn-confirmar').onclick = confirmarDespliegue;
$('#btn-salir').onclick = () => cerrarSesion();
$('#btn-diag').onclick = () => { $('#diag').classList.toggle('oculto'); actualizarDiag(); };
setInterval(actualizarDiag, 1000);

iniciar();
