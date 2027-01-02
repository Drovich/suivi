'use strict';
/* ---------- muscles : qui travaille, qui est étiré, et combien de temps par semaine ---------- */
const MUSCLE_GROUPS = [
  ['Avant-bras', [['doigts', 'Fléchisseurs des doigts'], ['flechP', 'Fléchisseurs du poignet'], ['extens', 'Extenseurs du poignet'], ['pronat', 'Pronateurs'], ['supin', 'Supinateurs'], ['deviat', 'Inclinaison (rising)']]],
  ['Bras et épaules', [['biceps', 'Biceps / brachial'], ['triceps', 'Triceps'], ['epaules', 'Épaules'], ['coiffe', 'Coiffe des rotateurs']]],
  ['Tronc', [['pecs', 'Pectoraux'], ['dorsaux', 'Grand dorsal'], ['hautdos', 'Haut du dos'], ['abdos', 'Abdos / gainage'], ['lombaires', 'Bas du dos']]],
  ['Hanches et jambes', [['fessiers', 'Fessiers'], ['flechH', 'Fléchisseurs de hanche'], ['quadri', 'Quadriceps'], ['adduct', 'Adducteurs'], ['ischios', 'Ischio-jambiers'], ['mollets', 'Mollets']]],
];
const MUSCLES = Object.fromEntries(MUSCLE_GROUPS.flatMap(g => g[1]));
// 1 : muscle principal (tout le temps compte), 0.5 : secondaire. Des ordres de grandeur, modifiables dans chaque fiche.
const P = (main, second = '') => Object.fromEntries([...main.split(' ').map(m => [m, 1]), ...second.split(' ').map(m => [m, 0.5])].filter(([m]) => m));
const MUSCLES_EX = {
  'Iso pronation': P('pronat', 'flechP doigts'), 'Iso cupping': P('flechP doigts'), 'Iso back pressure': P('dorsaux biceps', 'hautdos'),
  'Iso side pressure': P('coiffe pecs', 'flechP'), 'Pronation lente': P('pronat', 'flechP'), 'Cupping lent': P('flechP', 'doigts'),
  'Back pressure lent': P('dorsaux biceps', 'hautdos'), 'Supination / hook': P('supin biceps', 'flechP'), 'Hammer curl': P('biceps', 'extens'),
  'Extension du poignet': P('extens'), 'Ouverture des doigts': P('extens'), 'Rotation externe épaule': P('coiffe'), 'Triceps poulie': P('triceps'),
  'Face pull': P('hautdos epaules', 'coiffe'), 'Pompes': P('pecs triceps', 'epaules abdos'), 'Élévations en Y': P('hautdos', 'epaules coiffe'),
  'Élastique rising': P('deviat', 'pronat'), 'Élastique pronation haute': P('pronat', 'doigts deviat'), 'Élastique pronation moyenne': P('pronat', 'doigts'),
  'Élastique pronation basse': P('pronat'), 'Abrahangs (10 s)': P('doigts'), 'Suspensions doigts': P('doigts', 'dorsaux'),
  'Blocage un bras': P('dorsaux biceps', 'doigts hautdos'), 'Traction un bras assistée': P('dorsaux biceps', 'hautdos doigts'), 'Front lever': P('abdos dorsaux', 'hautdos'),
  'Fente basse': P('flechH', 'quadri'), 'Demi grand écart': P('ischios', 'mollets'), 'Écart avant-arrière soutenu': P('ischios flechH'),
  'Grenouille': P('adduct'), 'Écart assis': P('adduct', 'ischios'), 'Fente latérale': P('adduct'), 'Passage d’épaules': P('epaules', 'pecs'),
  'Ouverture au mur': P('pecs', 'epaules'), 'Anges au mur': P('', 'epaules hautdos pecs'), 'Head to toe': P('ischios', 'lombaires mollets'),
  'Éléphant walk': P('ischios', 'lombaires mollets'), 'Pince debout': P('ischios', 'lombaires mollets'), 'Pince assise': P('ischios', 'lombaires'), 'Montée de pied sans les mains': P('', 'adduct fessiers ischios'),
  'Rocking pied haut': P('fessiers', 'adduct ischios'), 'Squat profond': P('', 'adduct mollets fessiers'), 'Pont': P('flechH', 'epaules abdos'), 'Dead hang': P('dorsaux epaules'),
  'Développé couché': P('pecs triceps', 'epaules'), 'Développé militaire': P('epaules triceps', 'abdos'), 'Squat': P('quadri fessiers', 'adduct lombaires'),
  'Soulevé de terre': P('ischios fessiers lombaires', 'hautdos doigts quadri'), 'Épaulé debout': P('fessiers quadri hautdos', 'ischios lombaires epaules'), 'Dips': P('triceps pecs', 'epaules'),
  'Muscle-up': P('dorsaux triceps biceps', 'pecs hautdos abdos'), 'Squat au poids du corps': P('quadri', 'fessiers adduct'), 'Pistol squat': P('quadri fessiers', 'adduct abdos'),
  'Toes to bar': P('abdos flechH', 'dorsaux doigts'), 'Gainage sur les avant-bras': P('abdos', 'lombaires epaules'),
  // séances sans liste d'exercices
  'Tractions': P('dorsaux biceps', 'hautdos doigts'), 'Bloc': P('doigts', 'dorsaux biceps abdos'), 'Bras de fer': P('pronat flechP doigts biceps', 'dorsaux deviat pecs epaules'),
};
// Les étirements actifs font aussi travailler des muscles : comptés dans « Sous tension ».
const TRAVAIL_EX = {
  'Fente latérale': P('quadri fessiers', 'adduct'), 'Montée de pied sans les mains': P('flechH'), 'Anges au mur': P('', 'hautdos epaules'), 'Dead hang': P('doigts'),
};
const travailOf = (cat, name) => cat !== 'etirements' ? {} : saved('exercises', cat, name)?.travail ?? TRAVAIL_EX[name] ?? {};
// Une jambe après l'autre dans la même série : chaque côté ne reçoit que la moitié du temps.
const ALTERNE = ['Fente latérale', 'Éléphant walk'];
const musclesOf = (cat, name) => saved('exercises', cat, name)?.muscles ?? MUSCLES_EX[name] ?? {};
function musclesText(cat, name) {
  const ligne = (titre, m) => { const list = Object.keys(MUSCLES).filter(k => m[k]).map(k => MUSCLES[k] + (m[k] < 1 ? ' (½)' : '')); return list.length ? `<p><b>${titre}</b><br>${list.join(', ')}</p>` : ''; };
  return ligne(cat === 'etirements' ? 'Muscles étirés' : 'Muscles travaillés', musclesOf(cat, name)) + ligne('Muscles qui travaillent aussi', travailOf(cat, name));
}
const muscleChips = (chosen, set = 'muscles') => MUSCLE_GROUPS.map(([g, list]) => `<p class="mut">${g}</p><div class="chips">${list.map(([k, l]) =>
  `<button type="button" data-muscle="${k}" data-jeu="${set}" class="${chosen[k] === 1 ? 'on' : chosen[k] ? 'half' : ''}">${l}${chosen[k] === 0.5 ? ' ½' : ''}</button>`).join('')}</div>`).join('');
// Un appui : principal ; un second : secondaire ; un troisième : rien.
$('lib').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-muscle]');
  if (!b || !draft) return;
  const k = b.dataset.muscle, m = draft[b.dataset.jeu], next = m[k] === 1 ? 0.5 : m[k] ? 0 : 1;
  next ? m[k] = next : delete m[k];
  b.className = next === 1 ? 'on' : next ? 'half' : '';
  b.textContent = MUSCLES[k] + (next === 0.5 ? ' ½' : '');
});

/* ---------- charge en pourcentage du max, quand un max a été mesuré ---------- */
// Chaque max est daté et gardé à part de la fiche : une séance se compare au dernier max connu ce jour-là.
const LOURD = 85, TENDON = '3 à 5 min';
// Part du poids du corps soulevée en plus du lest.
const CORPS = { 'Suspensions doigts': 1, 'Blocage un bras': 1, 'Traction un bras assistée': 1, 'Pompes': 0.65, 'Dips': 1, 'Muscle-up': 1 };
const maxId = (cat, name) => 'max:' + libKey(cat, name);
const maxList = (cat, name) => Object.values(data.lib.values).filter(v => !v.deleted && v.metric === maxId(cat, name)).sort((a, b) => a.date.localeCompare(b.date));
const maxAt = (list, date) => list.filter(v => v.date <= date).pop() || list[0];
function percent(load, max, body) {
  const top = max + body;
  return load == null || !(top > 0) || load + body <= 0 ? null : Math.round((load + body) / top * 100);
}
function exPercent(cat, name, load, date) {
  const m = exCols(cat, name).load && maxAt(maxList(cat, name), date);
  return m ? percent(load, m.value, (CORPS[name] || 0) * data.settings.bw) : null;
}
// Tractions : le test max de la même prise.
function pullPercent(grip, load, date) {
  const tests = live().filter(e => e.type === 'tractions' && e.kind === 'test' && e.grip === grip && e.load != null).map(e => ({ date: e.date, value: e.load })).reverse();
  const m = maxAt(tests, date);
  return m ? percent(load, m.value, data.settings.bw) : null;
}
const pctText = p => p == null ? '' : ` (${p} % du max)`;
function maxText(cat, name) {
  const m = maxList(cat, name).pop();
  return m && exCols(cat, name).load ? `<p><b>Max mesuré</b><br>${comma(m.value)} kg, le ${esc(fr(m.date))}</p>` : '';
}
function saveMax(cat, name, oldName, typed) {
  const now = Date.now(), put = (n, date, value) => { const id = `${maxId(cat, n)}|${date}`; data.lib.values[id] = { id, metric: maxId(cat, n), date, value, updatedAt: now }; };
  if (oldName != null && oldName !== name) for (const v of maxList(cat, oldName)) {
    put(name, v.date, v.value);
    data.lib.values[v.id] = { ...v, deleted: true, updatedAt: now };
  }
  const last = maxList(cat, name).pop(), value = typed === '' || typed == null ? null : Number(typed);
  if (value == null) { if (last) data.lib.values[last.id] = { ...last, deleted: true, updatedAt: now }; }
  else if (!last || last.value !== value) put(name, today(), value);
}

/* ---------- temps par muscle et par semaine ---------- */
const WEEKS = 8, STRETCH_GOAL = [5 * 60, 15 * 60], TARGETS0 = ['adduct', 'ischios', 'flechH', 'epaules'];
// Les muscles prioritaires, par carte : ceux de la table, du bloc et des tractions pour la force.
const FORCE0 = ['doigts', 'flechP', 'pronat', 'deviat', 'biceps', 'dorsaux'];
const targets = (kind = 'stretch') => custom('plan', kind)?.list || (kind === 'force' ? FORCE0 : TARGETS0);
// Secondes par muscle et par lundi, étirements à part. Un exercice fait par côté compte pour un côté : c'est le temps reçu par le muscle.
function muscleWeeks() {
  const out = { stretch: {}, force: {}, heavy: {}, guess: {}, hard: {} }, list = live();
  // Le temps pondéré par l'intensité au carré : une minute à 10/10 compte 1 min, à 5/10 elle compte 15 s.
  const pondere = (m, week, sec, sur10) => { out.hard[m] ||= {}; out.hard[m][week] = (out.hard[m][week] || 0) + sec * (Math.min(10, sur10) / 10) ** 2; };
  for (const e of list) {
    const into = out[e.type === 'etirements' ? 'stretch' : 'force'], week = monday(e.date);
    // Table et blocs non chronométrés : temps d'effort estimé d'après la durée et l'intensité.
    const active = activeSeconds(e, list);
    if (active) for (const [m, part] of Object.entries(MUSCLES_EX[e.type === 'bras' ? 'Bras de fer' : 'Bloc'])) for (const to of [out.force, out.guess]) {
      to[m] ||= {};
      to[m][week] = (to[m][week] || 0) + active * part;
    }
    if (active) for (const [m, part] of Object.entries(MUSCLES_EX[e.type === 'bras' ? 'Bras de fer' : 'Bloc'])) pondere(m, week, active * part, effortOf(e, list));
    for (const x of listsOf(e)) {
      const muscles = x.key !== 'main' ? musclesOf(e.type, x.label)
        : e.type === 'pompes' ? musclesOf('renfo', 'Pompes') : e.type === 'tractions' ? MUSCLES_EX.Tractions : e.type === 'bloc' ? MUSCLES_EX.Bloc : {};
      const sec = x.list.reduce((n, s) => n + held(s), 0) / (ALTERNE.includes(x.label) ? 2 : x.sides);
      const pct = e.type === 'etirements' ? null : x.key !== 'main' ? exPercent(e.type, x.label, e.ex[x.key].load, e.date) : e.type === 'tractions' ? pullPercent(e.grip, e.load, e.date) : null;
      if (sec && x.key !== 'main') for (const [m, part] of Object.entries(travailOf(e.type, x.label))) if (MUSCLES[m]) {
        out.force[m] ||= {};
        out.force[m][week] = (out.force[m][week] || 0) + sec * part;
        // L'intensité de la séance, ou la charge en % du max si elle est plus haute.
        pondere(m, week, sec * part, Math.max(effortOf(e, list), (pct || 0) / 10));
      }
      for (const [m, part] of Object.entries(muscles)) {
        if (!sec || !MUSCLES[m]) continue;
        into[m] ||= {};
        into[m][week] = (into[m][week] || 0) + sec * part;
        if (into === out.force) pondere(m, week, sec * part, Math.max(effortOf(e, list), (pct || 0) / 10));
        // Lourd : seulement là où un max existe, et seulement pour les muscles principaux.
        if (pct != null && part === 1) { out.heavy[m] ||= {}; out.heavy[m][week] = (out.heavy[m][week] || 0) + (pct >= LOURD ? sec : 0); }
      }
    }
  }
  return out;
}
const mins = sec => sec < 90 ? Math.round(sec) + ' s' : comma(sec / 60) + ' min';
const goalClass = (v, stretch) => stretch && v < STRETCH_GOAL[0] ? 'low' : '';
function weekBar(v, max, stretch) {
  const x = s => Math.min(100, s / max * 100).toFixed(1);
  return `<svg class="mbar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="bg" width="100" height="6"/>
    ${stretch ? `<rect class="zone" x="${x(STRETCH_GOAL[0])}" width="${x(STRETCH_GOAL[1] - STRETCH_GOAL[0])}" height="6"/>` : ''}
    <rect class="val ${goalClass(v, stretch)}" y="1.5" width="${x(v)}" height="3"/></svg>`;
}
function weekHistory(values, weeks, stretch) {
  const max = Math.max(stretch ? STRETCH_GOAL[1] : 60, ...values), y = v => 68 - v / max * 54;
  return `<svg class="mweeks" viewBox="0 0 320 84" role="img" aria-label="Huit dernières semaines">
    ${stretch ? STRETCH_GOAL.map(v => `<line x1="0" x2="320" y1="${y(v)}" y2="${y(v)}"/>`).join('') : ''}
    ${values.map((v, i) => `<rect class="val ${goalClass(v, stretch)}" x="${i * 40 + 8}" y="${y(v)}" width="24" height="${68 - y(v)}"/>
      ${v ? `<text x="${i * 40 + 20}" y="${y(v) - 3}" text-anchor="middle">${comma(v / 60)}</text>` : ''}
      <text x="${i * 40 + 20}" y="81" text-anchor="middle">${weeks[i].slice(8)}/${weeks[i].slice(5, 7)}</text>`).join('')}</svg>`;
}
function renderMuscles() {
  const data_ = muscleWeeks(), now = monday(today()), weeks = Array.from({ length: WEEKS }, (_, i) => addDays(now, (i - WEEKS + 1) * 7));
  const block = (kind, title, hint) => {
    const stretch = kind === 'stretch', of = m => weeks.map(w => data_[kind][m]?.[w] || 0);
    const first = targets(kind), rest = Object.keys(MUSCLES).filter(m => !first.includes(m) && of(m).some(v => v));
    const shownOnes = [...Object.keys(MUSCLES).filter(m => first.includes(m)), ...rest];
    const max = Math.max(stretch ? 20 * 60 : 60, ...shownOnes.flatMap(m => of(m).slice(-2)));
    const rows = shownOnes.map(m => {
      const values = of(m), v = values[WEEKS - 1], k = `m:${kind}:${m}`, heavy = stretch ? null : data_.heavy[m]?.[now], guess = stretch ? 0 : data_.guess[m]?.[now], hard = stretch ? 0 : data_.hard[m]?.[now];
      const titre = m === rest[0] && first.length ? `<p class="msous">Aussi ${stretch ? 'étirés' : 'travaillés'}</p>` : '';
      return titre + `<details class="mrow" data-k="${k}" ${open.has(k) ? 'open' : ''}><summary><span>${MUSCLES[m]}</span><b class="${goalClass(v, stretch) ? 'warn' : ''}">${mins(v)}</b>
        ${weekBar(v, max, stretch)}<small>${hard ? `pondéré par l’intensité : ${mins(hard)} · ` : ''}semaine passée : ${mins(values[WEEKS - 2])}${heavy != null ? ` · dont lourd : ${mins(heavy)}` : ''}${guess ? ` · dont table et bloc : ~${mins(guess)}` : ''}</small></summary>${weekHistory(values, weeks, stretch)}<p class="hint">En minutes, par semaine.${heavy != null ? ` Lourd : à ${LOURD} % du max ou plus. Repère pour les tendons : ${TENDON} par semaine.` : ''}</p></details>`;
    }).join('');
    return `<div class="card"><b>${title}</b><p class="hint">${hint}</p>${rows || '<p class="mut">Pas encore de données.</p>'}
      <details class="mtargets" data-k="m:targets:${kind}" ${open.has('m:targets:' + kind) ? 'open' : ''}><summary>Muscles prioritaires</summary><p class="hint">Cochés : affichés en premier, même à zéro.</p>${checks('target-' + kind, Object.entries(MUSCLES), first)}</details></div>`;
  };
  $('musclebox').innerHTML = '<h2>Par muscle, cette semaine</h2>'
    + block('stretch', 'Étirements', 'Temps par muscle et par côté. Zone visée : 5 à 15 min.')
    + block('force', 'Sous tension', 'Toutes tes séances, et les étirements actifs comme les fentes. À la table et au bloc, le temps d’effort est estimé avec la durée et l’intensité. Un muscle secondaire compte à moitié. « Pondéré » : le temps multiplié par (intensité / 10)², donc une minute à 10/10 vaut 1 min et à 5/10 vaut 15 s.');
}
$('musclebox').addEventListener('toggle', ev => { const k = ev.target.dataset.k; if (k) ev.target.open ? open.add(k) : open.delete(k); }, true);
$('musclebox').addEventListener('change', ev => {
  const g = ev.target.dataset.g, kind = g?.startsWith('target-') && g.slice(7);
  if (!kind) return;
  const list = [...$('musclebox').querySelectorAll(`input[data-g="${g}"]:checked`)].map(c => c.value);
  data.lib.plan[kind] = { id: kind, list, updatedAt: Date.now() };
  persist(); renderMuscles(); sync();
});
