const Escala = require('../models/escalaModel');
const Ferias = require('../models/feriasModel');
const { json } = require('../utils/http');
// As férias vêm de ferias.json (editáveis no admin); o resto, de escala.json.
exports.show = (req, res) => json(res, 200, { ...Escala.get(), ferias: Ferias.list() });
