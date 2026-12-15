const Ferias = require('../models/feriasModel');
const { json, readBody } = require('../utils/http');

exports.index = (req, res) => json(res, 200, Ferias.list());
exports.store = async (req, res) => {
  const r = Ferias.validate(await readBody(req));
  if (r.error) return json(res, r.status, { error: r.error });
  return json(res, 201, Ferias.create(r.data, req.user.sub));
};
exports.update = async (req, res, { id }) => {
  const r = Ferias.validate(await readBody(req), id);
  if (r.error) return json(res, r.status, { error: r.error });
  const item = Ferias.update(id, r.data, req.user.sub);
  return item ? json(res, 200, item) : json(res, 404, { error: 'Férias não encontradas' });
};
exports.destroy = (req, res, { id }) => (Ferias.remove(id) ? json(res, 204) : json(res, 404, { error: 'Férias não encontradas' }));
