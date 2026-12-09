// Model: reforços da escala, persistidos em JSON no volume de dados.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { dataDir } = require('../config/env');
const FILE = path.join(dataDir, 'reforcos.json');

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const str = (v, n) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, n) : '');

function readAll() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return []; } }
function writeAll(list) {
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2));
  fs.renameSync(tmp, FILE); // gravação atômica
}

/** Valida e normaliza a entrada; devolve null se inválida. */
function validate(b = {}) {
  const r = { date: str(b.date, 10), name: str(b.name, 100), agentId: str(b.agentId, 120), start: str(b.start, 5), end: str(b.end, 5), from: str(b.from, 5), to: str(b.to, 5), code: str(b.code, 10) };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !r.name) return null;
  if (!HHMM.test(r.start) || !HHMM.test(r.end) || r.start >= r.end) return null;
  if ((r.from || r.to) && (!HHMM.test(r.from) || !HHMM.test(r.to) || r.from >= r.to)) return null;
  return r;
}

module.exports = {
  validate,
  list: () => readAll(),
  create(data, user) {
    const list = readAll(), item = { id: crypto.randomUUID(), ...data, by: user, at: new Date().toISOString() };
    list.push(item); writeAll(list); return item;
  },
  update(id, data, user) {
    const list = readAll(), i = list.findIndex(e => e.id === id);
    if (i < 0) return null;
    Object.assign(list[i], data, { by: user, at: new Date().toISOString() }); writeAll(list); return list[i];
  },
  remove(id) {
    const list = readAll(), i = list.findIndex(e => e.id === id);
    if (i < 0) return false;
    list.splice(i, 1); writeAll(list); return true;
  },
};
