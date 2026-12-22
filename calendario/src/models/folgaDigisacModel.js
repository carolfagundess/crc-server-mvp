// Model: ausências do DigiSac (folga ou férias do titular num dia) e quem cobre: um agente da
// escala (substituto) ou um nome digitado (substitutoNome), persistidas em JSON no volume
// de dados (folgas-digisac.json), do mesmo jeito que reforços e férias.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { dataDir } = require('../config/env');
const Escala = require('./escalaModel');
const FILE = path.join(dataDir, 'folgas-digisac.json');

const isoDate = s => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = new Date(s + 'T00:00:00Z'); // mês 13 ou dia 40 geram data inválida
  return !isNaN(t) && t.toISOString().slice(0, 10) === s;
};
const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

function readAll() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return []; } }
function writeAll(list) {
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2));
  fs.renameSync(tmp, FILE); // gravação atômica
}

/** Valida a entrada. Devolve { data } ou { error, status }. `selfId` ignora o próprio registro ao checar duplicidade. */
function validate(b = {}, selfId = null) {
  const data = { date: str(b.date, 10), agente: str(b.agente, 60), substituto: str(b.substituto, 60), substitutoNome: str(b.substitutoNome, 100).replace(/\s+/g, ' ') };
  const agentes = Escala.get().agentes;
  if (!isoDate(data.date)) return { error: 'Data inválida', status: 400 };
  if (!agentes.some(a => a.id === data.agente && a.area === 'DigiSac')) return { error: 'Agente do DigiSac inválido', status: 400 };
  if (data.substituto && (data.substituto === data.agente || !agentes.some(a => a.id === data.substituto)))
    return { error: 'Substituto inválido', status: 400 };
  if (data.substituto && data.substitutoNome) return { error: 'Informe o substituto da lista ou um nome, não os dois', status: 400 };
  if (readAll().some(f => f.id !== selfId && f.date === data.date))
    return { error: 'Já existe uma folga do DigiSac registrada neste dia', status: 409 };
  return { data };
}

module.exports = {
  validate,
  list: () => readAll().sort((a, b) => a.date.localeCompare(b.date)),
  create(data, user) {
    const list = readAll(), item = { id: crypto.randomUUID(), ...data, by: user, at: new Date().toISOString() };
    list.push(item); writeAll(list); return item;
  },
  update(id, data, user) {
    const list = readAll(), i = list.findIndex(f => f.id === id);
    if (i < 0) return null;
    Object.assign(list[i], data, { by: user, at: new Date().toISOString() }); writeAll(list); return list[i];
  },
  remove(id) {
    const list = readAll(), i = list.findIndex(f => f.id === id);
    if (i < 0) return false;
    list.splice(i, 1); writeAll(list); return true;
  },
};
