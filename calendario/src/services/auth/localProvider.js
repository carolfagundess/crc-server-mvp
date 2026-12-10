// Provedor LOCAL: usuários definidos no .env (temporário, até o login Microsoft).
// Senha guardada como hash scrypt: ADMIN_PASS_HASH=scrypt$<salt>$<hash>.
// Para gerar: node calendario/scripts/hash-senha.js "<senha>"
const crypto = require('crypto');
const { localUsers } = require('../../config/env');

const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const safeEq = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

function checkHash(pass, stored) {
  const [alg, salt, hash] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const got = crypto.scryptSync(String(pass), Buffer.from(salt, 'hex'), 64);
  const want = Buffer.from(hash, 'hex');
  return want.length === got.length && crypto.timingSafeEqual(got, want);
}

exports.name = 'local';
exports.hash = pass => { const salt = crypto.randomBytes(16); return 'scrypt$' + salt.toString('hex') + '$' + crypto.scryptSync(String(pass), salt, 64).toString('hex'); };
// Devolve { sub, name, role } ou null.
exports.authenticate = (user, pass) => {
  const u = localUsers.find(x => safeEq(x.user, user));
  if (!u) return null;
  const ok = u.passHash ? checkHash(pass, u.passHash) : u.pass ? safeEq(pass, u.pass) : false;
  return ok ? { sub: u.user, name: u.user, role: 'admin' } : null;
};
