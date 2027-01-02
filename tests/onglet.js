// Ouvre un onglet comme à la main : Exercices, Programme et Réglages sont derrière la roue.
module.exports = async (q, t) => {
  const b = q.locator(`nav:not([hidden]) [data-tab=${t}]`);
  if (!await b.count()) await q.click(['lib', 'prog', 'set'].includes(t) ? '#gear' : ['profil', 'epreuves'].includes(t) ? '#vers-profil' : '#vers-suivi');
  await b.click();
};
