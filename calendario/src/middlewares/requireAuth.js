// Middleware: exige um JWT válido no cabeçalho Authorization.
const jwt = require('../services/jwtService');
const { json } = require('../utils/http');
module.exports = handler => (req, res, params) => {
  const user = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''));
  if (!user) return json(res, 401, { error: 'login necessário' });
  if ((user.role || 'admin') !== 'admin') return json(res, 403, { error: 'sem permissão' });
  req.user = user;
  return handler(req, res, params);
};
