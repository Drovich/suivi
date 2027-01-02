// Exercices repris du plan « Bras de fer + bloc ». Chaque ligne : [nom, séries, répétitions].
const EXERCISES = {
  bras: ['Iso pronation', 'Iso cupping', 'Iso back pressure', 'Iso side pressure', 'Pronation lente', 'Cupping lent', 'Back pressure lent', 'Supination / hook', 'Hammer curl'],
  renfo: ['Extension du poignet', 'Ouverture des doigts', 'Rotation externe épaule', 'Triceps poulie', 'Face pull', 'Pompes', 'Élévations en Y',
    'Élastique rising', 'Élastique pronation haute', 'Élastique pronation moyenne', 'Élastique pronation basse', 'Abrahangs (10 s)',
    'Suspensions doigts', 'Blocage un bras', 'Traction un bras assistée', 'Front lever'],
};
const TEMPLATES = {
  bras: {
    'Dimanche A': [['Iso pronation', 3, 4], ['Iso cupping', 3, 4], ['Pronation lente', 3, 6], ['Cupping lent', 3, 6]],
    'Dimanche B': [['Iso back pressure', 3, 4], ['Iso side pressure', 3, 4], ['Back pressure lent', 3, 6], ['Supination / hook', 3, 6]],
  },
  renfo: {
    'Antagonistes lundi': [['Extension du poignet', 2, 12], ['Ouverture des doigts', 2, 12], ['Rotation externe épaule', 2, 12], ['Triceps poulie', 2, 12], ['Face pull', 2, 12]],
    'Antagonistes vendredi': [['Extension du poignet', 2, 12], ['Ouverture des doigts', 2, 12], ['Rotation externe épaule', 2, 12], ['Pompes', 2, 12], ['Élévations en Y', 2, 12]],
    'Élastique 4 angles': [['Élastique rising', 2, 12], ['Élastique pronation haute', 2, 12], ['Élastique pronation moyenne', 2, 12], ['Élastique pronation basse', 2, 12]],
    'Abrahangs': [['Abrahangs (10 s)', 20, 1]],
  },
};

// Fiches : [le geste, conseils, lien vidéo facultatif].
const ISO = 'Monte en force en 2 s, tiens 3 s, relâche sans à-coup. 4 contractions = 1 série, 2 min de repos.';
const LENT = '3 s à l’aller, 3 s au retour, 2 à 3 répétitions en réserve, 2 à 3 min de repos.';
const ANTA = '2 séries de 12 à 15, 3 répétitions en réserve, sans chercher le pump.';
const VIDEO = 'https://youtu.be/Q5VnihZmPSM';
const ELASTIQUE = 'Élastique de 5 à 10 kg, 1 à 2 s par répétition, effort 3 ou 4 sur 10, sans brûlure. Une douleur à l’intérieur du coude arrête l’exercice.';
const DESCRIPTIONS = {
  'Iso pronation': ['Sangle autour de la main, fixée bas. Avant-bras à l’horizontale, coude calé : tu pousses comme pour tourner la paume vers le bas contre le point fixe.', ISO + ' Jamais à froid. Une douleur à l’intérieur du coude arrête l’exercice.'],
  'Iso cupping': ['Sangle dans la paume, coude calé : poignet fléchi, tu enroules la main vers toi contre la résistance.', ISO + ' Garde l’épaule basse.'],
  'Iso back pressure': ['Coude calé à l’angle de la table : tu tires la main vers ton épaule contre le point fixe.', ISO + ' Le mouvement vient du dos et du biceps, le corps suit la main.'],
  'Iso side pressure': ['Coude calé : poussée latérale vers le côté du pin, contre un point fixe.', 'Charge modérée, autour de 70 %, jamais à fond, une fois par semaine au plus. Garde la main devant l’épaule, sans ouvrir le bras : c’est la position à risque pour l’humérus.'],
  'Pronation lente': ['Même position qu’en isométrie, à la poulie ou à la sangle, avec du mouvement : tu tournes la paume vers le bas puis tu reviens en contrôlant.', LENT],
  'Cupping lent': ['Flexion du poignet chargée, à la poulie ou avec un haltère : tu enroules la main puis tu la laisses redescendre lentement.', LENT],
  'Back pressure lent': ['À la poulie, coude calé : tu ramènes la main vers l’épaule puis tu reviens lentement.', LENT],
  'Supination / hook': ['Coude calé, paume tournée vers toi, poignet fléchi : tu tires en gardant la position de hook contre la poulie ou la sangle.', LENT + ' Le biceps travaille beaucoup : monte la charge doucement.'],
  'Hammer curl': ['Debout ou assis, haltère pouce vers le haut, coude près du corps : tu plies le bras sans balancer.', '2 séries de 8 à 10, une semaine sur deux en complément.'],
  'Extension du poignet': ['Avant-bras posé sur la cuisse, paume vers le bas, haltère léger ou élastique : tu relèves la main puis tu la redescends.', ANTA + ' Descente en 3 s.'],
  'Ouverture des doigts': ['Un élastique autour des doigts, tu les écartes contre la résistance.', ANTA],
  'Rotation externe épaule': ['Coude collé au corps et plié à 90°, à la poulie ou à l’élastique : tu écartes la main vers l’extérieur. Variante couché sur le côté avec un petit haltère.', ANTA],
  'Triceps poulie': ['Face à la poulie haute, coudes près du corps : tu tends les bras vers le bas puis tu remontes en contrôlant.', ANTA],
  'Face pull': ['Poulie ou élastique à hauteur du visage : tu tires vers le front en écartant les mains, coudes hauts.', ANTA + ' Sans cambrer.'],
  'Pompes': ['Mains un peu plus larges que les épaules, corps gainé de la tête aux talons, poitrine près du sol puis bras tendus.', 'Si les poignets gênent, fais-les sur les poings ou sur des poignées.'],
  'Élévations en Y': ['Allongé sur le ventre ou buste penché, bras en Y, pouces vers le haut : tu les lèves en serrant le bas des omoplates.', ANTA + ' Très peu de charge, voire aucune.'],
  'Élastique rising': ['Élastique fixé bas, sangle passée à la première phalange, pouce vers le haut. Coude posé, avant-bras relevé comme sur la table (à 90° ça se fait aussi) : tu relèves la main vers le pouce sans bouger l’avant-bras.', ELASTIQUE, VIDEO],
  'Élastique pronation haute': ['Sangle ou élastique passé un peu sous les jointures. Coude posé, avant-bras relevé comme sur la table (à 90° ça se fait aussi) : tu tournes la paume vers le bas.', ELASTIQUE, VIDEO],
  'Élastique pronation moyenne': ['Sangle ou élastique passé avec un brin de chaque côté du pouce. Coude posé, avant-bras relevé comme sur la table (à 90° ça se fait aussi) : tu tournes la paume vers le bas.', ELASTIQUE, VIDEO],
  'Élastique pronation basse': ['Sangle ou élastique passé les deux brins au poignet. Coude posé, avant-bras relevé comme sur la table (à 90° ça se fait aussi) : tu tournes la paume vers le bas.', ELASTIQUE, VIDEO],
  'Abrahangs (10 s)': ['Sur un bord de 18 à 22 mm, pieds au sol si besoin, une petite tension dans les doigts pendant 10 s, puis 20 s de repos. 20 fois.', 'Jamais de pump. Au moins 6 h avant ou après un autre effort d’avant-bras. Pas le mercredi, le samedi ni le dimanche.'],
  'Suspensions doigts': ['Sur la poutre, prise semi-ouverte, épaules engagées, bras presque tendus : suspension de quelques secondes, avec assistance au besoin.', 'Échauffe bien les doigts avant. Arrête à la moindre douleur dans un doigt. À introduire seul, avec 2 semaines de suivi avant d’ajouter autre chose.'],
  'Blocage un bras': ['Tiens la barre à un bras, assisté par une poulie ou un élastique, à un angle de coude donné.', 'Commence assisté : 3 à 5 s à 3 angles. Épaule basse et engagée. Descends en contrôlant.'],
  'Traction un bras assistée': ['Une main sur la barre, l’autre plus bas sur une sangle ou avec un élastique pour aider : tu tires surtout avec le bras du haut.', 'Peu de répétitions, assistance suffisante pour rester propre. Arrête si le coude ou l’épaule tire.'],
  'Front lever': ['Suspendu à la barre bras tendus, corps à l’horizontale face au plafond. Progression : genoux groupés, groupés avancé, une jambe, puis complet.', 'Tiens 5 à 10 s sur la variante où le dos reste plat. Gaine et serre les fessiers.'],
};

/* ---------- étirements : grand écart et mobilité d'épaule ---------- */
// Pour ces exercices, la deuxième case est une tenue en secondes (ou des répétitions pour les mouvements).
// Étirements qui se comptent en répétitions ; les autres se tiennent en secondes.
const MOUVEMENTS = ['Passage d’épaules', 'Anges au mur', 'Fente latérale', 'Montée de pied sans les mains', 'Rocking pied haut'];
const TENUE = '2 fois 45 s par côté, respiration lente, sans à-coups. Une tension nette mais jamais de douleur vive.';
EXERCISES.etirements = ['Fente basse', 'Demi grand écart', 'Écart avant-arrière soutenu', 'Grenouille', 'Écart assis', 'Fente latérale', 'Passage d’épaules', 'Ouverture au mur', 'Anges au mur', 'Head to toe', 'Pince debout', 'Éléphant walk', 'Pince assise', 'Montée de pied sans les mains', 'Rocking pied haut', 'Squat profond', 'Pont', 'Dead hang'];
TEMPLATES.etirements = {
  'Écart avant-arrière': [['Fente basse', 2, 45], ['Demi grand écart', 2, 45], ['Écart avant-arrière soutenu', 2, 30]],
  'Écart facial': [['Fente latérale', 2, 8], ['Grenouille', 2, 45], ['Écart assis', 2, 45]],
  'Head to toes': [['Demi grand écart', 1, 45], ['Head to toe', 2, 45], ['Pince debout', 1, 45]],
  'Pied haut': [['Fente latérale', 1, 8], ['Grenouille', 1, 45], ['Montée de pied sans les mains', 2, 5], ['Rocking pied haut', 3, 3]],
  'Épaules': [['Passage d’épaules', 2, 10], ['Ouverture au mur', 2, 45], ['Anges au mur', 2, 10]],
};
Object.assign(DESCRIPTIONS, {
  'Fente basse': ['Un genou au sol, l’autre pied devant. Serre la fesse arrière, rentre le bassin, puis avance doucement : l’étirement est sur le devant de la hanche arrière.', TENUE + ' Ne cambre pas. Coussin sous le genou si besoin.'],
  'Demi grand écart': ['Depuis la fente, recule les fesses et tends la jambe avant, talon au sol, pointe de pied vers le ciel. Penche le buste dos droit : l’étirement est à l’arrière de la cuisse.', TENUE + ' Mains sur des blocs ou une chaise au début.'],
  'Grenouille': ['À quatre pattes sur les avant-bras, écarte les genoux, tibias parallèles, pieds en dehors. Recule doucement le bassin : l’étirement est à l’intérieur des cuisses.', TENUE + ' Sur un tapis, progresse très lentement.'],
  'Écart assis': ['Assis jambes tendues et ouvertes, genoux et orteils vers le plafond. Bascule le bassin vers l’avant, dos long, et avance les mains devant toi.', TENUE + ' Assieds-toi sur un coussin si le dos s’arrondit.'],
  'Écart avant-arrière soutenu': ['Les mains sur deux chaises ou des blocs, glisse le pied avant vers l’avant et le genou arrière vers l’arrière, bassin de face. Descends seulement tant que tu contrôles et que tu peux remonter seul.', '2 fois 30 s par côté, après les deux étirements précédents. Jamais à froid, sans rebond.'],
  'Fente latérale': ['Debout jambes très écartées, plie un genou et descends vers ce côté, l’autre jambe tendue. Passe d’un côté à l’autre lentement : c’est l’échauffement actif de l’écart facial.', '2 fois 8 passages lents. Tiens un support au début, talon de la jambe pliée au sol.'],
  'Head to toe': ['Debout, un pied devant posé sur le talon, orteils relevés, jambe avant tendue. Bascule depuis les hanches, attrape le pied et rapproche le front des orteils.', '2 fois 45 s par côté. Au début, plie un peu le genou et garde le dos long : c’est la poitrine qui avance, pas la tête qu’on tire. Arrête si une douleur file dans la jambe.'],
  'Pince debout': ['Debout, bascule depuis les hanches et laisse le buste descendre, genoux un peu fléchis au début. Tends les jambes peu à peu en gardant le ventre près des cuisses.', '2 fois 45 s, nuque relâchée. Remonte lentement.'],
  'Éléphant walk': ['Debout, penché vers l’avant, mains au sol ou sur un support. Plie un genou en levant le talon et tends l’autre jambe, puis change de côté, comme si tu marchais sur place.', '2 fois 45 s, 1 à 2 s par jambe, lentement et sans à-coups. Pose les mains sur une chaise ou des blocs si le sol est trop loin. Arrête si une douleur file dans la jambe.'],
  'Pince assise': ['Assis jambes tendues et serrées, avance le ventre vers les cuisses, puis la poitrine : la tête vient en dernier. Attrape tibias ou pieds, ou passe une sangle.', '2 fois 45 s. Allonge le dos au lieu de tirer la tête. Arrête si le bas du dos fait mal ou si une douleur file dans la jambe.'],
  'Montée de pied sans les mains': ['Mains posées sur un mur, monte un pied le plus haut possible, genou devant puis ouvert sur le côté, sans l’aider avec les mains. Tiens 3 s et redescends lentement.', '2 fois 5 par jambe, gainé, sans enrouler le bas du dos.'],
  'Rocking pied haut': ['Pose un talon sur un support haut et stable (table solide, plan de travail bas, plot). Amène le bassin au-dessus du pied, puis lève-toi sur cette jambe en te tenant si besoin. Redescends en contrôlant.', '3 fois 3 par jambe, échauffé, genou dans l’axe du pied. Monte la hauteur seulement quand la descente est propre.'],
  'Squat profond': ['Pieds largeur d’épaules, descends le plus bas possible talons au sol, coudes à l’intérieur des genoux.', '2 fois 45 s. Tiens un montant de porte si tu bascules en arrière.'],
  'Pont': ['Sur le dos, pieds près des fesses. Demi-pont : monte le bassin. Pont complet : mains à côté des oreilles, pousse jusqu’à tendre les bras.', 'Commence par le demi-pont. Le pont complet charge beaucoup les poignets : attends qu’ils soient tranquilles.'],
  'Dead hang': ['Suspendu à la barre, bras tendus. Actif : épaules tirées vers le bas, loin des oreilles. Passif : épaules relâchées.', '2 fois 20 à 30 s, pieds au sol au début. Ça charge la poigne : évite les jours lourds et arrête si l’épaule ou le coude protestent.'],
  'Passage d’épaules': ['Debout, un bâton ou un élastique tenu très large : passe-le bras tendus de devant les cuisses jusque derrière le dos, puis reviens.', '2 fois 10 répétitions lentes. Resserre la prise seulement quand le mouvement est facile. Arrête si l’épaule pince.'],
  'Ouverture au mur': ['Avant-bras contre un mur ou un cadre de porte, coude à hauteur d’épaule : tourne le buste à l’opposé pour ouvrir la poitrine et l’avant de l’épaule.', TENUE + ' Après la table, reste très doux si l’épaule ou le coude sont sensibles.'],
  'Anges au mur': ['Dos, tête et bas du dos contre le mur, bras en chandelier : fais glisser les bras vers le haut puis redescends sans décoller.', '2 fois 10 répétitions lentes, sans cambrer. Ne force pas l’amplitude.'],
});

/* ---------- musculation ---------- */
const FORCE = 'Charge qui laisse 1 à 3 répétitions en réserve, 2 à 3 min de repos.';
const AU_CORPS = 'Séries nettes, en gardant 1 à 2 répétitions en réserve.';
EXERCISES.muscu = ['Développé couché', 'Développé militaire', 'Squat', 'Soulevé de terre', 'Épaulé debout', 'Dips', 'Muscle-up', 'Squat au poids du corps', 'Pistol squat', 'Toes to bar', 'Gainage sur les avant-bras'];
Object.assign(DESCRIPTIONS, {
  'Développé couché': ['Allongé, pieds au sol, omoplates serrées : la barre descend au milieu de la poitrine puis remonte bras tendus.', FORCE + ' Avec une barre lourde, quelqu’un pour parer ou des sécurités réglées.'],
  'Développé militaire': ['Debout, barre sur le haut de la poitrine : tu la pousses au-dessus de la tête, la tête repasse sous la barre en haut.', FORCE + ' Fessiers et ventre serrés pour ne pas cambrer.'],
  'Squat': ['Barre sur le haut du dos : le bassin descend jusqu’à ce que les cuisses soient au moins à l’horizontale, puis tu remontes.', FORCE + ' Genoux dans l’axe des pieds, talons au sol.'],
  'Soulevé de terre': ['Barre au-dessus du milieu du pied, dos plat : tu pousses le sol et tu te redresses, la barre longe les jambes.', FORCE + ' Le dos ne s’arrondit pas ; sinon, moins lourd.'],
  'Épaulé debout': ['Barre au sol : tu la tires, puis d’une extension vive des hanches tu la reçois sur les épaules, jambes à demi fléchies.', 'Séries de 1 à 3, vitesse avant la charge, 2 à 3 min de repos. Apprends le geste avec une barre légère.'],
  'Dips': ['Aux barres parallèles : bras tendus, tu descends jusqu’aux coudes à angle droit ou un peu plus, puis tu remontes.', AU_CORPS + ' Épaules basses ; une douleur devant l’épaule limite la descente.'],
  'Muscle-up': ['Suspendu, une traction explosive jusqu’au bas de la poitrine, le buste passe par-dessus la barre, puis tu pousses bras tendus.', AU_CORPS + ' Demande de solides tractions et dips ; monte les deux coudes ensemble.'],
  'Squat au poids du corps': ['Debout, le bassin descend jusqu’aux cuisses au moins à l’horizontale, puis tu remontes, sans pause.', AU_CORPS + ' Talons au sol, genoux dans l’axe des pieds.'],
  'Pistol squat': ['Sur une jambe, l’autre tendue devant : tu descends le plus bas possible et tu remontes. Les reps comptent par jambe.', AU_CORPS + ' Pour commencer, tiens un support ou descends sur une box.'],
  'Toes to bar': ['Suspendu à la barre, tu enroules le bassin pour amener les orteils toucher la barre, puis tu redescends sans te balancer.', AU_CORPS + ' Genoux pliés tant que la version jambes tendues ne passe pas.'],
  'Gainage sur les avant-bras': ['Sur les avant-bras et la pointe des pieds, coudes sous les épaules, corps droit de la tête aux talons.', 'Serre le ventre et les fessiers, respire, arrête quand le bassin tombe.'],
});
// Réglages de départ différents du cas général (séries, répétitions, lest).
const COLS0 = { 'Gainage sur les avant-bras': { sets: true, count: 's', load: false }, 'Squat au poids du corps': { sets: true, count: 'reps', load: false } };

// Vidéos YouTube : des formats courts (Shorts, 3 min au plus) autant que possible. Modifiable dans la fiche.
const SHORTS = {
  'Iso pronation': 'V2zTo9dkzyI',
  'Iso cupping': 'm8TcXVeagAA',
  'Cupping lent': 'ourdwD1bDwg',
  'Iso back pressure': 'gMdm0YbCE5U',
  'Back pressure lent': 'ujRPdh9o9bU',
  'Supination / hook': '9cWfryCYuvc',
  'Hammer curl': 'jzsytGMjGYo',
  'Extension du poignet': 'N284Q08Ne2g',
  'Ouverture des doigts': 'PrbsDINoCUA',
  'Rotation externe épaule': 'gMO7fgjQ-u4',
  'Triceps poulie': 'jMIMHK_L6cg',
  'Face pull': 'RPbbTTYuYiE',
  'Pompes': '-Oa88QNL1bc',
  'Élévations en Y': 'dkPt_8o5qX0',
  'Suspensions doigts': 'aN668_FICtM',
  'Blocage un bras': '79Nyb3sKJIY',
  'Traction un bras assistée': 'HAWCNWzl_wM',
  'Front lever': 'Iuau9zhTM-Q',
  'Demi grand écart': 'ud5Hb1JFEmo',
  'Écart avant-arrière soutenu': 'MCWkz8ZVAhU',
  'Grenouille': '86_9q1G15os',
  'Écart assis': '4xh6YqrJ0T4',
  'Fente latérale': '8QfqJp6s2AI',
  'Passage d’épaules': 'tue-wwZ9jVw',
  'Ouverture au mur': '3OfeaZEGJxE',
  'Anges au mur': 'Bfsd4UJj03o',
  'Pince debout': '9Ww6sYmrQY0',
  'Éléphant walk': '1_Pez4vxY-s',
  'Pince assise': 'k21mFZe5nf0',
  'Montée de pied sans les mains': 's4WSH1gAx5w',
  'Rocking pied haut': 'EyNXOdh_g6U',
  'Pont': 'zncklPkwbXk',
  'Dead hang': 'bDSqVe4b9pA',
  'Développé couché': 'hWbUlkb5Ms4',
  'Développé militaire': 'afR3tPH6y_g',
  'Squat': 'TJnFXqdOKyE',
  'Soulevé de terre': 'ZaTM37cfiDs',
  'Dips': 'ekgvqS_4Ee4',
  'Muscle-up': 'ZIAhOKnpAhU',
  'Squat au poids du corps': '8AL_ZBkKNbU',
  'Pistol squat': 'LPCVettK7lg',
  'Toes to bar': '6A4kcDN0BZs',
  'Gainage sur les avant-bras': '9j8-dM55J0M',
};
const VIDEOS = {
  'Pronation lente': 'HorYtWJsBz8',
  'Iso side pressure': 'UV4NiWMMlac',
  'Fente basse': 'bnVfloe6yTo',
  'Abrahangs (10 s)': 'sBTI9qiH4UE',
  'Head to toe': 'PYEDIeA_y5U',
  'Squat profond': 'HphjIHFGhSI',
  'Épaulé debout': 'E2z5zK5V-MM',
};
const LONGUES = [VIDEO, 'https://www.youtube.com/watch?v=sBTI9qiH4UE'];
for (const [name, id] of Object.entries(SHORTS)) DESCRIPTIONS[name][2] = 'https://www.youtube.com/shorts/' + id;
for (const [name, id] of Object.entries(VIDEOS)) DESCRIPTIONS[name][2] = 'https://www.youtube.com/watch?v=' + id;

/* ---------- temps sous tension : des ordres de grandeur, recalculés à partir des séances ---------- */
// Étirements faits un côté puis l'autre : le temps compte double.
const PAR_COTE = ['Fente basse', 'Demi grand écart', 'Écart avant-arrière soutenu', 'Head to toe', 'Ouverture au mur', 'Montée de pied sans les mains', 'Rocking pied haut', 'Pistol squat'];
// Secondes sous tension pour une répétition (les exercices comptés en secondes n'en ont pas besoin).
const TEMPO = {
  'Développé couché': 3.5, 'Développé militaire': 3.5, 'Squat': 4, 'Soulevé de terre': 4, 'Épaulé debout': 3, 'Dips': 3, 'Muscle-up': 4, 'Squat au poids du corps': 2.5, 'Pistol squat': 4, 'Toes to bar': 3,
  'Iso pronation': 3, 'Iso cupping': 3, 'Iso back pressure': 3, 'Iso side pressure': 3,
  'Pronation lente': 6, 'Cupping lent': 6, 'Back pressure lent': 6, 'Supination / hook': 6, 'Hammer curl': 4,
  'Extension du poignet': 4, 'Ouverture des doigts': 3, 'Rotation externe épaule': 4, 'Triceps poulie': 3, 'Face pull': 3, 'Pompes': 2.5, 'Élévations en Y': 4,
  'Élastique rising': 1.5, 'Élastique pronation haute': 1.5, 'Élastique pronation moyenne': 1.5, 'Élastique pronation basse': 1.5,
  'Abrahangs (10 s)': 10, 'Suspensions doigts': 7, 'Blocage un bras': 4, 'Traction un bras assistée': 4, 'Front lever': 7,
  'Passage d’épaules': 4, 'Anges au mur': 5, 'Fente latérale': 4, 'Montée de pied sans les mains': 5, 'Rocking pied haut': 6,
};
