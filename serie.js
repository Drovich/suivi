'use strict';
/* ---------- séries une à une ---------- */
// Chaque série est enregistrée tout de suite dans la séance du jour. Une série : { r: reps ou secondes, t: fin,
// b: début si « Je commence » a été touché, h: secondes sous tension, p: secondes par répétition }.
const ENCOURS = 'suivi-encours', DEBUT = 'suivi-debut';
const stored = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
const keep = (k, key, v) => { const o = stored(k); v == null ? delete o[key] : o[key] = v; localStorage.setItem(k, JSON.stringify(o)); };
// La séance du jour commencée série par série, pour l'activité affichée.
function going() {
  const e = data.entries[stored(ENCOURS)[type]];
  return !editing && e && !e.deleted && e.type === type && e.date === $('date').value ? e : null;
}
// Aux tractions, changer de prise ou de lest ouvre une autre séance.
function current() {
  const e = going();
  return e && type === 'tractions' && (e.kind !== $('kind').value || e.grip !== $('grip').value || e.load !== num('load')) ? null : e;
}
const hasMain = () => type === 'pompes' || (type === 'tractions' && $('kind').value !== 'test') || (type !== 'tractions' && typeDef(type).fields.includes('reps'));
const held = s => s.h ?? s.r * (s.p ?? SEC_REP);
// Repos entre deux séries : mesuré si le début est connu, sinon on retire la durée supposée de la série.
const restsOf = list => (list || []).slice(1).map((s, i) => (s.b ?? s.t - held(s) * 1000) - list[i].t).filter(g => g < REPOS_MAX).map(g => Math.max(0, g));
function tally(series) {
  const same = series.every(s => s.r === series[0].r);
  return { series, sets: series.length, reps: same ? series[0].r : null, count: series.reduce((n, s) => n + s.r, 0) };
}
// Ce sur quoi porte un bloc de boutons : le bloc principal (pompes, tractions) ou une ligne d'exercice.
function target(k) {
  if (k === 'main') {
    return { key: type + '|', list: current()?.series || [], unit: 'reps', reps: num(type === 'tractions' ? 'reps' : 'preps'),
      sets: type === 'tractions' ? num('sets') : null, p: num('setsec'), q: num('setq'), sides: 1 };
  }
  const m = moves[k];
  if (!m) return null;
  const unit = exCols(type, m.name).count;
  return { m, key: type + '|' + m.name, list: m.log || [], unit, reps: m.reps, sets: m.sets, p: m.p ?? tempoOf(type, m.name), q: m.q,
    sides: PAR_COTE.includes(m.name) ? 2 : 1 };
}
const runHtml = k => `<div class="run" data-k="${k}">
  <div class="row"><button type="button" class="ghost" data-run="go">▶ Je commence</button><button type="button" data-run="done">✓ Série faite</button></div>
  <p class="live" data-live></p><p class="hint" data-sets></p>
  <button type="button" class="ghost small" data-run="undo" hidden>Retirer la dernière série</button></div>`;
function drawRuns() {
  const main = !editing && hasMain();
  $('serie').hidden = !main;
  $('psets').readOnly = !editing && !!(current()?.series || []).length;
  if (main) {
    if ($('setsec').value === '') $('setsec').value = current()?.series?.at(-1)?.p ?? tempoOf('renfo', type === 'pompes' ? 'Pompes' : '');
    if ($('setq').value === '') $('setq').value = current()?.q ?? live().find(e => e.type === type && e.q)?.q ?? saved('exercises', 'renfo', 'Pompes')?.rest ?? '';
  }
  for (const box of document.querySelectorAll('.run')) {
    const x = box.dataset.k === 'main' && !main ? null : target(box.dataset.k);
    if (!x) continue;
    const start = stored(DEBUT)[x.key], last = x.list.at(-1), now = Date.now(), live_ = box.querySelector('[data-live]');
    let text = '', cls = '';
    if (start) {
      const goal = x.unit === 's' && x.reps ? x.reps * x.sides : null;
      text = `Série en cours ${clock(now - start)}` + (goal ? ` / ${clock(goal * 1000)}${x.sides > 1 ? ' (les 2 côtés)' : ''}` : '');
      if (goal) cls = now - start >= goal * 1000 ? 'reached' : 'wait';
    } else if (last && now - last.t < REPOS_MAX) {
      text = `Repos ${clock(now - last.t)}` + (x.q ? ` / ${clock(x.q * 1000)}` : '');
      if (x.q) cls = now - last.t >= x.q * 1000 ? 'reached' : 'wait';
    }
    live_.textContent = text;
    live_.className = 'live ' + cls;
    box.querySelector('[data-run=go]').textContent = start ? 'Annuler le départ' : '▶ Je commence';
    box.querySelector('[data-run=undo]').hidden = !x.list.length;
    const rests = restsOf(x.list);
    box.querySelector('[data-sets]').textContent = x.list.length
      ? `Séries : ${x.list.length}${x.sets ? ' / ' + x.sets : ''}${x.unit ? ' · ' + x.list.map(s => s.r + (x.unit === 's' ? ' s' : '')).join(' · ') : ''}${rests.length ? ' · dernier repos ' + clock(rests.at(-1)) : ''}` : '';
  }
}
// Écrit la séance du jour avec ce qui est rempli ; les douleurs restent pour « Enregistrer ».
function writeGoing(series) {
  const old = current(), id = old ? old.id : newId();
  const e = collect(id, old, false, series);
  e.deleted = !series?.length && !(e.ex || []).some(m => m.log?.length) && !e.note;
  data.entries[id] = e;
  keep(ENCOURS, type, id);
  persist(); render(); showPlan(); drawTension(); sync();
}
function tapRun(box, action) {
  const k = box.dataset.k, x = target(k), now = Date.now();
  if (!x) return;
  const start = stored(DEBUT)[x.key];
  if (action === 'go') { keep(DEBUT, x.key, start ? null : now); return drawRuns(); }
  if (!$('date').value) return;
  let list;
  if (action === 'undo') list = x.list.slice(0, -1);
  else {
    if (x.unit === 'reps' && !(x.reps > 0)) return void ($('msg').textContent = 'Indique le nombre de répétitions de la série.');
    if (k === 'main' && type === 'tractions' && num('load') == null) return void ($('msg').textContent = 'Indique le lest.');
    const b = start && now - start < 15 * 60000 ? start : null, set = { r: x.unit ? x.reps || 0 : 0, t: now };
    if (b) {
      set.b = b;
      set.h = Math.round((now - b) / 100) / 10;
      if (x.unit === 's') set.r = Math.round(set.h / x.sides);
      else if (x.unit === 'reps') {
        set.p = Math.round(set.h / set.r * 10) / 10;
        // La vitesse mesurée devient celle des séries suivantes.
        if (k === 'main') $('setsec').value = set.p;
        else { x.m.p = set.p; const i = $('exlist').querySelector(`input[data-i="${k}"][data-f="p"]`); if (i) i.value = set.p; }
      }
    } else {
      if (x.unit === 'reps') set.p = x.p ?? SEC_REP;
      set.h = x.unit === 'reps' ? set.r * set.p : x.unit === 's' ? set.r * x.sides : 0;
    }
    keep(DEBUT, x.key, null);
    list = [...x.list, set];
  }
  if (k === 'main') {
    writeGoing(list);
    if (type !== 'tractions') $('psets').value = list.length || '';
    for (const id of ['psets', 'preps']) $(id).dataset.auto = '';
  } else {
    x.m.log = list;
    writeGoing(current()?.series);
  }
  $('msg').textContent = ''; dirty = false; drawRuns();
}
$('form').addEventListener('click', ev => { const b = ev.target.closest('[data-run]'); if (b) tapRun(b.closest('.run'), b.dataset.run); });
$('form').addEventListener('input', () => drawRuns());
setInterval(() => { if (!$('tab-add').hidden) drawRuns(); }, 500);
