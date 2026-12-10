// Service: autenticação com provedor plugável (local agora, Microsoft Entra ID depois)
// e limite de tentativas de login por IP.
const { authProvider } = require('../config/env');
const jwt = require('./jwtService');
const providers = { local: require('./auth/localProvider'), entra: require('./auth/entraProvider') };
const provider = providers[authProvider] || providers.local;

const WINDOW = 15 * 60e3, MAX = 10, attempts = new Map();
const recent = ip => (attempts.get(ip) || []).filter(t => Date.now() - t < WINDOW);

exports.provider = provider.name;
exports.isBlocked = ip => recent(ip).length >= MAX;
exports.login = (ip, user, pass) => {
  const who = provider.authenticate(user, pass);
  if (who) { attempts.delete(ip); return jwt.sign(who.sub, who.role); }
  attempts.set(ip, [...recent(ip), Date.now()]);
  return null;
};
