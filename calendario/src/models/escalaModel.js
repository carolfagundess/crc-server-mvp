// Model: dados fixos da escala (agentes, folgas, férias, feriados, horários).
// Fica em DATA_DIR/escala.json; na primeira execução é copiado de data-inicial/.
const fs = require('fs'), path = require('path');
const { dataDir } = require('../config/env');
const FILE = path.join(dataDir, 'escala.json');
const SEED = path.join(__dirname, '..', '..', 'data-inicial', 'escala.json');

function ensure() {
  if (fs.existsSync(FILE)) return;
  fs.mkdirSync(dataDir, { recursive: true });
  fs.copyFileSync(SEED, FILE);
}

exports.get = () => { ensure(); return JSON.parse(fs.readFileSync(FILE, 'utf8')); };
