// Service: assina e verifica JWT HS256 sem dependências externas.
const crypto = require('crypto');
const { jwtSecret, jwtTtlSeconds } = require('../config/env');
const b64 = b => Buffer.from(b).toString('base64url');
const mac = data => crypto.createHmac('sha256', jwtSecret).update(data).digest('base64url');

exports.sign = (sub, role) => {
  if (!role) throw new Error('perfil obrigatório ao assinar o token'); // nunca assume admin
  const h = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64(JSON.stringify({ sub, role, exp: Math.floor(Date.now() / 1000) + jwtTtlSeconds }));
  return `${h}.${p}.${mac(`${h}.${p}`)}`;
};

exports.verify = token => {
  const [h, p, s] = (token || '').split('.');
  if (!s) return null;
  const expected = mac(`${h}.${p}`);
  if (s.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected))) return null;
  try { const data = JSON.parse(Buffer.from(p, 'base64url')); return data.exp > Date.now() / 1000 ? data : null; } catch { return null; }
};
