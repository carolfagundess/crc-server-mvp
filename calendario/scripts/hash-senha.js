// Gera o hash para ADMIN_PASS_HASH no .env.  Uso: node scripts/hash-senha.js "<senha>"
const p = process.argv[2];
if (!p || p.length < 12) { console.error('Informe uma senha com pelo menos 12 caracteres.'); process.exit(1); }
console.log(require('../src/services/auth/localProvider').hash(p));
