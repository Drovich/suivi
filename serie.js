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
const hasMain = () => type === 'bloc' || type === 'pompes' || (type === 'tractions' && $('kind').value !== 'test') || (type !== 'tractions' && typeDef(type).fields.includes('reps'));
const held = s => s.h ?? s.r * (s.p ?? SEC_REP);
const startOf = s => s.b ?? s.t - held(s) * 1000;
// Repos avant chaque série : depuis la fin de la série précédente de la séance, quel que soit l'exercice. Enchaîner
// deux exercices n'est donc pas du repos. Corrigé à la main (w), sinon mesuré si le début est connu, sinon estimé.
// Rend des millisecondes, rangées par série ; rien pour la toute première ni après un trou de plus d'une heure.
function reposDe(lists) {
  const all = lists.flatMap(x => x.list || []).filter(s => s.t).sort((a, b) => a.t - b.t), out = new Map();
  let end = null;
  for (const s of all) {
    const g = end == null ? null : startOf(s) - end;
    if (s.w != null) out.set(s, s.w * 1000); else if (g != null && g < REPOS_MAX) out.set(s, Math.max(0, g));
    end = Math.max(end ?? 0, s.t);
  }
  for (const { list } of lists) for (const s of list || []) if (!s.t && s.w != null) out.set(s, s.w * 1000);
  return out;
}
function tally(series) {
  const same = series.every(s => s.r === series[0].r);
  return { series, sets: series.length, reps: same ? series[0].r : null, count: series.reduce((n, s) => n + s.r, 0) };
}
// Ce sur quoi porte un bloc de boutons : le bloc principal (pompes, tractions) ou une ligne d'exercice.
function target(k) {
  if (k === 'main') {
    return { key: type + '|', list: current()?.series || [], unit: type === 'bloc' ? '' : 'reps', reps: num(type === 'tractions' ? 'reps' : 'preps'),
      sets: type === 'tractions' ? current()?.n ?? null : null, p: num('setsec'), q: num('setq'), sides: 1 };
  }
  const m = moves[k];
  if (!m) return null;
  const unit = exCols(type, m.name).count;
  return { m, key: type + '|' + m.name, list: m.log || [], unit, reps: m.reps, sets: m.sets, p: m.p ?? tempoOf(type, m.name), q: m.q,
    sides: PAR_COTE.includes(m.name) ? 2 : 1 };
}
const runHtml = k => `<div class="run" data-k="${k}">
  <div class="row"><button type="button" class="ghost" data-run="go">▶ Je commence</button><button type="button" data-run="done">✓ Série faite</button></div>
  <p class="hint" data-pct></p><p class="live" data-live></p><p class="hint" data-sets></p>
  <button type="button" class="ghost small" data-run="undo" hidden>Retirer la dernière série</button></div>`;
function drawRuns() {
  drawDetail(); drawDrop();
  const main = !editing && hasMain();
  $('serie').hidden = !main;
  const bloc = type === 'bloc', one = document.querySelector('.run[data-k="main"]');
  $('setsec').closest('label').hidden = bloc;
  one.querySelector('[data-run=done]').textContent = bloc ? '✓ Bloc fait' : '✓ Série faite';
  one.querySelector('[data-run=undo]').textContent = bloc ? 'Retirer le dernier bloc' : 'Retirer la dernière série';
  const counted = !editing && !!(current()?.series || []).length, field = $(type === 'tractions' ? 'sets' : 'psets');
  $('psets').readOnly = $('sets').readOnly = false;
  field.readOnly = counted;
  // Autre prise ou autre lest : le compte de la séance précédente ne suit pas.
  if (!counted && !editing && $('sets').dataset.done) { $('sets').value = ''; delete $('sets').dataset.done; }
  if (main) {
    if ($('setsec').value === '') $('setsec').value = current()?.series?.at(-1)?.p ?? tempoOf('renfo', type === 'pompes' ? 'Pompes' : '');
    if ($('setq').value === '') $('setq').value = current()?.q ?? live().find(e => e.type === type && e.q)?.q ?? (type === 'pompes' ? saved('exercises', 'renfo', 'Pompes')?.rest : null) ?? '';
  }
  const boxes = [...document.querySelectorAll('.run')].map(box => [box, box.dataset.k === 'main' && !main ? null : target(box.dataset.k)]).filter(([, x]) => x);
  // Un seul gros chrono : la série en cours, sinon le repos depuis la dernière série faite. Ailleurs, une petite ligne.
  const busy = boxes.some(([, x]) => stored(DEBUT)[x.key]), latest = Math.max(0, ...boxes.map(([, x]) => x.list.at(-1)?.t || 0));
  const repos = reposDe(boxes.map(([, x]) => x));
  for (const [box, x] of boxes) {
    const start = stored(DEBUT)[x.key], last = x.list.at(-1), now = Date.now(), live_ = box.querySelector('[data-live]');
    let text = '', cls = '';
    if (start) {
      const goal = x.unit === 's' && x.reps ? x.reps * x.sides : null;
      text = `Série en cours ${clock(now - start)}` + (goal ? ` / ${clock(goal * 1000)}${x.sides > 1 ? ' (les 2 côtés)' : ''}` : '');
      if (goal) cls = now - start >= goal * 1000 ? 'reached' : 'wait';
    } else if (last && now - last.t < REPOS_MAX) {
      const aside = busy || last.t !== latest, reached = x.q && now - last.t >= x.q * 1000;
      text = `${aside ? 'récup' : 'Repos'} ${clock(now - last.t)}` + (x.q ? ` / ${clock(x.q * 1000)}` : '');
      if (aside && type === 'etirements') text = ''; // aux étirements, on enchaîne : pas de récup par exercice à surveiller
      cls = aside ? 'aside' + (reached ? ' reached' : '') : x.q ? reached ? 'reached' : 'wait' : '';
    }
    live_.textContent = text;
    const pct = x.m ? exPercent(type, x.m.name, x.m.load, $('date').value) : type === 'tractions' ? pullPercent($('grip').value, num('load'), $('date').value) : null;
    box.querySelector('[data-pct]').textContent = pct == null ? '' : `Charge : ${pct} % du max`;
    live_.className = 'live ' + cls;
    box.querySelector('[data-run=go]').textContent = start ? 'Annuler le départ' : '▶ Je commence';
    box.querySelector('[data-run=undo]').hidden = !x.list.length;
    // Le même exercice peut revenir après d'autres : la récup de l'exercice est alors plus longue que le repos.
    const pause = last && repos.get(last), prev = x.list.at(-2), recup = prev && startOf(last) - prev.t;
    box.querySelector('[data-sets]').textContent = x.list.length
      ? `${box.dataset.k === 'main' && bloc ? 'Blocs' : 'Séries'} : ${x.list.length}${x.sets ? ' / ' + x.sets : ''}${x.unit ? ' · ' + x.list.map(s => s.r + (x.unit === 's' ? ' s' : '')).join(' · ') : ''}${pause != null ? ' · dernier repos ' + clock(pause) : ''}${pause != null && type !== 'etirements' && recup < REPOS_MAX && recup - pause > 20000 ? ' (récup de l’exercice ' + clock(recup) + ')' : ''}` : '';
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
  if (action === 'go' && !start && !confirme(box, x)) return;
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
    if (type === 'tractions') { $('sets').value = list.length || data.entries[stored(ENCOURS)[type]]?.n || ''; list.length ? $('sets').dataset.done = '1' : delete $('sets').dataset.done; }
    else $('psets').value = list.length || '';
    for (const id of ['psets', 'preps']) $(id).dataset.auto = '';
  } else {
    x.m.log = list;
    writeGoing(current()?.series);
  }
  $('msg').textContent = ''; dirty = false; drawRuns();
}
/* ---------- détail d'une séance : chaque série, modifiable ---------- */
// Séries d'une séance saisie d'un coup : reconstituées d'après les totaux, sans heure. Une séance en cours (open) n'en a pas.
const virtual = (sets, r, unit, p, sides) => Array.from({ length: Math.min(sets, 100) }, () => unit === 's' ? { r, h: r * sides } : { r, p, h: r * p });
function listsOf(e) {
  const repsBased = e.type === 'pompes' || (e.type === 'tractions' && e.kind !== 'test') || (e.type !== 'tractions' && typeDef(e.type).fields.includes('reps'));
  const main = e.series ?? (!e.open && repsBased && e.sets && e.reps ? virtual(e.sets, e.reps, 'reps', tempoOf('renfo', e.type === 'pompes' ? 'Pompes' : ''), 1) : null);
  return [{ key: 'main', label: typeName(e.type), unit: e.type === 'bloc' ? 'bloc' : 'reps', sides: 1, list: main },
    ...(e.ex || []).map((m, i) => {
      const unit = m.u ?? exCols(e.type, m.name).count, sides = PAR_COTE.includes(m.name) ? 2 : 1;
      return { key: i, label: m.name, unit, sides, list: m.log ?? (!e.open && unit && m.reps ? virtual(m.sets ?? 1, m.reps, unit, m.p ?? tempoOf(e.type, m.name), sides) : null) };
    })].filter(x => x.list?.length);
}
// Sous tension + repos : les trous de plus d'une heure ne comptent pas, et deux exercices enchaînés ne comptent pas double.
function sessionTimes(e) {
  const lists = listsOf(e), all = lists.flatMap(x => x.list).sort((a, b) => a.t - b.t), timed = all.some(s => s.t);
  const tut = all.reduce((n, s) => n + held(s), 0) * 1000;
  let rest = [...reposDe(lists).values()].reduce((n, g) => n + g, 0);
  const chrono = !!(e.start && e.end);
  let total = chrono ? e.end - e.start : tut + rest;
  // Sans heures de séries, la durée notée donne le repos par différence.
  if (!timed && e.duration) { total = e.duration * 60000; rest = Math.max(0, total - tut); }
  return { tut, rest, total, chrono, timed };
}
const tenth = v => Math.round(v * 10) / 10;
function detailHtml(e, where) {
  const lists = e && !e.deleted ? listsOf(e) : [];
  if (!lists.length) return '';
  const repos = reposDe(lists), premiere = lists.flatMap(x => x.list).filter(s => s.t).sort((a, b) => a.t - b.t)[0];
  const t = sessionTimes(e), k = `${where}:${e.id}`, about = t.timed ? '' : '~', bloc = e.type === 'bloc';
  const input = (x, i, f, v, label) => `<input type="number" min="0" step="any" inputmode="decimal" aria-label="${label}" data-set="${esc(e.id)}" data-l="${x.key}" data-i="${i}" data-f="${f}" value="${v ?? ''}">`;
  const parts = [(t.timed || e.duration || t.chrono) && `${t.chrono ? 'chrono' : 'durée'} ${clock(t.total)}`,
    (t.tut > 0 || !bloc) && `${bloc ? 'en bloc' : 'sous tension'} ${about}${clock(t.tut)}`, (t.timed || t.rest > 0) && `repos ${about}${clock(t.rest)}`].filter(Boolean);
  const head = x => x.unit === 'bloc' ? ['Bloc', 'Durée (s)'] : x.unit === 's' ? ['Série', 'Secondes'] : ['Série', 'Reps', 's/rép.'];
  const cells = (x, s, i) => x.unit === 'bloc' ? [input(x, i, 'h', s.h || '', 'Durée du bloc')]
    : [input(x, i, 'r', s.r, 'Répétitions ou secondes'), ...(x.unit === 's' ? [] : [input(x, i, 'p', tenth(s.p ?? SEC_REP), 'Secondes par répétition')])];
  return `<details class="detail" data-k="${esc(k)}" ${open.has(k) ? 'open' : ''}>
    <summary>Détail · ${parts.join(' · ')}</summary>
    ${lists.map(x => `<p><b>${esc(x.label)}</b></p><table class="sets"><tr>${[...head(x), 'Repos avant (s)', ''].map(h => `<th>${h}</th>`).join('')}</tr>
    ${x.list.map((s, i) => {
      const g = repos.get(s), rest = g == null ? null : Math.round(g / 1000), suite = s.t ? s !== premiere : i > 0;
      return `<tr><td>${i + 1}${s.b ? ' ⏱' : ''}</td>${cells(x, s, i).map(c => `<td>${c}</td>`).join('')}<td>${suite ? input(x, i, 'w', rest, 'Repos avant') : '—'}</td>
        <td>${x.list.length > 1 ? `<button type="button" class="ghost" data-rmset="${esc(e.id)}" data-l="${x.key}" data-i="${i}" aria-label="Retirer">✕</button>` : ''}</td></tr>`;
    }).join('')}</table>`).join('')}
    <p class="hint">⏱ : mesuré avec « Je commence »${t.timed ? '' : ', sinon estimé d’après les totaux'}. Le repos part de la fin de la série d’avant, même si c’était un autre exercice. Une correction est enregistrée aussitôt.</p></details>`;
}
// Le détail de la séance affichée dans l'onglet Séance.
let shownDetail = '';
function drawDetail() {
  const html = detailHtml(editing ? data.entries[editing] : current(), 'f');
  if (html === shownDetail || $('seancedetail').contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  $('seancedetail').innerHTML = shownDetail = html;
}
function editSet(id, key, i, field, value) {
  const e = structuredClone(data.entries[id]), main = key === 'main', x = listsOf(e).find(l => String(l.key) === String(key));
  const list = x && structuredClone(x.list), s = list?.[i];
  if (!s) return;
  if (field === 'del') list.splice(i, 1);
  else if (field === 'w') { if (value == null) delete s.w; else s.w = value; }
  else if (field === 'h') s.h = value > 0 ? value : 0;
  else if (!(value > 0)) return refreshDetails();
  else if (field === 'p') { s.p = value; s.h = tenth(s.r * value); }
  else {
    s.r = value;
    if (x.unit === 's') s.h = value * x.sides;
    else if (s.b) s.p = tenth(s.h / value);
    else s.h = tenth(value * (s.p ?? SEC_REP));
  }
  if (main) Object.assign(e, tally(list)); else Object.assign(e.ex[key], { log: list, sets: list.length });
  e.updatedAt = Date.now();
  data.entries[id] = e; persist();
  // Le formulaire ouvert sur cette séance reprend les nouvelles séries.
  if (editing === id || current()?.id === id) {
    for (const m of moves) { const y = (e.ex || []).find(z => z.name === m.name); if (y) { m.log = y.log; if (editing) m.sets = y.sets; } }
    if (main) {
      const tr = e.type === 'tractions';
      $(tr ? 'sets' : 'psets').value = list.length;
      if (editing) { $(tr ? 'reps' : 'preps').value = e.reps ?? list.at(-1).r; filled = totals(); }
    }
    if (editing) drawMoves();
  }
  dirty = false;
  render(); showPlan(); sync(); refreshDetails();
}
// Redessine sans faire perdre la case dans laquelle on est.
function refreshDetails() {
  const at = document.activeElement, d = at?.dataset?.set ? at.dataset : null;
  const again = d && `${at.closest('#history') ? '#history' : '#seancedetail'} input[data-set="${d.set}"][data-l="${d.l}"][data-i="${d.i}"][data-f="${d.f}"]`;
  if (d) at.blur();
  shownDetail = ''; drawDetail(); drawHistory(); drawRuns();
  if (again) document.querySelector(again)?.focus();
}
document.addEventListener('change', ev => {
  const d = ev.target.dataset;
  if (!d?.set) return;
  const value = ev.target.value === '' ? null : Number(ev.target.value);
  setTimeout(() => editSet(d.set, d.l === 'main' ? 'main' : Number(d.l), Number(d.i), d.f, value)); // après le passage à la case suivante
});
document.addEventListener('click', ev => {
  const b = ev.target.closest?.('[data-rmset]');
  if (!b) return;
  if (b.textContent === '✕') { b.textContent = 'Sûr ?'; return; }
  editSet(b.dataset.rmset, b.dataset.l === 'main' ? 'main' : Number(b.dataset.l), Number(b.dataset.i), 'del');
});
// Entrée dans une case du détail ne doit pas enregistrer toute la séance.
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset?.set) { ev.preventDefault(); ev.target.blur(); } });
document.addEventListener('toggle', ev => { if (ev.target.classList?.contains('detail')) ev.target.open ? open.add(ev.target.dataset.k) : open.delete(ev.target.dataset.k); }, true);
/* ---------- annuler la séance en cours ---------- */
let asking = 0; // délai pendant lequel un second appui confirme
function drawDrop() {
  $('drop').hidden = !!editing || !(current() || chrono()?.type === type || dirty);
  if (!asking) $('drop').textContent = 'Annuler la séance';
}
$('drop').onclick = () => {
  const e = current();
  if (!asking) {
    const n = e ? listsOf(e).reduce((total, x) => total + x.list.length, 0) : 0;
    asking = setTimeout(() => { asking = 0; drawDrop(); }, 4000);
    $('drop').textContent = n ? `Effacer ${n} série${n > 1 ? 's' : ''} ?` : 'Tout effacer ?';
    return;
  }
  clearTimeout(asking); asking = 0;
  if (e) { data.entries[e.id] = { ...e, deleted: true, note: '', updatedAt: Date.now() }; keep(ENCOURS, type, null); persist(); }
  for (const key in stored(DEBUT)) if (key.startsWith(type + '|')) keep(DEBUT, key, null);
  if (chrono()?.type === type) setChrono(null);
  reset(); render(); sync();
  $('msg').textContent = 'Séance annulée.';
  setTimeout(() => $('msg').textContent = '', 2500);
};
$('form').addEventListener('click', ev => { const b = ev.target.closest('[data-run]'); if (b) tapRun(b.closest('.run'), b.dataset.run); });
$('form').addEventListener('input', () => drawRuns());
setInterval(() => { if (!$('tab-add').hidden) drawRuns(); }, 500);
