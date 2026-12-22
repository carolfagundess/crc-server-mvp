// Middleware: exige um JWT válido no cabeçalho Authorization.
const jwt = require('../services/jwtService');
const { json } = require('../utils/http');
module.exports = handler => (req, res, params) => {
  const user = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''));
  if (!user) return json(res, 401, { error: 'login necessário' });
  // Só vale com perfil admin explícito: token sem perfil NÃO é tratado como admin.
  if (user.role !== 'admin') return json(res, 403, { error: 'sem permissão' });
  req.user = user;
  return handler(req, res, params);
};
