'use strict';
/* ---------- mesures : ce qu'on relève de temps en temps ---------- */
const SPLIT_HELP = 'Hauteur du bassin au-dessus du sol, après le même échauffement, sans forcer. Une fois par mois suffit.';
const METRICS0 = {
  poids: { id: 'poids', name: 'Poids de corps', unit: 'kg' },
  splitf: { id: 'splitf', name: 'Grand écart facial', unit: 'cm du sol', better: 'low', help: SPLIT_HELP, off: true },
  splitl: { id: 'splitl', name: 'Grand écart, jambe gauche devant', unit: 'cm du sol', better: 'low', help: SPLIT_HELP, off: true },
  splitr: { id: 'splitr', name: 'Grand écart, jambe droite devant', unit: 'cm du sol', better: 'low', help: SPLIT_HELP, off: true },
};
const metricDef = id => ({ ...METRICS0[id], ...custom('metrics', id) });
const metricIds = () => allIds('metrics', METRICS0);
const activeMetrics = () => metricIds().map(metricDef).filter(m => !m.off);
const values = id => Object.values(data.lib.values).filter(v => !v.deleted && v.metric === id).sort((a, b) => a.date.localeCompare(b.date));
// Les pesées : entre deux, le poids évolue en ligne droite. Avant la première et après la dernière, il ne bouge pas. Sans pesée, le poids des réglages.
function poidsLe(date = today()) {
  const list = values('poids'), i = list.findIndex(v => v.date > date);
  if (!list.length) return data.settings.bw;
  if (i < 1) return (i ? list.at(-1) : list[0]).value;
  const a = list[i - 1], b = list[i];
  return Math.round((a.value + (b.value - a.value) * days(a.date, date) / days(a.date, b.date)) * 10) / 10;
}
function peser(date, value) {
  const id = `poids|${date}`;
  data.lib.values[id] = { id, metric: 'poids', date, value, updatedAt: Date.now() };
}
const comma = v => String(Math.round(v * 10) / 10).replace('.', ',');

let measureOpen = false;
function renderMeasures() {
  const box = $('measurebox'), metrics = activeMetrics();
  // Une synchronisation peut redessiner pendant la saisie : on garde ce qui est tapé.
  const typed = {};
  for (const el of box.querySelectorAll('input')) if (el.value !== '') typed[el.dataset.m || 'date'] = el.value;
  box.hidden = !metrics.length;
  const recent = Object.values(data.lib.values).filter(v => !v.deleted && metrics.some(m => m.id === v.metric))
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt).slice(0, 12);
  box.innerHTML = `<details class="card" ${measureOpen ? 'open' : ''}><summary><b>Noter une mesure</b></summary>
    <label>Date <input type="date" id="mdate" value="${esc(typed.date || today())}"></label>
    ${metrics.map(m => { const last = values(m.id).pop(); return `<label>${esc(m.name)}${m.unit ? ` (${esc(m.unit)})` : ''}
      <input type="number" step="any" inputmode="decimal" data-m="${esc(m.id)}" value="${esc(typed[m.id] ?? '')}" placeholder="${last ? 'dernière : ' + comma(last.value) : ''}"></label>`; }).join('')}
    ${metrics.some(m => m.help === SPLIT_HELP) ? `<p class="hint">Grand écart : ${esc(SPLIT_HELP.toLowerCase())}</p>` : ''}
    <p class="warn" id="mmsg" role="status"></p>
    <button type="button" class="wide" data-measure>Enregistrer la mesure</button>
    ${recent.map(v => `<div class="line"><span>${esc(fr(v.date))} · ${esc(metricDef(v.metric).name)}</span><span>${comma(v.value)} <button type="button" class="ghost small" data-drop="${esc(v.id)}" aria-label="Supprimer">✕</button></span></div>`).join('')}</details>`;
}
$('measurebox').addEventListener('toggle', ev => { measureOpen = ev.target.open; }, true);
$('measurebox').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.dataset.drop) {
    if (b.textContent === '✕') { b.textContent = 'Sûr ?'; return; }
    data.lib.values[b.dataset.drop] = { ...data.lib.values[b.dataset.drop], deleted: true, updatedAt: Date.now() };
  } else {
    const date = $('mdate').value, inputs = [...$('measurebox').querySelectorAll('input[data-m]')].filter(el => el.value !== '');
    if (!date || !inputs.length) return void ($('mmsg').textContent = 'Remplis au moins une valeur.');
    for (const el of inputs) {
      const id = `${el.dataset.m}|${date}`;
      data.lib.values[id] = { id, metric: el.dataset.m, date, value: Number(el.value), updatedAt: Date.now() };
      el.value = '';
    }
  }
  persist(); render(); sync();
});

/* ---------- courbes au choix ---------- */
const DEFAULT_CURVES = ['wake:arm', 'wake:elbow', 'wake:wrist'];
const curveList = () => custom('plan', 'charts')?.list || DEFAULT_CURVES;
// Valeur la plus haute de chaque jour.
function painPoints(zone, wakeOnly) {
  const max = new Map();
  for (const e of live()) if (e[zone] != null && (!wakeOnly || e.type === 'reveil')) max.set(e.date, Math.max(max.get(e.date) || 0, level(e[zone])));
  return [...max].sort((a, b) => a[0].localeCompare(b[0]));
}
// Total par semaine, semaines vides comprises.
function weekly(filter, amountOf) {
  const sums = new Map();
  for (const e of live()) if (filter(e)) sums.set(monday(e.date), (sums.get(monday(e.date)) || 0) + amountOf(e));
  if (!sums.size) return [];
  const out = [], first = [...sums.keys()].sort()[0];
  for (let w = first; w <= monday(today()); w = addDays(w, 7)) out.push([w, sums.get(w) || 0]);
  return out;
}
function goalPoints(g) {
  const sums = goalSums(g), done = [], target = [], step = g.period === 'week' ? 7 : 1;
  const end = g.end && g.end < today() ? g.end : today();
  for (let d = g.period === 'week' ? monday(g.start) : g.start; d <= end; d = addDays(d, step)) {
    done.push([d, sums.get(d) || 0]);
    target.push([d, goalTarget(g, d < g.start ? g.start : d)]);
  }
  return { done, target };
}
function curves() {
  const out = [], add = (key, group, name, rest) => out.push({ key, group, name, ...rest });
  if (shown('reveil')) for (const z of zoneKeys().filter(z => typeDef('reveil').zones.includes(z) || live().some(e => e.type === 'reveil' && e[z] != null))) add('wake:' + z, 'Douleurs au réveil', `${zoneName(z)} au réveil`, { pain: true, points: () => painPoints(z, true) });
  for (const z of zoneKeys()) add('pain:' + z, 'Douleurs, maximum du jour', `${zoneName(z)} (max du jour)`, { pain: true, points: () => painPoints(z, false) });
  for (const m of activeMetrics()) add('metric:' + m.id, 'Mesures', m.name, { unit: m.unit, better: m.better, points: () => values(m.id).map(v => [v.date, v.value]) });
  for (const g of activeGoals()) for (const x of subGoals(g)) add('goal:' + g.id + (x.ex ? `:${x.ex}:${x.unit}` : ''), 'Objectifs (fait et visé)', x.ex ? `${g.name} : ${x.ex} (${EX_WORDS[x.unit]})` : `${g.name}, objectif`, { unit: x.unit === 'min' ? 'min' : x.ex ? EX_WORDS[x.unit] : '', zero: true, both: () => goalPoints(x) });
  for (const t of typeIds().filter(t => shown(t) && t !== 'reveil')) {
    add('count:' + t, 'Séances par semaine', `${typeName(t)} : séances par semaine`, { zero: true, points: () => weekly(e => e.type === t, () => 1) });
    if (typeDef(t).fields.includes('duration')) add('min:' + t, 'Minutes par semaine', `${typeName(t)} : minutes par semaine`, { unit: 'min', zero: true, points: () => weekly(e => e.type === t && e.duration, e => e.duration) });
  }
  add('charge', 'Charge', 'Charge par semaine', { zero: true, points: () => { const list = live(); return weekly(e => e.type !== 'reveil', e => loadOf(e, list)); } });
  if (shown('tractions')) {
    add('pullreps', 'Tractions', 'Tractions : reps de volume par semaine', { zero: true, points: () => weekly(e => e.type === 'tractions' && e.kind === 'volume', e => volume(e)) });
    for (const g of ['Pronation', 'Neutre', 'Large', 'Supination']) add('test:' + g, 'Tractions', `Test max ${g.toLowerCase()}`, { unit: 'kg de lest', better: 'high',
      points: () => live().filter(e => e.type === 'tractions' && e.kind === 'test' && e.grip === g && e.load != null).map(e => [e.date, e.load]).reverse() });
  }
  return out;
}
const RANGES = [[30, '1 mois'], [91, '3 mois'], [0, 'Tout']];
const RANGE_KEY = 'suivi-range';
let range = 91;
try { const r = localStorage.getItem(RANGE_KEY); if (r !== null) range = Number(r); } catch (e) { /* valeur par défaut */ }
function drawCurve(c) {
  const from = range ? addDays(today(), -range) : '';
  const all = c.both ? c.both() : { done: c.points() };
  const pts = all.done.filter(p => p[0] >= from), target = (all.target || []).filter(p => p[0] >= from);
  if (!pts.length) return `<div class="card curve"><b>${esc(c.name)}</b><div class="mut">Pas encore de données sur cette période.</div></div>`;
  const unit = c.pain ? '/10' : c.unit ? ' ' + c.unit : '';
  const ys = [...pts, ...target].map(p => p[1]);
  let lo = c.pain || c.zero ? 0 : Math.min(...ys), hi = c.pain ? 10 : Math.max(...ys);
  if (hi === lo) { hi += 1; if (lo > 0) lo -= 1; }
  const t0 = parse(pts[0][0]), span = days(pts[0][0], pts[pts.length - 1][0]);
  const x = d => 34 + (span ? (parse(d) - t0) / 864e5 * 284 / span : 142), y = v => 108 - (v - lo) * 98 / (hi - lo);
  const line = list => list.map(p => x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' ');
  const grid = c.pain ? [0, 3, 5, 10] : [lo, (lo + hi) / 2, hi];
  const last = pts[pts.length - 1][1], diff = Math.round((last - pts[0][1]) * 10) / 10;
  const trend = c.better && pts.length > 1 && diff ? ` · <span class="${(diff < 0) === (c.better === 'low') ? 'ok' : 'warn'}">${diff > 0 ? '+' : '−'}${comma(Math.abs(diff))}</span>` : '';
  return `<div class="card curve"><b>${esc(c.name)}</b><div class="mut">Dernière valeur : ${comma(last)}${esc(unit)}${trend}</div>
    <svg viewBox="0 0 330 128" role="img" aria-label="${esc(c.name)}">
    ${grid.map(v => `<line x1="30" x2="322" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" ${c.pain && v === 3 ? 'stroke-dasharray="4 3"' : ''}/><text x="2" y="${y(v) + 4}">${comma(v)}</text>`).join('')}
    ${target.length ? `<polyline fill="none" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="4 3" points="${line(target)}"/>` : ''}
    <polyline fill="none" stroke="var(--acc)" stroke-width="2" points="${line(pts)}"/>
    ${pts.length <= 40 ? pts.map(p => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="3" fill="var(--acc)"/>`).join('') : ''}
    <text x="34" y="124">${esc(fr(pts[0][0]))}</text><text x="322" y="124" text-anchor="end">${esc(fr(pts[pts.length - 1][0]))}</text></svg></div>`;
}
function renderCurves() {
  const all = curves(), chosen = curveList(), groups = new Map();
  for (const c of all) { if (!groups.has(c.group)) groups.set(c.group, []); groups.get(c.group).push(c); }
  $('ranges').innerHTML = RANGES.map(([d, l]) => `<button type="button" data-range="${d}" class="${d === range ? 'on' : ''}">${l}</button>`).join('');
  $('chart').innerHTML = chosen.map(k => all.find(c => c.key === k)).filter(Boolean).map(drawCurve).join('') || '<p class="mut">Aucune courbe choisie.</p>';
  $('picks').innerHTML = [...groups].map(([g, list]) => `<p class="mut">${esc(g)}</p>${checks('curve', list.map(c => [c.key, c.name]), chosen)}`).join('');
}
$('ranges').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  range = Number(b.dataset.range);
  try { localStorage.setItem(RANGE_KEY, range); } catch (e) { /* tant pis */ }
  renderCurves();
});
// Les courbes s'affichent dans l'ordre où on les coche.
$('picks').addEventListener('change', ev => {
  const key = ev.target.value, list = curveList().filter(k => k !== key);
  if (ev.target.checked) list.push(key);
  data.lib.plan.charts = { id: 'charts', list, updatedAt: Date.now() };
  persist(); renderCurves(); sync();
});
