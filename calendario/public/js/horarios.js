// Horários da equipe: escala regular do setor (dados de /api/escala), página separada do calendário.
const $ = (id) => document.getElementById('crc-' + id);
const BASE = location.pathname.replace(/\/horarios\/?$/, '/');
const firstUpper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const displayName = (s) =>
  s
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .map((w, i) => (i && ['da', 'das', 'de', 'do', 'dos'].includes(w) ? w : firstUpper(w)))
    .join(' ');
function row(name, values) {
  const tr = document.createElement('tr'),
    th = document.createElement('th');
  th.scope = 'row';
  th.textContent = name;
  tr.append(th);
  for (const v of values) {
    const td = document.createElement('td');
    td.textContent = v;
    tr.append(td);
  }
  return tr;
}
async function render() {
  const body = $('sector-roster');
  try {
    const r = await fetch(BASE + 'api/escala');
    if (!r.ok) throw new Error('Erro ' + r.status);
    const e = await r.json();
    const rows = e.agentes.map((a) => {
      const t = a.tabela || {};
      return row(displayName(a.nome), [
        a.dias === 'TS' ? 'Terça a sábado' : 'Segunda a sexta',
        t.entrada || a.entrada,
        t.intervalo || a.intervalo,
        t.saida || a.saida,
      ]);
    });
    body.replaceChildren(...rows, row('Vaga 12927902', ['Segunda a sexta', '—', '—', '—']));
  } catch (err) {
    const tr = document.createElement('tr'),
      td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'muted';
    td.textContent = 'Não foi possível carregar os horários (' + err.message + ').';
    tr.append(td);
    body.replaceChildren(tr);
  }
}
// Tema: mesma preferência salva do calendário.
const paintTheme = () => {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('theme').textContent = dark ? '☀️' : '🌙';
  $('theme').title = dark ? 'Usar tema claro' : 'Usar tema escuro';
};
$('theme').addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  localStorage.setItem('crc-tema', t);
  paintTheme();
});
paintTheme();
render();
