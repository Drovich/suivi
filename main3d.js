'use strict';
/* ---------- main en 3D : pour les rotations qu'un dessin à plat montre mal ---------- */
// Repère : x à droite, y en haut, z vers toi (tu regardes ton propre bras droit).
// Main droite : d = sens des doigts, n = côté paume, t = côté pouce, avec t = d × n.
const V = {
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); },
  // Combinaison a·cos + b·sin : rotation de a vers b.
  turn: (a, b, deg) => { const r = deg * Math.PI / 180; return a.map((v, i) => v * Math.cos(r) + b[i] * Math.sin(r)); },
};
// Réglages : dir = avant-bras [vers la gauche, vers le haut, vers l'avant] ; pro = pronation (0 = pouce en haut, 90 = paume au sol) ;
// flex = poignet vers la paume ; rad = poignet vers le pouce ; poing = fermeture des doigts ; ecart = doigts écartés.
const REPOS = { dir: [0, 0, 1], pro: 0, flex: 0, rad: 0, poing: 60, ecart: 0 };
const PAUME = 'La paume est en vert.';
const MAINS = {
  'Iso pronation': { de: { pro: -5 }, a: { pro: 45 }, vue: [-30, 26], texte: `Le pouce part vers l’intérieur, la paume regarde le sol. En iso, tu pousses dans ce sens sans que ça bouge. ${PAUME}` },
  'Pronation lente': { de: { pro: -20 }, a: { pro: 85 }, vue: [-30, 26], texte: `Seul l’avant-bras tourne, le coude ne bouge pas. ${PAUME}` },
  'Iso cupping': { de: { dir: [0, 1, 0.6], pro: -90, flex: 5 }, a: { flex: 45 }, vue: [-58, 14], texte: `Le poignet s’enroule vers toi, l’avant-bras reste fixe. En iso, tu tiens la position enroulée. ${PAUME}` },
  'Cupping lent': { de: { dir: [0, 1, 0.6], pro: -90, flex: -35 }, a: { flex: 55 }, vue: [-58, 14], texte: `Le poignet s’enroule vers toi puis se rouvre lentement. ${PAUME}` },
  'Iso back pressure': { de: { dir: [0, 1, 0.75] }, a: { dir: [0, 1, 0.35] }, vue: [-58, 14], bras: true, texte: 'La main est tirée vers ton épaule, le coude reste posé. En iso, tu tires sans que ça bouge.' },
  'Back pressure lent': { de: { dir: [0, 1, 1.1] }, a: { dir: [0, 1, 0.2] }, vue: [-58, 14], bras: true, texte: 'La main revient vers ton épaule, le coude reste posé.' },
  'Iso side pressure': { de: { dir: [0, 1, 0.25] }, a: { dir: [0.4, 1, 0.25] }, vue: [-14, 12], bras: true, texte: 'La main pousse vers l’intérieur (côté du pin), le coude reste posé et la main devant l’épaule.' },
  'Supination / hook': { de: { dir: [0, 1, 0.8], pro: -20, flex: 15 }, a: { dir: [0, 1, 0.45], pro: -85, flex: 45 }, vue: [-46, 14], bras: true, texte: `La paume se tourne vers toi, le poignet s’enroule et tu tires. ${PAUME}` },
  'Extension du poignet': { de: { pro: 90, flex: 45 }, a: { flex: -50 }, vue: [-62, 14], texte: 'Paume vers le bas : le dos de la main remonte, l’avant-bras reste posé.' },
  'Ouverture des doigts': { de: { dir: [0, 1, 0], pro: -90, poing: 32, ecart: 0 }, a: { poing: 4, ecart: 13 }, vue: [16, 10], doigts: true, texte: `Les doigts et le pouce s’écartent contre l’élastique. ${PAUME}` },
  'Élastique rising': { de: { dir: [0, 1, 0.45], rad: -28, poing: 25 }, a: { rad: 24 }, vue: [-62, 10], bras: true, sangle: [1.08, 1.24], texte: 'La sangle (en orange) passe à la première phalange. Coude posé, avant-bras relevé : la main monte côté pouce sans tourner.' },
  'Élastique pronation haute': { de: { dir: [0, 1, 0.45], pro: -20 }, a: { pro: 75 }, vue: [-34, 14], bras: true, sangle: [0.68, 0.86], texte: `La sangle (en orange) passe un peu sous les jointures. Coude posé, avant-bras relevé : l’avant-bras tourne. ${PAUME}` },
  'Élastique pronation moyenne': { de: { dir: [0, 1, 0.45], pro: -20 }, a: { pro: 75 }, vue: [-34, 14], bras: true, sangle: [-0.1, 0.68], texte: `La sangle (en orange) passe de chaque côté du pouce. Coude posé, avant-bras relevé : l’avant-bras tourne. ${PAUME}` },
  'Élastique pronation basse': { de: { dir: [0, 1, 0.45], pro: -20 }, a: { pro: 75 }, vue: [-34, 14], bras: true, sangle: [-0.2, 0.02], texte: `La sangle (en orange) passe au poignet. Coude posé, avant-bras relevé : l’avant-bras tourne. ${PAUME}` },
};
// Un pavé qui peut s'amincir : centre du départ, axe et longueur, largeurs (a) et épaisseurs (b) aux deux bouts.
function pave(out, p, u, len, a, b, wa, wb, la, lb, tag) {
  const q = V.add(p, u, len), c = (o, x, y, X, Y) => V.add(V.add(o, a, x * X), b, y * Y);
  const A = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => c(p, x, y, wa, wb)), B = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => c(q, x, y, la, lb));
  const add = (pts, n, t) => out.push({ pts, n, tag: t });
  add(A, u.map(v => -v)); add(B, u);
  add([A[0], A[1], B[1], B[0]], b.map(v => -v)); add([A[3], A[2], B[2], B[3]], b, tag);
  add([A[1], A[2], B[2], B[1]], a); add([A[0], A[3], B[3], B[0]], a.map(v => -v));
}
function membre(out, p, q, r1, r2, tag) {
  const u = V.norm(V.add(q, p, -1)), len = Math.hypot(...V.add(q, p, -1)), a = V.norm(V.cross(u, Math.abs(u[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0])), b = V.cross(u, a), N = 10;
  const ring = (o, r) => [...Array(N)].map((_, i) => V.add(V.add(o, a, r * Math.cos(i * 2 * Math.PI / N)), b, r * Math.sin(i * 2 * Math.PI / N))), A = ring(p, r1), B = ring(V.add(p, u, len), r2);
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, m = (i + 0.5) * 2 * Math.PI / N; out.push({ pts: [A[i], A[j], B[j], B[i]], n: V.add(a.map(v => v * Math.cos(m)), b, Math.sin(m)), tag }); }
  out.push({ pts: A, n: u.map(v => -v), tag }, { pts: B, n: u, tag });
}
function scene(m, k) {
  const de = { ...REPOS, ...m.de }, a = { ...de, ...m.a }, mix = (x, y) => Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * k) : x + (y - x) * k, s = {};
  for (const key in de) s[key] = mix(de[key], a[key]);
  const out = [], d = V.norm([-s.dir[0], s.dir[1], -s.dir[2]]);
  // Position neutre : paume vers la gauche, pouce vers le haut (ou vers toi si l'avant-bras est vertical).
  let n = V.norm(V.add([-1, 0, 0], d, d[0])), t = V.cross(d, n);
  [t, n] = [V.turn(t, n, s.pro), V.turn(n, t.map(v => -v), s.pro)];
  const L = 2.5, poignet = d.map(v => v * L);
  if (m.bras) membre(out, m.de.dir && m.de.dir[1] < 0 ? [0.12, 1.5, 0.5] : [0.12, 1.05, 1.2], [0, 0, 0], 0.42, 0.36, 'loin');
  membre(out, [0, 0, 0], poignet, 0.4, 0.25);
  let h = V.turn(d, n, s.flex), hn = V.turn(n, d.map(v => -v), s.flex);
  const ht = V.turn(t, h.map(v => -v), s.rad); h = V.turn(h, t, s.rad);
  const W = 0.42;
  pave(out, poignet, h, 0.95, ht, hn, 0.3, 0.15, W, 0.16, 'paume');
  for (const pos of m.sangle || []) { // les deux brins de la sangle
    const q = Math.max(0, Math.min(1, pos / 0.95)), wa = 0.3 + (W - 0.3) * q + 0.07;
    pave(out, V.add(poignet, h, pos - 0.05), h, 0.1, ht, hn, wa, 0.23, wa, 0.23);
    out.slice(-6).forEach(f => { f.tag = 'sangle'; });
  }
  const bouts = [];
  [0.32, 0.11, -0.1, -0.31].forEach((off, i) => {
    const base = V.add(V.add(poignet, h, 0.95), ht, off), e = (1.5 - i) * s.ecart, len = [0.44, 0.5, 0.46, 0.36][i];
    let u = V.turn(h, ht, e), w = V.turn(ht, h.map(v => -v), e), f = V.turn(u, hn, s.poing), g = V.turn(hn, u.map(v => -v), s.poing);
    pave(out, base, f, len, w, g, 0.095, 0.1, 0.09, 0.09, 'paume');
    const mid = V.add(base, f, len), c2 = s.poing * 1.15, f2 = V.turn(f, g, c2), g2 = V.turn(g, f.map(v => -v), c2);
    pave(out, mid, f2, len * 0.95, w, g2, 0.09, 0.09, 0.075, 0.075, 'paume');
    bouts.push(V.add(mid, f2, len * 0.8));
  });
  const pb = V.add(V.add(V.add(poignet, h, 0.25), ht, 0.32), hn, 0.05);
  const pu = V.norm(V.add(V.add(ht.map(v => v * (0.75 + s.ecart * 0.03)), h, 0.75), hn, 0.15 + s.poing * 0.004)), pw = V.norm(V.cross(pu, hn)), pn = V.cross(pw, pu);
  pave(out, pb, pu, 0.5, pw, pn, 0.13, 0.12, 0.11, 0.1);
  const pj = V.add(pb, pu, 0.5), pu2 = V.norm(V.add(pu, h, 0.5 + s.poing * 0.004));
  const pw2 = V.norm(V.cross(pu2, hn)); pave(out, pj, pu2, 0.42, pw2, V.cross(pw2, pu2), 0.105, 0.1, 0.085, 0.08);
  const pouce = V.add(pj, pu2, 0.36);
  // Point suivi par la flèche orange.
  return { out, suivi: m.doigts ? bouts[0] : m.a.pro != null && !m.bras || /pro/.test(Object.keys(m.a)) ? pouce : V.add(poignet, h, 1.05), anneau: m.doigts ? [pouce, ...bouts] : null };
}
const rgb = c => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; const h = x.fillStyle; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
function peindre(cv, m, k, vue) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, css = getComputedStyle(cv), acc = rgb(css.getPropertyValue('--acc').trim()), dark = matchMedia('(prefers-color-scheme:dark)').matches;
  const peau = dark ? [205, 210, 206] : [150, 158, 153], loin = dark ? [120, 128, 123] : [196, 201, 197];
  const [ya, pi] = vue.map(v => v * Math.PI / 180), cy = Math.cos(ya), sy = Math.sin(ya), cp = Math.cos(pi), sp = Math.sin(pi);
  const rot = p => { const x = p[0] * cy + p[2] * sy, z = -p[0] * sy + p[2] * cy; return [x, p[1] * cp - z * sp, p[1] * sp + z * cp]; };
  // Cadre fixe sur tout le mouvement, pour que l'image ne tremble pas.
  const cadre = m.cadre ||= [0, 0.5, 1].flatMap(q => scene(m, q).out.flatMap(f => f.pts));
  const R = cadre.map(rot), xs = R.map(p => p[0]), ys = R.map(p => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
  const S = Math.min(W * 0.86 / (Math.max(...xs) - Math.min(...xs)), H * 0.86 / (Math.max(...ys) - Math.min(...ys)));
  const xy = p => { const q = rot(p); return [W / 2 + (q[0] - mx) * S, H / 2 - (q[1] - my) * S]; };
  g.clearRect(0, 0, W, H);
  const { out, anneau } = scene(m, k), jour = V.norm([-0.35, 0.7, 0.65]);
  const faces = out.map(f => ({ ...f, r: rot(f.n), z: f.pts.reduce((v, p) => v + rot(p)[2], 0) / f.pts.length })).filter(f => f.r[2] > -0.02).sort((a, b) => a.z - b.z);
  for (const f of faces) {
    const l = 0.55 + 0.45 * Math.max(0, V.dot(f.r, jour)), c = (f.tag === 'sangle' ? [216, 90, 48] : f.tag === 'paume' ? acc : f.tag === 'loin' ? loin : peau).map(v => Math.round(v * l));
    g.beginPath(); f.pts.forEach((p, i) => { const [x, y] = xy(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
    g.fillStyle = g.strokeStyle = `rgb(${c})`; g.lineWidth = 1; g.fill(); g.stroke();
  }
  g.strokeStyle = '#d85a30'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = W / 90;
  if (anneau) { g.beginPath(); anneau.map(xy).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke(); return; }
  const tr = [...Array(13)].map((_, i) => xy(scene(m, i / 12).suivi)), [ex, ey] = tr[12], [bx, by] = tr[10], an = Math.atan2(ey - by, ex - bx), q = W / 26;
  g.beginPath(); tr.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.moveTo(ex - q * Math.cos(an - 0.6), ey - q * Math.sin(an - 0.6)); g.lineTo(ex, ey); g.lineTo(ex - q * Math.cos(an + 0.6), ey - q * Math.sin(an + 0.6)); g.stroke();
}
// Un aller-retour avec une pause à chaque bout.
const phase = t => { const u = t % 4, x = u < 0.6 ? 0 : u < 1.8 ? (u - 0.6) / 1.2 : u < 2.6 ? 1 : u < 3.8 ? 1 - (u - 2.6) / 1.2 : 0; return x * x * (3 - 2 * x); };
function animer(cv) {
  if (cv.dataset.on) return;
  cv.dataset.on = '1';
  const m = MAINS[cv.dataset.main], bouton = cv.parentElement.querySelector('[data-pause]'), vue = [...m.vue];
  let t = 0.6, last = 0, joue = !matchMedia('(prefers-reduced-motion:reduce)').matches, prise = null, frame = 0;
  const label = () => { bouton.textContent = joue ? 'Pause' : 'Lecture'; };
  const boucle = now => {
    frame = 0;
    if (!cv.isConnected) return;
    if (!cv.offsetParent) return void setTimeout(demande, 400); // caché : on attend qu'il revienne
    if (joue) t += Math.min(0.05, (now - last) / 1000);
    last = now;
    peindre(cv, m, joue || t > 0.6 ? phase(t) : 1, vue);
    if (joue) demande();
  };
  const demande = () => { frame ||= requestAnimationFrame(boucle); };
  bouton.onclick = () => { joue = !joue; label(); demande(); };
  cv.onpointerdown = ev => { prise = [ev.clientX, ev.clientY, ...vue]; cv.setPointerCapture(ev.pointerId); };
  cv.onpointermove = ev => { if (!prise) return; vue[0] = prise[2] + (ev.clientX - prise[0]) * 0.6; vue[1] = Math.max(-60, Math.min(80, prise[3] + (ev.clientY - prise[1]) * 0.5)); demande(); };
  cv.onpointerup = cv.onpointercancel = () => { prise = null; };
  label(); demande();
}
const mainHtml = name => MAINS[name] ? `<div class="main3d"><canvas data-main="${name}" width="660" height="480" role="img" aria-label="${MAINS[name].texte}"></canvas>
  <p class="hint">${MAINS[name].texte}</p><p class="hint">Bras droit. Glisse sur l’image pour tourner autour. <button type="button" class="ghost" data-pause>Pause</button></p></div>` : '';
