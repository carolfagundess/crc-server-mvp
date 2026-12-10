// Configuração lida do ambiente (definida no compose.yml / .env).
const path = require('path');
module.exports = {
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET || 'dev',
  jwtTtlSeconds: 3600,
  // Login: 'local' (usuário do .env) agora; 'entra' (Microsoft) quando a TI liberar.
  authProvider: process.env.AUTH_PROVIDER || 'local',
  localUsers: [{
    user: process.env.ADMIN_USER || 'admin',
    passHash: process.env.ADMIN_PASS_HASH || '',
    pass: process.env.ADMIN_PASS_HASH ? '' : (process.env.ADMIN_PASS || ''), // legado, texto puro
  }],
  entra: {
    tenantId: process.env.ENTRA_TENANT_ID || '',
    clientId: process.env.ENTRA_CLIENT_ID || '',
    clientSecret: process.env.ENTRA_CLIENT_SECRET || '',
    adminGroupId: process.env.ENTRA_ADMIN_GROUP_ID || '',
    redirectUri: process.env.ENTRA_REDIRECT_URI || '',
  },
  dataDir: process.env.DATA_DIR || path.join(__dirname, '..', '..', 'data'),
  viewsDir: path.join(__dirname, '..', '..', 'views'),
  publicDir: path.join(__dirname, '..', '..', 'public'),
};
