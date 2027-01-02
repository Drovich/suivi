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
  if (!(g.first > 0)) return 0; // objectif sans cible globale
  const at = g.period === 'week' && monday(date) === monday(g.start) && date < g.start ? g.start : date;
  if (at < g.start || (g.end && at > g.end)) return 0;
  // Une progression hebdomadaire change le lundi.
  const n = g.every === 'week' ? days(monday(g.start), monday(at)) / 7 : days(g.start, at);
  const t = g.first + g.step * n;
  return Math.max(0, Math.round((g.max == null ? t : Math.min(t, g.max)) * 100) / 100);
}
// Un objectif peut avoir une cible globale et des cibles par exercice (parts), qui partagent période, dates et rythme.
// Chaque cible devient un petit objectif autonome : { ...g, ex: nom de l'exercice, unit, first, step, max }.
const EX_UNITS = [['reps', 'Répétitions'], ['s', 'Secondes'], ['sets', 'Séries'], ['kg', 'Charge max (kg)']];
const EX_WORDS = { reps: 'reps', s: 's', sets: 'séries', kg: 'kg' };
const subGoals = g => !g.parts?.length ? [g] : [...(g.first > 0 ? [{ ...g, parts: undefined }] : []),
  ...g.parts.map(p => ({ ...g, parts: undefined, ex: p.name, unit: p.unit, first: p.first, step: p.step ?? 0, max: p.max ?? null }))];
const plain = v => String(Math.round(v * 100) / 100).replace('.', ',');
function exAmount(g, e) {
  let total = 0;
  for (const m of e.ex || []) {
    if (m.name !== g.ex || (e.open && !m.log)) continue; // prévu mais pas encore fait
    const unit = m.u ?? exCols(e.type, m.name).count, log = m.log, n = log ? log.length : m.sets ?? 1;
    const sum = log ? log.reduce((t, x) => t + x.r, 0) : n * (m.reps || 0);
    if (g.unit === 'kg') total = Math.max(total, m.load || 0);
    else if (g.unit === 'sets') total += n;
    else if (g.unit === 'reps') total += unit === 'reps' ? sum : 0;
    else total += unit === 's' ? sum : log ? log.reduce((t, x) => t + held(x), 0) : sum * (m.p ?? tempoOf(e.type, m.name));
  }
  return total;
}
const amount = (g, e) => e.type !== g.type ? 0 : g.ex ? exAmount(g, e) : g.unit === 'min' ? e.duration || 0 : g.unit === 'times' ? 1 : e.count ?? (e.sets || 0) * (e.reps || 0);
function goalSums(g) {
  const sums = new Map();
  for (const e of live()) {
    const v = amount(g, e), k = periodKey(g, e.date);
    if (v) sums.set(k, g.ex && g.unit === 'kg' ? Math.max(sums.get(k) || 0, v) : (sums.get(k) || 0) + v);
  }
  return sums;
}
// Où en est chaque cible, pour la période qui contient « date ».
function goalState(g, date, tracks = subGoals(g).map(x => [x, goalSums(x)])) {
  const list = tracks.map(([x, sums]) => ({ x, t: goalTarget(x, date), done: sums.get(periodKey(x, date)) || 0 })).filter(p => p.t);
  return { list, met: list.filter(p => p.done >= p.t).length, all: list.length > 0 && list.every(p => p.done >= p.t) };
}
const goalDone = (g, date) => goalSums(g).get(periodKey(g, date)) || 0;
const goalWord = g => g.ex ? EX_WORDS[g.unit] : g.unit === 'min' ? 'min' : g.unit === 'times' ? 'séances' : g.name.toLowerCase();
const byWeek = g => g.period === 'day' && g.perWeek < 7;
// Semaine (à partir de son lundi) : jours où l'objectif est atteint, et nombre de jours demandé.
function weekScore(g, mon, tracks) {
  let done = 0, open = 0;
  for (let i = 0; i < 7; i++) {
    const state = goalState(g, addDays(mon, i), tracks);
    if (!state.list.length) continue;
    open++;
    if (state.all) done++;
  }
  return { done, need: Math.min(g.perWeek, open) };
}
function goalSummary(g) {
  const n = g.parts?.length || 0, rhythm = `par ${g.period === 'week' ? 'semaine' : 'jour'}${byWeek(g) ? `, ${g.perWeek} jours sur 7` : ''}`;
  if (!(g.first > 0)) return `${n} cible${n > 1 ? 's' : ''} par exercice, ${rhythm}`;
  return `${g.first} ${g.first === 1 ? goalWord(g).replace(/s$/, '') : goalWord(g)} ${rhythm}`
    + (g.step ? `, ${g.step > 0 ? '+' : ''}${g.step} chaque ${g.every === 'week' ? 'semaine' : 'jour'}` : '') + (g.max != null ? ` (plafond ${g.max})` : '') + (n ? ` · + ${n} exercice${n > 1 ? 's' : ''}` : '');
}
function goalLine(g, date) {
  const when = g.period === 'week' ? 'de la semaine' : 'du jour';
  if (!g.parts?.length) {
    const t = goalTarget(g, date), done = goalDone(g, date);
    return `Objectif ${when} : ${t} ${goalWord(g)} · déjà fait : ${done} · reste : ${Math.max(0, t - done)}`;
  }
  const { list, met } = goalState(g, date);
  return `Objectifs ${when} : ${met} / ${list.length} atteint${met > 1 ? 's' : ''} · ${list.map(p => `${p.x.ex || 'au total'} ${plain(p.done)}/${plain(p.t)} ${goalWord(p.x)}${p.done >= p.t ? ' ✓' : ''}`).join(' · ')}`;
}
function goalHeader(date) {
  return activeGoals().filter(g => g.period === 'day').map(g => {
    if (g.parts?.length) {
      const { list, met } = goalState(g, date);
      return list.some(p => p.done) ? ` · ${g.name} : ${met}/${list.length} objectifs` : '';
    }
    const done = goalDone(g, date), t = goalTarget(g, date);
    if (!done || (!t && g.unit !== 'reps')) return '';
    return ` · ${done}${t ? '/' + t : ''} ${g.unit === 'min' ? 'min ' : ''}${g.unit === 'min' ? g.name.toLowerCase() : goalWord(g)}`;
  }).join('');
}
const longDate = s => parse(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
function goalCard(g) {
  const date = today(), title = esc(g.name);
  if (date < g.start) return `<div class="card"><b>${title}</b><div>Commence le ${esc(longDate(g.start))} : ${esc(goalSummary(g))}.</div></div>`;
  const tracks = subGoals(g).map(x => [x, goalSums(x)]), state = goalState(g, date, tracks);
  if (!state.list.length) return '';
  const week = g.period === 'week';
  let score;
  if (byWeek(g)) {
    let ok = 0, n = 0;
    for (let mon = monday(g.start); mon < monday(date); mon = addDays(mon, 7)) { const s = weekScore(g, mon, tracks); n++; if (s.done >= s.need) ok++; }
    const now = weekScore(g, monday(date), tracks);
    score = `<b>Cette semaine : ${now.done} / ${now.need} jours</b>${now.done >= now.need ? ' · quota atteint' : ''}${n ? `<br>Semaines réussies : ${ok} sur ${n}` : ''}`;
  } else {
    let ok = 0;
    for (const k of new Set(tracks.flatMap(([, sums]) => [...sums.keys()]))) if (k <= date && goalState(g, week && k < g.start ? g.start : k, tracks).all) ok++;
    const n = week ? days(monday(g.start), monday(date)) / 7 + 1 : days(g.start, date) + 1;
    score = `${week ? 'Semaines réussies' : 'Jours réussis'} : ${ok} sur ${n}`;
  }
  const head = `<div class="card"><div class="mut">${title} · ${week ? 'cette semaine' : 'aujourd’hui'}</div>`;
  if (g.parts?.length) {
    const { list, met, all } = state;
    return `${head}<div class="big">${met} / ${list.length} objectif${list.length > 1 ? 's' : ''}</div>
      ${list.map(p => `<div class="target${p.done >= p.t ? ' ok' : ''}"><span>${p.done >= p.t ? '✓ ' : ''}${esc(p.x.ex || 'Au total')}</span><span>${plain(p.done)} / ${plain(p.t)} ${esc(goalWord(p.x))}</span><progress max="${p.t}" value="${Math.min(p.done, p.t)}"></progress></div>`).join('')}
      <div class="mut">${score}</div>
      ${all ? '<div>Tout est atteint.</div>' : `<button data-goalnote="${esc(g.id)}">Noter la séance</button>`}</div>`;
  }
  const { t, done } = state.list[0], left = Math.max(0, t - done), sums = tracks[0][1];
  let total = 0;
  for (const [k, v] of sums) if (k >= periodKey(g, g.start) && k <= date) total += v;
  const unit = g.unit === 'min' ? ' min' : '';
  return `${head}<div class="big">${done} / ${t}${unit}</div>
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
  if (b.dataset.versprog !== undefined) return show('prog');
  if (b.dataset.plan !== undefined) {
    const x = planItems(todayIndex())[b.dataset.plan];
    reset(); setType(x.type); prefill();
    if (x.tpl && typeDef(x.type).fields.includes('exercises')) loadTemplate(x.tpl);
    show('add');
  } else if (b.dataset.goalnote) {
    const g = goalDef(b.dataset.goalnote);
    reset(); if (type !== g.type) { setType(g.type); prefill(); resume(); }
    for (const p of goalState(g, today()).list) if (p.x.ex && p.done < p.t && !moves.some(m => m.name === p.x.ex)) moves.push(newMove(p.x.ex));
    drawMoves(); show('add');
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
  conf = { t: 'type', key: id, name: d.name, show: !d.hidden, fields: [...new Set([...d.fields, ...(from.add ? [from.add] : [])])], zones: [...d.zones], from };
  show('prog');
}
// La fiche d'un exercice, ouverte depuis une cible : on revient à l'objectif ensuite.
function editExo(cat, key, part, cols = {}) {
  libCat = cat; draft = exoDraft(cat, key);
  Object.assign(draft.cols, cols); draft.part = part;
  show('lib');
}
const buttons = (builtinEdited, deletable) => `<p class="warn" id="confmsg" role="status"></p>
    <button type="button" class="wide" data-act="save">Enregistrer</button>
    <button type="button" class="ghost wide" data-act="cancel">Annuler</button>
    ${builtinEdited ? '<button type="button" class="ghost wide" data-act="reset">Revenir à l’original</button>' : ''}
    ${deletable ? '<button type="button" class="ghost wide" data-act="delete">Supprimer</button>' : ''}`;
const options = (items, current) => items.map(([v, l]) => `<option value="${esc(v)}" ${v === current ? 'selected' : ''}>${esc(l)}</option>`).join('');
const field = (key, label, value, attrs) => `<label>${label} <input data-c="${key}" value="${esc(value)}" ${attrs}></label>`;
const NUMBER = 'type="number" min="0" step="any" inputmode="decimal"';
// Ce qui empêcherait une cible d'avancer : ce que l'activité ou l'exercice ne note pas.
function globalGap(c) {
  const d = typeDef(c.type);
  if (c.first === '' || c.first == null) return null;
  if (c.unit === 'min' && !d.fields.includes('duration')) return { text: `${typeName(c.type)} ne note pas de durée.`, add: d.fixed ? null : 'duration' };
  if (c.unit === 'reps' && !['pompes', 'tractions'].includes(c.type) && !d.fields.includes('reps')) return { text: `${typeName(c.type)} ne note pas de répétitions pour toute la séance.`, add: d.fixed ? null : 'reps' };
  return null;
}
function partGap(c, p) {
  if (!p.name) return null;
  const k = exCols(c.type, p.name);
  if (p.unit === 'kg' && !k.load) return { text: `${p.name} ne note pas de lest.`, col: 'load', set: true };
  if (p.unit === 'sets' && !k.sets) return { text: `${p.name} ne note pas de séries.`, col: 'sets', set: true };
  if (p.unit === 'reps' && k.count !== 'reps') return { text: `${p.name} ne compte pas de répétitions.`, col: 'count', set: 'reps' };
  if (p.unit === 's' && !k.count) return { text: `${p.name} ne note ni secondes ni répétitions.`, col: 'count', set: 's' };
  return null;
}
function partsForm(c) {
  const d = typeDef(c.type);
  if (d.fixed) return '';
  if (!d.fields.includes('exercises')) return `<h2>Par exercice</h2><p class="hint">${esc(typeName(c.type))} n’a pas de liste d’exercices.</p><button type="button" class="ghost wide" data-fixtype="exercises">Modifier l’activité pour en ajouter une</button>`;
  return `<h2>Par exercice</h2>${c.parts.map((p, i) => {
    const gap = partGap(c, p), names_ = exNames(c.type), sel = (k, items) => `<select data-part="${i}" data-k="${k}">${options(items, p[k])}</select>`;
    const input = (k, label) => `<label>${label} <input type="number" step="any" ${k === 'step' ? '' : 'min="0"'} inputmode="decimal" data-part="${i}" data-k="${k}" value="${esc(p[k])}"></label>`;
    return `<div class="ex"><label class="full">Exercice ${sel('name', [['', 'Choisir…'], ...[...new Set([...names_, ...(p.name ? [p.name] : [])])].map(n => [n, n]), ['__newexo', '＋ Nouvel exercice…']])}</label>
      <label class="full">On compte ${sel('unit', EX_UNITS)}</label>${input('first', 'Au départ')}${input('step', 'On ajoute')}${input('max', 'Plafond')}
      <button type="button" class="ghost" data-rmpart="${i}" aria-label="Retirer">✕</button>
      ${gap ? `<p class="warn full">${esc(gap.text)}</p><button type="button" class="ghost" data-fixexo="${i}">Modifier l’exercice</button>` : ''}</div>`;
  }).join('')}<button type="button" class="ghost wide" data-addpart>＋ Cible sur un exercice</button>`;
}
function goalForm() {
  const c = conf, select = (key, label, items) => `<label>${label} <select data-c="${key}">${options(items, c[key])}</select></label>`, gap = globalGap(c), many = c.parts.length;
  return `<h2>${esc(c.key ? goalDef(c.key).name : 'Nouvel objectif')}</h2>
    ${field('name', 'Nom', c.name, 'maxlength="40"')}
    ${select('type', 'Activité', [...typeIds().filter(t => shown(t) || t === c.type).map(t => [t, typeName(t)]), ['__new', '＋ Nouvelle activité…']])}
    <div class="row">${select('unit', 'On compte', [['min', 'Minutes'], ['reps', 'Répétitions'], ['times', 'Séances']])}${select('period', 'Objectif', [['day', 'Par jour'], ['week', 'Par semaine']])}</div>
    <div class="row">${field('first', 'Au départ', c.first ?? '', NUMBER)}${field('step', 'On ajoute', c.step, 'type="number" step="any" inputmode="decimal"')}${select('every', 'Chaque', [['week', 'semaine'], ['day', 'jour']])}</div>
    <div class="row">${field('max', 'Plafond (facultatif)', c.max ?? '', NUMBER)}${c.period === 'day' ? field('perWeek', 'Jours par semaine', c.perWeek, 'type="number" min="1" max="7" inputmode="numeric"') : ''}</div>
    ${many ? '<p class="hint">« Au départ » vide : pas de cible pour l’ensemble, seulement celles par exercice.</p>' : ''}
    ${gap ? `<p class="warn">${esc(gap.text)}</p>${gap.add ? `<button type="button" class="ghost wide" data-fixtype="${gap.add}">Modifier l’activité</button>` : ''}` : ''}
    ${partsForm(c)}
    <div class="row">${field('start', 'Début', c.start, 'type="date"')}${field('end', 'Fin (facultatif)', c.end ?? '', 'type="date"')}</div>
    <div class="checks"><label><input type="checkbox" data-c="on" ${c.on ? 'checked' : ''}> Objectif actif</label></div>
    ${buttons(!!GOALS0[c.key] && !!custom('goals', c.key), !!c.key && !GOALS0[c.key])}`;
}
// L'activité change : les cibles par exercice de l'ancienne sont mises de côté, pas perdues.
function goalType(c, id) {
  if (id === c.type) return c;
  const stash = { ...c.stash, [c.type]: c.parts };
  return { ...c, type: id, stash, parts: stash[id] || [] };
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
      <h2>Douleurs suivies</h2>${SELON_EXOS.includes(c.key) ? '<p class="hint">Ici, elles suivent les exercices choisis. Cette liste sert quand aucun exercice n’est noté, ou qu’un exercice n’a pas de muscles.</p>' : ''}${checks('zones', zoneIds().map(z => [z, zoneName(z)]), c.zones)}`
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
  if (from.goal) conf = made ? goalType(from.goal, made) : from.goal;
  if (from.seance) { if (made && shown(made)) { setType(made); prefill(); resume(); } return show('add'); }
  if (from.lib) { if (made && exCats().includes(made)) libCat = made; return show('lib'); }
  renderProg(); scrollTo(0, 0);
}
function saveGoal() {
  const c = conf, fail = t => { $('confmsg').textContent = t; }, name = c.name.trim();
  const n = v => v === '' || v == null ? null : Number(v), gap = globalGap(c);
  const parts = typeDef(c.type).fields.includes('exercises') ? c.parts.map(p => ({ name: p.name, unit: p.unit, first: n(p.first), step: n(p.step) ?? 0, max: n(p.max) })) : [];
  const g = { id: c.key || 'goal_' + newId(), name, type: c.type, unit: c.unit, period: c.period, every: c.every, off: !c.on,
    first: n(c.first), step: n(c.step) ?? 0, max: n(c.max), perWeek: c.period === 'week' ? 7 : n(c.perWeek) ?? 7, start: c.start, end: c.end || null, parts: parts.length ? parts : undefined, updatedAt: Date.now() };
  if (!name) return fail('Donne un nom.');
  if (g.first == null && parts.length) Object.assign(g, { first: 0, step: 0, max: null });
  else if (!(g.first > 0)) return fail('La valeur de départ doit être supérieure à 0.');
  for (const p of parts) {
    if (!p.name) return fail('Choisis un exercice pour chaque cible, ou retire-la.');
    if (!(p.first > 0)) return fail(`${p.name} : la valeur de départ doit être supérieure à 0.`);
    if (p.max != null && p.max < p.first) return fail(`${p.name} : le plafond est sous la valeur de départ.`);
  }
  if (new Set(parts.map(p => p.name + '|' + p.unit)).size < parts.length) return fail('Le même exercice est compté deux fois de la même façon.');
  if (!(g.perWeek >= 1 && g.perWeek <= 7)) return fail('Entre 1 et 7 jours par semaine.');
  if (!g.start) return fail('Choisis une date de début.');
  if (g.end && g.end < g.start) return fail('La fin est avant le début.');
  if (g.max != null && g.max < g.first) return fail('Le plafond est sous la valeur de départ.');
  const blocked = gap || c.parts.map(p => partGap(c, p)).find(Boolean);
  if (blocked) { renderProg(); return void ($('confmsg').textContent = `${blocked.text} Modifie la fiche avec le bouton plus haut, ou compte autre chose.`); }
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
  const { c, g, item, k, part } = ev.target.dataset, el = ev.target;
  if (part !== undefined) { if (el.value !== '__newexo') conf.parts[part][k] = el.value; return; }
  if (conf.t === 'goal' && c === 'type') { if (el.value !== '__new') conf = goalType(conf, el.value); return; }
  if (item !== undefined) conf.items[item][k] = el.value;
  if (c && el.value !== '__new') conf[c] = el.type === 'checkbox' ? el.checked : el.value;
  if (g) conf[g] = el.checked ? [...conf[g], el.value] : conf[g].filter(v => v !== el.value);
});
// Ces choix changent les champs affichés.
$('prog').addEventListener('change', ev => {
  const el = ev.target;
  if (el.value === '__new') return editType(null, { goal: conf });
  if (el.value === '__newexo') return editExo(conf.type, null, Number(el.dataset.part));
  if (conf.t === 'goal' && (el.dataset.part !== undefined ? el.tagName === 'SELECT' : ['type', 'unit'].includes(el.dataset.c))) return renderProg();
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
  if (b.dataset.addpart !== undefined) { conf.parts.push({ name: '', unit: 'reps', first: '', step: 0, max: '' }); return renderProg(); }
  if (b.dataset.rmpart !== undefined) { conf.parts.splice(Number(b.dataset.rmpart), 1); return renderProg(); }
  if (b.dataset.fixtype) return editType(conf.type, { goal: conf, add: b.dataset.fixtype });
  if (b.dataset.fixexo !== undefined) { const i = Number(b.dataset.fixexo), p = conf.parts[i], gap = partGap(conf, p); return editExo(conf.type, p.name, i, gap ? { [gap.col]: gap.set } : {}); }
  if (rm !== undefined) { conf.items.splice(Number(rm), 1); renderProg(); }
  else if (act === 'resetplan') {
    data.lib.plan.week = { id: 'week', reset: true, updatedAt: Date.now() };
    closeConf(true);
  } else if (t === 'goal') {
    const g = id ? goalDef(id) : { name: '', type: typeIds().find(x => shown(x) && typeDef(x).fields.includes('duration')), unit: 'min', period: 'day', perWeek: 7, first: 5, step: 1, every: 'week', max: null, start: today(), end: null };
    conf = { ...g, t, key: id || null, on: !g.off, first: g.first || '', parts: (g.parts || []).map(p => ({ ...p, max: p.max ?? '' })) };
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
  const tab = TABS.find(t => !$('tab-' + t).hidden);
  if (!$('nav-profil').hidden) reculer();
  else if (tab === 'prog' && conf) closeConf();
  else if (tab === 'lib' && draft) closeDraft();
  else if (enGestion()) show(avant);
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
