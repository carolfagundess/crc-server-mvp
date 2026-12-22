// Dados da escala vêm do servidor (escala.json). Formato interno igual ao original.
let sheet = [],
  saturdayOff = [],
  shortOff = {},
  mobileOff = {},
  holidays = {},
  vacations = [],
  presets = [],
  tableTimes = {};
const areas = ['Fila', 'Fila / Projeto', 'Grid', 'DigiSac'];
const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const $ = (id) => document.getElementById('crc-' + id);
const d = (n) => new Date(Date.UTC(2026, 11, 14 + n));
const dateFmt = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
});
const fullFmt = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});
const namesFmt = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const firstUpper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const holName = (n) => (n >= 0 ? holidays[d(n).toISOString().slice(0, 10)] || null : null);
const isHol = (n) => !!holName(n);
const off = (n) =>
  n >= 0 && n % 7 === 5 && !isHol(n) ? saturdayOff[Math.floor(n / 7) % saturdayOff.length] : null;
function onVacation(n) {
  const key = d(n).toISOString().slice(0, 10);
  return vacations.filter((v) => v[1] <= key && key <= v[2]);
}
// Reforços vêm do servidor (públicos para leitura; gravação só na /admin com JWT).
const BASE = location.pathname.replace(/\/(admin|login)?\/?$/, '/');
const ADMIN = /\/admin\/?$/.test(location.pathname);
const TOKEN_KEY = 'crc-token';
let token = localStorage.getItem(TOKEN_KEY) || '';
let all = [],
  reinforcements = {},
  digisacLeaves = {}, // folgas do DigiSac por dia: { n: { id, date, agente, substituto } }
  editing = null;
const nOf = (iso) => Math.round((Date.parse(iso + 'T00:00:00Z') - d(0)) / 86400000);
const isoOf = (n) => d(n).toISOString().slice(0, 10);
const extras = (n) => (reinforcements[n] || []).filter((a) => a.id !== editing);
async function api(method, path, data) {
  const r = await fetch(BASE + 'api/' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (r.status === 401 && ADMIN) {
    localStorage.removeItem(TOKEN_KEY);
    location.href = BASE + 'login';
    throw new Error('login');
  }
  if (!r.ok) {
    let m = 'Erro ' + r.status;
    try {
      m = (await r.json()).error || m;
    } catch {}
    throw new Error(m);
  }
  return r.status === 204 ? null : r.json();
}
async function loadEscala() {
  const e = await api('GET', 'escala');
  sheet = e.agentes.map((a) => [a.id, a.nome, a.dias, a.entrada, a.intervalo, a.saida, a.area]);
  saturdayOff = e.folgaSabado;
  holidays = e.feriados;
  vacations = e.ferias.map((v) => [v.agente, v.inicio, v.fim]);
  presets = e.horariosPredefinidos || [];
  shortOff = {};
  mobileOff = {};
  tableTimes = {};
  for (const a of e.agentes) {
    shortOff[a.id] = a.apelido || a.nome;
    mobileOff[a.id] = a.apelidoCurto || a.apelido || a.nome;
    if (a.tabela) tableTimes[a.id] = [a.tabela.entrada, a.tabela.intervalo, a.tabela.saida];
  }
  $('template').replaceChildren(
    new Option('Escolha um horário', ''),
    ...presets.map(
      (h) =>
        new Option(
          h.entrada +
            '–' +
            h.inicioIntervalo +
            ' / ' +
            h.fimIntervalo +
            '–' +
            h.saida +
            (h.rotulo ? ' · ' + h.rotulo : ''),
          [h.codigo || '', h.entrada, h.inicioIntervalo, h.fimIntervalo, h.saida].join('|'),
        ),
    ),
  );
}
async function loadReinforcements() {
  try {
    all = await api('GET', 'reforcos');
  } catch {
    all = [];
  }
  reinforcements = {};
  for (const a of all) {
    const n = nOf(a.date);
    if (n >= 0) (reinforcements[n] = reinforcements[n] || []).push(a);
  }
}
async function loadDigisacLeaves() {
  let list = [];
  try {
    list = await api('GET', 'folgas-digisac');
  } catch {}
  digisacLeaves = {};
  for (const f of list) {
    const n = nOf(f.date);
    if (n >= 0) digisacLeaves[n] = f;
  }
}
const coversLate = (start, end, from, to) =>
  start <= '18:00' && end >= '19:00' && (!from || to <= '18:00' || from >= '19:00');
const pendingCoverage = (n, away) =>
  !isHol(n) &&
  n % 7 <= 4 &&
  away.some((v) => v[0] === 'luis') &&
  !extras(n).some((a) => coversLate(a.start, a.end, a.from, a.to));
// Terça a sábado: na semana da folga de sábado, trabalha na segunda (semana vira segunda a sexta).
const weekOff = (n) =>
  n >= 0 ? saturdayOff[Math.floor(n / 7) % saturdayOff.length] || null : null;
const regularCrew = (n, away) =>
  isHol(n)
    ? []
    : sheet.filter(
        (p) =>
          p[0] !== off(n) &&
          !away.some((v) => v[0] === p[0]) &&
          (p[2] === 'TS'
            ? (n % 7 >= 1 && n % 7 <= 5) || (n % 7 === 0 && weekOff(n - 7) === p[0])
            : n % 7 <= 4),
      );
const extraMonday = (n, people) =>
  n % 7 === 0 && !isHol(n)
    ? people.find((p) => p[2] === 'TS' && weekOff(n - 7) === p[0]) || null
    : null;
const crew = (n, away) => [
  ...regularCrew(n, away),
  ...extras(n).map((a) => [
    a.agentId || a.id,
    a.name,
    'R',
    a.start,
    a.from ? a.from + '–' + a.to : '',
    a.end,
    'Fila',
  ]),
];
// Folga do DigiSac: só apresentação. O titular em folga sai do DigiSac e entra o substituto
// (se houver); crew() e as regras da Fila não mudam.
const leaveOf = (n) => digisacLeaves[n] || null;
// Nome curto para o cartão: apelido, se existir; senão primeiro e último nome ("Carlos Stahnke").
// Etiqueta de dia com texto completo (telas largas) e curto (≤720px), para nunca estourar a célula
function dualChip(icon, full, mini, cls) {
  const c = el('span', icon, cls);
  c.append(el('span', full, 'full-label'));
  if (mini) c.append(el('span', mini, 'mini-label'));
  return c;
}
function firstWord(t) {
  return String(t || '').trim().split(/\s+/)[0];
}
function leaveName(id) {
  const apelido = mobileOff[id];
  const full = agentFullName(id);
  if (apelido && apelido !== full) return apelido;
  const w = titleName(full)
    .split(' ')
    .filter((x) => !['da', 'das', 'de', 'do', 'dos'].includes(x));
  return w.length > 1 ? w[0] + ' ' + w[w.length - 1] : w[0];
}
const sheetRow = (id) => sheet.find((p) => p[0] === id);
// Linha do substituto: agente da escala (com os horários dele) ou nome digitado (sem horário).
function substituteRow(rec) {
  if (rec.substitutoNome)
    return ['outro-' + normalizeName(rec.substitutoNome), rec.substitutoNome, 'R', '', '', '', 'DigiSac'];
  const s = rec.substituto && sheetRow(rec.substituto);
  return s ? [s[0], s[1], s[2], s[3], s[4], s[5], 'DigiSac'] : null;
}
const substituteName = (rec) =>
  rec.substitutoNome || (rec.substituto ? agentFullName(rec.substituto) : '');
// Titular ausente: escalado (folga) ou de férias no dia. Folga e férias aparecem com o nome certo.
const leaveKind = (n, rec) => (onVacation(n).some((v) => v[0] === rec.agente) ? 'férias' : 'folga');
function withDigisacCover(n, people) {
  const rec = leaveOf(n);
  if (!rec) return people;
  const sub = substituteRow(rec);
  const rest = people.filter(
    (p) => !(p[0] === rec.agente && p[6] === 'DigiSac') && !(sub && p[0] === sub[0]),
  );
  return sub ? [...rest, sub] : rest;
}
// Agente da escala movido para o DigiSac neste dia (o substituto da lista): sai da área dele.
// Para o cálculo da escala regular ele conta como ausente; crew() e as regras não mudam.
const movedOut = (n) => {
  const rec = leaveOf(n),
    s = rec && rec.substituto && sheetRow(rec.substituto);
  return s && s[6] !== 'DigiSac' ? s : null;
};
const awayCrew = (n) => {
  const away = onVacation(n),
    m = movedOut(n);
  return m ? [...away, [m[0], isoOf(n), isoOf(n)]] : away;
};
// Quem pode ser registrado como ausente: DigiSac escalado no dia, ou de férias num dia útil.
const digisacTitulares = (n, people) => {
  const away = onVacation(n),
    workday = n >= 0 && !isHol(n) && n % 7 <= 4;
  return sheet.filter(
    (p) =>
      p[6] === 'DigiSac' &&
      (people.some((q) => q[0] === p[0]) || (workday && away.some((v) => v[0] === p[0]))),
  );
};
// DigiSac sem cobertura: dia útil em que ninguém ficou escalado no DigiSac (folga sem substituto,
// férias do agente). Só alerta; não muda quem está escalado.
const digisacGap = (n, shown) =>
  sheet.some((p) => p[6] === 'DigiSac') &&
  !isHol(n) &&
  n % 7 <= 4 &&
  !shown.some((p) => p[6] === 'DigiSac');
// Hoje pelo relógio do navegador (só dia/mês/ano), na mesma numeração dos dias da escala.
const todayN = () => {
  const t = new Date();
  return Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - d(0)) / 86400000);
};
let paintedToday = null;
const needsSaturday = (n, people) =>
  n % 7 === 5 &&
  !isHol(n) &&
  people.filter((p) => p[6] === 'Fila' || p[6] === 'Fila / Projeto').length < 2;
let month = 0,
  selected = 0;
function el(tag, text, cls) {
  const x = document.createElement(tag);
  if (text) x.textContent = text;
  if (cls) x.className = cls;
  return x;
}
function renderDetail() {
  const n = selected,
    away = onVacation(n),
    people = crew(n, awayCrew(n)),
    shown = withDigisacCover(n, people),
    rec = leaveOf(n),
    absent = sheet.find((p) => p[0] === off(n));
  $('coverage').hidden = !pendingCoverage(n, awayCrew(n));
  $('vacations').hidden = !away.length;
  $('solo').hidden = !needsSaturday(n, people);
  $('holiday').hidden = !isHol(n);
  $('holiday').textContent = isHol(n)
    ? '⚑ FERIADO · ' +
      holName(n) +
      (people.length
        ? '. Apenas agentes adicionados manualmente.'
        : '. Ninguém escalado na Fila neste dia.')
    : '';
  $('vacations').textContent = away.length
    ? 'Férias: ' +
      away
        .map(
          ([id, from, to]) =>
            sheet.find((p) => p[0] === id)[1] +
            ' (' +
            fullFmt.format(new Date(from)) +
            ' a ' +
            fullFmt.format(new Date(to)) +
            ')',
        )
        .join(' · ')
    : '';
  $('day').textContent = firstUpper(namesFmt.format(d(n)));
  const heads = new Set(shown.map((p) => p[0])).size; // o substituto pode já estar na Fila
  $('count').textContent = heads + (heads === 1 ? ' pessoa escalada' : ' pessoas escaladas');
  $('dg-gap').hidden = !digisacGap(n, shown);
  $('leave').hidden = !rec;
  $('leave').textContent = rec
    ? '🏳 DigiSac: ' +
      leaveKind(n, rec) +
      ' (' +
      agentFullName(rec.agente) +
      '). ' +
      (substituteName(rec)
        ? 'Substituto: ' +
          substituteName(rec) +
          (movedOut(n) ? ' (sai de ' + movedOut(n)[6] + ' neste dia)' : '') +
          '.'
        : 'Sem substituto registrado.')
    : '';
  const canLeave = !!(rec || digisacTitulares(n, people).length);
  $('leave-open').hidden = !ADMIN || !canLeave;
  $('leave-open').textContent = rec ? 'Editar substituto do DigiSac' : 'Registrar substituto do DigiSac';
  $('off').hidden = !absent;
  $('off').textContent = absent
    ? 'Folga do ciclo: ' +
      absent[1] +
      (away.some((v) => v[0] === absent[0]) ? ' (também em férias nesta data).' : '.')
    : '';
  $('crews').replaceChildren();
  if (!shown.length) {
    $('crews').append(
      el(
        'p',
        isHol(n) ? 'Feriado: ninguém escalado.' : 'Sem equipe escalada nesta data.',
        'muted empty-state',
      ),
    );
    return;
  }
  for (const area of areas) {
    const list = shown.filter((p) => p[6] === area);
    if (!list.length) continue;
    const sec = el('section', '', 'crew');
    sec.dataset.area = area;
    const ul = el('ul');
    for (const [id, name, dias, start, interval, end] of list) {
      const li = el('li');
      const xm = dias === 'TS' && n % 7 === 0;
      const st = el('strong', name);
      if (xm) st.append(' ', el('span', '⇄ segunda extra', 'cal-chip cal-xtra'));
      li.append(
        st,
        el(
          'small',
          start
            ? start +
                '–' +
                end +
                (interval ? ' · Intervalo ' + interval : ' · Sem intervalo registrado')
            : 'Horário não informado',
        ),
      );
      ul.append(li);
    }
    sec.append(el('h3', area + ' · ' + list.length), ul);
    $('crews').append(sec);
  }
}
const setAdding = (on) => {
  document.querySelector('.workspace').classList.toggle('adding', on);
  $('side-close').hidden = !on;
};
$('side-close').addEventListener('click', () => setAdding(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ADMIN && !editing && !$('time-dialog').open && !$('leave-dialog').open)
    setAdding(false);
});
const sideBeside = () => matchMedia('(min-width: 981px)').matches;
const monthFmt = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const dayMs = 86400000;
const areaAbbr = ['F', 'P', 'G', 'D'];
const areaCell = ['Fila', 'Projeto', 'Grid', 'DigiSac'];
function selectDay(n) {
  selected = n;
  for (const b of $('dates').querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(Number(b.dataset.n) === n));
  renderDetail();
  renderReinforcement(n);
}
function showMonth(m, keep = null) {
  month = Math.max(0, m);
  const start = new Date(Date.UTC(2026, 11 + month, 1));
  const next = new Date(Date.UTC(2026, 12 + month, 1));
  const n0 = (start - d(0)) / dayMs,
    total = (next - start) / dayMs;
  const leading = (start.getUTCDay() + 6) % 7;
  $('period').textContent = firstUpper(monthFmt.format(start));
  $('prev').disabled = month === 0;
  const board = $('dates');
  const hoje = todayN();
  paintedToday = hoje;
  board.replaceChildren();
  for (const label of weekdays) board.append(el('span', label, 'month-wd'));
  const slots = Math.ceil((leading + total) / 7) * 7;
  const tally = { off: [], hol: [], solo: [], gap: [], dg: [], ferias: [] };
  for (let i = 0; i < slots; i++) {
    const j = i - leading,
      n = n0 + j;
    if (j < 0 || j >= total) {
      const x = el('span', '', 'month-blank');
      x.setAttribute('aria-hidden', 'true');
      board.append(x);
      continue;
    }
    if (n < 0) {
      const x = el('span', String(j + 1), 'month-blank in-month-before');
      x.title = 'Antes do início da escala';
      board.append(x);
      continue;
    }
    const away = onVacation(n),
      people = crew(n, awayCrew(n)),
      shown = withDigisacCover(n, people),
      rec = leaveOf(n),
      absent = off(n),
      gap = pendingCoverage(n, awayCrew(n)),
      solo = needsSaturday(n, people),
      dg = digisacGap(n, shown),
      hol = holName(n);
    if (gap) tally.gap.push(n);
    if (dg) tally.dg.push(n);
    if (solo) tally.solo.push(n);
    if (hol) tally.hol.push(n);
    if (absent) tally.off.push(n);
    if (away.length) tally.ferias.push(n);
    const b = el(
      'button',
      '',
      'date' +
        (i % 7 >= 5 ? ' weekend' : '') +
        (absent ? ' has-off' : '') +
        (hol ? ' is-holiday' : '') +
        (gap || solo ? ' has-gap' : '') +
        (dg ? ' has-dg' : '') +
        (n < hoje ? ' is-past' : '') +
        (n === hoje ? ' is-today' : ''),
    );
    if (n === hoje) b.setAttribute('aria-current', 'date');
    b.type = 'button';
    b.dataset.n = n;
    const counts = areas.map(
      (area) =>
        shown.filter((p) => p[6] === area || (area === 'Fila' && p[6] === 'Fila / Projeto'))
          .length,
    );
    const info = areas
      .map((a, k) => (counts[k] && k !== 1 ? a + ': ' + counts[k] : ''))
      .filter(Boolean)
      .join(', ');
    b.setAttribute(
      'aria-label',
      namesFmt.format(d(n)) +
        (info ? ', ' + info : ', sem escala') +
        (absent ? ', folga de ' + shortOff[absent] : '') +
        (hol ? ', FERIADO: ' + hol : '') +
        (n === hoje ? ', hoje' : '') +
        (rec ? ', DigiSac: ' + leaveKind(n, rec) + ' de ' + agentFullName(rec.agente) : '') +
        (dg ? ', DigiSac sem cobertura' : '') +
        (solo ? ', sábado com menos de dois agentes na Fila' : '') +
        (gap ? ', Fila das 18h às 19h sem cobertura' : ''),
    );
    b.append(el('span', String(j + 1), 'day-num'));
    if (shown.length) {
      const box = el('span', '', 'cal-counts');
      box.setAttribute('aria-hidden', 'true');
      counts.forEach((v, k) => {
        if (!v || k === 1 || k === 2) return;
        const chip = el('span', '', 'cal-chip a' + k);
        chip.title = areas[k] + ': ' + v;
        chip.append(
          el('span', areaCell[k] + ' ', 'full-label'),
          el('span', areaAbbr[k] + ' ', 'mini-label'),
          document.createTextNode(String(v)),
        );
        box.append(chip);
      });
      b.append(box);
    } else if (!hol) b.append(el('span', 'Sem escala', 'mini'));
    {
      const xm = extraMonday(n, people);
      if (xm) {
        b.classList.add('has-xtra');
        const label = dualChip(
          '⇄ ',
          firstWord(mobileOff[xm[0]] || xm[1]) + ' · extra',
          'extra',
          'cal-chip cal-xtra cell-off',
        );
        label.title =
          'Segunda extra: ' +
          xm[1] +
          '\n(trabalha fora da escala padrão para compensar folga de sábado)';
        b.append(label);
      }
    }
    if (away.length) {
      b.classList.add('has-ferias');
      b.dataset.fer = Math.min(away.length, 5);
      b.title =
        'Férias: ' +
        away
          .map((v) => {
            const q = sheet.find((r) => r[0] === v[0]);
            return q ? q[1] : v[0];
          })
          .join(', ');
      b.setAttribute('aria-label', b.getAttribute('aria-label') + ', de férias: ' + away.length);
    }
    if (hol) {
      const label = dualChip('⚑ ', 'FERIADO', '', 'cal-chip cal-hol cell-off');
      label.title = hol;
      b.append(label);
    }
    if (absent) {
      const label = dualChip('', mobileOff[absent] + ' · Folga', 'Folga', 'cal-chip cal-off cell-off');
      label.title = 'Folga: ' + ((sheet.find((q) => q[0] === absent) || [])[1] || shortOff[absent]);
      b.append(label);
    }
    if (gap) {
      const label = dualChip('', 'Fila 18h–19h', '18–19h', 'cal-chip cal-gap cell-off');
      {
        const fila = people
          .filter((p) => p[6] === 'Fila' || p[6] === 'Fila / Projeto')
          .map((p) => p[1]);
        label.title =
          'Cobertura pendente na Fila das 18h às 19h' +
          (fila.length ? '\nNa Fila: ' + fila.join(', ') : '\nNinguém escalado na Fila');
      }
      b.append(label);
    }
    if (solo) {
      const label = dualChip(
        '⚑ ',
        'Sábado: ' + people.length + (people.length === 1 ? ' agente' : ' agentes'),
        String(people.length),
        'cal-chip cal-gap cell-off',
      );
      label.title =
        'Sábado com menos de dois agentes na Fila' +
        (people.length
          ? '\nEscalado: ' + people.map((p) => p[1]).join(', ')
          : '\nNinguém escalado');
      b.append(label);
    }
    if (dg) {
      const label = dualChip('⚑ ', 'sem DigiSac', '', 'cal-chip cal-dg cell-off');
      label.title = 'Ninguém escalado no DigiSac neste dia' + (rec ? '\n(folga sem substituto)' : '');
      b.append(label);
    }
    if (rec) {
      // Em tela estreita (full-label some), fica só "folga" / "fér."; o tooltip tem os nomes.
      const sub = substituteName(rec);
      const label = el('span', '', 'cal-chip cal-dg cal-leave cell-off');
      label.classList.toggle('is-covered', !!sub);
      label.append(
        el(
          'span',
          'DigiSac: ' + leaveKind(n, rec) + ' · ' + firstWord(leaveName(rec.agente)) + (sub ? ' ✓' : ''),
          'full-label',
        ),
        el('span', (leaveKind(n, rec) === 'férias' ? 'fér.' : 'folga') + (sub ? ' ✓' : ''), 'mini-label'),
      );
      label.title =
        'DigiSac: ' +
        leaveKind(n, rec) +
        ' de ' +
        agentFullName(rec.agente) +
        (sub ? '\nSubstituto: ' + sub : '\nSem substituto registrado');
      b.append(label);
    }
    b.addEventListener('click', (ev) => {
      clearDashHl();
      selectDay(n);
      if (ADMIN) setAdding(!!(gap || solo || hol));
      if (!sideBeside()) {
        openAlert(n);
        return;
      }
      if (ADMIN) return;
      if (ev.target.closest('.cell-off')) {
        const t =
          document.querySelector('#crc-crews .cal-xtra') && ev.target.closest('.cal-xtra')
            ? document.querySelector('#crc-crews .cal-xtra').closest('li')
            : $('day');
        requestAnimationFrame(() => t.scrollIntoView({ block: 'center' }));
        if (t.tagName === 'LI') {
          t.classList.add('flash');
          setTimeout(() => t.classList.remove('flash'), 1600);
        }
      }
    });
    board.append(b);
  }
  if (ADMIN) paintDashboard(tally, start, next);
  selectDay(keep !== null && keep >= Math.max(0, n0) && keep < n0 + total ? keep : Math.max(0, n0));
}
// Horas extras: cada reforço conta inteiro (fim - início - intervalo).
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const extraMin = (a) =>
  toMin(a.end) - toMin(a.start) - (a.from && a.to ? toMin(a.to) - toMin(a.from) : 0);
const fmtMin = (m) => Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
const titleName = (s) =>
  s
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .map((w, i) => (i && ['da', 'das', 'de', 'do', 'dos'].includes(w) ? w : firstUpper(w)))
    .join(' ');
function hoursByPerson(list) {
  const by = new Map();
  for (const a of list) {
    const k = normalizeName(a.name),
      p = by.get(k) || { name: titleName(a.name), min: 0 };
    p.min += extraMin(a);
    by.set(k, p);
  }
  return [...by.values()].sort((x, y) => y.min - x.min || x.name.localeCompare(y.name, 'pt-BR'));
}
// Dashboard do admin: resumo do mês em cartões acima do calendário.
const ALERT_KEYS = ['solo', 'gap', 'hol'];
let dashHl = null,
  dashNs = [];
function paintDashboard(t, start, next) {
  const box = $('dash');
  if (!box) return;
  box.hidden = false;
  const iso0 = start.toISOString().slice(0, 10),
    iso1 = next.toISOString().slice(0, 10);
  const added = all.filter((a) => a.date >= iso0 && a.date < iso1);
  const ddmm = (n) => dateFmt.format(d(n)).slice(0, 5);
  const list = (ns, f = ddmm) =>
    ns.length <= 3
      ? ns.map(f).join(', ')
      : ns.slice(0, 3).map(f).join(', ') + ' e mais ' + (ns.length - 3);
  const unit = (v, one, many) => (v === 1 ? one : many);
  const cards = [
    {
      k: 'solo',
      t: 'Sábado com menos de 2 agentes',
      ns: t.solo,
      u: (v) => unit(v, 'alerta', 'alertas'),
      sub: (v) => (v ? list(t.solo) + ' · pendente' + (v > 1 ? 's' : '') : 'Tudo coberto'),
      cls: (v) => (v ? 'alert' : 'ok'),
    },
    {
      k: 'gap',
      t: 'Fila 18h–19h sem cobertura',
      ns: t.gap,
      u: (v) => unit(v, 'alerta', 'alertas'),
      sub: (v) => (v ? list(t.gap) + ' · pendente' + (v > 1 ? 's' : '') : 'Tudo coberto'),
      cls: (v) => (v ? 'alert' : 'ok'),
    },
    {
      k: 'dg',
      t: 'DigiSac sem cobertura',
      ns: t.dg,
      u: (v) => unit(v, 'alerta', 'alertas'),
      sub: (v) => (v ? list(t.dg) + ' · sem ninguém no DigiSac' : 'Tudo coberto'),
      cls: (v) => (v ? 'fer' : 'ok'),
    },
    {
      k: 'add',
      t: 'Reforços adicionados',
      ns: [...new Set(added.map((a) => nOf(a.date)))],
      u: () => 'no mês',
      sub: (v) =>
        v
          ? list(
              added.map((a) => nOf(a.date)),
              (n) => ddmm(n),
            )
          : 'Nenhum ainda',
      cls: () => 'info',
      count: added.length,
    },
    {
      k: 'hol',
      t: 'Feriados',
      ns: t.hol,
      u: (v) => unit(v, 'dia', 'dias'),
      sub: (v) => (v ? list(t.hol, (n) => ddmm(n) + ' · ' + holName(n)) : 'Nenhum no mês'),
      cls: () => 'hol',
    },
    {
      k: 'off',
      t: 'Folga de sábado',
      ns: t.off,
      u: (v) => unit(v, 'dia', 'dias'),
      sub: (v) =>
        v ? list(t.off, (n) => ddmm(n) + ' · ' + (mobileOff[off(n)] || '')) : 'Nenhuma no mês',
      cls: () => 'off',
    },
    {
      k: 'hx',
      t: 'Horas extras do mês',
      ns: [...new Set(added.map((a) => nOf(a.date)))],
      count: fmtMin(added.reduce((s, a) => s + extraMin(a), 0)),
      u: () => 'no mês',
      sub: () =>
        added.length
          ? hoursByPerson(added)
              .map((p) => p.name + ' · ' + fmtMin(p.min))
              .join('\n')
          : 'Nenhum reforço no mês',
      cls: () => 'info hx',
    },
  ];
  $('dash-title').textContent = 'Painel do admin · ' + monthFmt.format(start);
  const grid = $('dash-grid');
  grid.replaceChildren();
  for (const c of cards) {
    const v = c.count ?? c.ns.length;
    const b = el('button', '', 'kpi ' + c.cls(v));
    b.type = 'button';
    b.dataset.k = c.k;
    const top = el('span', '', 'ktop');
    top.append(el('span', String(v), 'kv'), el('span', c.t, 'kt'));
    b.append(top, el('span', c.sub(v), 'ks'));
    b.setAttribute('aria-pressed', String(dashHl === c.k));
    b.addEventListener('click', () => {
      dashHl = dashHl === c.k ? null : c.k;
      highlight(dashHl ? c.ns : []);
      for (const x of grid.children) x.setAttribute('aria-pressed', String(x.dataset.k === dashHl));
      dashNs = dashHl && ALERT_KEYS.includes(dashHl) ? c.ns : [];
      try {
        if (dashNs.length) selectDay(dashNs.includes(selected) ? selected : dashNs[0]);
        else if (selected != null) renderReinforcement(selected);
      } catch (e) {
        console.error(e);
      }
      if (dashHl && c.ns.length) requestAnimationFrame(() => scrollToDays(c.ns));
    });
    grid.append(b);
  }
  highlight(dashHl ? (cards.find((c) => c.k === dashHl) || { ns: [] }).ns : []);
  dashNs =
    dashHl && ALERT_KEYS.includes(dashHl)
      ? (cards.find((c) => c.k === dashHl) || { ns: [] }).ns
      : [];
}
function scrollToDays(ns) {
  const bs = ns.map((n) => $('dates').querySelector('button[data-n="' + n + '"]')).filter(Boolean);
  if (!bs.length) return;
  const ys = bs.map((b) => b.offsetTop),
    fits = Math.max(...ys) - Math.min(...ys) < innerHeight - 200,
    mid = (Math.max(...ys) + Math.min(...ys)) / 2;
  const target = fits
    ? bs.reduce((a, b) => (Math.abs(b.offsetTop - mid) < Math.abs(a.offsetTop - mid) ? b : a))
    : bs[0];
  target.scrollIntoView({ behavior: 'auto', block: fits ? 'center' : 'start' });
}
function clearDashHl() {
  if (!dashHl) return;
  dashHl = null;
  dashNs = [];
  highlight([]);
  for (const x of document.querySelectorAll('#dash-grid .kpi'))
    x.setAttribute('aria-pressed', 'false');
}
function highlight(ns) {
  const on = new Set(ns.map(String));
  const board = $('dates');
  board.classList.toggle('has-hl', on.size > 0);
  for (const b of board.querySelectorAll('button[data-n]'))
    b.classList.toggle('hl', on.has(b.dataset.n));
}
const normalizeName = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('pt-BR');
function availableAgents(n, away, people) {
  return sheet.filter(
    (p) =>
      p[0] !== off(n) &&
      !away.some((v) => v[0] === p[0]) &&
      !people.some((q) => normalizeName(q[1]) === normalizeName(p[1])),
  );
}
let manualApplied = false;
function syncTimeMode() {
  const manual = $('time-mode').value === 'manual';
  if (!manual) manualApplied = false;
  $('template-field').hidden = manual;
  $('template').disabled = manual;
  for (const input of ['start', 'end', 'break-start', 'break-end']) $(input).disabled = !manual;
  paintTimeSummary();
}
function paintTimeSummary() {
  const on = $('time-mode').value === 'manual' && manualApplied;
  $('time-summary').hidden = !on;
  if (on) $('time-summary-text').textContent = timeText();
}
function openTimeDialog() {
  const dlg = $('time-dialog');
  if (dlg.open) return;
  $('td-sub').textContent =
    (agentName() || 'Agente') + ' · ' + firstUpper(namesFmt.format(d(selected)));
  $('td-error').hidden = true;
  dlg.showModal();
  $('start').focus();
}
function applyTimeDialog() {
  const a = $('start').value,
    b = $('end').value,
    f = $('break-start').value,
    t = $('break-end').value;
  const fail = (m) => {
    $('td-error').textContent = m;
    $('td-error').hidden = false;
  };
  if (!a || !b) return fail('Informe o início e o fim do expediente.');
  if (a >= b) return fail('O início precisa ser anterior ao fim.');
  if (f || t) {
    if (!f || !t)
      return fail('Preencha o início e o fim do intervalo, ou deixe os dois em branco.');
    if (f >= t || f < a || t > b || (f === a && t === b))
      return fail('O intervalo precisa ficar dentro do expediente.');
  }
  manualApplied = true;
  $('time-dialog').close();
  paintTimeSummary();
  renderPreview();
}
$('td-apply').addEventListener('click', applyTimeDialog);
$('td-cancel').addEventListener('click', () => $('time-dialog').close());
$('time-edit').addEventListener('click', openTimeDialog);
$('time-dialog').addEventListener('click', (e) => {
  if (e.target === $('time-dialog')) $('time-dialog').close();
});
$('time-dialog').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
    e.preventDefault();
    applyTimeDialog();
  }
});
$('time-dialog').addEventListener('close', () => {
  if (!manualApplied) {
    $('time-mode').value = 'preset';
    syncTimeMode();
    renderPreview();
  }
});
$('time-mode').addEventListener('change', () => {
  syncTimeMode();
  if ($('time-mode').value === 'manual') openTimeDialog();
});
function renderReinforcement(n) {
  const away = awayCrew(n),
    people = crew(n, away),
    late = pendingCoverage(n, away),
    sat = needsSaturday(n, people),
    form = $('reinforce');
  if (!editing) {
    form.reset();
    syncTimeMode();
  }
  const show = ADMIN && !!(editing || isHol(n) || late || sat);
  form.hidden = !show;
  $('admin').hidden = !show;
  if (ADMIN && !show) setAdding(false);
  $('submit').textContent = editing ? 'Salvar alteração' : 'Confirmar e adicionar à escala';
  $('cancel').textContent = editing ? 'Cancelar edição' : 'Limpar';
  $('reinforce-info').textContent =
    fullFmt.format(d(n)) +
    ' · ' +
    (isHol(n)
      ? 'Feriado sem escala regular. Adicione os agentes que vão cobrir a Fila nesta data.'
      : late
        ? 'Reforço necessário na Fila das 18h às 19h. O horário precisa cobrir todo esse período.'
        : sat
          ? 'Reforço necessário para completar dois agentes na Fila.'
          : extras(n).length
            ? 'Cobertura regularizada com o reforço registrado.'
            : 'Sem alerta de cobertura neste dia. Selecione um dia com alerta no calendário.');
  const list = availableAgents(n, away, people)
    .map((p) => p[1])
    .sort((x, y) => x.localeCompare(y, 'pt-BR'));
  const keep = $('agent-pick').value;
  const first = el('option', 'Escolha o agente');
  first.value = '';
  const other = el('option', 'Outro (digitar nome)…');
  other.value = '__outro';
  $('agent-pick').replaceChildren(
    first,
    ...list.map((nm) => {
      const o = el('option', nm);
      o.value = nm;
      return o;
    }),
    other,
  );
  if (editing) $('agent-pick').value = keep;
  $('agent-other').hidden = $('agent-pick').value !== '__outro';
  $('agent').disabled = $('agent-other').hidden;
  $('reinforce-eyebrow').textContent =
    isHol(n) || late || sat
      ? 'Validar alerta · ' + fullFmt.format(d(n))
      : 'Reforço · ' + fullFmt.format(d(n));
  renderPreview();
  if (late && !editing) {
    $('start').value = '18:00';
    $('end').value = '19:00';
  }
}
const hours = (a) => a.start + (a.from ? '–' + a.from + ' / ' + a.to : '') + '–' + a.end;
function renderAdminList() {
  const list = $('reinforce-list');
  list.replaceChildren();
  const rows = [...all].sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start));
  if (!rows.length) {
    const tr = el('tr'),
      td = el('td', 'Nenhum reforço registrado.', 'muted');
    td.colSpan = 5;
    tr.append(td);
    list.append(tr);
    return;
  }
  for (const a of rows) {
    const tr = el('tr'),
      act = el('td'),
      ed = el('button', 'editar', 'linkbtn'),
      rm = el('button', 'remover', 'linkbtn danger');
    ed.type = rm.type = 'button';
    ed.setAttribute('aria-label', 'Editar reforço de ' + a.name);
    rm.setAttribute('aria-label', 'Remover reforço de ' + a.name);
    ed.addEventListener('click', () => startEdit(a));
    rm.addEventListener('click', () => removeReinforcement(a));
    act.append(ed, ' · ', rm);
    tr.append(
      el('td', dateFmt.format(new Date(a.date + 'T00:00:00Z'))),
      el('td', a.name),
      el('td', hours(a)),
      el('td', fmtMin(extraMin(a))),
      act,
    );
    list.append(tr);
  }
}
const monthOf = (iso) => (Number(iso.slice(0, 4)) - 2026) * 12 + Number(iso.slice(5, 7)) - 12;
function startEdit(a) {
  editing = a.id;
  const n = nOf(a.date);
  showMonth(monthOf(a.date), n);
  setAdding(true);
  $('time-mode').value = 'manual';
  manualApplied = true;
  syncTimeMode();
  {
    const pick = $('agent-pick');
    if (![...pick.options].some((o) => o.value === a.name)) {
      const o = el('option', a.name);
      o.value = a.name;
      pick.insertBefore(o, pick.lastChild);
    }
    pick.value = a.name;
    $('agent-other').hidden = true;
    $('agent').disabled = true;
  }
  $('start').value = a.start;
  $('end').value = a.end;
  $('break-start').value = a.from || '';
  $('break-end').value = a.to || '';
  $('reinforce-status').textContent = 'Editando reforço de ' + a.name + '.';
  $('side').scrollIntoView({ behavior: 'smooth', block: sideBeside() ? 'nearest' : 'start' });
}
async function removeReinforcement(a) {
  if (
    !confirm(
      'Remover o reforço de ' +
        a.name +
        ' em ' +
        fullFmt.format(new Date(a.date + 'T00:00:00Z')) +
        '?',
    )
  )
    return;
  try {
    await api('DELETE', 'reforcos/' + a.id);
    if (editing === a.id) editing = null;
    await refreshReinforcement(nOf(a.date), 'Reforço removido.');
  } catch (e) {
    $('reinforce-status').textContent = e.message;
  }
}
async function refreshReinforcement(n, message) {
  await loadReinforcements();
  showMonth(month, n);
  renderAdminList();
  $('reinforce-status').textContent = message;
}
$('cancel').addEventListener('click', () => {
  editing = null;
  $('reinforce').reset();
  syncTimeMode();
  showMonth(month, selected);
  $('reinforce-status').textContent = '';
});
$('reinforce').addEventListener('submit', async (event) => {
  event.preventDefault();
  const n = selected,
    away = awayCrew(n),
    people = crew(n, away),
    late = pendingCoverage(n, away);
  if (!editing && !isHol(n) && !late && !needsSaturday(n, people)) return;
  const name = agentName(),
    key = normalizeName(name);
  const manual = $('time-mode').value === 'manual';
  const [code, start, from, to, end] = manual
    ? ['', $('start').value, $('break-start').value, $('break-end').value, $('end').value]
    : $('template').value.split('|');
  const fail = (message) => {
    $('reinforce-status').textContent = message;
  };
  if (!key) return fail('Informe o nome do agente.');
  if (manual && (!start || !end || !manualApplied)) {
    openTimeDialog();
    return fail('Defina o horário diferente.');
  }
  if (!start || !end || start >= end) return fail('Informe um horário de início anterior ao fim.');
  if (
    (from || to) &&
    (!from || !to || from >= to || from < start || to > end || (from === start && to === end))
  )
    return fail('Informe um intervalo válido dentro do horário.');
  if (late && !coversLate(start, end, from, to))
    return fail('O agente precisa cobrir das 18h às 19h sem intervalo nesse período.');
  if (people.some((p) => normalizeName(p[1]) === key))
    return fail('Esse agente já está escalado neste dia.');
  const known = sheet.find((p) => normalizeName(p[1]) === key);
  if (known && !availableAgents(n, away, people).includes(known))
    return fail('Esse agente está de férias ou de folga neste dia.');
  const item = {
    date: isoOf(n),
    agentId: known ? known[0] : 'reforco-' + key,
    name: known ? known[1] : name,
    start,
    end,
    from: from || '',
    to: to || '',
    code: code || '',
  };
  try {
    if (editing) {
      await api('PUT', 'reforcos/' + editing, item);
      editing = null;
      await refreshReinforcement(n, 'Reforço atualizado.');
    } else {
      await api('POST', 'reforcos', item);
      await refreshReinforcement(n, 'Agente adicionado à Fila.');
    }
  } catch (e) {
    fail(e.message);
  }
});
// Validar alerta (admin): o formulário fica logo abaixo do calendário.
function openAlert(n) {
  $('reinforce-status').textContent = '';
  requestAnimationFrame(() => $('side').scrollIntoView({ behavior: 'smooth', block: 'start' }));
}
// Pré-visualização do reforço antes de confirmar.
function agentName() {
  return ($('agent-pick').value === '__outro' ? $('agent').value : $('agent-pick').value)
    .trim()
    .replace(/\s+/g, ' ');
}
function timeText() {
  if ($('time-mode').value === 'manual') {
    const a = $('start').value,
      b = $('end').value,
      f = $('break-start').value,
      t = $('break-end').value;
    if (!a || !b) return '';
    return f && t ? a + '–' + f + ' / ' + t + '–' + b : a + '–' + b;
  }
  const o = $('template').selectedOptions[0];
  return o && o.value ? o.textContent.split(' · ')[0] : '';
}
function renderPreview() {
  const n = selected;
  if (n == null) return;
  const name = agentName(),
    time = timeText();
  $('pv-agent').textContent = name || '—';
  $('pv-day').textContent = firstUpper(namesFmt.format(d(n)));
  $('pv-time').textContent = time || '—';
  const away = awayCrew(n),
    people = crew(n, away),
    sat = needsSaturday(n, people),
    late = pendingCoverage(n, away);
  let eff = '';
  if (name && time && !editing) {
    if (isHol(n))
      eff =
        '✓ Com este reforço o feriado fica com ' +
        (people.length + 1) +
        (people.length + 1 === 1 ? ' agente' : ' agentes') +
        ' na Fila.';
    else if (sat)
      eff =
        (people.length + 1 >= 2
          ? '✓ Com este reforço o sábado fica com '
          : 'Com este reforço o sábado fica com ') +
        (people.length + 1) +
        ' de 2 agentes na Fila.';
    else if (late)
      eff =
        '✓ Com este reforço a Fila fica coberta das 18h às 19h (se o horário cobrir todo o período).';
    else
      eff =
        '✓ ' +
        name +
        ' será adicionado à Fila neste dia (' +
        (people.length + 1) +
        (people.length + 1 === 1 ? ' pessoa escalada' : ' pessoas escaladas') +
        ').';
  }
  $('pv-effect').textContent = eff;
  $('pv-effect').hidden = !eff;
}
$('agent-pick').addEventListener('change', () => {
  const other = $('agent-pick').value === '__outro';
  $('agent-other').hidden = !other;
  $('agent').disabled = !other;
  $('agent').required = other;
  if (other) $('agent').focus();
  renderPreview();
});
$('reinforce').addEventListener('input', renderPreview);
$('reinforce').addEventListener('change', renderPreview);
$('prev').addEventListener('click', () => showMonth(month - 1));
$('next').addEventListener('click', () => showMonth(month + 1));
// Férias (admin): salvas em ferias.json pela API; o calendário relê /api/escala após cada mudança.
let vacList = [],
  vacEditing = null;
const isoFmt = (iso) => fullFmt.format(new Date(iso + 'T00:00:00Z'));
const agentFullName = (id) => {
  const p = sheet.find((q) => q[0] === id);
  return p ? p[1] : id;
};
async function loadVacations() {
  try {
    vacList = await api('GET', 'ferias');
  } catch {
    vacList = [];
  }
}
function renderVacations() {
  const pick = $('vac-agent'),
    keep = pick.value,
    first = el('option', 'Escolha o agente');
  first.value = '';
  pick.replaceChildren(
    first,
    ...[...sheet]
      .sort((x, y) => x[1].localeCompare(y[1], 'pt-BR'))
      .map((p) => {
        const o = el('option', p[1]);
        o.value = p[0];
        return o;
      }),
  );
  pick.value = keep;
  const list = $('vac-list');
  list.replaceChildren();
  if (!vacList.length) {
    const tr = el('tr'),
      td = el('td', 'Nenhuma férias registrada.', 'muted');
    td.colSpan = 4;
    tr.append(td);
    list.append(tr);
    return;
  }
  for (const v of vacList) {
    const tr = el('tr'),
      act = el('td'),
      ed = el('button', 'editar', 'linkbtn'),
      rm = el('button', 'remover', 'linkbtn danger');
    const days = Math.round((Date.parse(v.fim) - Date.parse(v.inicio)) / 86400000) + 1;
    ed.type = rm.type = 'button';
    ed.setAttribute('aria-label', 'Editar férias de ' + agentFullName(v.agente));
    rm.setAttribute('aria-label', 'Remover férias de ' + agentFullName(v.agente));
    ed.addEventListener('click', () => startVacEdit(v));
    rm.addEventListener('click', () => removeVacation(v));
    act.append(ed, ' · ', rm);
    tr.append(
      el('td', agentFullName(v.agente)),
      el('td', isoFmt(v.inicio) + ' a ' + isoFmt(v.fim)),
      el('td', String(days)),
      act,
    );
    list.append(tr);
  }
}
function resetVacForm() {
  vacEditing = null;
  $('vac-form').reset();
  $('vac-cancel').hidden = true;
  $('vac-submit').textContent = 'Adicionar férias';
}
function startVacEdit(v) {
  vacEditing = v.id;
  $('vac-agent').value = v.agente;
  $('vac-start').value = v.inicio;
  $('vac-end').value = v.fim;
  $('vac-cancel').hidden = false;
  $('vac-submit').textContent = 'Salvar alteração';
  $('vac-status').textContent = 'Editando férias de ' + agentFullName(v.agente) + '.';
  $('vac-admin').scrollIntoView({ behavior: 'smooth' });
}
async function refreshVacations(message) {
  await loadEscala();
  await loadVacations();
  showMonth(month, selected);
  renderVacations();
  $('vac-status').textContent = message;
}
async function removeVacation(v) {
  if (
    !confirm(
      'Remover as férias de ' +
        agentFullName(v.agente) +
        ' (' +
        isoFmt(v.inicio) +
        ' a ' +
        isoFmt(v.fim) +
        ')?',
    )
  )
    return;
  try {
    await api('DELETE', 'ferias/' + v.id);
    if (vacEditing === v.id) resetVacForm();
    await refreshVacations('Férias removidas.');
  } catch (e) {
    $('vac-status').textContent = e.message;
  }
}
$('vac-cancel').addEventListener('click', () => {
  resetVacForm();
  $('vac-status').textContent = '';
});
$('vac-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const item = {
    agente: $('vac-agent').value,
    inicio: $('vac-start').value,
    fim: $('vac-end').value,
  };
  if (!item.agente || !item.inicio || !item.fim) {
    $('vac-status').textContent = 'Informe o agente e as duas datas.';
    return;
  }
  if (item.inicio > item.fim) {
    $('vac-status').textContent = 'O primeiro dia não pode ser depois do último.';
    return;
  }
  try {
    const editingNow = !!vacEditing;
    if (editingNow) await api('PUT', 'ferias/' + vacEditing, item);
    else await api('POST', 'ferias', item);
    resetVacForm();
    await refreshVacations(editingNow ? 'Férias atualizadas.' : 'Férias adicionadas.');
  } catch (e) {
    $('vac-status').textContent = e.message;
  }
});
// Folga do DigiSac (admin): escolhe quem folga e quem cobre; salva em folgas-digisac.json pela API.
function fillLeaveSubstitutes(selected) {
  const n = selected,
    titular = $('leave-agent').value,
    people = crew(n, onVacation(n));
  // Quem cobre: agentes da escala que trabalham neste dia (fora o titular e o próprio DigiSac).
  const options = people
    .filter((p) => sheetRow(p[0]) && p[0] !== titular && p[6] !== 'DigiSac')
    .map((p) => [p[0], p[1]])
    .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const keep = leaveOf(n)?.substituto;
  if (keep && keep !== titular && sheetRow(keep) && !options.some((o) => o[0] === keep))
    options.push([keep, sheetRow(keep)[1]]);
  const none = el('option', 'Sem substituto');
  none.value = '';
  const other = el('option', 'Outro (digitar nome)…');
  other.value = '__outro';
  $('leave-sub').replaceChildren(
    none,
    ...options.map(([id, name]) => {
      const o = el('option', name);
      o.value = id;
      return o;
    }),
    other,
  );
  syncLeaveOther();
}
// Férias de vários dias: oferece repetir o substituto nos outros dias úteis ainda descobertos.
function vacationDays(n, agente, accept) {
  const v = onVacation(n).find((x) => x[0] === agente);
  if (!v) return [];
  const days = [];
  for (let k = nOf(v[1]); k <= nOf(v[2]); k++)
    if (k !== n && k >= 0 && !isHol(k) && k % 7 <= 4 && accept(leaveOf(k))) days.push(k);
  return days;
}
const vacationDaysLeft = (n, agente) => vacationDays(n, agente, (r) => !r);
// Outros dias das mesmas férias com o mesmo substituto que o registro aberto (para trocar de uma vez).
const sameSub = (a) => (b) =>
  !!b && b.agente === a.agente && b.substituto === a.substituto && b.substitutoNome === a.substitutoNome;
const vacationDaysSame = (n, rec) => vacationDays(n, rec.agente, sameSub(rec));
function syncLeaveAll() {
  const rec = leaveOf(selected);
  const count = rec
    ? vacationDaysSame(selected, rec).length
    : vacationDaysLeft(selected, $('leave-agent').value).length;
  $('leave-all-text').textContent = rec
    ? 'Trocar também nos outros dias destas férias que têm o mesmo substituto'
    : 'Aplicar aos outros dias úteis destas férias que ainda estão sem substituto';
  const show = count > 0;
  $('leave-all').checked = false; // opcional: só vale para os outros dias se o usuário marcar
  $('leave-all-wrap').hidden = !show;
}
// Mostra o campo de nome só quando "Outro" está escolhido.
function syncLeaveOther() {
  const other = $('leave-sub').value === '__outro';
  $('leave-other-wrap').hidden = !other;
  $('leave-other').disabled = !other;
}
function openLeaveDialog() {
  const n = selected,
    rec = leaveOf(n),
    titulares = digisacTitulares(n, crew(n, onVacation(n))).map((p) => [p[0], p[1]]);
  if (rec && !titulares.some((t) => t[0] === rec.agente))
    titulares.push([rec.agente, agentFullName(rec.agente)]);
  if (!titulares.length) return;
  $('leave-agent').replaceChildren(
    ...titulares.map(([id, name]) => {
      const o = el('option', name);
      o.value = id;
      return o;
    }),
  );
  if (rec) $('leave-agent').value = rec.agente;
  fillLeaveSubstitutes(n);
  if (rec) {
    $('leave-sub').value = rec.substitutoNome ? '__outro' : rec.substituto || '';
    $('leave-other').value = rec.substitutoNome || '';
  } else $('leave-other').value = '';
  syncLeaveOther();
  $('leave-day').textContent = firstUpper(namesFmt.format(d(n)));
  syncLeaveAll();
  $('leave-remove').hidden = !rec;
  $('leave-error').hidden = true;
  $('leave-dialog').showModal();
}
$('leave-open').addEventListener('click', openLeaveDialog);
$('leave-agent').addEventListener('change', () => {
  fillLeaveSubstitutes(selected);
  syncLeaveAll();
});
$('leave-sub').addEventListener('change', () => {
  syncLeaveOther();
  if (!$('leave-other').disabled) $('leave-other').focus();
});
$('leave-cancel').addEventListener('click', () => $('leave-dialog').close());
async function saveLeave(action) {
  const n = selected,
    rec = leaveOf(n);
  try {
    if (action === 'remove') await api('DELETE', 'folgas-digisac/' + rec.id);
    else {
      const outro = $('leave-sub').value === '__outro';
      const item = {
        date: isoOf(n),
        agente: $('leave-agent').value,
        substituto: outro ? '' : $('leave-sub').value,
        substitutoNome: outro ? $('leave-other').value : '',
      };
      if (outro && !item.substitutoNome.trim()) throw new Error('Digite o nome do substituto.');
      if (rec) {
        const others =
          !$('leave-all-wrap').hidden && $('leave-all').checked ? vacationDaysSame(n, rec) : [];
        await api('PUT', 'folgas-digisac/' + rec.id, item);
        for (const k of others) {
          if (item.substituto && onVacation(k).some((v) => v[0] === item.substituto)) continue;
          await api('PUT', 'folgas-digisac/' + leaveOf(k).id, { ...item, date: isoOf(k) });
        }
      } else {
        await api('POST', 'folgas-digisac', item);
        if (!$('leave-all-wrap').hidden && $('leave-all').checked && (item.substituto || item.substitutoNome.trim()))
          for (const k of vacationDaysLeft(n, item.agente)) {
            if (item.substituto && onVacation(k).some((v) => v[0] === item.substituto)) continue;
            await api('POST', 'folgas-digisac', { ...item, date: isoOf(k) });
          }
      }
    }
    $('leave-dialog').close();
    await loadDigisacLeaves();
    showMonth(month, n);
  } catch (e) {
    $('leave-error').textContent = e.message;
    $('leave-error').hidden = false;
  }
}
$('leave-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  saveLeave('save');
});
$('leave-remove').addEventListener('click', () => {
  if (confirm('Remover o substituto do DigiSac de ' + fullFmt.format(d(selected)) + '?')) saveLeave('remove');
});
// Página aberta de um dia para o outro: ao voltar para a aba, repinta "hoje" e os dias passados.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && paintedToday !== null && todayN() !== paintedToday)
    showMonth(month, selected);
});
// Tema: claro por padrão, lua alterna escuro; preferência salva no navegador.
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
$('logout').addEventListener('click', () => {
  localStorage.removeItem(TOKEN_KEY);
  location.href = BASE;
});
(async () => {
  if (ADMIN) {
    if (!token) {
      location.href = BASE + 'login';
      return;
    }
    const me = await api('GET', 'me');
    {
      const tab = document.querySelector('.crc-tabs a[aria-current]');
      if (tab) tab.href = 'admin';
    }
    $('admin-tag').hidden = false;
    $('login-link').hidden = true;
    $('who').hidden = false;
    $('who').textContent = me.user;
    $('logout').hidden = false;
    $('admin').hidden = false;
    $('admin-list').hidden = false;
    $('vac-admin').hidden = false;
    $('dash').hidden = false;
    document.title = 'CRC Escalas · Gestão';
    setTimeout(
      () => {
        localStorage.removeItem(TOKEN_KEY);
        location.href = BASE + 'login?expirou=1';
      },
      Math.max(0, me.exp * 1000 - Date.now()),
    );
  }
  await loadEscala();
  await loadReinforcements();
  await loadDigisacLeaves();
  showMonth(0);
  if (ADMIN) {
    await loadVacations();
    renderAdminList();
    renderVacations();
  }
})();
