const { json } = require('../utils/http');
const started = Date.now();
exports.show = (req, res) => json(res, 200, { ok: true, uptime: Math.floor((Date.now() - started) / 1000) });
