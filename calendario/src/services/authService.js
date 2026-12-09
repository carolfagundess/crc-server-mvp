// Service: valida credenciais e limita tentativas de login por IP.
const crypto = require('crypto');
const { adminUser, adminPass } = require('../config/env');
const jwt = require('./jwtService');

const safeEq = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
const WINDOW = 15 * 60e3, MAX = 10, attempts = new Map();
const recent = ip => (attempts.get(ip) || []).filter(t => Date.now() - t < WINDOW);

exports.isBlocked = ip => recent(ip).length >= MAX;
exports.login = (ip, user, pass) => {
  if (safeEq(user, adminUser) && safeEq(pass, adminPass)) { attempts.delete(ip); return jwt.sign(user); }
  attempts.set(ip, [...recent(ip), Date.now()]);
  return null;
};
