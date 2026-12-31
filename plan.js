'use strict';
/* ---------- objectifs qui progressent ---------- */
const GOALS0 = {
  pompes: { id: 'pompes', name: 'Pompes', type: 'pompes', unit: 'reps', period: 'day', perWeek: 7, first: 1, step: 1, every: 'day', max: null, start: '2027-01-01', end: '2027-12-31' },
  etirements: { id: 'etirements', name: 'Étirements', type: 'etirements', unit: 'min', period: 'day', perWeek: 5, first: 5, step: 1, every: 'week', max: 20, start: '2027-01-04', end: '2027-12-31' },
};
const goalDef = id => ({ ...GOALS0[id], ...custom('goals', id) });
const goalIds = () => allIds('goals', GOALS0);
const activeGoals = () => goalIds().map(goalDef).filter(g => !g.off && shown(g.type));
const days = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const periodKey = (g, date) => g.period === 'week' ? monday(date) : date;
// Objectif de la période qui contient « date » (0 hors des dates de l'objectif).
function goalTarget(g, date) {
  const at = g.period === 'week' && monday(date) === monday(g.start) && date < g.start ? g.start : date;
  if (at < g.start || (g.end && at > g.end)) return 0;
  // Une progression hebdomadaire change le lundi.
  const n = g.every === 'week' ? days(monday(g.start), monday(at)) / 7 : days(g.start, at);
  const t = g.first + g.step * n;
  return Math.max(0, g.max == null ? t : Math.min(t, g.max));
}
const amount = (g, e) => e.type !== g.type ? 0 : g.unit === 'min' ? e.duration || 0 : g.unit === 'times' ? 1 : e.count ?? (e.sets || 0) * (e.reps || 0);
function goalSums(g) {
  const sums = new Map();
  for (const e of live()) { const v = amount(g, e); if (v) sums.set(periodKey(g, e.date), (sums.get(periodKey(g, e.date)) || 0) + v); }
  return sums;
}
const goalDone = (g, date) => goalSums(g).get(periodKey(g, date)) || 0;
const goalWord = g => g.unit === 'min' ? 'min' : g.unit === 'times' ? 'séances' : g.name.toLowerCase();
const byWeek = g => g.period === 'day' && g.perWeek < 7;
// Semaine (à partir de son lundi) : jours où l'objectif est atteint, et nombre de jours demandé.
function weekScore(g, mon, sums) {
  let done = 0, open = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(mon, i), t = goalTarget(g, d);
    if (!t) continue;
    open++;
    if ((sums.get(d) || 0) >= t) done++;
  }
  return { done, need: Math.min(g.perWeek, open) };
}
const goalSummary = g => `${g.first} ${g.first === 1 ? goalWord(g).replace(/s$/, '') : goalWord(g)} par ${g.period === 'week' ? 'semaine' : 'jour'}${byWeek(g) ? `, ${g.perWeek} jours sur 7` : ''}`
  + (g.step ? `, ${g.step > 0 ? '+' : ''}${g.step} chaque ${g.every === 'week' ? 'semaine' : 'jour'}` : '') + (g.max != null ? ` (plafond ${g.max})` : '');
function goalLine(g, date) {
  const t = goalTarget(g, date), done = goalDone(g, date);
  return `Objectif ${g.period === 'week' ? 'de la semaine' : 'du jour'} : ${t} ${goalWord(g)} · déjà fait : ${done} · reste : ${Math.max(0, t - done)}`;
}
function goalHeader(date) {
  return activeGoals().filter(g => g.period === 'day').map(g => {
    const done = goalDone(g, date), t = goalTarget(g, date);
    if (!done || (!t && g.unit !== 'reps')) return '';
    return ` · ${done}${t ? '/' + t : ''} ${g.unit === 'min' ? 'min ' : ''}${g.unit === 'min' ? g.name.toLowerCase() : goalWord(g)}`;
  }).join('');
}
const longDate = s => parse(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
function goalCard(g) {
  const date = today(), title = esc(g.name);
  if (date < g.start) return `<div class="card"><b>${title}</b><div>Commence le ${esc(longDate(g.start))} : ${esc(goalSummary(g))}.</div></div>`;
  const t = goalTarget(g, date);
  if (!t) return '';
  const sums = goalSums(g), done = sums.get(periodKey(g, date)) || 0, left = Math.max(0, t - done), week = g.period === 'week';
  let total = 0;
  for (const [k, v] of sums) if (k >= periodKey(g, g.start) && k <= date) total += v;
  let score;
  if (byWeek(g)) {
    let ok = 0, n = 0;
    for (let mon = monday(g.start); mon < monday(date); mon = addDays(mon, 7)) { const s = weekScore(g, mon, sums); n++; if (s.done >= s.need) ok++; }
    const now = weekScore(g, monday(date), sums);
    score = `<b>Cette semaine : ${now.done} / ${now.need} jours</b>${now.done >= now.need ? ' · quota atteint' : ''}${n ? `<br>Semaines réussies : ${ok} sur ${n}` : ''}`;
  } else {
    let ok = 0;
    for (const [k, v] of sums) { const at = week && k < g.start ? g.start : k; if (goalTarget(g, at) && k <= date && v >= goalTarget(g, at)) ok++; }
    const n = week ? days(monday(g.start), monday(date)) / 7 + 1 : days(g.start, date) + 1;
    score = `${week ? 'Semaines réussies' : 'Jours réussis'} : ${ok} sur ${n}`;
  }
  const unit = g.unit === 'min' ? ' min' : '';
  return `<div class="card"><div class="mut">${title} · ${week ? 'cette semaine' : 'aujourd’hui'}</div><div class="big">${done} / ${t}${unit}</div>
    <progress max="${t}" value="${Math.min(done, t)}"></progress>
    <div class="mut">${score}<br>Total depuis le début : ${total} ${goalWord(g)}</div>
    ${!left ? '<div>Objectif atteint.</div>' : `<button data-goal="${esc(g.id)}">${g.unit === 'times' ? 'Une séance de faite' : `J’ai fait les ${left}${unit} restantes`}</button>`}</div>`;
}
const goalCards = () => activeGoals().map(goalCard).join('');

/* ---------- semaine type ---------- */
const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const PLAN0 = [
  [{ type: 'renfo', tpl: 'Antagonistes lundi' }],
  [{ type: 'bloc', note: '60 min max, bleus et rouges' }],
  [{ type: 'bras', note: 'Table 19h–22h : technique et sparring' }],
  [{ type: 'bloc', note: 'Léger, ou repos' }],
  [{ type: 'tractions', note: 'Séance lourde quand elle est prévue' }, { type: 'renfo', tpl: 'Antagonistes vendredi' }],
  [],
  [{ type: 'bras', note: 'Table 14h–17h : Dimanche A ou B' }],
];
const weekPlan = () => custom('plan', 'week')?.days || PLAN0;
const planItems = i => weekPlan()[i].filter(x => shown(x.type));
const todayIndex = () => days(monday(today()), today());
let weekOpen = false;
function planCards() {
  const mon = monday(today()), now = todayIndex(), entries = live();
  const done = (x, i) => entries.some(e => e.type === x.type && e.date === addDays(mon, i));
  const rows = planItems(now).map((x, k) => `<div class="item"><div><b>${esc(typeName(x.type))}</b><br><span class="mut">${esc([x.tpl, x.note].filter(Boolean).join(' · '))}</span></div>
    ${done(x, now) ? '<span class="ok">✓ fait</span>' : ''}<button type="button" class="ghost" data-plan="${k}">Noter</button></div>`).join('');
  return `<div class="card"><div class="mut">Aujourd’hui · ${DAYS[now].toLowerCase()}</div>${rows || '<div>Rien de prévu : repos.</div>'}
    <details data-week-plan ${weekOpen ? 'open' : ''}><summary>Ma semaine type</summary>${DAYS.map((d, i) => `<div class="line${i === now ? ' on' : ''}"><span>${d}</span><span>${planItems(i).map(x => esc(typeName(x.type)) + (i <= now && done(x, i) ? ' ✓' : '')).join(', ') || 'repos'}</span></div>`).join('')}</details></div>`;
}
$('week').addEventListener('toggle', ev => { if (ev.target.dataset.weekPlan !== undefined) weekOpen = ev.target.open; }, true);
$('week').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.dataset.plan !== undefined) {
    const x = planItems(todayIndex())[b.dataset.plan];
    reset(); setType(x.type); prefill();
    if (x.tpl && typeDef(x.type).fields.includes('exercises')) loadTemplate(x.tpl);
    show('add');
  } else if (b.dataset.goal) {
    const g = goalDef(b.dataset.goal), date = today(), left = goalTarget(g, date) - goalDone(g, date);
    if (left <= 0) return;
    const id = newId(), e = { id, type: g.type, date, createdAt: Date.now(), updatedAt: Date.now(), note: '' };
    if (g.unit === 'min') e.duration = left;
    if (g.unit === 'reps') Object.assign(e, { sets: 1, reps: left }, g.type === 'pompes' ? { count: left } : {});
    data.entries[id] = e; persist(); render(); sync();
  }
});

/* ---------- onglet Programme ---------- */
let conf = null;
const checks = (group, items, on) => `<div class="checks">${items.map(([v, l]) => `<label><input type="checkbox" data-g="${group}" value="${esc(v)}" ${on.includes(v) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>`;
function renderProg() {
  $('pullsettings').hidden = !!conf || !shown('tractions');
  renderRows();
  if (conf) return void ($('prog').innerHTML = confForm());
  const row = (t, id, name, sub) => `<div class="item"><div><b>${esc(name)}</b><br><span class="mut">${esc(sub)}</span></div><button type="button" class="ghost" data-conf="${t}" data-id="${esc(id)}">Modifier</button></div>`;
  const goals = goalIds().map(goalDef).map(g => row('goal', g.id, g.name, (g.off ? 'en pause · ' : !shown(g.type) ? 'activité masquée · ' : '') + goalSummary(g))).join('');
  const plan = DAYS.map((d, i) => row('day', String(i), d, planItems(i).map(x => typeName(x.type)).join(', ') || 'repos')).join('');
  const metrics = metricIds().map(metricDef).map(m => row('metric', m.id, m.name, (m.off ? 'masquée · ' : '') + (m.unit || 'sans unité'))).join('');
  $('prog').innerHTML = `<h2>Objectifs</h2><div class="card">${goals}</div>
    <button type="button" class="ghost wide" data-conf="goal">＋ Nouvel objectif</button>
    <h2>Semaine type</h2><div class="card">${plan}</div>
    ${custom('plan', 'week') ? '<button type="button" class="ghost wide" data-act="resetplan">Revenir à la semaine d’origine</button>' : ''}
    <h2>Mesures</h2><div class="card">${metrics}</div>
    <button type="button" class="ghost wide" data-conf="metric">＋ Nouvelle mesure</button>
    <h2>Activités</h2><div class="card">${typeIds().map(id => row('type', id, typeName(id), (shown(id) ? '' : 'masquée · ') + (typeDef(id).zones.map(zoneShort).join(', ') || 'aucune douleur suivie'))).join('')}</div>
    <button type="button" class="ghost wide" data-conf="type">＋ Nouvelle activité</button>
    <h2>Douleurs suivies</h2><div class="card">${zoneIds().map(id => row('zone', id, zoneName(id), typeIds().filter(t => shown(t) && typeDef(t).zones.includes(id)).map(typeName).join(', ') || 'suivie nulle part')).join('')}</div>
    <button type="button" class="ghost wide" data-conf="zone">＋ Nouvelle douleur à suivre</button>`;
}
// La fiche d'une activité. from.lib : on revient à l'onglet Exercices ; from.goal : à l'objectif en cours de saisie.
function editType(id, from = {}) {
  const d = id ? typeDef(id) : { name: '', fields: from.fields || ['duration'], zones: [] };
  conf = { t: 'type', key: id, name: d.name, show: !d.hidden, fields: [...d.fields], zones: [...d.zones], from };
  show('prog');
}
const buttons = (builtinEdited, deletable) => `<p class="warn" id="confmsg" role="status"></p>
    <button type="button" class="wide" data-act="save">Enregistrer</button>
    <button type="button" class="ghost wide" data-act="cancel">Annuler</button>
    ${builtinEdited ? '<button type="button" class="ghost wide" data-act="reset">Revenir à l’original</button>' : ''}
    ${deletable ? '<button type="button" class="ghost wide" data-act="delete">Supprimer</button>' : ''}`;
const options = (items, current) => items.map(([v, l]) => `<option value="${esc(v)}" ${v === current ? 'selected' : ''}>${esc(l)}</option>`).join('');
const field = (key, label, value, attrs) => `<label>${label} <input data-c="${key}" value="${esc(value)}" ${attrs}></label>`;
const NUMBER = 'type="number" min="0" step="any" inputmode="decimal"';
function goalForm() {
  const c = conf, select = (key, label, items) => `<label>${label} <select data-c="${key}">${options(items, c[key])}</select></label>`;
  return `<h2>${esc(c.key ? goalDef(c.key).name : 'Nouvel objectif')}</h2>
    ${field('name', 'Nom', c.name, 'maxlength="40"')}
    ${select('type', 'Activité', [...typeIds().filter(t => shown(t) || t === c.type).map(t => [t, typeName(t)]), ['__new', '＋ Nouvelle activité…']])}
    <div class="row">${select('unit', 'On compte', [['min', 'Minutes'], ['reps', 'Répétitions'], ['times', 'Séances']])}${select('period', 'Objectif', [['day', 'Par jour'], ['week', 'Par semaine']])}</div>
    <div class="row">${field('first', 'Au départ', c.first, NUMBER)}${field('step', 'On ajoute', c.step, 'type="number" step="any" inputmode="decimal"')}${select('every', 'Chaque', [['week', 'semaine'], ['day', 'jour']])}</div>
    <div class="row">${field('max', 'Plafond (facultatif)', c.max ?? '', NUMBER)}${c.period === 'day' ? field('perWeek', 'Jours par semaine', c.perWeek, 'type="number" min="1" max="7" inputmode="numeric"') : ''}</div>
    <div class="row">${field('start', 'Début', c.start, 'type="date"')}${field('end', 'Fin (facultatif)', c.end ?? '', 'type="date"')}</div>
    <div class="checks"><label><input type="checkbox" data-c="on" ${c.on ? 'checked' : ''}> Objectif actif</label></div>
    ${buttons(!!GOALS0[c.key] && !!custom('goals', c.key), !!c.key && !GOALS0[c.key])}`;
}
function dayForm() {
  const c = conf, types = typeIds().filter(shown).map(t => [t, typeName(t)]);
  const items = c.items.map((x, i) => `<div class="ex">
    <label class="full">Activité <select data-item="${i}" data-k="type">${options(types, x.type)}</select></label>
    ${typeDef(x.type).fields.includes('exercises') ? `<label class="full">Séance type <select data-item="${i}" data-k="tpl">${options([['', 'Aucune'], ...tplNames(x.type).map(n => [n, n])], x.tpl || '')}</select></label>` : ''}
    <label class="full">Note <input data-item="${i}" data-k="note" maxlength="80" value="${esc(x.note || '')}"></label>
    <button type="button" class="ghost" data-rm="${i}">Retirer</button></div>`).join('');
  return `<h2>${DAYS[c.day]}</h2>${items || '<p class="mut">Repos.</p>'}
    <label>Ajouter <select data-addline>${options([['', 'Choisir…'], ...types], '')}</select></label>${buttons(false, false)}`;
}
function rowForm() {
  const c = conf, grips = ['Neutre', 'Supination', 'Pronation', 'Large'];
  const fridays = [...new Set(PROGRAM.map(r => r.friday))];
  return `<h2>${esc(PROGRAM[c.i].label)}</h2>
    <div class="row">${field('reps', 'Répétitions', c.reps, NUMBER)}${field('load', 'Lest (kg)', c.load, NUMBER)}</div>
    <label>Prise <select data-c="grip">${options(grips.map(g => [g, g]), c.grip)}</select></label>
    <label>Vendredi <select data-c="friday">${options(fridays.map(f => [f, f]), c.friday)}</select></label>
    <div class="checks"><label><input type="checkbox" data-c="shift" ${c.shift ? 'checked' : ''}> Appliquer le même écart de lest à toutes les semaines suivantes (hors légères)</label></div>
    ${buttons(!!custom('rows', String(c.i)), false)}`;
}
function metricForm() {
  const c = conf;
  return `<h2>${esc(c.key ? metricDef(c.key).name : 'Nouvelle mesure')}</h2>
    ${field('name', 'Nom', c.name, 'maxlength="40"')}${field('unit', 'Unité (cm, kg, secondes…)', c.unit, 'maxlength="15"')}
    <label>On progresse quand la valeur <select data-c="better">${options([['high', 'monte'], ['low', 'descend'], ['', 'peu importe']], c.better)}</select></label>
    <div class="checks"><label><input type="checkbox" data-c="on" ${c.on ? 'checked' : ''}> Proposée dans Suivi</label></div>
    ${buttons(!!METRICS0[c.key] && !!custom('metrics', c.key), !!c.key && !METRICS0[c.key])}`;
}
function saveMetric() {
  const c = conf, name = c.name.trim();
  if (!name) return void ($('confmsg').textContent = 'Donne un nom.');
  const id = c.key || 'metric_' + newId();
  const added = !c.key || (metricDef(id).off && c.on);
  data.lib.metrics[id] = { id, name, unit: c.unit.trim(), better: c.better, off: !c.on, help: METRICS0[id]?.help || '', updatedAt: Date.now() };
  // Une nouvelle mesure apparaît tout de suite dans les courbes.
  if (added) data.lib.plan.charts = { id: 'charts', list: [...curveList().filter(k => k !== 'metric:' + id), 'metric:' + id], updatedAt: Date.now() };
  closeConf(true);
}
function renderRows() {
  const current = weekInfo(today()).i, changed = Object.values(data.lib.rows).some(v => !v.reset);
  $('rows').innerHTML = PROGRAM.map((_, i) => {
    const r = progRow(i);
    return `<button type="button" class="line${i === current ? ' on' : ''}" data-row="${i}"><span>${esc(r.label)}${custom('rows', String(i)) ? ' *' : ''}</span><span>${r.reps} × +${r.load} kg · ${esc(r.grip.toLowerCase())}</span></button>`;
  }).join('') + (changed ? '<button type="button" class="ghost wide" data-act="resetrows">Revenir au tableau d’origine</button>' : '');
}
function confForm() {
  if (conf.t === 'goal') return goalForm();
  if (conf.t === 'day') return dayForm();
  if (conf.t === 'row') return rowForm();
  if (conf.t === 'metric') return metricForm();
  const c = conf, isType = c.t === 'type', builtin = !!(isType ? TYPE_DEFS : ZONES0)[c.key];
  const body = isType
    ? `<div class="checks"><label><input type="checkbox" data-c="show" ${c.show ? 'checked' : ''}> Proposée dans Séance</label></div>
      ${c.key === 'tractions' || c.key === 'pompes' ? '<p class="hint">La masquer masque aussi son programme.</p>' : ''}
      ${TYPE_DEFS[c.key]?.fixed ? '' : `<h2>Ce qu’on note</h2>${checks('fields', Object.entries(FIELDS), c.fields)}`}
      <h2>Douleurs suivies</h2>${checks('zones', zoneIds().map(z => [z, zoneName(z)]), c.zones)}`
    : `<h2>Dans quelles activités ?</h2>${checks('types', typeIds().map(t => [t, typeName(t)]), c.types)}`;
  return `<h2>${c.key ? esc(isType ? typeName(c.key) : zoneName(c.key)) : isType ? 'Nouvelle activité' : 'Nouvelle douleur à suivre'}</h2>
    <label>Nom <input data-c="name" maxlength="40" value="${esc(c.name)}"></label>${body}
    <p class="warn" id="confmsg" role="status"></p>
    <button type="button" class="wide" data-act="save">Enregistrer</button>
    <button type="button" class="ghost wide" data-act="cancel">Annuler</button>
    ${builtin && custom(isType ? 'types' : 'zones', c.key) ? '<button type="button" class="ghost wide" data-act="reset">Revenir à l’original</button>' : ''}
    ${c.key && !builtin ? '<button type="button" class="ghost wide" data-act="delete">Supprimer</button>' : ''}`;
}
function closeConf(changed) {
  const { from = {}, made } = conf || {};
  conf = null;
  if (changed) { persist(); if (!editing) reset(); render(); sync(); }
  if (from.goal) conf = { ...from.goal, ...(made ? { type: made } : {}) };
  if (from.lib) { if (made && exCats().includes(made)) libCat = made; return show('lib'); }
  renderProg(); scrollTo(0, 0);
}
function saveGoal() {
  const c = conf, fail = t => { $('confmsg').textContent = t; }, name = c.name.trim();
  const n = v => v === '' || v == null ? null : Number(v), fields = typeDef(c.type).fields;
  const g = { id: c.key || 'goal_' + newId(), name, type: c.type, unit: c.unit, period: c.period, every: c.every, off: !c.on,
    first: n(c.first), step: n(c.step) ?? 0, max: n(c.max), perWeek: c.period === 'week' ? 7 : n(c.perWeek) ?? 7, start: c.start, end: c.end || null, updatedAt: Date.now() };
  if (!name) return fail('Donne un nom.');
  if (!(g.first > 0)) return fail('La valeur de départ doit être supérieure à 0.');
  if (!(g.perWeek >= 1 && g.perWeek <= 7)) return fail('Entre 1 et 7 jours par semaine.');
  if (!g.start) return fail('Choisis une date de début.');
  if (g.end && g.end < g.start) return fail('La fin est avant le début.');
  if (g.max != null && g.max < g.first) return fail('Le plafond est sous la valeur de départ.');
  if (g.unit === 'min' && !fields.includes('duration')) return fail('Cette activité ne note pas de durée : ajoute-la dans ses réglages.');
  if (g.unit === 'reps' && c.type !== 'pompes' && !fields.includes('reps')) return fail('Cette activité ne note pas de répétitions : ajoute-les dans ses réglages.');
  data.lib.goals[g.id] = g;
  closeConf(true);
}
function saveDay() {
  const list = weekPlan().map(d => d.map(x => ({ ...x })));
  list[conf.day] = conf.items.map(x => ({ type: x.type, tpl: typeDef(x.type).fields.includes('exercises') ? x.tpl || '' : '', note: (x.note || '').trim() }));
  data.lib.plan.week = { id: 'week', days: list, updatedAt: Date.now() };
  closeConf(true);
}
function saveRow() {
  const c = conf, reps = Number(c.reps), load = Number(c.load), now = Date.now();
  if (!(Number.isInteger(reps) && reps > 0 && reps <= 300) || c.load === '' || !(load >= 0 && load <= 200)) return void ($('confmsg').textContent = 'Vérifie les répétitions et le lest.');
  const delta = load - progRow(c.i).load;
  data.lib.rows[c.i] = { id: String(c.i), reps, load, grip: c.grip, friday: c.friday, updatedAt: now };
  if (c.shift && delta) for (let j = c.i + 1; j < PROGRAM.length; j++) {
    const r = progRow(j);
    if (!r.light) data.lib.rows[j] = { id: String(j), reps: r.reps, load: Math.max(0, r.load + delta), grip: r.grip, friday: r.friday, updatedAt: now };
  }
  closeConf(true);
}
function saveConf() {
  if (conf.t === 'goal') return saveGoal();
  if (conf.t === 'day') return saveDay();
  if (conf.t === 'row') return saveRow();
  if (conf.t === 'metric') return saveMetric();
  const c = conf, isType = c.t === 'type', name = c.name.trim(), now = Date.now();
  const fail = t => { $('confmsg').textContent = t; };
  if (!name) return fail('Donne un nom.');
  const others = (isType ? typeIds() : zoneIds()).filter(id => id !== c.key);
  if (others.some(id => (isType ? typeName(id) : zoneName(id)).toLowerCase() === name.toLowerCase())) return fail('Ce nom existe déjà.');
  const id = c.key || (isType ? 'type_' : 'zone_') + newId();
  if (isType) {
    if (!c.show && !others.some(shown)) return fail('Garde au moins une activité.');
    data.lib.types[id] = { id, name, hidden: !c.show, fields: c.fields, zones: c.zones, updatedAt: now };
    c.made = id;
  } else {
    data.lib.zones[id] = { id, name, updatedAt: now };
    for (const t of typeIds()) {
      const d = typeDef(t), want = c.types.includes(t);
      if (d.zones.includes(id) !== want) data.lib.types[t] = { id: t, name: d.name, hidden: !!d.hidden, fields: d.fields, zones: want ? [...d.zones, id] : d.zones.filter(z => z !== id), updatedAt: now };
    }
  }
  closeConf(true);
}
$('prog').addEventListener('input', ev => {
  const { c, g, item, k } = ev.target.dataset, el = ev.target;
  if (item !== undefined) conf.items[item][k] = el.value;
  if (c && el.value !== '__new') conf[c] = el.type === 'checkbox' ? el.checked : el.value;
  if (g) conf[g] = el.checked ? [...conf[g], el.value] : conf[g].filter(v => v !== el.value);
});
// Ces choix changent les champs affichés.
$('prog').addEventListener('change', ev => {
  const el = ev.target;
  if (el.value === '__new') return editType(null, { goal: conf });
  if (el.dataset.addline !== undefined && el.value) conf.items.push({ type: el.value, tpl: '', note: '' });
  else if (el.dataset.k === 'type') conf.items[el.dataset.item] = { type: el.value, tpl: '', note: conf.items[el.dataset.item].note };
  else if (el.dataset.c !== 'period') return;
  renderProg();
});
$('rows').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.dataset.act === 'resetrows') {
    if (b.textContent !== 'Sûr ? Appuie encore') { b.textContent = 'Sûr ? Appuie encore'; return; }
    for (const [k, v] of Object.entries(data.lib.rows)) if (!v.reset) data.lib.rows[k] = { id: k, reset: true, updatedAt: Date.now() };
    return closeConf(true);
  }
  const i = Number(b.dataset.row), r = progRow(i);
  conf = { t: 'row', i, reps: r.reps, load: r.load, grip: r.grip, friday: r.friday, shift: false };
  renderProg(); scrollTo(0, 0);
});
$('prog').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  const { conf: t, id, act, rm } = b.dataset;
  if (rm !== undefined) { conf.items.splice(Number(rm), 1); renderProg(); }
  else if (act === 'resetplan') {
    data.lib.plan.week = { id: 'week', reset: true, updatedAt: Date.now() };
    closeConf(true);
  } else if (t === 'goal') {
    const g = id ? goalDef(id) : { name: '', type: typeIds().find(x => shown(x) && typeDef(x).fields.includes('duration')), unit: 'min', period: 'day', perWeek: 7, first: 5, step: 1, every: 'week', max: null, start: today(), end: null };
    conf = { ...g, t, key: id || null, on: !g.off };
    renderProg(); scrollTo(0, 0);
  } else if (t === 'metric') {
    const m = id ? metricDef(id) : { name: '', unit: '', better: 'high' };
    conf = { t, key: id || null, name: m.name, unit: m.unit, better: m.better, on: !m.off };
    renderProg(); scrollTo(0, 0);
  } else if (t === 'day') {
    conf = { t, day: Number(id), items: planItems(Number(id)).map(x => ({ ...x })) };
    renderProg(); scrollTo(0, 0);
  } else if (t === 'type') {
    editType(id || null);
  } else if (t === 'zone') {
    conf = { t, key: id || null, name: id ? zoneName(id) : '', types: id ? typeIds().filter(x => typeDef(x).zones.includes(id)) : [] };
    renderProg(); scrollTo(0, 0);
  } else if (act === 'save') saveConf();
  else if (act === 'cancel') closeConf(false);
  else if (act === 'delete' || act === 'reset') {
    if (act === 'delete' && b.textContent === 'Supprimer') { b.textContent = 'Sûr ? Appuie encore'; return; }
    if (['row', 'goal', 'metric'].includes(conf.t)) {
      const part = { row: 'rows', goal: 'goals', metric: 'metrics' }[conf.t], key = conf.t === 'row' ? String(conf.i) : conf.key;
      data.lib[part][key] = act === 'delete' ? { id: key, name: conf.name, deleted: true, updatedAt: Date.now() } : { id: key, reset: true, updatedAt: Date.now() };
      return closeConf(true);
    }
    const part = conf.t === 'type' ? 'types' : 'zones', key = conf.key;
    if (act === 'delete' && part === 'types' && !typeIds().some(x => x !== key && shown(x))) return void ($('confmsg').textContent = 'Garde au moins une activité.');
    const keep = part === 'types' ? { fields: typeDef(key).fields, zones: typeDef(key).zones, name: typeName(key) } : { name: zoneName(key) };
    data.lib[part][key] = act === 'delete' ? { id: key, ...keep, deleted: true, updatedAt: Date.now() } : { id: key, name: keep.name, reset: true, updatedAt: Date.now() };
    closeConf(true);
  }
});

/* ---------- flèche retour du téléphone ---------- */
for (const ev of ['input', 'change']) $('form').addEventListener(ev, () => { dirty = true; });
for (const id of ['templates', 'exlist', 'moves']) $(id).addEventListener('click', ev => { if (ev.target.closest('button')) dirty = true; });
let guard = !!history.state?.suivi;
// Le navigateur ignore les entrées d'historique ajoutées sans geste : on arme à l'appui.
const armBack = () => { if (!guard) { history.pushState({ suivi: 1 }, ''); guard = true; } };
for (const ev of ['pointerup', 'keydown']) addEventListener(ev, armBack, true);
addEventListener('popstate', () => {
  guard = false;
  document.activeElement?.blur();
  const tab = ['add', 'week', 'log', 'lib', 'prog', 'set'].find(t => !$('tab-' + t).hidden);
  if (tab === 'prog' && conf) closeConf();
  else if (tab === 'lib' && draft) closeDraft();
  else if (tab !== 'add') show('add');
  else if (editing || dirty) {
    reset();
    $('msg').textContent = 'Saisie annulée.';
    setTimeout(() => $('msg').textContent = '', 2500);
  } else return history.back(); // rien à annuler : on laisse sortir
  armBack();
});

reset(); render(); fillSettings(); sync();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
