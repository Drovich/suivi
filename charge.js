'use strict';
/* ---------- charge : durée × intensité, estimée quand rien n'est rempli ---------- */
// Seul ce qui est tapé est enregistré. Les estimations sont recalculées à chaque affichage.
const EFFORT0 = { bras: 7, bloc: 7, renfo: 5, muscu: 7, etirements: 2, course: 5, tractions: 8, pompes: 5 };
const DUREE0 = { bras: 180, bloc: 60, renfo: 30, muscu: 60, etirements: 10, course: 30, tractions: 20, pompes: 5 };
const PAUSE0 = { tractions: 120, renfo: 60, muscu: 150, bras: 120, pompes: 60, etirements: 0 }; // secondes supposées entre deux séries
// Part de la séance où les muscles forcent vraiment, pour une intensité de 7.
const PART_ACTIVE = { bras: 0.06, bloc: 0.12 };
// La valeur habituelle : médiane des 5 dernières séances de ce type où la case est remplie.
function usual(t, field, before, list = live()) {
  const all = list.filter(e => e.type === t && e[field] > 0), past = all.filter(e => e.date <= before);
  const v = (past.length ? past : all).slice(0, 5).map(e => e[field]).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
}
// Minutes passées sur les séries notées, avec des pauses supposées : des séries étalées sur la journée ne gonflent pas la durée.
function seriesMinutes(e) {
  const all = listsOf(e).filter(x => x.unit !== 'bloc').flatMap(x => x.list);
  return all.length ? (all.reduce((n, s) => n + held(s), 0) + (all.length - 1) * (PAUSE0[e.type] ?? 60)) / 60 : 0;
}
function guessDuration(e, list) {
  if (e.start && e.end && minutes(e) <= TROP) return minutes(e);
  if (e.distance) return e.distance * 6;
  const noted = seriesMinutes(e);
  // Au bras de fer, quelques exercices notés ne disent rien de la durée à la table.
  if (noted && (e.type !== 'bras' || e.open)) return noted;
  if (e.open) return e.type === 'bloc' && e.series ? sessionTimes(e).total / 60000 : 0;
  return usual(e.type, 'duration', e.date, list) ?? DUREE0[e.type] ?? 45;
}
const durationOf = (e, list) => e.duration > 0 ? e.duration : guessDuration(e, list);
const effortOf = (e, list) => e.effort > 0 ? e.effort : e.type === 'tractions' && e.kind !== 'volume' ? 9 : usual(e.type, 'effort', e.date, list) ?? EFFORT0[e.type] ?? 5;
const loadOf = (e, list) => e.type === 'reveil' ? 0 : durationOf(e, list) * effortOf(e, list);
const guessed = e => !(e.duration > 0) || (typeDef(e.type).fields.includes('effort') && !(e.effort > 0));
// Secondes d'effort à la table ou sur les blocs, quand elles ne sont pas chronométrées.
function activeSeconds(e, list) {
  const part = PART_ACTIVE[e.type];
  if (!part || (e.type === 'bloc' && (e.series || []).some(s => s.h))) return 0;
  const exercises = e.type === 'bras' ? seriesMinutes(e) : 0;
  return Math.max(0, durationOf(e, list) - exercises) * 60 * part * effortOf(e, list) / 7;
}
// Les cases vides montrent en gris la valeur qui sera supposée.
function showGuesses() {
  const f = typeDef(type).fields, date = $('date').value || today();
  $('duration').placeholder = f.includes('duration') && PART_ACTIVE[type] ? '~' + Math.round(usual(type, 'duration', date) ?? DUREE0[type]) : '';
  $('effort').placeholder = f.includes('effort') ? '~' + (usual(type, 'effort', date) ?? EFFORT0[type] ?? 5) : '';
}
function renderCharge() {
  const list = live(), now = monday(today()), weeks = Array.from({ length: WEEKS }, (_, i) => addDays(now, (i - WEEKS + 1) * 7));
  const sums = {}, types = {};
  for (const e of list) {
    const v = loadOf(e, list), w = monday(e.date);
    if (!v) continue;
    sums[w] = (sums[w] || 0) + v;
    if (w === now) { const t = types[e.type] ||= { n: 0, load: 0, guess: false }; t.n++; t.load += v; t.guess ||= guessed(e); }
  }
  const values = weeks.map(w => sums[w] || 0), first = Object.keys(sums).sort()[0], max = Math.max(1, ...values), y = v => 68 - v / max * 54;
  const before = weeks.slice(-5, -1).filter(w => w >= first).map(w => sums[w] || 0);
  const mean = before.length ? before.reduce((a, b) => a + b, 0) / before.length : null, about = Object.values(types).some(t => t.guess) ? '~' : '';
  $('chargebox').innerHTML = `<h2>Charge de la semaine</h2><div class="card"><div class="big">${about}${Math.round(values[WEEKS - 1])}</div>
    <div class="mut">${mean != null ? `Moyenne des semaines d’avant : ${Math.round(mean)}` : 'Première semaine : pas encore de comparaison.'}</div>
    <svg class="mweeks" viewBox="0 0 320 84" role="img" aria-label="Charge des huit dernières semaines">${values.map((v, i) => `<rect class="val" x="${i * 40 + 8}" y="${y(v)}" width="24" height="${68 - y(v)}"/>
      ${v ? `<text x="${i * 40 + 20}" y="${y(v) - 3}" text-anchor="middle">${Math.round(v)}</text>` : ''}<text x="${i * 40 + 20}" y="81" text-anchor="middle">${weeks[i].slice(8)}/${weeks[i].slice(5, 7)}</text>`).join('')}</svg>
    ${Object.entries(types).sort((a, b) => b[1].load - a[1].load).map(([t, v]) => `<div class="line"><span>${esc(typeName(t))} · ${v.n} séance${v.n > 1 ? 's' : ''}</span><span>${v.guess ? '~' : ''}${Math.round(v.load)}</span></div>`).join('')}
    <p class="hint">Durée en minutes × intensité sur 10. « ~ » : une case vide a été remplacée par ta valeur habituelle.</p></div>`;
}
