// Ponto de entrada: sobe o servidor HTTP e delega às rotas.
const http = require('http');
const { port } = require('./config/env');
const router = require('./routes');
const { json } = require('./utils/http');

http.createServer(async (req, res) => {
  try { await router(req, res); }
  catch (err) { console.error(err); if (!res.headersSent) json(res, 500, { error: 'erro interno' }); }
}).listen(port, () => console.log(`escalas na porta ${port}`));
