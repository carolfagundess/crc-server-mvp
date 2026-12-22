// Rotas: mapeia método + caminho para controllers.
const auth = require('../controllers/authController');
const reforco = require('../controllers/reforcoController');
const ferias = require('../controllers/feriasController');
const folgaDigisac = require('../controllers/folgaDigisacController');
const status = require('../controllers/statusController');
const escala = require('../controllers/escalaController');
const page = require('../controllers/pageController');
const requireAuth = require('../middlewares/requireAuth');
const { json } = require('../utils/http');

const routes = [
  ['GET', '/', page.view('index')],
  ['GET', '/admin', page.view('index')], // a própria página exige login (via /api/me)
  ['GET', '/login', page.view('login')],
  ['GET', '/horarios', page.view('horarios')],
  ['GET', '/api/status', status.show],
  ['POST', '/api/login', auth.login],
  ['GET', '/api/me', requireAuth(auth.me)],
  ['GET', '/api/auth/provider', auth.provider],
  ['GET', '/auth/microsoft', auth.microsoftStart],
  ['GET', '/auth/microsoft/callback', auth.microsoftCallback],
  ['GET', '/api/escala', escala.show],
  ['GET', '/api/reforcos', reforco.index],
  ['POST', '/api/reforcos', requireAuth(reforco.store)],
  ['PUT', '/api/reforcos/:id', requireAuth(reforco.update)],
  ['DELETE', '/api/reforcos/:id', requireAuth(reforco.destroy)],
  ['GET', '/api/ferias', ferias.index],
  ['POST', '/api/ferias', requireAuth(ferias.store)],
  ['PUT', '/api/ferias/:id', requireAuth(ferias.update)],
  ['DELETE', '/api/ferias/:id', requireAuth(ferias.destroy)],
  ['GET', '/api/folgas-digisac', folgaDigisac.index],
  ['POST', '/api/folgas-digisac', requireAuth(folgaDigisac.store)],
  ['PUT', '/api/folgas-digisac/:id', requireAuth(folgaDigisac.update)],
  ['DELETE', '/api/folgas-digisac/:id', requireAuth(folgaDigisac.destroy)],
].map(([method, pattern, handler]) => ({ method, handler, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$') }));

module.exports = (req, res) => {
  const pathname = new URL(req.url, 'http://x').pathname;
  if (pathname.length > 1 && pathname.endsWith('/')) { res.writeHead(301, { Location: '../' + pathname.replace(/\/+$/, '').split('/').pop() }); return res.end(); }
  let pathMatched = false;
  for (const r of routes) {
    const m = r.re.exec(pathname);
    if (!m) continue;
    pathMatched = true;
    if (r.method === req.method) return r.handler(req, res, m.groups || {});
  }
  if (pathMatched) return json(res, 405, { error: 'método não permitido' });
  if (pathname.startsWith('/api/')) return json(res, 404, { error: 'não encontrado' });
  return page.static(req, res);
};
