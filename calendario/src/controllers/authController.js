const auth = require('../services/authService');
const { json, readBody, clientIp } = require('../utils/http');

exports.login = async (req, res) => {
  const ip = clientIp(req);
  if (auth.isBlocked(ip)) return json(res, 429, { error: 'Muitas tentativas, aguarde alguns minutos' });
  const { user = '', pass = '' } = await readBody(req);
  const token = auth.login(ip, user, pass);
  return token ? json(res, 200, { user, token }) : json(res, 401, { error: 'Usuário ou senha inválidos' });
};
exports.me = (req, res) => json(res, 200, { user: req.user.sub, role: req.user.role || 'admin', exp: req.user.exp });
exports.provider = (req, res) => json(res, 200, { provider: auth.provider });
// Microsoft Entra ID: rotas reservadas; respondem 501 até AUTH_PROVIDER=entra e IDs configurados.
const entra = require('../services/auth/entraProvider');
exports.microsoftStart = (req, res) => { try { res.writeHead(302, { Location: entra.startUrl() }); res.end(); } catch (e) { json(res, e.status || 500, { error: e.message }); } };
exports.microsoftCallback = async (req, res) => { try { await entra.handleCallback(req, res); } catch (e) { json(res, e.status || 500, { error: e.message }); } };
