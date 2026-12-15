// Model: férias da equipe, persistidas em JSON no volume de dados (ferias.json).
// Na primeira leitura é semeado com as férias que vieram em escala.json; depois disso
// ferias.json é a fonte e sobrevive a uma troca do escala.json num deploy.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { dataDir } = require('../config/env');
const Escala = require('./escalaModel');
const FILE = path.join(dataDir, 'ferias.json');

const isoDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

function writeAll(list) {
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2));
  fs.renameSync(tmp, FILE); // gravação atômica
}
function readAll() {
  if (!fs.existsSync(FILE)) {
    const seed = (Escala.get().ferias || []).map(v => ({ id: crypto.randomUUID(), agente: v.agente, inicio: v.inicio, fim: v.fim }));
    writeAll(seed);
    return seed;
  }
  return JSON.parse(fs.readFileSync(FILE, 'utf8')); // arquivo corrompido falha alto, em vez de ser sobrescrito
}

/** Valida a entrada. Devolve { data } ou { error, status }. `selfId` ignora o próprio registro na checagem de sobreposição. */
function validate(b = {}, selfId = null) {
  const data = { agente: str(b.agente, 60), inicio: str(b.inicio, 10), fim: str(b.fim, 10) };
  if (!Escala.get().agentes.some(a => a.id === data.agente)) return { error: 'Agente inválido', status: 400 };
  if (!isoDate(data.inicio) || !isoDate(data.fim)) return { error: 'Datas inválidas', status: 400 };
  if (data.inicio > data.fim) return { error: 'O primeiro dia não pode ser depois do último', status: 400 };
  const clash = readAll().find(v => v.id !== selfId && v.agente === data.agente && v.inicio <= data.fim && data.inicio <= v.fim);
  if (clash) return { error: 'Esse agente já tem férias que se sobrepõem a este período', status: 409 };
  return { data };
}

module.exports = {
  validate,
  list: () => readAll().sort((a, b) => a.inicio.localeCompare(b.inicio) || a.agente.localeCompare(b.agente)),
  create(data, user) {
    const list = readAll(), item = { id: crypto.randomUUID(), ...data, by: user, at: new Date().toISOString() };
    list.push(item); writeAll(list); return item;
  },
  update(id, data, user) {
    const list = readAll(), i = list.findIndex(v => v.id === id);
    if (i < 0) return null;
    Object.assign(list[i], data, { by: user, at: new Date().toISOString() }); writeAll(list); return list[i];
  },
  remove(id) {
    const list = readAll(), i = list.findIndex(v => v.id === id);
    if (i < 0) return false;
    list.splice(i, 1); writeAll(list); return true;
  },
};
