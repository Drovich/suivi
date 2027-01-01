'use strict';
/* ---------- rangs : d'une performance à un rang, épreuve par épreuve ---------- */
// E : les 20 % du bas, puis un rang tous les 20 %. A va jusqu'au top 1 %, S au-delà, Z est l'élite mondiale.
const RANGS = ['E', 'D', 'C', 'B', 'A', 'S', 'Z'];
// Un seuil par rang à partir de D : il bat 20, 40, 60, 80, 99 puis 99,99 % des pratiquants. Ici, sa place sur une courbe normale.
const ECARTS = [-0.8416, -0.2533, 0.2533, 0.8416, 2.3263, 3.719];
const TOPS = ['top 80 %', 'top 60 %', 'top 40 %', 'top 20 %', 'top 1 %', 'élite'];
const AXES0 = {
  force: { id: 'force', name: 'Force', vie: 12 },
  explosivite: { id: 'explosivite', name: 'Explosivité', vie: 12 },
  vitesse: { id: 'vitesse', name: 'Vitesse', vie: 9 },
  endurance: { id: 'endurance', name: 'Endurance', vie: 6 },
  maitrise: { id: 'maitrise', name: 'Maîtrise du corps', short: 'Maîtrise', vie: 9 },
};
// low : le plus petit gagne.
const UNITES = {
  kg: { label: 'Une charge (kg)' }, lest: { label: 'Un lest ajouté à ton poids (kg)' }, reps: { label: 'Des répétitions' },
  chrono: { label: 'Un chrono (le plus court gagne)', low: true }, tenue: { label: 'Un temps tenu (le plus long gagne)' },
  cm: { label: 'Une distance ou une hauteur (cm)' }, nombre: { label: 'Un autre nombre' },
};
const TEMPS = ['chrono', 'tenue'];
// Deux barèmes, h et f, sans tenir compte du poids ni de l'âge. approx : rangs dont le seuil est estimé.
const TOUS = [0, 1, 2, 3, 4, 5], MILLE = 'Strength Level (S : leur niveau « Élite »). Z : environ le 1 000e mondial, toutes catégories (OpenPowerlifting).';
const SPRINT = 'Pas de percentiles fiables : aligné sur le 5 et le 10 km avec les points de World Athletics.';
const EPREUVES0 = {
  couche: { name: 'Développé couché', axis: 'force', unit: 'kg', src: MILLE, marks: { h: [70, 87.5, 105, 127.5, 160, 247.5], f: [32.5, 45, 57.5, 72.5, 97.5, 120] } },
  terre: { name: 'Soulevé de terre', axis: 'force', unit: 'kg', src: MILLE, marks: { h: [112.5, 142.5, 167.5, 202.5, 252.5, 355], f: [62.5, 82.5, 100, 125, 160, 215] } },
  squat: { name: 'Squat', axis: 'force', unit: 'kg', src: MILLE, marks: { h: [95, 120, 145, 172.5, 217.5, 337.5], f: [52.5, 67.5, 85, 105, 137.5, 197.5] } },
  militaire: { name: 'Développé militaire', axis: 'force', unit: 'kg', approx: [5], src: 'Strength Level (S : leur niveau « Élite »).', marks: { h: [45, 57.5, 67.5, 85, 107.5, 165], f: [20, 30, 37.5, 45, 60, 100] } },
  lestee: { name: 'Traction lestée', axis: 'force', unit: 'lest', auto: 'tractions', approx: [5], src: 'Strength Level (S : leur niveau « Élite »). Z : niveau des championnats du monde.', marks: { h: [13, 26, 37, 52, 73, 90], f: [-5, 4, 12, 23, 38, 50] } },
  detente: { name: 'Détente verticale', axis: 'explosivite', unit: 'cm', tous: true, approx: [4, 5], src: 'Cooper Institute, adultes de 20 à 29 ans, sportifs ou non.', marks: { h: [44, 50, 54, 60, 74, 90], f: [32, 37, 40, 44, 51, 65] } },
  longueur: { name: 'Saut en longueur sans élan', axis: 'explosivite', unit: 'cm', tous: true, approx: TOUS, src: 'Estimé à partir d’une moyenne de 2,03 m (hommes) et 1,63 m (femmes).', marks: { h: [178, 195, 211, 229, 274, 317], f: [141, 156, 169, 184, 222, 257] } },
  triple: { name: 'Triple bond sans élan', axis: 'explosivite', unit: 'cm', tous: true, approx: TOUS, src: 'Estimé à partir du saut en longueur sans élan et de repères d’entraîneurs.', marks: { h: [500, 555, 610, 675, 835, 1000], f: [395, 445, 490, 545, 675, 810] } },
  epaule: { name: 'Épaulé debout (power clean)', axis: 'explosivite', unit: 'kg', approx: [5], src: 'Strength Level (S : leur niveau « Élite »).', marks: { h: [65, 80, 95, 112.5, 140, 210], f: [40, 50, 57.5, 70, 85, 130] } },
  m60: { name: '60 m', axis: 'vitesse', unit: 'chrono', approx: TOUS, src: SPRINT, marks: { h: [11.4, 10.5, 9.8, 9, 8.2, 6.8], f: [12.6, 11.6, 10.8, 10, 9.1, 7.6] } },
  m100: { name: '100 m', axis: 'vitesse', unit: 'chrono', approx: TOUS, src: SPRINT, marks: { h: [18.1, 16.7, 15.5, 14.2, 12.8, 10.5], f: [19.9, 18.3, 17, 15.7, 14.2, 11.7] } },
  m200: { name: '200 m', axis: 'vitesse', unit: 'chrono', approx: TOUS, src: SPRINT, marks: { h: [37.5, 34.6, 32.2, 29.3, 26.3, 21.2], f: [41.1, 37.7, 35, 32.2, 29.1, 23.8] } },
  m400: { name: '400 m', axis: 'vitesse', unit: 'chrono', approx: TOUS, src: SPRINT, marks: { h: [85, 77, 71, 65, 58, 47], f: [98, 90, 83, 76, 67, 54] } },
  km1: { name: '1 km', axis: 'endurance', unit: 'chrono', approx: [5], src: 'Running Level (S : leur niveau « Élite »).', marks: { h: [230, 207, 190, 173, 157, 143], f: [276, 247, 225, 205, 184, 167] } },
  km5: { name: '5 km', axis: 'endurance', unit: 'chrono', approx: [5], src: 'Running Level (S : leur niveau « Élite »). Z : environ le 1 000e mondial de l’année.', marks: { h: [1578, 1426, 1308, 1186, 1050, 840], f: [1908, 1720, 1572, 1418, 1242, 985] } },
  km10: { name: '10 km', axis: 'endurance', unit: 'chrono', approx: [5], src: 'Running Level (S : leur niveau « Élite »). Z : aligné sur celui du 5 km.', marks: { h: [3374, 3048, 2793, 2525, 2220, 1770], f: [3906, 3534, 3245, 2944, 2606, 2080] } },
  semi: { name: 'Semi-marathon', axis: 'endurance', unit: 'chrono', approx: [5], src: 'Running Level (S : leur niveau « Élite »).', marks: { h: [7361, 6653, 6108, 5550, 4934, 3840], f: [8515, 7720, 7105, 6470, 5763, 4560] } },
  marathon: { name: 'Marathon', axis: 'endurance', unit: 'chrono', approx: [5], src: 'Running Level (S : leur niveau « Élite »).', marks: { h: [15750, 14079, 12797, 11491, 10062, 8100], f: [18170, 16336, 14906, 13419, 11748, 9420] } },
  tractions: { name: 'Tractions', axis: 'maitrise', unit: 'reps', approx: [5], src: 'Strength Level (S : leur niveau « Élite »).', marks: { h: [7, 11, 15, 21, 30, 50], f: [1, 4, 8, 12, 19, 35] } },
  pompes: { name: 'Pompes', axis: 'maitrise', unit: 'reps', approx: [5], src: 'Strength Level (S : leur niveau « Élite »).', marks: { h: [19, 33, 46, 62, 87, 150], f: [7, 15, 22, 31, 47, 90] } },
  dips: { name: 'Dips', axis: 'maitrise', unit: 'reps', approx: [5], src: 'Strength Level (S : leur niveau « Élite »).', marks: { h: [10, 17, 23, 31, 43, 75], f: [1, 7, 12, 18, 29, 57] } },
  muscleup: { name: 'Muscle-ups', axis: 'maitrise', unit: 'reps', approx: [5], src: 'Strength Level (S : leur niveau « Élite »), parmi les gens qui en notent : c’est un barème exigeant.', marks: { h: [1, 5, 8, 11, 17, 30], f: [1, 3, 6, 9, 13, 22] } },
  pistol: { name: 'Pistol squats', axis: 'maitrise', unit: 'reps', approx: [5], src: 'Strength Level (S : leur niveau « Élite »). Compte ta jambe la plus faible.', marks: { h: [4, 10, 15, 23, 35, 65], f: [2, 7, 11, 15, 24, 47] } },
  gainage: { name: 'Gainage sur les avant-bras', axis: 'maitrise', unit: 'tenue', tous: true, approx: [4, 5], src: 'Étude de 2014 sur 471 étudiants, sportifs ou non (Strand et coll.).', marks: { h: [79, 97, 122, 157, 310, 600], f: [48, 63, 84, 108, 225, 480] } },
};
for (const id in EPREUVES0) EPREUVES0[id].id = id;
const axeDef = id => ({ ...AXES0[id], ...custom('axes', id) });
const axeIds = () => allIds('axes', AXES0);
function epreuveDef(id) {
  const base = EPREUVES0[id], own = custom('epreuves', id);
  return { ...base, ...own, marks: { ...base?.marks, ...own?.marks } };
}
const epreuveIds = () => allIds('epreuves', EPREUVES0);
const sens = t => UNITES[t.unit].low ? -1 : 1;

// À qui on se compare. Une épreuve perso sans seuils pour ce barème utilise ceux de l'autre.
const versus = () => custom('plan', 'bareme')?.who === 'f' ? 'f' : 'h';
const seuils = t => t.marks[versus()] || t.marks.h || t.marks.f;
// Les seuils affichés avec « ~ » : déduits par l'appli, ou estimés faute de données.
const flous = t => t.guess?.[versus()] || (custom('epreuves', t.id)?.marks?.[versus()] ? [] : t.approx || []);
function gauss(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
// La cote : 0 à 1 pour E, 1 à 2 pour D… 6 à 7 pour Z. Les moyennes se font sur elle, pas sur les pourcentages.
function cote(t, v) {
  const m = seuils(t), s = sens(t);
  if (s * (v - m[0]) < 0) return Math.min(0.99, gauss(ECARTS[0] + (v - m[0]) / (m[1] - m[0]) * (ECARTS[1] - ECARTS[0])) * 5);
  let i = 0;
  while (i < 5 && s * (v - m[i + 1]) >= 0) i++;
  return i + 1 + (i < 5 ? (v - m[i]) / (m[i + 1] - m[i]) : Math.min(0.99, (v - m[5]) / (m[5] - m[4])));
}
const etage = c => Math.min(6, Math.floor(c + 1e-9));
const rangDe = c => RANGS[etage(c)];
// Part des pratiquants battue, en %, pour une cote.
function partCote(c) {
  if (c < 1) return c * 20;
  if (c >= 6) return 99.99;
  const i = etage(c) - 1;
  return gauss(ECARTS[i] + (c - 1 - i) * (ECARTS[i + 1] - ECARTS[i])) * 100;
}

/* ---------- perfs ---------- */
const exoDe = t => { const at = (t.auto || '').indexOf('|'); return at < 0 ? [] : [t.auto.slice(0, at), t.auto.slice(at + 1)]; };
// La meilleure série d'un exercice dans une séance, dans l'unité de l'épreuve.
function meilleureSerie(t, e, name) {
  let best = 0;
  for (const m of e.ex || []) {
    if (m.name !== name || (e.open && !m.log)) continue;
    const sec = (m.u ?? exCols(e.type, name).count) === 's', reps = Math.max(0, ...(m.log ? m.log.map(s => s.r) : [m.reps || 0]));
    if (t.unit === 'tenue' ? sec : t.unit === 'reps' ? !sec : false) best = Math.max(best, reps);
    if (['kg', 'lest'].includes(t.unit) && m.load > 0 && !sec && reps >= 1 && reps <= 12) best = Math.max(best, maxEstime(t, m.load, reps));
  }
  return best;
}
// Saisies à la main, plus celles que le suivi connaît déjà (tests max de tractions, max mesuré d'un exercice).
function perfsDe(t) {
  const own = Object.values(data.lib.perfs).filter(p => !p.deleted && p.test === t.id);
  let auto = [];
  if (t.auto === 'tractions' && t.unit === 'lest') auto = live().filter(e => e.type === 'tractions' && e.kind === 'test' && e.load != null).map(e => ({ date: e.date, value: e.load, auto: 'test max, prise ' + e.grip.toLowerCase() }));
  else if (t.auto && ['kg', 'lest'].includes(t.unit)) auto = maxList(...exoDe(t)).map(v => ({ date: v.date, value: v.value, auto: 'max mesuré de l’exercice' }));
  return [...own, ...auto].sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0));
}
const meilleure = t => perfsDe(t).reduce((best, p) => !best || sens(t) * (p.value - best.value) > 0 ? p : best, null);
// Une série de plusieurs répétitions donne un max estimé (formule d'Epley), poids du corps compris s'il est soulevé.
function maxEstime(t, w, r) {
  const body = t.unit === 'lest' ? data.settings.bw || 0 : 0;
  return r > 1 ? Math.round(((w + body) * (1 + r / 30) - body) * 2) / 2 : w;
}
// Une meilleure série ou course déjà notée dans le suivi, si elle bat la perf connue : proposée, jamais comptée d'office.
function indice(t) {
  const km = { km5: 5, km10: 10, semi: 21.1, marathon: 42.195 }[t.id], kind = { tractions: 'tractions', pompes: 'pompes' }[t.id], [cat, name] = exoDe(t);
  let best = null;
  if (km || kind || name) for (const e of live()) {
    let v = 0;
    if (kind && e.type === kind && e.kind !== 'test') v = Math.max(e.reps || 0, ...(e.series || []).map(s => s.r));
    if (km && e.type === 'course' && e.distance >= km && e.duration) v = Math.round(e.duration * 60 * km / e.distance);
    if (name && e.type === cat) v = Math.max(v, meilleureSerie(t, e, name));
    if (v && (!best || sens(t) * (v - best.value) > 0)) best = { value: v, date: e.date };
  }
  const known = meilleure(t);
  return best && cote(t, best.value) >= 1 && (!known || sens(t) * (best.value - known.value) > 0) ? best : null;
}
/* ---------- fraîcheur, confiance et moyennes ---------- */
// Les réglages : part des épreuves d'un axe qui suffit pour 100 %, avantage des bons rangs, cadre plein, et rang « ? » en dessous.
const PART_UTILE = 0.6, AVANTAGE = 0.1, PLEIN = 0.9, DOUTE = 0.2;
// Le vieillissement : le nombre de mois pour perdre la moitié de son poids, réglé par axe (« vie » dans AXES0), ou par épreuve.
// L'endurance se perd plus vite que la force ; les longues séries plus vite que la force maximale.
const VIES = [[3, '3 mois'], [4, '4 mois'], [6, '6 mois'], [9, '9 mois'], [12, '1 an'], [18, '1 an et demi']];
const vieAxe = id => (id && axeDef(id)?.vie) || 12, vieDe = t => t.vie || vieAxe(t.axis);
// Sans seuil : pour 12 mois, 0,98 à un mois, 0,78 à six mois, 0,5 à un an, 0,14 à deux ans. Sous 1 % (3 fois et demie la durée), plus rien.
const reste = (mois, vie) => { const f = 0.5 ** ((Math.max(0, mois) / vie) ** 1.5); return f < 0.01 ? 0 : f; };
const frais = (date, vie = 12) => reste(days(date, today()) / (365 / 12), vie);
const finVie = vie => { const m = vie * 3.53; return m < 24 ? Math.round(m) + ' mois' : plain(Math.round(m / 6) / 2) + ' ans'; };
// Le niveau actuel : la perf la plus récente, plus ce que de meilleures perfs plus vieilles ajoutent, selon leur fraîcheur.
function niveau(t) {
  const vie = vieDe(t), list = perfsDe(t).map(p => ({ c: cote(t, p.value), f: frais(p.date, vie) })).sort((a, b) => b.f - a.f || b.c - a.c);
  if (!list.length) return { c: null, f: 0 };
  let { c, f } = list[0], top = c;
  for (const p of list.slice(1)) if (f && p.c > top) { c += (p.c - top) * p.f / f; top = p.c; }
  return { c, f };
}
// Plus le rang est haut, plus il pèse : E ×1, B ×1,3, S ×1,5.
const poids = c => 1 + AVANTAGE * c;
const moyenne = (list, w) => { const sum = list.reduce((n, x) => n + w(x), 0); return sum ? list.reduce((n, x) => n + x.c * w(x), 0) / sum : null; };
// 60 % d'épreuves récentes suffisent ; au-delà, on gagne jusqu'à 10 % de plus.
function confiance(list) {
  if (!list.length) return 0;
  const need = Math.max(1, PART_UTILE * list.length), x = list.reduce((n, y) => n + y.f, 0) / need;
  return x <= 1 ? x : 1 + 0.1 * Math.min(1, (x - 1) / (1 / PART_UTILE - 1));
}
// Le bilan : un axe est la moyenne de ses épreuves, pesée par leur fraîcheur ; le rang global celle des axes, pesée par leur confiance.
function bilan() {
  const tests = epreuveIds().map(epreuveDef).filter(t => !t.off);
  const axes = axeIds().map(axeDef).filter(a => !a.off).map(a => {
    const list = tests.filter(t => t.axis === a.id).map(t => { const best = meilleure(t); return { t, best, record: best ? cote(t, best.value) : null, ...niveau(t) }; });
    const done = list.filter(x => x.f > 0);
    return { a, list, done: done.length, c: moyenne(done, x => x.f * poids(x.c)), conf: confiance(list) };
  });
  const due = axes.filter(x => !x.a.apart && x.list.length), got = due.filter(x => x.c != null);
  return { axes, due: due.length, got: got.length, c: moyenne(got, x => Math.sqrt(x.conf) * poids(x.c)), conf: due.length ? due.reduce((n, x) => n + x.conf, 0) / due.length : 0 };
}

/* ---------- écrire et lire une valeur ---------- */
function duree(v) {
  if (v < 60) return plain(v) + ' s';
  v = Math.round(v * 10) / 10;
  const h = Math.floor(v / 3600), m = Math.floor(v / 60) % 60, s = Math.round((v % 60) * 10) / 10, two = x => (x < 10 ? '0' : '') + plain(x);
  return (h ? h + ':' + two(m) : m) + ':' + two(s);
}
function montre(t, v) {
  if (TEMPS.includes(t.unit)) return duree(v);
  if (t.unit === 'lest') return (v < 0 ? '−' : '+') + plain(Math.abs(v)) + ' kg';
  return plain(v) + ({ kg: ' kg', cm: ' cm', reps: v === 1 ? ' rep' : ' reps' }[t.unit] || '');
}
// « 26:18 », « 58,5 » ou « 120 ». Vide : null. Illisible : NaN.
function lire(unit, text) {
  const s = String(text ?? '').trim().replace(/,/g, '.').replace(/^\+/, '').replace('−', '-');
  if (!s) return null;
  if (!TEMPS.includes(unit)) return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  const p = s.split(':').map(Number);
  return p.length <= 3 && p.every(x => x >= 0) ? p.reduce((n, x) => n * 60 + x, 0) : NaN;
}
// Seuils laissés vides : déduits des autres, en suivant la courbe normale. Il en faut au moins deux.
function completer(values, unit) {
  const known = values.map((v, i) => [ECARTS[i], v]).filter(p => p[1] != null);
  const round = v => unit === 'reps' ? Math.round(v) : TEMPS.includes(unit) && v < 60 ? Math.round(v * 10) / 10 : unit === 'kg' ? Math.round(v * 2) / 2 : Math.round(v);
  return values.map((v, i) => {
    if (v != null) return v;
    let k = known.findIndex(p => p[0] > ECARTS[i]);
    k = Math.max(1, k < 0 ? known.length - 1 : k);
    const [a, b] = [known[k - 1], known[k]];
    return round(a[1] + (ECARTS[i] - a[0]) / (b[0] - a[0]) * (b[1] - a[1]));
  });
}
