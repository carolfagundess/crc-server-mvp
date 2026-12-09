// Configuração lida do ambiente (definida no compose.yml / .env).
const path = require('path');
module.exports = {
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET || 'dev',
  jwtTtlSeconds: 3600,
  adminUser: process.env.ADMIN_USER || 'carol',
  adminPass: process.env.ADMIN_PASS || 'senha-local-123',
  dataDir: process.env.DATA_DIR || path.join(__dirname, '..', '..', 'data'),
  viewsDir: path.join(__dirname, '..', '..', 'views'),
  publicDir: path.join(__dirname, '..', '..', 'public'),
};
