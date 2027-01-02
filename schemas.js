'use strict';
/* ---------- schémas des exercices : dessinés par le code, disponibles hors ligne ---------- */
// Bonhomme : on donne le bassin, l'inclinaison du buste, et où vont les mains et les pieds.
// Les coudes et les genoux sont calculés (longueurs fixes, donc proportions constantes).
const BRAS = [28, 26], JAMBE = [42, 42], BUSTE = 52;
const r1 = v => Math.round(v * 10) / 10;
const pt = p => r1(p[0]) + ' ' + r1(p[1]);
const trait = (cls, ...ps) => `<path class="${cls}" d="M${ps.map(pt).join('L')}"/>`;
const rond = (p, r, cls = 'body') => `<circle class="${cls}" cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r}"/>`;
const mot = (x, y, t, a = 'start') => `<text x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;
const fleche = d => `<path class="arr" marker-end="url(#pointe)" d="${d}"/>`;
const sol = (y, x1 = 20, x2 = 360) => `<path class="deco" stroke-width="2" d="M${x1} ${y}H${x2}"/>`;
const gris = (d, w = 5) => `<path class="deco" stroke-width="${w}" d="${d}"/>`;
const chaud = (...ps) => trait('hot', ...ps);
const elast = (...ps) => trait('hot thin', ...ps);
// Articulation du milieu ; « cote » choisit de quel côté elle plie.
function plie(a, b, [l1, l2], cote) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(Math.hypot(dx, dy), 0.01), D = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.1), l1 + l2 - 0.1);
  const end = [a[0] + dx / d * D, a[1] + dy / d * D], m = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)) * cote;
  return [[a[0] + dx / d * m - dy / d * h, a[1] + dy / d * m + dx / d * h], end];
}
// mains / pieds : [x, y, côté du pli, angle du pied]. Le deuxième de chaque est celui du fond (gris).
function corps({ hip, lean = 0, head, mains = [], pieds = [], face = false, hot = [], fond = true }) {
  const a = lean * Math.PI / 180, dir = [Math.sin(a), -Math.cos(a)], sh = [hip[0] + dir[0] * BUSTE, hip[1] + dir[1] * BUSTE];
  const tete = head || [sh[0] + dir[0] * 20, sh[1] + dir[1] * 20];
  const back = [], front = [], warm = [], lat = (p, i, w) => face ? [p[0] + (i ? w : -w), p[1]] : p;
  pieds.forEach(([x, y, c = -1, toe = 0], i) => {
    const h = lat(hip, i, 7), [k, f] = plie(h, [x, y], JAMBE, c), t = toe * Math.PI / 180, out = face ? (i ? 1 : -1) * 11 : 14;
    (i && !face && fond ? back : front).push(trait(i && !face && fond ? 'far' : 'body', h, k, f, [f[0] + out * Math.cos(t), f[1] - 14 * Math.sin(t)]));
    if (hot.includes('cuisse' + i)) warm.push(chaud(h, k));
    if (hot.includes('jambe' + i)) warm.push(chaud(h, k, f));
  });
  mains.forEach(([x, y, c = 1], i) => {
    const s = lat(sh, i, 14), [e, m] = plie(s, [x, y], BRAS, c);
    (i && !face && fond ? back : front).push(trait(i && !face && fond ? 'far' : 'body', s, e, m));
    if (hot.includes('bras' + i)) warm.push(chaud(s, e));
    if (hot.includes('avant' + i)) warm.push(chaud(e, m));
  });
  const tronc = trait('body', hip, sh) + (face ? trait('body', lat(sh, 0, 14), lat(sh, 1, 14)) + trait('body', lat(hip, 0, 7), lat(hip, 1, 7)) : '');
  return back.join('') + tronc + front.join('') + rond(tete, 11) + (hot.includes('buste') ? chaud(hip, sh) : '') + warm.join('');
}
const dessin = (label, h, body, haut = 0) => `<svg class="schema" viewBox="0 ${haut} 380 ${h - haut}" role="img" aria-label="${label}">${body}</svg>`;
const deux = (y, a = 'Départ', b = 'Arrivée') => mot(100, y, a, 'middle') + mot(285, y, b, 'middle');
const vers = y => fleche(`M172 ${y}H206`);
// Placement des deux brins de la sangle (en orange) sur la main droite, paume face à toi.
const PLACES = {
  haute: ['un peu sous les jointures', ['M130 80H216', 'M130 94H216']],
  moyenne: ['de chaque côté du pouce', ['M132 96L216 118', 'M146 174H218']],
  basse: ['au poignet (les deux brins)', ['M146 170H218', 'M146 186H218']],
  rising: ['à la première phalange', ['M130 50H216', 'M130 60H216']],
};
function sangle(k) {
  const [ou, brins] = PLACES[k];
  const main = gris('M150 210V156L126 128Q116 112 128 106Q138 102 150 120L152 70V34Q152 22 162 22T172 34V68V22Q172 10 182 10T192 22V68V26Q192 14 202 14T212 26V70V42Q212 30 221 30T230 42V128Q230 148 214 162V210', 3);
  return dessin(`Main droite ouverte : la sangle passe ${ou}`, 232, `<g transform="translate(364 0) scale(-1 1)">${main}</g>`
    + brins.map(d => `<path class="hot" d="${d}"/>`).join('') + mot(182, 228, `Sangle ${ou}`, 'middle'));
}

// Barre chargée vue de profil.
const disque = (x, y, r = 15) => `<circle class="deco" fill="none" stroke-width="3" cx="${x}" cy="${y}" r="${r}"/><circle class="deco" fill="none" stroke-width="3" cx="${x}" cy="${y}" r="2"/>`;
// Deux positions côte à côte, centrées sur 90 et 280.
const paire = f => f(90, 0) + f(280, 1);

const SCHEMAS = {
  /* musculation */
  'Développé couché': dessin('Allongé sur un banc, la barre descend à la poitrine puis remonte bras tendus', 246, sol(214)
    + paire((x, i) => gris(`M${x - 66} 168H${x + 16}M${x - 52} 168V212M${x + 2} 168V212`, 6)
      + corps({ hip: [x + 6, 158], lean: -90, pieds: [[x + 52, 210, -1]], mains: [[x - 44, i ? 106 : 138, i ? 1 : -1]], hot: ['bras0'] }) + disque(x - 44, i ? 106 : 138))
    + vers(130) + deux(236, 'Barre à la poitrine', 'Bras tendus'), 70),
  'Développé militaire': dessin('Debout, la barre part des épaules et finit au-dessus de la tête', 246, sol(214)
    + paire((x, i) => corps({ hip: [x, 128], pieds: [[x + 6, 210], [x - 6, 210]], mains: [i ? [x + 2, 24, 1] : [x + 18, 74, 1]], hot: ['bras0'] }) + disque(i ? x + 2 : x + 18, i ? 24 : 74))
    + vers(110) + deux(236, 'Aux épaules', 'Au-dessus de la tête')),
  'Squat': dessin('Barre sur le haut du dos, cuisses à l’horizontale puis debout', 246, sol(214)
    + corps({ hip: [90, 128], pieds: [[94, 210, -1], [84, 210, -1]], mains: [[82, 78, -1]] }) + disque(82, 76)
    + corps({ hip: [256, 170], lean: 38, pieds: [[288, 210, -1]], mains: [[278, 130, -1]], hot: ['cuisse0'] }) + disque(279, 128)
    + vers(110) + deux(236, 'Barre sur le dos', 'Cuisses à l’horizontale')),
  'Soulevé de terre': dessin('Barre au sol, dos plat, puis debout la barre contre les cuisses', 246, sol(214)
    + corps({ hip: [66, 156], lean: 58, pieds: [[104, 210, -1]], mains: [[112, 184, 1]], hot: ['cuisse0', 'buste'] }) + disque(112, 186, 27)
    + corps({ hip: [280, 128], pieds: [[284, 210, -1], [274, 210, -1]], mains: [[286, 128, 1]] }) + disque(286, 130, 27)
    + vers(110) + deux(236, 'Dos plat', 'Hanches tendues')),
  'Épaulé debout': dessin('La barre part du sol et finit sur les épaules, jambes à demi fléchies', 246, sol(214)
    + corps({ hip: [66, 156], lean: 58, pieds: [[104, 210, -1]], mains: [[112, 184, 1]], hot: ['cuisse0', 'buste'] }) + disque(112, 186, 27)
    + corps({ hip: [268, 148], lean: 12, pieds: [[286, 210, -1]], mains: [[298, 100, 1]], hot: ['cuisse0'] }) + disque(298, 98, 20)
    + vers(110) + deux(236, 'Tirage depuis le sol', 'Réception aux épaules')),
  'Dips': dessin('Aux barres parallèles, bras tendus puis coudes pliés à angle droit', 246, sol(214)
    + paire((x, i) => gris(`M${x - 34} 130H${x + 34}M${x + 28} 130V212`, 5)
      + corps(i ? { hip: [x - 10, 156], lean: 22, pieds: [[x - 46, 196, -1]], mains: [[x, 130, 1]], hot: ['bras0'] } : { hip: [x, 128], pieds: [[x - 36, 184, -1]], mains: [[x + 2, 130, 1]], hot: ['bras0'] }))
    + vers(100) + deux(236, 'Bras tendus', 'Coudes pliés'), 30),
  'Muscle-up': dessin('De la suspension à l’appui au-dessus de la barre', 270, sol(250)
    + paire((x, i) => gris(`M${x + 36} 112V248`, 4) + rond([x, 112], 5, 'deco')
      + corps(i ? { hip: [x - 10, 108], lean: 10, pieds: [[x - 4, 190, -1]], mains: [[x, 112, 1]], hot: ['bras0'] } : { hip: [x, 214], pieds: [[x - 30, 236, 1]], mains: [[x, 112, 1]], hot: ['buste', 'bras0'] }))
    + vers(130) + deux(264, 'Suspendu', 'En appui'), 20),
  'Squat au poids du corps': dessin('Debout puis cuisses à l’horizontale, bras devant', 246, sol(214)
    + corps({ hip: [90, 128], pieds: [[94, 210, -1], [84, 210, -1]], mains: [[96, 128, 1]] })
    + corps({ hip: [256, 170], lean: 36, pieds: [[288, 210, -1]], mains: [[340, 130, 1]], hot: ['cuisse0'] })
    + vers(120) + deux(236, 'Debout', 'Cuisses à l’horizontale'), 30),
  'Pistol squat': dessin('Sur une jambe, l’autre tendue devant, descente puis remontée', 246, sol(214)
    + corps({ hip: [76, 128], pieds: [[78, 210, -1], [150, 172, -1]], mains: [[128, 80, 1]], hot: ['cuisse0'] })
    + corps({ hip: [256, 184], lean: 42, pieds: [[286, 210, -1], [338, 188, -1]], mains: [[342, 140, 1]], hot: ['cuisse0'] })
    + vers(120) + deux(236, 'Une jambe devant', 'Le plus bas possible'), 30),
  'Toes to bar': dessin('Suspendu à la barre, les orteils montent jusqu’à la toucher', 260, sol(240)
    + gris('M60 40H120', 7) + gris('M250 40H310', 7) + corps({ hip: [90, 146], pieds: [[94, 226, -1]], mains: [[90, 44, 1]], hot: ['buste'] })
    + corps({ hip: [218, 104], lean: 80, head: [282, 106], pieds: [[284, 44, -1]], mains: [[280, 44, 1]], hot: ['buste'] })
    + vers(140) + deux(254, 'Suspendu', 'Orteils à la barre'), 20),
  'Gainage sur les avant-bras': dessin('Corps droit en appui sur les avant-bras et la pointe des pieds', 176, sol(150, 40, 340)
    + corps({ hip: [184, 122], lean: 78, pieds: [[102, 146, 1, 75]], mains: [[262, 146, 1]], hot: ['buste'] }) + mot(190, 170, 'Corps droit de la tête aux talons', 'middle'), 70),

  /* étirements */
  'Dead hang': dessin('Suspendu à une barre, bras tendus, les côtés du dos étirés', 240, `
    <path class="deco" stroke-width="7" d="M110 30H270"/>
    <path class="body" d="M170 30L176 106H204L210 30M190 106V166M177 222L190 166L203 222"/><circle class="body" cx="190" cy="83" r="13"/>
    <path class="hot" d="M178 115Q178 138 184 154M202 115Q202 138 196 154"/>
    <path class="lead" d="M214 60H246M208 134H246"/><text x="250" y="65">Bras tendus</text><text x="250" y="139">Dos étiré</text>`),
  'Fente basse': dessin('De profil : genou arrière au sol, pied avant devant, buste droit ; rentrer le bassin puis avancer', 232, `
    <path class="deco" stroke-width="2" d="M40 194H340"/>
    <path class="body" d="M64 188H130L170 124L245 130L250 189H276M170 124V56M170 68L148 98L166 120"/><circle class="body" cx="170" cy="38" r="14"/>
    <path class="hot" d="M175 133L150 174"/>
    <path class="arr" d="M180 122Q190 110 180 96M180 105V96H189M196 112H232M225 106L232 112L225 118"/>
    <path class="lead" d="M150 153L106 138"/><text x="102" y="138" text-anchor="end">Étirement</text>
    <text x="192" y="92">1. Rentre le bassin</text><text x="240" y="117">2. Avance</text><text x="192" y="36">Buste droit</text>
    <text x="112" y="216" text-anchor="middle">Genou au sol</text><text x="270" y="216" text-anchor="middle">Genou sur le pied</text>`),
  'Demi grand écart': dessin('Genou arrière au sol, jambe avant tendue talon au sol, buste penché dos droit', 200, sol(178)
    + gris('M208 174V146H226V174') + corps({ hip: [140, 132], lean: 48, pieds: [[218, 174, 1, 80], [98, 174, -1, 180]], mains: [[214, 142, 1]], hot: ['jambe0'], fond: false })
    + mot(236, 160, 'Jambe tendue') + mot(212, 86, 'Dos droit') + fleche('M126 128H92') + mot(80, 116, 'Fesses en arrière', 'middle') + mot(130, 196, 'Genou au sol', 'middle'), 60),
  'Écart avant-arrière soutenu': dessin('Descente en grand écart, mains en appui sur deux supports', 200, sol(178)
    + gris('M214 174V128H232M150 128H168M150 128V174') + corps({ hip: [190, 138], pieds: [[270, 173, 1, 80], [108, 173, 1, 180]], mains: [[222, 122, -1], [162, 122, 1]], hot: ['cuisse0', 'cuisse1'], fond: false })
    + fleche('M284 160H318') + fleche('M96 160H62') + mot(240, 100, 'Appuis solides') + mot(190, 196, 'Bassin de face, tu peux remonter seul', 'middle'), 40),
  'Grenouille': dessin('Vue de dessus : avant-bras au sol, genoux écartés, tibias parallèles ; reculer le bassin', 212, mot(190, 16, 'Vue de dessus', 'middle')
    + trait('body', [190, 66], [190, 128]) + trait('body', [166, 34], [164, 62], [190, 70], [216, 62], [214, 34]) + rond([190, 48], 11)
    + trait('body', [122, 176], [122, 132], [190, 128], [258, 132], [258, 176]) + trait('body', [122, 176], [106, 176]) + trait('body', [258, 176], [274, 176]) + chaud([134, 131], [184, 128]) + chaud([196, 128], [246, 131])
    + fleche('M190 140V174') + mot(190, 194, 'Recule le bassin', 'middle') + mot(286, 150, 'Tibias') + mot(286, 166, 'parallèles')),
  'Écart assis': dessin('Vue de dessus : assis jambes ouvertes, buste avancé entre les jambes', 206, mot(190, 16, 'Vue de dessus', 'middle')
    + trait('body', [190, 44], [190, 94]) + trait('body', [174, 150], [172, 122], [178, 94], [202, 94], [208, 122], [206, 150]) + rond([190, 112], 11)
    + trait('body', [88, 128], [98, 116], [190, 44], [282, 116], [292, 128]) + chaud([124, 96], [180, 52]) + chaud([200, 52], [256, 96])
    + fleche('M190 156V186') + mot(204, 184, 'Ventre d’abord, dos long') + mot(66, 90, 'Genoux', 'middle') + mot(66, 106, 'vers le haut', 'middle')),
  'Fente latérale': dessin('De face : un genou plié, l’autre jambe tendue, on passe d’un côté à l’autre', 212, sol(190)
    + corps({ hip: [166, 144], lean: -4, face: true, pieds: [[128, 186, 1], [248, 186, 1]], mains: [[158, 116, 1], [166, 116, -1]], hot: ['cuisse1'] })
    + fleche('M186 70Q222 58 256 74') + mot(262, 74, 'Puis l’autre côté') + mot(254, 160, 'Jambe tendue') + mot(118, 208, 'Talon au sol', 'middle')),
  'Passage d’épaules': dessin('De profil : bras tendus, le bâton passe de devant les cuisses à derrière le dos par-dessus la tête', 236, sol(214, 90, 290)
    + corps({ hip: [190, 128], pieds: [[192, 210], [186, 210]], mains: [[230, 114, 1]] }) + trait('lead', [190, 76], [190, 23]) + trait('lead', [190, 76], [150, 112]) + rond([230, 113], 5, 'hot') + rond([190, 22], 5, 'lead') + rond([150, 112], 5, 'lead')
    + fleche('M244 96Q250 24 200 20') + fleche('M180 20Q132 24 138 98') + mot(248, 118, 'Départ') + mot(134, 122, 'Arrivée', 'end') + mot(190, 232, 'Bras tendus, prise très large', 'middle')),
  'Ouverture au mur': dessin('Avant-bras contre un cadre, coude à hauteur d’épaule, le buste tourne à l’opposé', 236, sol(214, 90, 300)
    + gris('M247 20V212', 8) + corps({ hip: [190, 128], face: true, pieds: [[178, 210, 1], [202, 210, -1]], mains: [[166, 126, -1], [236, 52, 1]] }) + chaud([190, 84], [204, 78], [228, 76])
    + fleche('M214 38Q190 22 164 38') + mot(156, 38, 'Tourne', 'end') + mot(156, 54, 'le buste', 'end') + mot(260, 74, 'Coude à') + mot(260, 90, 'hauteur') + mot(260, 106, 'd’épaule')),
  'Anges au mur': dessin('Dos au mur, les bras glissent du chandelier vers le haut', 246, sol(214)
    + [[100, 42, 50], [285, 22, 24]].map(([x, dx, y]) => corps({ hip: [x, 128], face: true, pieds: [[x - 8, 211, 1], [x + 8, 211, -1]], mains: [[x - dx, y, -1], [x + dx, y, 1]], hot: ['bras0', 'bras1'] })).join('')
    + vers(90) + deux(236, 'En chandelier', 'Glisse vers le haut')),
  'Pince debout': dessin('Debout, buste penché depuis les hanches, jambes tendues peu à peu', 246, sol(214)
    + corps({ hip: [86, 134], lean: 118, pieds: [[94, 210, -1]], mains: [[136, 206, 1]], hot: ['cuisse0'] }) + corps({ hip: [268, 126], lean: 164, pieds: [[272, 211, -1]], mains: [[290, 206, 1]], hot: ['jambe0'] })
    + vers(120) + deux(236, 'Genoux souples', 'Jambes tendues'), 96),
  'Éléphant walk': dessin('Penché, mains au sol : un genou plié talon levé, l’autre jambe tendue, puis on change', 246, sol(214)
    + corps({ hip: [74, 124], lean: 128, pieds: [[74, 210, -1], [92, 198, -1, -45]], mains: [[136, 206, 1]], hot: ['jambe0'] }) + corps({ hip: [262, 124], lean: 128, pieds: [[280, 198, -1, -45], [262, 210, -1]], mains: [[324, 206, 1]], hot: ['jambe1'] })
    + vers(130) + deux(236, 'Une jambe tendue', 'Puis l’autre'), 96),
  'Pince assise': dessin('Assis jambes tendues, le ventre avance, la tête vient en dernier', 214, sol(186)
    + corps({ hip: [44, 180], lean: 14, pieds: [[128, 180, 1, 80]], mains: [[94, 160, 1]] }) + corps({ hip: [226, 180], lean: 68, pieds: [[310, 180, 1, 80]], mains: [[312, 168, 1]], hot: ['jambe0'] })
    + vers(130) + deux(206, 'Dos long', 'Ventre, poitrine, puis tête'), 84),
  'Head to toe': dessin('Une jambe devant talon au sol, orteils relevés ; le front descend vers les orteils', 226, sol(200)
    + corps({ hip: [82, 112], lean: 95, pieds: [[122, 192, 1, 80], [66, 196, 1]], mains: [[142, 158, 1]], hot: ['jambe0'] }) + corps({ hip: [262, 116], lean: 146, head: [300, 170], pieds: [[304, 193, 1, 80], [246, 196, 1]], mains: [[306, 184, 1]], hot: ['jambe0'] })
    + vers(100) + deux(220, 'Un talon devant', 'Front vers les orteils'), 80),
  'Montée de pied sans les mains': dessin('Mains au mur, un pied monte le plus haut possible sans aide', 236, sol(214, 90, 300)
    + gris('M246 20V212', 8) + corps({ hip: [184, 128], pieds: [[222, 128, -1, 10], [182, 210]], mains: [[240, 82, 1]], hot: ['cuisse0'] })
    + fleche('M226 176V146') + mot(170, 178, 'Sans t’aider', 'end') + mot(170, 194, 'des mains', 'end') + mot(256, 134, 'Tiens 3 s')),
  'Rocking pied haut': dessin('Un pied sur un support haut, le bassin passe au-dessus, puis on se lève', 250, sol(222)
    + gris('M118 170H162V218M118 170V218') + gris('M268 170H312V218M268 170V218') + corps({ hip: [84, 138], lean: 14, pieds: [[130, 164, -1], [76, 218, -1]], mains: [[142, 112, 1]], hot: ['cuisse0'] })
    + corps({ hip: [284, 96], lean: 8, pieds: [[284, 164, -1], [264, 176, -1]], mains: [[326, 72, 1]], hot: ['cuisse0'] }) + fleche('M96 44Q124 36 144 60') + mot(100, 28, 'Bassin au-dessus du pied', 'middle') + vers(110) + deux(244, 'Pied haut et stable', 'Lève-toi')),
  'Squat profond': dessin('Accroupi le plus bas possible, talons au sol, coudes contre l’intérieur des genoux', 190, sol(166, 90, 290)
    + corps({ hip: [160, 140], lean: 22, pieds: [[182, 162, -1]], mains: [[218, 112, 1]], hot: ['cuisse0'] }) + mot(232, 104, 'Coudes à l’intérieur') + mot(232, 120, 'des genoux') + mot(190, 184, 'Talons au sol', 'middle'), 40),
  'Pont': dessin('À gauche le demi-pont, épaules au sol ; à droite le pont complet, bras tendus', 176, sol(150)
    + corps({ hip: [92, 108], lean: -128, head: [36, 140], pieds: [[128, 146, -1]], mains: [[102, 146, -1]], hot: ['buste'] }) + corps({ hip: [288, 90], lean: -98, head: [250, 120], pieds: [[322, 146, -1]], mains: [[224, 146, 1]], hot: ['buste'] })
    + fleche('M92 92V66') + deux(170, 'Demi-pont, pour commencer', 'Pont complet'), 50),

  /* renfo */
  'Rotation externe épaule': dessin('Vue de dessus : coude collé au corps, l’avant-bras s’ouvre vers l’extérieur', 196, mot(190, 16, 'Vue de dessus', 'middle')
    + [[100, 0], [285, 1]].map(([x, open]) => trait('body', [x - 34, 110], [x + 34, 110]) + rond([x, 106], 13) + trait('body', [x - 34, 110], [x - 30, 84]) + trait('body', [x + 34, 110], [x + 36, 104], open ? [x + 74, 72] : [x + 14, 58]) + elast(open ? [x + 74, 72] : [x + 14, 58], [x - 62, 50])).join('')
    + fleche('M124 46Q152 48 162 70') + mot(100, 150, 'Main devant toi', 'middle') + mot(285, 150, 'Main ouverte', 'middle') + mot(190, 180, 'Le coude reste collé au corps', 'middle')),
  'Triceps poulie': dessin('Face à la poulie haute, les bras se tendent vers le bas, coudes fixes', 246, sol(214)
    + [[90, [118, 92], 1], [275, [292, 130], 1]].map(([x, m, c]) => gris(`M${x + 58} 16V212`, 4) + elast([x + 56, 22], m) + corps({ hip: [x, 128], lean: 4, pieds: [[x + 4, 210], [x - 8, 210]], mains: [[...m, c]], hot: ['bras0'] })).join('')
    + vers(150) + deux(236, 'Coudes près du corps', 'Bras tendus')),
  'Face pull': dessin('Tirer vers le front, coudes hauts, mains écartées', 246, sol(214)
    + corps({ hip: [64, 128], pieds: [[68, 210], [56, 210]], mains: [[118, 62, 1]] }) + elast([118, 62], [160, 58]) + gris('M162 20V212', 4)
    + corps({ hip: [285, 128], face: true, pieds: [[277, 211, 1], [293, 211, -1]], mains: [[244, 50, -1], [326, 50, 1]], hot: ['bras0', 'bras1'] }) + fleche('M180 100H214') + mot(100, 236, 'Bras devant (profil)', 'middle') + mot(285, 236, 'Coudes hauts (de face)', 'middle')),
  'Pompes': dessin('Corps gainé, bras tendus puis poitrine près du sol', 176, sol(150, 6, 374)
    + corps({ hip: [88, 115], lean: 68, pieds: [[8, 147, 1, 75]], mains: [[137, 148, 1]], hot: ['bras0'] }) + corps({ hip: [279, 133], lean: 81, pieds: [[194, 147, 1, 75]], mains: [[330, 146, 1]], hot: ['bras0'] })
    + fleche('M182 84V112') + deux(170, 'Corps droit et gainé', 'Poitrine près du sol'), 60),
  'Élévations en Y': dessin('Sur le ventre, bras en Y, on lève les bras en serrant le bas des omoplates', 206, mot(100, 16, 'Vue de dessus', 'middle') + mot(285, 16, 'De profil', 'middle')
    + trait('body', [58, 34], [90, 80], [110, 80], [142, 34]) + trait('body', [100, 80], [100, 126]) + trait('body', [92, 176], [100, 126], [108, 176]) + rond([100, 62], 11) + chaud([92, 86], [100, 112], [108, 86])
    + sol(150, 196, 374) + corps({ hip: [274, 142], lean: 90, pieds: [[188, 144, 1]], mains: [[374, 114, 1]], hot: ['bras0'] }) + trait('lead', [326, 142], [376, 142]) + fleche('M356 104V84') + mot(285, 176, 'Pouces vers le haut', 'middle')),
  'Abrahangs (10 s)': dessin('Doigts sur le bord, pieds au sol, on charge doucement sans décoller', 236, sol(214, 90, 290)
    + gris('M186 28H226', 10) + corps({ hip: [180, 140], lean: -4, pieds: [[196, 210, -1], [184, 210, -1]], mains: [[204, 34, 1]], hot: ['avant0'] }) + mot(238, 30, 'Bord 18 à 22 mm') + mot(238, 128, 'Petite tension,') + mot(238, 144, '10 s puis repos 20 s') + mot(190, 232, 'Pieds au sol', 'middle')),
  'Suspensions doigts': dessin('Prise semi-ouverte : doigts pliés à angle droit sur le bord, pouce libre', 196,
    '<path class="deco" stroke-width="3" d="M70 24V150H140V88H94V24Z"/><path class="body fat" d="M110 74L126 58L166 58L170 112"/><path class="body fat2" d="M170 112L172 178"/><path class="hot" d="M130 58L166 58L170 108"/>'
      + mot(190, 40, 'Phalange du milieu à plat,') + mot(190, 56, 'doigt plié à 90°') + mot(194, 116, 'Main dans l’axe') + mot(194, 132, 'de l’avant-bras') + mot(105, 172, 'Bord', 'middle')),
  'Blocage un bras': dessin('Un bras tient la barre, coude à 90 degrés, épaule basse', 236, gris('M110 26H270', 7)
    + corps({ hip: [190, 116], lean: 0, face: true, pieds: [[184, 199, 1], [196, 199, -1]], mains: [[164, 116, -1], [222, 28, 1]], hot: ['bras1'] }) + mot(248, 62, 'Angle fixe,') + mot(248, 78, '3 à 5 s') + mot(190, 230, 'Épaule basse, avec assistance au début', 'middle')),
  'Traction un bras assistée': dessin('Une main sur la barre, l’autre plus bas sur une sangle pour aider', 236, gris('M110 26H270', 7)
    + elast([156, 28], [156, 76]) + corps({ hip: [190, 134], face: true, pieds: [[182, 214, 1], [198, 214, -1]], mains: [[156, 74, -1], [214, 30, -1]], hot: ['bras1', 'avant1'] }) + mot(226, 60, 'Ce bras tire') + mot(142, 80, 'Celle-ci', 'end') + mot(142, 96, 'aide', 'end') + fleche('M250 140V104')),
  'Front lever': dessin('À gauche genoux groupés, à droite corps complet à l’horizontale', 156,
    gris('M54 24H138', 7) + gris('M212 24H296', 7) + corps({ hip: [112, 78], lean: -90, head: [40, 76], pieds: [[118, 62, -1]], mains: [[86, 28, 1]], hot: ['buste'] })
    + corps({ hip: [270, 78], lean: -90, head: [198, 76], pieds: [[356, 78, 1, 20]], mains: [[244, 28, 1]], hot: ['buste'] }) + deux(140, 'Groupé, pour commencer', 'Complet') + mot(190, 118, 'Dos plat, bras tendus', 'middle')),

  /* bras */
  'Hammer curl': dessin('Haltère pouce vers le haut, le coude reste près du corps', 246, sol(214)
    + [[90, [102, 128, -1]], [275, [304, 80, -1]]].map(([x, m]) => corps({ hip: [x, 128], pieds: [[x + 4, 210], [x - 8, 210]], mains: [m], hot: ['bras0'] }) + (x < 100 ? gris(`M${m[0] - 12} ${m[1] + 4}H${m[0] + 14}`, 9) : gris(`M${m[0] - 6} ${m[1] - 14}L${m[0] + 6} ${m[1] + 10}`, 9))).join('')
    + vers(110) + deux(236, 'Pouce vers l’avant', 'Pouce vers toi')),
  'Élastique rising': sangle('rising'),
  'Élastique pronation haute': sangle('haute'),
  'Élastique pronation moyenne': sangle('moyenne'),
  'Élastique pronation basse': sangle('basse'),
};

// Replié au départ : on lit d'abord la description et les conseils.
const schemaOpen = new Set();
const schemaHtml = name => SCHEMAS[name] || MAINS[name] ? `<details class="more" data-schema="${esc(name)}" ${schemaOpen.has(name) ? 'open' : ''}><summary>${MAINS[name] ? 'Voir le mouvement' : 'Voir le schéma'}</summary>${SCHEMAS[name] || ''}${mainHtml(name)}</details>` : '';
document.addEventListener('toggle', ev => {
  const d = ev.target, n = d.dataset?.schema;
  if (n) d.open ? schemaOpen.add(n) : schemaOpen.delete(n);
  // L'animation ne tourne que si elle est visible.
  if (d.open && d.querySelectorAll) d.querySelectorAll('canvas[data-main]').forEach(animer);
}, true);
