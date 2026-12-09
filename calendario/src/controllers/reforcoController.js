const Reforco = require('../models/reforcoModel');
const { json } = require('../utils/http');

exports.index = (req, res) => json(res, 200, Reforco.list());
