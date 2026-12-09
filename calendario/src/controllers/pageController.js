// Controller das páginas (views) e arquivos estáticos (public/).
const fs = require('fs'), path = require('path');
const { viewsDir, publicDir } = require('../config/env');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

function sendFile(res, file) {
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).on('error', () => res.end()).pipe(res);
}
const notFound = res => { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('não encontrado'); };

exports.view = name => (req, res) => sendFile(res, path.join(viewsDir, name + '.html'));
exports.static = (req, res) => {
  const file = path.join(publicDir, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!file.startsWith(publicDir + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return notFound(res);
  return sendFile(res, file);
};
exports.notFound = (req, res) => notFound(res);
