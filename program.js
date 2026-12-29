// Tableau du programme (identique au document « Objectif 2027 »).
const PROGRAM = (() => {
  const vol = ['Neutre', 'Supination', 'Pronation'];
  const tests = { 52: 'Test max pronation' };
  ['pronation', 'large', 'neutre'].forEach((g, k) => [4, 16, 28, 40].forEach(w => tests[w + k] = 'Test max ' + g));
  const light = [[23, 3], [20, 4], [17, 9], [14, 8], [11, 15], [8, 12], [5, 21], [2, 16]];
  const rows = [];
  for (let n = 1; n <= 52; n++) {
    const c = Math.floor((n - 1) / 6), pos = (n - 1) % 6;
    let grip, friday;
    if (n <= 48 && pos < 3) {
      if (c === 0) { grip = 'Neutre'; friday = 'Aucune'; }
      else if (c % 2) { grip = 'Pronation'; friday = ['Neutre', 'Supination', 'Large'][pos]; }
      else { grip = 'Neutre'; friday = ['Pronation', 'Supination', 'Large'][pos]; }
    } else {
      grip = vol[(n - 1) % 3];
      friday = tests[n] || ['Pronation', 'Pronation + neutre', 'Neutre'][(n - 1) % 3];
    }
    rows.push({ label: 'Semaine ' + n, reps: 53 - n, load: n, grip, friday, light: false });
    if (n % 6 === 0 && n <= 48) {
      const [reps, load] = light[n / 6 - 1];
      rows.push({ label: 'Légère ' + n / 6, reps, load, grip: 'Large', friday: 'Aucune', light: true });
    }
  }
  return rows;
})();
const EXPECTED = [
  ['fin janv. – mi-févr.', '+27 à +29', '+25 à +27', '+20 à +22'],
  ['mai', '+36 à +38', '+34 à +36', '+29 à +31'],
  ['août', '+43 à +45', '+41 à +43', '+36 à +38'],
  ['mi-nov. – début déc.', '+48 à +50', '+46 à +48', '+41 à +43'],
];
