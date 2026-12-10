const router = require('express').Router();
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { asignarRol } = require('../config/roles');
const { verificarToken } = require('../middlewares/auth');

// "state" protege contra CSRF y además recuerda si el cliente quiere JSON o redirección
const estados = new Map();
function nuevoEstado(modo) {
  const state = crypto.randomBytes(16).toString('hex');
  estados.set(state, modo === 'json' ? 'json' : 'web');
  setTimeout(() => estados.delete(state), 10 * 60 * 1000);
  return state;
}
function consumirEstado(state) {
  const modo = estados.get(state);
  estados.delete(state);
  return modo;
}

// PUNTO CLAVE: aquí se conecta la identidad del tercero con nuestro JWT
function firmarJWT(perfil) {
  const rol = asignarRol(perfil.identificador);
  const payload = {
    sub: perfil.id,
    nombre: perfil.nombre,
    usuario: perfil.identificador,
    proveedor: perfil.proveedor,
    avatar: perfil.avatar,
    rol
  };
  return jwt.sign(payload, process.env.SECRET_KEY, { expiresIn: process.env.JWT_EXPIRES_IN || '1h' });
}

function entregarToken(res, token, modo) {
  if (modo === 'json') {
    return res.json({ mensaje: 'Inicio de sesión exitoso', token, usuario: jwt.decode(token) });
  }
  return res.redirect(`/#token=${encodeURIComponent(token)}`);
}

function fallo(res, modo, status, mensaje, detalle) {
  if (modo === 'web') return res.redirect(`/#error=${encodeURIComponent(mensaje)}`);
  return res.status(status).json({ error: mensaje, detalle });
}

const githubActivo = () => Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
const googleActivo = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

router.get('/proveedores', (req, res) => {
  res.json({ github: githubActivo(), google: googleActivo() });
});

/* ---------------- GitHub ---------------- */
router.get('/github', (req, res) => {
  if (!githubActivo()) return res.status(500).json({ error: 'GitHub OAuth no está configurado en .env' });
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID,
    redirect_uri: process.env.GITHUB_CALLBACK_URL,
    scope: 'read:user user:email',
    state: nuevoEstado(req.query.modo)
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params}`);
});

router.get('/github/callback', async (req, res) => {
  const { code, state } = req.query;
  const modo = consumirEstado(state);
  if (!code || !modo) return fallo(res, 'json', 400, 'Callback inválido: falta code o state');

  try {
    // Paso 1: cambiar el "code" por un access_token de GitHub
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: process.env.GITHUB_CALLBACK_URL
      })
    });
    const datos = await r.json();
    if (!datos.access_token) return fallo(res, modo, 401, 'GitHub rechazó el inicio de sesión', datos.error_description);

    // Paso 2: pedir el perfil del usuario con ese access_token
    const u = await (await fetch('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${datos.access_token}`, 'User-Agent': 'api-multiverso' }
    })).json();

    // Paso 3: con la identidad confirmada, asignamos rol y firmamos NUESTRO JWT
    const token = firmarJWT({
      id: `github:${u.id}`,
      nombre: u.name || u.login,
      identificador: u.login,
      proveedor: 'github',
      avatar: u.avatar_url
    });
    return entregarToken(res, token, modo);
  } catch (err) {
    return fallo(res, modo, 502, 'No se pudo comunicar con GitHub', err.message);
  }
});

/* ---------------- Google ---------------- */
router.get('/google', (req, res) => {
  if (!googleActivo()) return res.status(500).json({ error: 'Google OAuth no está configurado en .env' });
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: process.env.GOOGLE_CALLBACK_URL,
    response_type: 'code',
    scope: 'openid email profile',
    state: nuevoEstado(req.query.modo)
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

router.get('/google/callback', async (req, res) => {
  const { code, state } = req.query;
  const modo = consumirEstado(state);
  if (!code || !modo) return fallo(res, 'json', 400, 'Callback inválido: falta code o state');

  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        code,
        grant_type: 'authorization_code',
        redirect_uri: process.env.GOOGLE_CALLBACK_URL
      })
    });
    const datos = await r.json();
    if (!datos.access_token) return fallo(res, modo, 401, 'Google rechazó el inicio de sesión', datos.error_description);

    const u = await (await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${datos.access_token}` }
    })).json();

    const token = firmarJWT({
      id: `google:${u.sub}`,
      nombre: u.name || u.email,
      identificador: u.email,
      proveedor: 'google',
      avatar: u.picture
    });
    return entregarToken(res, token, modo);
  } catch (err) {
    return fallo(res, modo, 502, 'No se pudo comunicar con Google', err.message);
  }
});

/* ------- Diagnóstico: genera una copia YA EXPIRADA del token actual ------- */
router.get('/diag/token-expirado', verificarToken, (req, res) => {
  if (process.env.DIAGNOSTICO !== 'true') return res.status(404).json({ error: 'Modo diagnóstico desactivado' });
  const { iat, exp, ...datos } = req.usuario;
  const ahora = Math.floor(Date.now() / 1000);
  const token = jwt.sign({ ...datos, iat: ahora - 120, exp: ahora - 60 }, process.env.SECRET_KEY);
  res.json({ mensaje: 'Token firmado correctamente pero expirado hace 60 s', token });
});

module.exports = router;
