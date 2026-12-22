const Folga = require('../models/folgaDigisacModel');
const { json, readBody } = require('../utils/http');

exports.index = (req, res) => json(res, 200, Folga.list());
exports.store = async (req, res) => {
  const r = Folga.validate(await readBody(req));
  if (r.error) return json(res, r.status, { error: r.error });
  return json(res, 201, Folga.create(r.data, req.user.sub));
};
exports.update = async (req, res, { id }) => {
  const r = Folga.validate(await readBody(req), id);
  if (r.error) return json(res, r.status, { error: r.error });
  const item = Folga.update(id, r.data, req.user.sub);
  return item ? json(res, 200, item) : json(res, 404, { error: 'Folga não encontrada' });
};
exports.destroy = (req, res, { id }) => (Folga.remove(id) ? json(res, 204) : json(res, 404, { error: 'Folga não encontrada' }));
