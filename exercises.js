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
