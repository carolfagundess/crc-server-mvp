const auth = require('../services/authService');
const { json, readBody, clientIp } = require('../utils/http');

exports.login = async (req, res) => {
  const ip = clientIp(req);
  if (auth.isBlocked(ip)) return json(res, 429, { error: 'Muitas tentativas, aguarde alguns minutos' });
  const { user = '', pass = '' } = await readBody(req);
  const token = auth.login(ip, user, pass);
  return token ? json(res, 200, { user, token }) : json(res, 401, { error: 'Usuário ou senha inválidos' });
};
exports.me = (req, res) => json(res, 200, { user: req.user.sub, exp: req.user.exp });
