const jwt = require('jsonwebtoken');

// 1) Verifica que exista el token y que sea válido (firma + expiración)
function verificarToken(req, res, next) {
  const header = req.headers.authorization;

  // Sin token -> 401 (usamos 401 de forma consistente para "no autenticado")
  if (!header) {
    return res.status(401).json({ error: 'Acceso denegado: no se envió token. Usa Authorization: Bearer <token>' });
  }

  const [tipo, token] = header.split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Formato inválido. Usa: Authorization: Bearer <token>' });
  }

  try {
    // jwt.verify recalcula la firma con SECRET_KEY y revisa "exp"
    const payload = jwt.verify(token, process.env.SECRET_KEY);
    req.usuario = payload; // queda disponible para las siguientes funciones
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expirado. Inicia sesión de nuevo.', expiroEn: err.expiredAt });
    }
    // JsonWebTokenError: firma inválida, token alterado, mal formado, etc.
    return res.status(401).json({ error: 'Token inválido o alterado', detalle: err.message });
  }
}

// 2) Verifica que el rol que viene DENTRO del token tenga permiso
function permitirRoles(...rolesPermitidos) {
  return (req, res, next) => {
    const rol = req.usuario && req.usuario.rol;
    if (!rolesPermitidos.includes(rol)) {
      return res.status(403).json({
        error: 'Prohibido: no tienes permiso para esta acción',
        tuRol: rol,
        rolesRequeridos: rolesPermitidos
      });
    }
    return next();
  };
}

module.exports = { verificarToken, permitirRoles };
