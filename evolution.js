'use strict';
/* ---------- l'évolution du rang ---------- */
// On refait tout le calcul comme si on était à une autre date, avec les seuils d'aujourd'hui.
const evo = { depuis: '91', axe: '' };
const DEPUIS = [['30', '1 mois'], ['91', '3 mois'], ['182', '6 mois'], ['365', '1 an'], ['0', 'Le début']];
function bilanAu(date) { jour = date; try { return bilan(); } finally { jour = null; } }
const premierePerf = () => epreuveIds().map(epreuveDef).filter(t => !t.off).flatMap(t => perfsDe(t).map(p => p.date)).sort()[0];
function dateEvo() {
  const first = premierePerf();
  if (!first || evo.depuis === '0') return first;
  const d = addDays(today(), -Number(evo.depuis));
  return d < first ? first : d;
}
const partie = (b, axe) => axe ? b.axes.find(x => x.a.id === axe) : b;
function pointsEvo(from, axe) {
  const total = days(from, today()), step = Math.max(1, Math.ceil(total / 36)), out = [];
  for (let n = total; n > 0; n -= step) out.push(addDays(today(), -n));
  return [...out, today()].map(date => { const x = partie(bilanAu(date), axe); return { date, c: x?.c ?? null, conf: x?.conf ?? 0 }; }).filter(p => p.c != null);
}
function courbeEvo(pts) {
  const t0 = pts[0].date, span = days(t0, pts.at(-1).date) || 1;
  const lo = Math.max(0, Math.floor(Math.min(...pts.map(p => p.c)) - 0.3)), hi = Math.min(7, Math.ceil(Math.max(...pts.map(p => p.c)) + 0.3));
  const x = d => 26 + 292 * days(t0, d) / span, y = c => 108 - 98 * (c - lo) / (hi - lo);
  const seg = pts.slice(1).map((p, i) => `<line class="evo${Math.min(p.conf, pts[i].conf) < DOUTE ? ' doute' : ''}" x1="${x(pts[i].date).toFixed(1)}" y1="${y(pts[i].c).toFixed(1)}" x2="${x(p.date).toFixed(1)}" y2="${y(p.c).toFixed(1)}"/>`).join('');
  const bands = Array.from({ length: hi - lo }, (_, i) => lo + i), end = pts.at(-1);
  return `<svg class="evolution" viewBox="0 0 330 128" role="img" aria-label="Évolution du rang, de ${rangDe(pts[0].c)} à ${rangDe(end.c)}">
    ${bands.map(b => `<line class="grille" x1="22" x2="322" y1="${y(b)}" y2="${y(b)}"/><text class="lettre r-${RANGS[b]}" x="2" y="${(y(b + 0.5) + 5).toFixed(1)}">${RANGS[b]}</text>`).join('')}<line class="grille" x1="22" x2="322" y1="${y(hi)}" y2="${y(hi)}"/>
    ${seg}<circle class="point" r="3.5" cx="${x(end.date).toFixed(1)}" cy="${y(end.c).toFixed(1)}"/>
    <text x="26" y="124">${esc(longDate(t0))}</text><text x="322" y="124" text-anchor="end">aujourd’hui</text></svg>`;
}
function evolutionHtml(b) {
  const from = dateEvo();
  if (b.c == null || !from) return '';
  const axes = b.axes.filter(x => x.c != null);
  if (evo.axe && !axes.some(x => x.a.id === evo.axe)) evo.axe = '';
  const pts = from < today() ? pointsEvo(from, evo.axe) : [], a = pts[0], z = pts.at(-1);
  return `<div class="card"><div class="axe"><b>Évolution</b><label class="depuis">Depuis <select data-evo="depuis">${options(DEPUIS, evo.depuis)}</select></label></div>
    <div class="chips petits"><button type="button" data-evoaxe="" class="${evo.axe ? '' : 'on'}">Global</button>${axes.map(x => `<button type="button" data-evoaxe="${esc(x.a.id)}" class="${evo.axe === x.a.id ? 'on' : ''}">${esc(x.a.short || x.a.name)}</button>`).join('')}</div>
    ${pts.length > 1 ? `<div>${lettre(a.c, a.conf)} → ${lettre(z.c, z.conf)} <span class="mut">${Math.abs(z.c - a.c) < 0.05 ? 'stable' : (z.c > a.c ? '+' : '−') + comma(Math.abs(z.c - a.c)) + (Math.abs(z.c - a.c) >= 1.95 ? ' rangs' : ' rang')}</span></div>${courbeEvo(pts)}
      ${pts.some(p => p.conf < DOUTE) ? '<div class="hint">En pointillé : moins de 20 % de confiance. Sans nouvelle perf, le rang peut bouger tout seul, parce que les vieilles comptent de moins en moins.</div>' : ''}` : '<p class="mut">Ta première perf date d’aujourd’hui. La courbe commencera demain.</p>'}</div>`;
}
// La toile d'avant, en gris derrière celle d'aujourd'hui.
function toileAvant(b) {
  const from = dateEvo();
  if (b.c == null || !from || from >= today()) return null;
  const old = bilanAu(from);
  return old.c == null ? null : { date: from, axes: old.axes };
}
$('profil').addEventListener('change', ev => { if (ev.target.dataset.evo) { evo.depuis = ev.target.value; drawProfil(); } });
$('profil').addEventListener('click', ev => { const b = ev.target.closest('[data-evoaxe]'); if (b) { evo.axe = b.dataset.evoaxe; drawProfil(); } });
