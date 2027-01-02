'use strict';
/* ---------- rangs : d'une performance à un rang, épreuve par épreuve ---------- */
// E : les 20 % du bas, puis un rang tous les 20 %. A va jusqu'au top 4 %, S au-delà, Z est un athlète de niveau régional à national.
const RANGS = ['E', 'D', 'C', 'B', 'A', 'S', 'Z'];
// Un seuil par rang à partir de D : il bat environ 20, 40, 60, 80, 96 puis 99,6 % des pratiquants. Ici, sa place sur une courbe normale.
const ECARTS = [-0.8416, -0.2533, 0.2533, 0.8416, 1.7507, 2.6521];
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
// null en tête : trop peu de gens y arrivent pour départager ces rangs. Sous le premier seuil écrit, pas de rang.
const TOUS = [0, 1, 2, 3, 4, 5];
const SPRINT = 'Repères réglés à la main chez les hommes : 12 s au 100 m et 54,4 s au 400 m pour S, 12,8 s et 59 s encore dans B. Les quatre distances sont mises au même niveau par les points World Athletics. Z et seuils femmes : estimés.';
const EPREUVES0 = {
  couche: { auto: 'muscu|Développé couché', name: 'Développé couché', axis: 'force', unit: 'kg', approx: [5], src: 'Strength Level jusqu’à S. Z : niveau championnats de France, à poids égal. Gardé au-dessus de S, donc un peu plus dur qu’au squat et au soulevé de terre.', marks: { h: [70, 87.5, 102.5, 120, 160, 170], f: [32.5, 45, 55, 67.5, 97.5, 105] } },
  terre: { auto: 'muscu|Soulevé de terre', name: 'Soulevé de terre', axis: 'force', unit: 'kg', approx: [5], src: 'Calé sur les compétiteurs français (OpenPowerlifting) jusqu’à A. S : bat 96 % des pratiquants (Strength Level). Z : le bas du classement des championnats de France, à poids égal (les trois quarts des hommes et deux tiers des femmes font mieux).', marks: { h: [112.5, 140, 162.5, 192.5, 260, 275], f: [62.5, 85, 102.5, 120, 165, 177.5] } },
  squat: { auto: 'muscu|Squat', name: 'Squat', axis: 'force', unit: 'kg', approx: [5], src: 'Calé sur les compétiteurs français (OpenPowerlifting) jusqu’à A. S : bat 96 % des pratiquants (Strength Level). Z : le bas du classement des championnats de France, à poids égal (les trois quarts des hommes et deux tiers des femmes font mieux).', marks: { h: [95, 115, 132.5, 160, 225, 250], f: [52.5, 67.5, 80, 95, 142.5, 155] } },
  militaire: { coef: 0.5, auto: 'muscu|Développé militaire', name: 'Développé militaire', axis: 'force', unit: 'kg', approx: [5], src: 'Strength Level. Z estimé : deux tiers du développé couché, 60 % pour les femmes.', marks: { h: [45, 55, 65, 80, 105, 112.5], f: [20, 27.5, 35, 42.5, 60, 65] } },
  lestee: { name: 'Traction lestée', axis: 'force', unit: 'lest', auto: 'tractions', approx: [5], src: 'Strength Level, pour 80 kg de poids de corps (hommes) ou 65 kg (femmes). Z estimé, proche des records par catégorie.', marks: { h: [13, 25, 34, 47.5, 72.5, 90], f: [-5, 3, 10, 20, 37.5, 50] } },
  detente: { name: 'Détente verticale', axis: 'explosivite', unit: 'cm', tous: true, approx: [4, 5], age: 'detente', src: 'Recrues de police mesurées aux États-Unis, sportives ou non. S et Z estimés. Mesure : écart entre ta main bras levé, pieds à plat, et le point touché en sautant avec élan des bras. Une appli ou un tapis de saut donne quelques centimètres de moins.', marks: { h: [47, 53, 58, 64, 79, 90], f: [32, 38, 43, 48, 63, 73] } },
  longueur: { name: 'Saut en longueur sans élan', axis: 'explosivite', unit: 'cm', approx: [4, 5], age: 'longueur', src: 'Enquête nationale japonaise 2025, adultes de 20 à 39 ans qui font du sport au moins 3 fois par semaine : 224 cm de moyenne (hommes), 171 cm (femmes). S et Z estimés.', marks: { h: [203, 218, 231, 245, 283, 310], f: [151, 165, 177, 191, 226, 257] } },
  triple: { coef: 0.5, name: 'Triple bond sans élan', axis: 'explosivite', unit: 'cm', approx: TOUS, age: 'longueur', src: 'Estimé à partir du saut en longueur sans élan et de repères d’entraîneurs.', marks: { h: [570, 620, 670, 725, 840, 920], f: [425, 470, 510, 565, 690, 765] } },
  epaule: { off: true, auto: 'muscu|Épaulé debout', age: 'puissance', name: 'Épaulé debout (power clean)', axis: 'explosivite', unit: 'kg', approx: [5], src: 'Strength Level (S : leur niveau « Élite »).', marks: { h: [65, 80, 95, 112.5, 140, 210], f: [40, 50, 57.5, 70, 85, 130] } },
  m60: { name: '60 m', axis: 'vitesse', unit: 'chrono', approx: TOUS, src: SPRINT, marks: { h: [9.5, 8.95, 8.55, 8.1, 7.7, 7.3], f: [11, 10.3, 9.8, 9.25, 8.65, 8.05] } },
  m100: { name: '100 m', axis: 'vitesse', unit: 'chrono', approx: TOUS, src: SPRINT, marks: { h: [15, 14.1, 13.4, 12.7, 12, 11.3], f: [17.2, 16.15, 15.3, 14.4, 13.5, 12.6] } },
  m200: { name: '200 m', axis: 'vitesse', unit: 'chrono', approx: TOUS, src: SPRINT, marks: { h: [31.1, 29.1, 27.6, 26, 24.5, 23], f: [35.4, 33.2, 31.5, 29.6, 27.7, 25.8] } },
  m400: { coef: 0.5, name: '400 m', axis: 'vitesse', unit: 'chrono', approx: TOUS, src: SPRINT, marks: { h: [69.5, 65, 61.5, 58, 54.4, 50.8], f: [84, 78, 73.5, 69, 64, 59] } },
  km1: { coef: 0.5, name: '1 km', axis: 'endurance', unit: 'chrono', approx: TOUS, src: 'A : même niveau que le 5 km selon les points World Athletics. Le reste suit la courbe du 5 km.', marks: { h: [260, 235, 215, 195, 170, 150], f: [294, 269, 249, 228, 200, 178] } },
  km5: { name: '5 km', axis: 'endurance', unit: 'chrono', approx: [5], src: 'Running Level jusqu’à A. S : bat 96 % des coureurs. Z : entre régional et national, autour de l’Interrégional 1 de la FFA.', marks: { h: [1578, 1426, 1308, 1186, 1035, 900], f: [1908, 1720, 1572, 1418, 1220, 1050] } },
  km10: { coef: 1.5, name: '10 km', axis: 'endurance', unit: 'chrono', approx: [5], src: 'Running Level jusqu’à A. S : bat 96 % des coureurs. Z : entre régional et national, autour de l’Interrégional 1 de la FFA.', marks: { h: [3374, 3048, 2793, 2525, 2180, 1890], f: [3906, 3534, 3245, 2944, 2565, 2235] } },
  semi: { name: 'Semi-marathon', axis: 'endurance', unit: 'chrono', approx: [5], src: 'Running Level jusqu’à A. S : bat 96 % des coureurs. Z : entre régional et national, autour de l’Interrégional 1 de la FFA.', marks: { h: [7361, 6653, 6108, 5550, 4860, 4230], f: [8515, 7720, 7105, 6470, 5670, 4980] } },
  marathon: { name: 'Marathon', axis: 'endurance', unit: 'chrono', approx: [5], src: 'Running Level jusqu’à A. S : bat 96 % des coureurs. Z : entre régional et national, autour de l’Interrégional 1 de la FFA.', marks: { h: [15750, 14079, 12797, 11491, 9900, 8640], f: [18170, 16336, 14906, 13419, 11550, 9930] } },
  tractions: { coef: 1.5, name: 'Tractions', axis: 'maitrise', unit: 'reps', approx: [3, 5], age: 'tractions', src: 'Arscorpus : D, C, B et S commencent à leurs niveaux « faible », « moyenne », « bonne » et « excellente », A est à mi-chemin. Z estimé. Leur test se fait en supination.', marks: { h: [5, 10, 20, 28, 40, 50], f: [2, 5, 10, 14, 20, 32] } },
  pompes: { coef: 1.5, name: 'Pompes', axis: 'maitrise', unit: 'reps', approx: [3, 5], age: 'pompes', src: 'Arscorpus : D, C, B et S commencent à leurs niveaux « faible », « moyenne », « bonne » et « excellente », A est à mi-chemin. Z estimé.', marks: { h: [10, 20, 40, 55, 75, 130], f: [5, 11, 26, 36, 50, 80] } },
  squats: { coef: 0.5, auto: 'muscu|Squat au poids du corps', name: 'Squats au poids du corps', axis: 'maitrise', unit: 'reps', approx: [3, 5], age: 'squats', src: 'Arscorpus : D, C, B et S commencent à leurs niveaux « faible », « moyenne », « bonne » et « excellente », A est à mi-chemin. Z estimé. Même table pour les hommes et les femmes. Sans pause, cuisses au moins à l’horizontale.', marks: { h: [20, 50, 100, 140, 200, 300], f: [20, 50, 100, 140, 200, 300] } },
  dips: { coef: 1.5, auto: 'muscu|Dips', age: 'dips', name: 'Dips', axis: 'maitrise', unit: 'reps', approx: TOUS, src: 'Strength Level, ajusté comme les pompes et les tractions l’ont été sur Arscorpus. Z estimé.', marks: { h: [6, 12, 25, 34, 46, 65], f: [2, 6, 14, 20, 30, 45] } },
  muscleup: { coef: 1.5, auto: 'muscu|Muscle-up', age: 'tractions', name: 'Muscle-ups', axis: 'maitrise', unit: 'reps', approx: [5], src: 'Repères réglés à la main de C à S ; Z estimé. Zéro ne donne pas de rang. Femmes : calé sur les tractions, 97 % des pratiquantes de HIFT d’une étude n’en font aucun en strict.', marks: { h: [null, 1, 3, 10, 18, 25], f: [null, null, null, 1, 4, 10] } },
  pistol: { auto: 'muscu|Pistol squat', age: 'squats', name: 'Pistol squats', axis: 'maitrise', unit: 'reps', approx: TOUS, src: 'Strength Level, ajusté comme les pompes et les tractions l’ont été sur Arscorpus. Z estimé. Compte ta jambe la plus faible.', marks: { h: [3, 7, 16, 25, 38, 55], f: [2, 6, 13, 18, 26, 42] } },
  gainage: { coef: 0.5, auto: 'muscu|Gainage sur les avant-bras', name: 'Gainage sur les avant-bras', axis: 'maitrise', unit: 'tenue', tous: true, approx: TOUS, src: 'Choisi à la main, par pas réguliers, un peu au-dessus d’une étude de 2014 sur 471 étudiants (Strand et coll.).', marks: { h: [100, 160, 255, 420, 840, 2100], f: [70, 110, 180, 300, 600, 1440] } },
  unbras: { coef: 0.5, age: 'tractions', name: 'Traction à un bras', axis: 'maitrise', unit: 'reps', approx: TOUS, src: 'Choisi, sans norme : une répétition vaut déjà un S (hommes) ou un Z (femmes), et zéro ne donne pas de rang. Compte ton bras le plus faible, sans élan ni aide.', marks: { h: [null, null, null, null, 1, 5], f: [null, null, null, null, null, 1] } },
};
for (const id in EPREUVES0) EPREUVES0[id].id = id;
const axeDef = id => ({ ...AXES0[id], ...custom('axes', id) });
const axeIds = () => allIds('axes', AXES0);
// Le barème a été refait le 2 janvier 2027 : les seuils modifiés avant, sur une épreuve d'origine, ne s'appliquent plus.
const BAREME = Date.UTC(2027, 0, 2, 15, 46);
function reglages(id) {
  const own = custom('epreuves', id);
  if (!own?.marks || !EPREUVES0[id] || own.updatedAt >= BAREME) return own;
  const { marks, guess, ...reste } = own;
  return reste;
}
const premier = m => m.findIndex(v => v != null);
// Deux seuils voisins dans le mauvais ordre, ou égaux.
const croise = (a, b, low) => a != null && b != null && (low ? b >= a : b <= a);
function epreuveDef(id) {
  const base = EPREUVES0[id], own = reglages(id), marks = { ...base?.marks, ...own?.marks };
  // Barème hommes modifié sur une épreuve d'origine : celui des femmes suit, dans les mêmes proportions, tant qu'il n'est pas réglé à part.
  let deduit;
  if (base && own?.marks?.h && !own.marks.f) { marks.f = reporter(base, own.marks.h, 'h', 'f'); deduit = 'f'; }
  return { ...base, ...own, marks, deduit };
}
// Rang par rang : le même écart relatif à l'original. Pour un lest, c'est le poids total (80 ou 65 kg de corps) qui compte.
function reporter(t, change, de, vers) {
  const corps = w => t.unit === 'lest' ? (w === 'f' ? 65 : 80) : 0, low = t.unit === 'chrono', pas = { kg: 0.5, chrono: 0.1 }[t.unit] || 1;
  const out = t.marks[vers].map((v, i) => {
    if (v == null || change[i] == null || t.marks[de][i] == null) return v;
    const x = (v + corps(vers)) * (change[i] + corps(de)) / (t.marks[de][i] + corps(de)) - corps(vers);
    return t.unit === 'kg' ? Math.round(x * 2) / 2 : low && x < 60 ? Math.round(x * 10) / 10 : Math.round(x);
  });
  for (let j = 1; j < 6; j++) if (croise(out[j - 1], out[j], low)) out[j] = Math.round((out[j - 1] + (low ? -pas : pas)) * 10) / 10;
  return out;
}
const epreuveIds = () => allIds('epreuves', EPREUVES0);
const sens = t => UNITES[t.unit].low ? -1 : 1;

// À qui on se compare. Une épreuve perso sans seuils pour ce barème utilise ceux de l'autre.
const versus = () => custom('plan', 'bareme')?.who === 'f' ? 'f' : 'h';
// La tranche d'âge : 0 pour moins de 40 ans, puis 40, 50, 60, 70.
const AGES = [['0', 'Moins de 40 ans', ''], ['40', '40 à 49 ans', 'de 40 à 49 ans'], ['50', '50 à 59 ans', 'de 50 à 59 ans'], ['60', '60 à 69 ans', 'de 60 à 69 ans'], ['70', '70 ans et plus', 'de 70 ans et plus']];
const trancheAge = () => { const i = AGES.findIndex(a => a[0] === custom('plan', 'bareme')?.age); return Math.max(0, i); };
// Ce qui reste du niveau d'avant 40 ans à 45, 55, 65 et 75 ans.
const WMA = { // coefficients officiels de World Masters Athletics (2023)
  h: { m60: [0.9526, 0.9029, 0.8502, 0.7946], m100: [0.9345, 0.8726, 0.8139, 0.7584], m200: [0.9179, 0.8594, 0.8035, 0.75], m400: [0.9208, 0.8616, 0.8047, 0.744], km1: [0.9266, 0.8556, 0.7865, 0.7188], km5: [0.9299, 0.8502, 0.7713, 0.693], km10: [0.9155, 0.8438, 0.7745, 0.7073] },
  f: { m60: [0.9613, 0.8922, 0.83, 0.7743], m100: [0.9441, 0.8726, 0.8038, 0.7377], m200: [0.9411, 0.8673, 0.795, 0.7242], m400: [0.9084, 0.8324, 0.751, 0.6647], km1: [0.9248, 0.8485, 0.7706, 0.6906], km5: [0.9239, 0.8438, 0.7578, 0.6665], km10: [0.9152, 0.8373, 0.7537, 0.6651] },
};
const DECLIN = {
  force: [0.94, 0.86, 0.76, 0.63], // compétitions de force athlétique depuis 2020
  puissance: [0.92, 0.82, 0.7, 0.57], // estimé : la puissance baisse un peu plus vite que la force
  detente: [0.89, 0.79, 0.66, 0.56], longueur: [0.92, 0.84, 0.76, 0.66], // mêmes tables que les seuils ; 70 ans et plus estimé
  // Répétitions : moyenne de la baisse d'un âge à l'autre dans les tables d'Arscorpus. Elles s'arrêtent à « 60 et plus » : à 70 ans, la baisse en % de la décennie d'avant est doublée.
  pompes: [0.77, 0.61, 0.43, 0.18], tractions: [0.71, 0.48, 0.32, 0.11], squats: [0.79, 0.6, 0.42, 0.17],
  dips: [0.74, 0.55, 0.38, 0.15], reps: [0.75, 0.56, 0.4, 0.17], // entre les pompes et les tractions
  tenue: [0.9, 0.8, 0.7, 0.6], // estimé
};
function declin(t) {
  const i = trancheAge() - 1;
  if (i < 0) return 1;
  const w = WMA[versus()], d = t.unit === 'chrono' ? w[t.id] || (t.axis === 'vitesse' ? w.m200 : w.km10) : DECLIN[t.age] || DECLIN[{ cm: 'longueur', reps: 'reps', tenue: 'tenue' }[t.unit] || 'force'];
  return d[i];
}
/* ---------- catégories de poids ---------- */
// L'absolu est toujours la vue de départ ; « ma catégorie » ne dure que le temps de la regarder.
let maCategorie = false;
const enAbsolu = f => { const was = maCategorie; maCategorie = false; try { return f(); } finally { maCategorie = was; } };
// Le milieu de chaque catégorie de 10 kg. Entre deux milieux, on passe de l'une à l'autre en ligne droite : pas de saut à 80 kg.
const MILIEUX = { h: [55, 65, 75, 85, 95, 105, 120], f: [45, 55, 65, 75, 85, 100] };
function auPoids(table, kg) {
  const x = MILIEUX[versus()], i = x.findIndex(m => kg <= m);
  if (i < 1) return table[i === 0 ? 0 : x.length - 1];
  return table[i - 1] + (table[i] - table[i - 1]) * (kg - x[i - 1]) / (x[i] - x[i - 1]);
}
// Par quoi multiplier un seuil au milieu de chaque catégorie, de la plus légère à la plus lourde.
const CORDE = { h: [1.13, 1.09, 1.02, 0.97, 0.91, 0.84, 0.76], f: [1.11, 1.09, 1, 0.88, 0.76, 0.64] }, FLEXIONS = { h: [1.26, 1.14, 1.04, 0.95, 0.88, 0.81, 0.74], f: [1.24, 1.1, 1, 0.9, 0.82, 0.72] };
const DIPS = { h: [1.06, 1.03, 1.01, 0.98, 0.94, 0.88, 0.82], f: [1.08, 1.06, 1, 0.96, 0.88, 0.77] }, COUCHE = { h: [0.74, 0.82, 0.89, 0.97, 1.04, 1.1, 1.19], f: [0.79, 0.91, 0.99, 1.02, 1.07, 1.12] };
// Course : le temps suit la racine cubique du poids (Vanderburgh, 5 km), autour de 75 kg (hommes) et 62 kg (femmes), sans durcir sous 65 et 50 kg.
const COURSE = { h: [0.953, 0.953, 1, 1.043, 1.082, 1.119, 1.17], f: [0.931, 0.961, 1.016, 1.066, 1.111, 1.173] };
const POIDS = {
  // 63 000 athlètes en compétition depuis 2021 (OpenPowerlifting) : même rang dans la catégorie que dans l'ensemble. Militaire : comme le couché.
  squat: { h: [0.74, 0.82, 0.9, 0.98, 1.05, 1.11, 1.19], f: [0.78, 0.89, 0.97, 1.04, 1.08, 1.16] }, couche: COUCHE, militaire: COUCHE,
  terre: { h: [0.79, 0.87, 0.92, 0.99, 1.04, 1.08, 1.1], f: [0.82, 0.92, 0.99, 1.04, 1.06, 1.08] },
  lestee: { h: [0.78, 0.89, 0.97, 1.03, 1.08, 1.11, 1.11], f: [0.81, 0.92, 1, 1.01, 1.01, 1] }, // tables par poids de Strength Level
  // Expérimental. Tables par poids de Strength Level ; muscle-up et un bras comme les tractions, pistol comme les squats, gainage comme les dips.
  tractions: CORDE, muscleup: CORDE, unbras: CORDE, squats: FLEXIONS, pistol: FLEXIONS, dips: DIPS, gainage: DIPS,
  pompes: { h: [1.14, 1.09, 1.03, 0.98, 0.93, 0.88, 0.82], f: [1.12, 1.07, 1, 0.94, 0.86, 0.77] },
  km1: COURSE, km5: COURSE, km10: COURSE, semi: COURSE, marathon: COURSE,
};
const SUR = ['squat', 'couche', 'militaire', 'terre', 'lestee'];
// Les axes où le poids peut jouer. Seule la force est active au départ ; vitesse et explosivité n'ont pas de table, donc ne changent jamais.
const axesPoids = () => axeIds().filter(a => epreuveIds().some(id => POIDS[id] && epreuveDef(id).axis === a));
const poidsActif = axe => custom('plan', 'bareme')?.poids?.[axe] ?? axe === 'force';
const experimental = axe => epreuveIds().some(id => POIDS[id] && !SUR.includes(id) && epreuveDef(id).axis === axe);
const pese = t => maCategorie && !!POIDS[t.id] && poidsActif(t.axis);
const facteur = (t, kg = poidsLe()) => pese(t) ? auPoids(POIDS[t.id][versus()], kg) : 1;
// Les seuils sont écrits pour les moins de 40 ans et tous les poids, puis adaptés à la tranche d'âge et, si on le demande, à la catégorie.
function seuils(t, kg) {
  const m = t.marks[versus()] || t.marks.h || t.marks.f, k = declin(t), p = facteur(t, kg);
  if (k === 1 && p === 1) return m;
  const corps = versus() === 'f' ? 65 : 80; // traction lestée : c'est le poids total qui baisse
  const low = t.unit === 'chrono', lest = v => Math.round(v > 0 ? v * p : v), out = m.map(v => v == null ? null : low ? (v * p / k < 60 ? Math.round(v * p / k * 10) / 10 : Math.round(v * p / k)) : t.unit === 'lest' ? lest((v + corps) * k - corps) : t.unit === 'kg' ? Math.round(v * k * p * 2) / 2 : Math.round(v * k * p));
  // Les petits nombres arrondis ne doivent pas se rejoindre.
  const pas = { reps: 1, lest: 1, tenue: 1, cm: 1, kg: 0.5 }[t.unit] || 0.1;
  if (t.unit === 'reps') out[premier(out)] = Math.max(1, out[premier(out)]);
  for (let j = 1; j < 6; j++) if (croise(out[j - 1], out[j], low)) out[j] = Math.round((out[j - 1] + (low ? -pas : pas)) * 10) / 10;
  return out;
}
// Les seuils affichés avec « ~ » : déduits par l'appli, ou estimés faute de données.
const flous = t => trancheAge() || pese(t) ? TOUS : t.guess?.[versus()] || (reglages(t.id)?.marks?.[versus()] ? [] : t.approx || []);
function gauss(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
// La cote : 0 à 1 pour E, 1 à 2 pour D… 6 à 7 pour Z. null : sous le premier seuil d'une épreuve qui ne départage pas les rangs du bas. Les moyennes se font sur elle, pas sur les pourcentages.
// kg : le poids de corps le jour de la perf, pour la catégorie.
function cote(t, v, kg) {
  const m = seuils(t, kg), s = sens(t), k = premier(m);
  if (k && s * (v - m[k]) < 0) return null;
  if (s * (v - m[0]) < 0) return Math.min(0.99, gauss(ECARTS[0] + (v - m[0]) / (m[1] - m[0]) * (ECARTS[1] - ECARTS[0])) * 5);
  let i = k;
  while (i < 5 && s * (v - m[i + 1]) >= 0) i++;
  return i + 1 + (i < 5 ? (v - m[i]) / (m[i + 1] - m[i]) : Math.min(0.99, (v - m[5]) / (m[5] - m[4])));
}
const etage = c => Math.min(6, Math.floor(c + 1e-9));
const rangDe = c => RANGS[etage(c)];
/* ---------- perfs ---------- */
const exoDe = t => { const at = (t.auto || '').indexOf('|'); return at < 0 ? [] : [t.auto.slice(0, at), t.auto.slice(at + 1)]; };
// La meilleure série d'un exercice dans une séance, dans l'unité de l'épreuve.
function meilleureSerie(t, e, name) {
  let best = 0;
  for (const m of e.ex || []) {
    if (m.name !== name || (e.open && !m.log)) continue;
    const sec = (m.u ?? exCols(e.type, name).count) === 's', reps = Math.max(0, ...(m.log ? m.log.map(s => s.r) : [m.reps || 0]));
    if (t.unit === 'tenue' ? sec : t.unit === 'reps' ? !sec : false) best = Math.max(best, reps);
    if (['kg', 'lest'].includes(t.unit) && m.load > 0 && !sec && reps >= 1 && reps <= 12) best = Math.max(best, maxEstime(t, m.load, reps, e.date));
  }
  return best;
}
// Saisies à la main, plus celles que le suivi connaît déjà (tests max de tractions, max mesuré d'un exercice).
function perfsDe(t) {
  const own = Object.values(data.lib.perfs).filter(p => !p.deleted && !p.refus && p.test === t.id);
  let auto = [];
  if (t.auto === 'tractions' && t.unit === 'lest') auto = live().filter(e => e.type === 'tractions' && e.kind === 'test' && e.load != null).map(e => ({ date: e.date, value: e.load, auto: 'test max, prise ' + e.grip.toLowerCase() }));
  else if (t.auto && ['kg', 'lest'].includes(t.unit)) auto = maxList(...exoDe(t)).map(v => ({ date: v.date, value: v.value, auto: 'max mesuré de l’exercice' }));
  auto.push(...recordsSuivi(t, [...own, ...auto]));
  return [...own, ...auto].filter(p => !jour || p.date <= jour).sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0));
}
// Les records faits en séance comptent d'office : une série réussie est un minimum prouvé, une moins bonne ne change rien.
// Seuls les exercices reliés : une course, ou les séries de pompes et de tractions d'un programme, ne sont pas des essais.
function recordsSuivi(t, deja) {
  const [cat, name] = exoDe(t), found = [];
  if (!name) return found;
  const refus = Object.values(data.lib.perfs).filter(p => !p.deleted && p.refus && p.test === t.id);
  for (const e of live().filter(e => e.type === cat && !(e.open && e.date === today())).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)) {
    const v = meilleureSerie(t, e, name);
    if (!v || refus.some(p => p.date === e.date && p.value === v)) continue;
    if ([...deja, ...found].some(p => p.date <= e.date && sens(t) * (v - p.value) <= 0)) continue;
    found.push({ date: e.date, value: v, auto: 'meilleure série en séance', suivi: true });
  }
  return found;
}
const meilleure = t => perfsDe(t).reduce((best, p) => !best || sens(t) * (p.value - best.value) > 0 ? p : best, null);
// Une série de plusieurs répétitions donne un max estimé (formule d'Epley), poids du corps compris s'il est soulevé.
function maxEstime(t, w, r, date) {
  const body = t.unit === 'lest' ? poidsLe(date) : 0;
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
const PART_UTILE = 0.6, AVANTAGE = 0.1, PLEIN = 0.9, REMPLI = 0.98, DOUTE = 0.2; // cadre entier, puis rang plein ; au-delà de 100 %, il brille
// Le vieillissement : le nombre de mois pour perdre la moitié de son poids, réglé par axe (« vie » dans AXES0), ou par épreuve.
// L'endurance se perd plus vite que la force ; les longues séries plus vite que la force maximale.
const VIES = [[3, '3 mois'], [4, '4 mois'], [6, '6 mois'], [9, '9 mois'], [12, '1 an'], [18, '1 an et demi']];
const vieAxe = id => (id && axeDef(id)?.vie) || 12, vieDe = t => t.vie || vieAxe(t.axis);
// Sans seuil : pour 12 mois, 0,98 à un mois, 0,78 à six mois, 0,5 à un an, 0,14 à deux ans. Sous 1 % (3 fois et demie la durée), plus rien.
const reste = (mois, vie) => { const f = 0.5 ** ((Math.max(0, mois) / vie) ** 1.5); return f < 0.01 ? 0 : f; };
let jour = null; // pour refaire le calcul à une autre date (evolution.js)
const frais = (date, vie = 12) => reste(days(date, jour || today()) / (365 / 12), vie);
const finVie = vie => { const m = vie * 3.53; return m < 24 ? Math.round(m) + ' mois' : plain(Math.round(m / 6) / 2) + ' ans'; };
// Le niveau actuel : la perf la plus récente, plus ce que de meilleures perfs plus vieilles ajoutent, selon leur fraîcheur.
function niveau(t) {
  const vie = vieDe(t), all = perfsDe(t).map(p => ({ c: cote(t, p.value, poidsLe(p.date)), f: frais(p.date, vie) })).sort((a, b) => b.f - a.f || b.c - a.c);
  // Un essai qui ne donne pas de rang (zéro muscle-up) compte pour la confiance, pas pour la moyenne.
  const situees = all.filter(p => p.c != null), list = situees.some(p => p.f) ? situees : all;
  if (!list.length || list[0].c == null) return { c: null, f: list[0]?.f || 0 };
  let { c, f } = list[0], top = c;
  for (const p of list.slice(1)) if (f && p.c != null && p.c > top) { c += (p.c - top) * p.f / f; top = p.c; }
  return { c, f };
}
// Plus le rang est haut, plus il pèse : E ×1, B ×1,3, S ×1,5.
const poids = c => 1 + AVANTAGE * c;
const moyenne = (list, w) => { const sum = list.reduce((n, x) => n + w(x), 0); return sum ? list.reduce((n, x) => n + x.c * w(x), 0) / sum : null; };
// 60 % d'épreuves récentes suffisent ; au-delà, on gagne jusqu'à 10 % de plus.
// Le poids d'une épreuve dans son axe : 1 par défaut.
const coefDe = t => t?.coef || 1;
// Le rang global : la moyenne des axes, plus un bonus d'athlète complet d'un demi-rang au plus.
// Le bonus est entier si tous les axes sont sûrs et qu'aucun n'est en E ; il fond à mesure que l'axe le plus faible descend dans le E.
const BONUS = 0.5;
function rangGlobal(list, du) { // list : [{ c, p }], p de 0 à 1 selon la confiance ; du : le nombre d'axes attendus
  const sum = list.reduce((n, x) => n + x.p, 0);
  if (!sum) return { c: null, bonus: 0 };
  const faible = Math.min(...list.map(x => 1 - x.p * (1 - Math.min(1, x.c)))), bonus = BONUS * faible * sum / du;
  return { c: Math.min(6.99, list.reduce((n, x) => n + x.c * x.p, 0) / sum + bonus), bonus };
}
function confiance(list) {
  if (!list.length) return 0;
  const total = list.reduce((n, y) => n + coefDe(y.t), 0), need = Math.max(total / list.length, PART_UTILE * total), x = list.reduce((n, y) => n + y.f * coefDe(y.t), 0) / need;
  return x <= 1 ? x : 1 + 0.1 * Math.min(1, (x - 1) / (1 / PART_UTILE - 1));
}
// Le bilan : un axe est la moyenne de ses épreuves, pesée par leur fraîcheur ; le rang global part des axes, pesés par leur confiance.
function bilan() {
  const tests = epreuveIds().map(epreuveDef).filter(t => !t.off);
  const axes = axeIds().map(axeDef).filter(a => !a.off).map(a => {
    const list = tests.filter(t => t.axis === a.id).map(t => { const best = meilleure(t); return { t, best, record: best ? cote(t, best.value, poidsLe(best.date)) : null, ...niveau(t) }; });
    const done = list.filter(x => x.f > 0 && x.c != null);
    return { a, list, done: done.length, c: moyenne(done, x => x.f * poids(x.c) * coefDe(x.t)), conf: done.length ? confiance(list) : 0 };
  });
  const due = axes.filter(x => !x.a.apart && x.list.length), got = due.filter(x => x.c != null);
  return { axes, due: due.length, got: got.length, ...rangGlobal(got.map(x => ({ c: x.c, p: Math.sqrt(Math.min(1, x.conf)) })), due.length), conf: due.length ? due.reduce((n, x) => n + x.conf, 0) / due.length : 0 };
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
  const out = values.map((v, i) => {
    if (v != null) return v;
    let k = known.findIndex(p => p[0] > ECARTS[i]);
    k = Math.max(1, k < 0 ? known.length - 1 : k);
    const [a, b] = [known[k - 1], known[k]];
    return round(a[1] + (ECARTS[i] - a[0]) / (b[0] - a[0]) * (b[1] - a[1]));
  });
  // Moins d'une répétition : ce rang ne se départage pas.
  return unit === 'reps' ? out.map((v, i) => values[i] == null && v < 1 ? null : v) : out;
}
