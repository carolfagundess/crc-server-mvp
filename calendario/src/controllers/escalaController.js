const Escala = require('../models/escalaModel');
const { json } = require('../utils/http');
exports.show = (req, res) => json(res, 200, Escala.get());
