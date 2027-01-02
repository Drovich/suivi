'use strict';
/* ---------- douleurs : repérer une zone qui monte, et prévenir avant ce qui la charge ---------- */
// Repère : jusqu'à 5/10 pendant l'effort passe si c'est retombé au réveil et ne monte pas d'une semaine à l'autre
// (modèle de suivi de la douleur de Silbernagel et Thomeé). Le réveil compte donc plus que la séance.
const SEANCE = { elbow: [3, 3.5, 7], arm: [5, 6, 8] }, SEANCE0 = [4, 5, 7], REVEIL = [2, 3, 5];
const NIVEAU = ['', 'À surveiller', 'Allège', 'Évite'];
// Ce que chaque muscle qui travaille fait subir aux zones notées. 1 : directement, 0,5 : un peu.
const CONTRAINTE = { doigts: { fingers: 1, arm: 1 }, flechP: { arm: 1, elbow: 1, wrist: 1 }, extens: { arm: 1, elbow: 1, wrist: 0.5 }, pronat: { arm: 1, elbow: 1, wrist: 0.5 }, supin: { arm: 1, elbow: 1, wrist: 0.5 },
  deviat: { wrist: 1, arm: 1 }, biceps: { elbow: 1 }, triceps: { elbow: 0.5 }, epaules: { shoulder: 1 }, coiffe: { shoulder: 1 }, pecs: { shoulder: 0.5 }, dorsaux: { shoulder: 0.5 },
  adduct: { hip: 1 }, flechH: { hip: 1 }, fessiers: { hip: 0.5 }, ischios: { hip: 0.5 }, quadri: { knee: 1 } };
const EN_PLUS = { Pompes: { wrist: 1 }, Dips: { shoulder: 1 }, 'Développé couché': { shoulder: 1, wrist: 0.5 }, 'Développé militaire': { wrist: 0.5 }, 'Muscle-up': { elbow: 1, shoulder: 1 }, Tractions: { elbow: 1 }, Bloc: { elbow: 1, wrist: 0.5, shoulder: 0.5 }, 'Bras de fer': { elbow: 1, wrist: 1, shoulder: 0.5 } };
// Exercices légers, souvent faits pour prévenir : un cran de mise en garde en moins, comme les étirements.
const DOUX = ['Élastique rising', 'Élastique pronation haute', 'Élastique pronation moyenne', 'Élastique pronation basse', 'Extension du poignet', 'Ouverture des doigts', 'Rotation externe épaule', 'Abrahangs (10 s)', 'Face pull', 'Élévations en Y'];

// L'état d'une zone : niveau de 0 à 3, et pourquoi.
function etatZone(z, day = today()) {
  const jours = new Map(), none = { n: 0 };
  for (const e of live()) {
    const age = days(e.date, day);
    if (e[z] == null || age < 0 || age > 14) continue;
    const j = jours.get(e.date) || { date: e.date, age };
    if (e.type === 'reveil') j.m = Math.max(j.m ?? 0, e[z]); else j.s = Math.max(j.s ?? 0, e[z]);
    jours.set(e.date, j);
  }
  const list = [...jours.values()].sort((a, b) => a.age - b.age); // du plus récent au plus ancien
  const wakes = list.filter(j => j.m != null), m = wakes[0]?.age <= 3 ? wakes[0].m : null, s = Math.max(-1, ...list.filter(j => j.age <= 1 && j.s != null).map(j => j.s));
  if (m == null && s < 0) return none;
  const cran = (v, marks) => marks.filter(x => v >= x).length, parReveil = m == null ? 0 : cran(m, REVEIL), parSeance = cran(s, SEANCE[z] || SEANCE0);
  let n = Math.max(parReveil, parSeance), why = parReveil >= parSeance ? `${plain(m)}/10 au réveil` : `${plain(s)}/10 pendant la séance`;
  // Élevée depuis longtemps : au moins cinq jours à 3 ou plus, étalés sur dix jours, et pas encore retombée.
  const hauts = list.filter(j => (j.m ?? 0) >= 3 || (j.s ?? 0) >= (SEANCE[z] || SEANCE0)[0]);
  if (n && hauts.length >= 5 && hauts.at(-1).age >= 9) return { n: 3, why: `élevée depuis ${hauts.at(-1).age} jours` };
  // En hausse : trois réveils de suite, et au moins un point de plus.
  const [a, b, c] = wakes;
  if (c && a.age <= 3 && a.m > b.m && b.m > c.m && a.m - c.m >= 1 && a.m >= 1.5) { n = Math.max(n, a.m >= 2.5 ? 2 : 1); why = `en hausse sur 3 réveils, ${plain(c.m)} puis ${plain(b.m)} puis ${plain(a.m)}`; }
  return n ? { n, why } : none;
}
function chargeZones(name, ...jeux) {
  const out = { ...EN_PLUS[name] };
  for (const muscles of jeux) for (const k in muscles) for (const z in CONTRAINTE[k] || {}) out[z] = Math.max(out[z] || 0, muscles[k] * CONTRAINTE[k][z]);
  return out;
}
function zonesDe(cat, name) {
  const out = chargeZones(name, musclesOf(cat, name), travailOf(cat, name));
  for (const z of saved('exercises', cat, name)?.zones || []) out[z] = 1; // choisies dans la fiche
  return out;
}
// Mise en garde pour un exercice ou une activité : la zone la plus critique parmi celles qu'il charge.
function miseEnGarde(cat, name, { lourd } = {}) {
  let worst = { n: 0 };
  const zones = zonesDe(cat, name), on = zoneIds();
  for (const z in zones) {
    if (zones[z] < 0.5 || !on.includes(z)) continue;
    const e = etatZone(z);
    if (!e.n) continue;
    const n = Math.min(3, Math.max(0, e.n - (zones[z] < 1 ? 1 : 0) - (cat === 'etirements' || DOUX.includes(name) ? 1 : 0)) + (lourd ? 1 : 0));
    if (n > worst.n) worst = { n, z, why: e.why };
  }
  return worst;
}
const CONSEIL = ['', 'Commence léger, et arrête si ça dépasse 5/10.', 'Moins lourd, ou moitié moins de séries. Remplace-le si ça réveille la douleur.', 'Laisse-le de côté aujourd’hui.'];
const texteMise = g => `<p class="mise m${g.n}"><b>${NIVEAU[g.n]}</b> · ${esc(zoneName(g.z))} : ${esc(g.why)}. ${CONSEIL[g.n]}</p>`;
const miseHtml = (cat, name) => { const g = miseEnGarde(cat, name); return g.n ? texteMise(g) : ''; };
const ACTIVITE = { tractions: 'Tractions', pompes: 'Pompes', bras: 'Bras de fer', bloc: 'Bloc' };
const miseActivite = () => ACTIVITE[type] ? miseEnGarde(type === 'pompes' ? 'renfo' : type, ACTIVITE[type], { lourd: type === 'tractions' && $('kind').value !== 'volume' }) : { n: 0 };
function drawAlerte() { const g = editing ? { n: 0 } : miseActivite(); $('alerte').innerHTML = g.n ? texteMise(g) : ''; }
// Au niveau « Évite », il faut appuyer deux fois sur « Je commence ».
const prevenus = new Set();
function confirme(box, x) {
  const g = x.m ? miseEnGarde(type, x.m.name) : miseActivite(), k = today() + x.key;
  if (g.n < 3 || prevenus.has(k)) return true;
  prevenus.add(k);
  box.querySelector('[data-pct]').textContent = `${zoneName(g.z)} : ${g.why}. Appuie encore sur « Je commence » si tu veux vraiment le faire.`;
  return false;
}
function alertCards() {
  const list = zoneIds().map(z => ({ z, ...etatZone(z) })).filter(g => g.n).sort((a, b) => b.n - a.n);
  const quoi = ['', 'Rien à changer pour l’instant, continue à la noter au réveil.', 'Baisse la charge ou le nombre de séries de ce qui la sollicite, jusqu’à ce que ça redescende au réveil.', 'Arrête ce qui la réveille, surtout le lourd. Si ça ne redescend pas en quelques jours, fais-la voir par un kiné ou un médecin du sport.'];
  return list.length ? `<div class="card"><b>Douleurs</b>${list.map(g => `<p class="mise m${g.n}"><b>${NIVEAU[g.n]}</b> · ${esc(zoneName(g.z))} : ${esc(g.why)}. ${quoi[g.n]}</p>`).join('')}</div>` : '';
}
$('kind').addEventListener('change', drawAlerte);
