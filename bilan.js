'use strict';
/* ---------- fin de séance : récapitulatif puis enregistrement ---------- */
// « Terminer » ou « Voir » ne laissent à l'écran que ce qui a été fait, ce qui reste à noter et le bouton d'enregistrement.
let bilanDe = null; // l'activité dont le récapitulatif est ouvert
// Aux tractions, changer de prise ou de lest ouvre une autre entrée : voici toutes celles commencées pendant le chrono.
const pendant = (t, c) => live().filter(e => e.type === t && e.open && listsOf(e).some(x => x.list.some(s => s.t >= c.start)));
function ouvrirBilan(c) {
  // Prise ou lest changés sans série derrière : on reprend la dernière entrée de la séance au lieu d'en créer une vide.
  if (c.type === 'tractions' && !current()) {
    const last = pendant(c.type, c).sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (last) { keep(ENCOURS, type, last.id); fill(last); }
  }
  bilanDe = c.type;
  drawBilan();
  scrollTo(0, 0);
}
const serieTexte = x => {
  const v = x.list.map(s => s.r), mot = x.unit === 's' ? ' s' : ' reps', cote = x.sides > 1 ? ' de chaque côté' : '';
  if (x.unit === 'bloc') return nb(v.length, 'bloc');
  if (!x.unit) return nb(v.length, 'série');
  if (v.every(r => r === v[0])) return `${v.length} × ${v[0]}${mot}${cote}`;
  return `${v.join(' · ')}${mot}${cote}`;
};
function bilanHtml(c) {
  const run = current(), e = collect(run ? run.id : 'bilan', run, true, run?.series);
  const autres = pendant(c.type, c).filter(o => o.id !== run?.id).reverse(), entrees = [...autres, e];
  const lists = entrees.flatMap(listsOf), all = lists.flatMap(x => x.list);
  const about = all.every(s => s.t) ? '' : '~';
  const tut = all.reduce((n, s) => n + held(s), 0), rest = [...reposDe(lists).values()].reduce((n, g) => n + g, 0);
  const titre = o => o.type !== 'tractions' ? typeName(o.type) : `${o.kind === 'test' ? 'Test max' : o.kind === 'lourd' ? 'Lourd' : 'Volume'} ${o.grip.toLowerCase()}${o.load != null ? ` +${o.load} kg` : ''}`;
  let total = 0;
  const line = (label, x, load, i) => {
    const reps = x && x.unit === 'reps' ? x.list.reduce((n, s) => n + s.r, 0) : 0, valide = x?.list.some(s => s.t);
    total += reps;
    return `<div class="fait"><div><b>${esc(label)}</b>${load != null ? ` <span class="mut">à ${esc(load)} kg</span>` : ''}
      <div>${x ? esc(serieTexte(x)) + (reps && x.list.length > 1 ? ` <span class="mut">= ${reps} reps</span>` : '') : 'noté sans séries'}</div>
      ${!valide && all.some(s => s.t) ? '<div class="warn">Aucune « Série faite » : sera compté comme fait.</div>' : ''}</div>
      ${!valide && i != null ? `<button type="button" class="ghost" data-bilan-rm="${i}">Retirer</button>` : ''}</div>`;
  };
  const lines = entrees.flatMap(o => {
    const of = listsOf(o), main = of.find(x => x.key === 'main');
    return [...(main ? [line(titre(o), main)] : []), ...(o.ex || []).map((m, i) => line(m.name, of.find(x => x.key === i), m.load, o === e ? i : null))];
  });
  const chiffre = (v, mot) => `<div><b>${v}</b><span>${mot}</span></div>`;
  const effectif = c.type === 'etirements' ? 'étirement effectif' : c.type === 'bloc' ? 'en bloc' : 'sous tension';
  return `<div class="card"><h2>Récapitulatif · ${esc(typeName(c.type))}</h2><p class="mut">${esc(fr(dayOf(c.start)))}, de ${heure(c.start)} à ${heure(c.end)}</p>
    <div class="chiffres">${chiffre(clock(c.end - c.start), 'chrono')}${tut > 0 ? chiffre(about + clock(tut * 1000), effectif) : ''}${rest > 0 ? chiffre(clock(rest), 'repos') : ''}</div>
    ${lines.join('') || '<p class="mut">Aucune série ni exercice noté.</p>'}
    ${total && lines.length > 1 ? `<div class="line"><span>Total</span><span>${total} reps</span></div>` : ''}</div>
    <button type="button" class="ghost wide" data-bilan-retour>← Revenir à la séance</button>`;
}
const heure = ms => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
function drawBilan() {
  const c = bilanDe && chronoHere();
  if (!c || !c.end || c.type !== bilanDe) bilanDe = null;
  $('form').classList.toggle('bilan', !!bilanDe);
  document.body.classList.toggle('bilan', !!bilanDe);
  $('form').classList.toggle('table', bilanDe === 'bras'); // sparring et efforts maximaux se cochent à la fin
  $('recap').innerHTML = bilanDe ? bilanHtml(c) : '';
  $('save').textContent = bilanDe ? 'Enregistrer la séance' : 'Enregistrer';
}
// Les autres entrées de la même séance sont closes avec leur propre durée ; rend les minutes qu'elles prennent.
function cloreAutres(c, id) {
  let pris = 0;
  for (const o of pendant(c.type, c)) {
    if (o.id === id) continue;
    const s = listsOf(o).flatMap(x => x.list).filter(x => x.t), start = Math.min(...s.map(startOf)), end = Math.max(...s.map(x => x.t));
    const e = { ...o, start, end, duration: Math.max(1, Math.round((end - start) / 60000)), updatedAt: Date.now() };
    delete e.open; delete e.n;
    data.entries[e.id] = e;
    pris += e.duration;
  }
  return pris;
}
/* ---------- « c'était ton max ? » ---------- */
// Un record récent fait en séance, auquel on n'a pas encore répondu.
const aConfirmer = () => epreuveIds().map(epreuveDef).filter(t => !t.off)
  .flatMap(t => perfsDe(t).filter(p => p.suivi && days(p.date, today()) <= 14).slice(0, 1).map(p => ({ t, p })));
function drawRecords() {
  $('records').innerHTML = aConfirmer().map(({ t, p }) => `<div class="card"><p><b>${esc(t.name)} : ${esc(montre(t, p.value))}</b>${['kg', 'lest'].includes(t.unit) ? ' (max estimé)' : ''}, le ${esc(longDate(p.date))}. C'est compté dans ton profil.</p>
    <p class="mut">C'était ton max ?</p>
    <div class="row"><button type="button" data-max="oui" data-t="${esc(t.id)}">Oui, mon max</button><button type="button" class="ghost" data-max="non" data-t="${esc(t.id)}">Non, ne pas compter</button></div></div>`).join('');
}
$('records').onclick = ev => {
  const b = ev.target.closest('button'), found = b && aConfirmer().find(x => x.t.id === b.dataset.t);
  if (!found) return;
  const id = newId(), { t, p } = found;
  data.lib.perfs[id] = { id, test: t.id, date: p.date, value: p.value, kg: data.settings.bw, refus: b.dataset.max === 'non' || undefined, updatedAt: Date.now() };
  persist(); render(); sync();
};
$('recap').onclick = ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.dataset.bilanRm !== undefined) { moves.splice(Number(b.dataset.bilanRm), 1); drawMoves(); return drawBilan(); }
  bilanDe = null; drawBilan(); scrollTo(0, 0);
};
// Une case obligatoire restée vide est cachée par le récapitulatif : on revient la montrer.
$('form').addEventListener('invalid', () => { if (!bilanDe) return; bilanDe = null; drawBilan(); $('msg').textContent = 'Complète la case indiquée puis enregistre.'; }, true);
