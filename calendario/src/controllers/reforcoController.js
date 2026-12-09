const Reforco = require('../models/reforcoModel');
const { json, readBody } = require('../utils/http');

exports.index = (req, res) => json(res, 200, Reforco.list());
exports.store = async (req, res) => {
  const data = Reforco.validate(await readBody(req));
  if (!data) return json(res, 400, { error: 'Dados inválidos' });
  return json(res, 201, Reforco.create(data, req.user.sub));
};
exports.update = async (req, res, { id }) => {
  const data = Reforco.validate(await readBody(req));
  if (!data) return json(res, 400, { error: 'Dados inválidos' });
  const item = Reforco.update(id, data, req.user.sub);
  return item ? json(res, 200, item) : json(res, 404, { error: 'Reforço não encontrado' });
};
exports.destroy = (req, res, { id }) => (Reforco.remove(id) ? json(res, 204) : json(res, 404, { error: 'Reforço não encontrado' }));
