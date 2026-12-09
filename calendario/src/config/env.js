// Configuração lida do ambiente (definida no compose.yml / .env).
const path = require('path');
module.exports = {
  port: Number(process.env.PORT || 3000),
  dataDir: process.env.DATA_DIR || path.join(__dirname, '..', '..', 'data'),
  viewsDir: path.join(__dirname, '..', '..', 'views'),
  publicDir: path.join(__dirname, '..', '..', 'public'),
};
