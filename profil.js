'use strict';
/* ---------- mon profil : la toile, les épreuves et leurs seuils ---------- */
let fiche = null; // formulaire ouvert : une épreuve ou un axe
const epOpen = new Set(), saisies = {}; // épreuves dépliées, perfs commencées
const pourcent = p => (p > 99 ? plain(p) : p < 1 ? 'moins de 1' : Math.round(p)) + ' %';
const gens = t => (versus() === 'f' ? 'des femmes' : 'des hommes') + (t?.tous ? '' : ' qui s’entraînent');
const lettre = (c, cls = '') => c == null ? `<span class="rang r-vide ${cls}">–</span>` : `<span class="rang r-${rangDe(c)} ${cls}">${rangDe(c)}</span>`;
const barre = c => `<progress max="1" value="${etage(c) === 6 ? 1 : (c - etage(c)).toFixed(3)}"></progress>`;
// Ce qu'il manque pour le rang suivant.
function suite(t, v) {
  const i = etage(cote(t, v));
  if (i === 6) return 'rang maximal';
  const gap = Math.abs(seuils(t)[i] - v), n = TEMPS.includes(t.unit) ? duree(gap) : montre({ unit: t.unit === 'lest' ? 'kg' : t.unit }, gap);
  return t.unit === 'chrono' ? `${n} de moins pour ${RANGS[i + 1]}` : `encore ${n} pour ${RANGS[i + 1]}`;
}

/* ---------- la toile ---------- */
function toile(axes) {
  const n = axes.length;
  if (n < 3) return '';
  const X = 170, Y = 134, R = 92;
  const dir = i => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [Math.cos(a), Math.sin(a)]; };
  const at = (i, c) => { const [x, y] = dir(i); return [X + x * R * c / 7, Y + y * R * c / 7].map(v => v.toFixed(1)).join(); };
  const ring = c => `<polygon class="grille${c === 7 ? ' bord' : ''}" points="${axes.map((_, i) => at(i, c)).join(' ')}"/>`;
  const label = (x, i) => {
    const [dx, dy] = dir(i), anchor = Math.abs(dx) < 0.3 ? 'middle' : dx > 0 ? 'start' : 'end';
    const lx = (X + dx * (R + 9)).toFixed(1), ly = Y + dy * (R + 9) + (dy < -0.5 ? -17 : dy > 0.5 ? 10 : -4), name = x.a.short || x.a.name;
    return `<text x="${lx}" y="${ly.toFixed(1)}" text-anchor="${anchor}">${esc(name.length > 14 ? name.slice(0, 13) + '…' : name)}</text>
      <text class="lettre ${x.c == null ? 'r-vide' : 'r-' + rangDe(x.c)}" x="${lx}" y="${(ly + 17).toFixed(1)}" text-anchor="${anchor}">${x.c == null ? '–' : rangDe(x.c)}</text>`;
  };
  return `<svg class="toile" viewBox="0 0 340 250" role="img" aria-label="Toile. ${esc(axes.map(x => `${x.a.name} : ${x.c == null ? 'pas de perf' : rangDe(x.c)}`).join(', '))}">
    ${[1, 2, 3, 4, 5, 6, 7].map(ring).join('')}${axes.map((_, i) => `<path class="grille${axes[i].c == null ? ' absent' : ''}" d="M${X},${Y}L${at(i, 7)}"/>`).join('')}
    <polygon class="zone" points="${axes.map((x, i) => at(i, x.c ?? 0)).join(' ')}"/>
    ${axes.map((x, i) => x.c == null ? '' : `<circle class="point" r="3.5" cx="${at(i, x.c).split(',')[0]}" cy="${at(i, x.c).split(',')[1]}"/>`).join('')}
    ${RANGS.map((r, i) => `<text class="cran" x="${X + 3}" y="${(Y - R * (i + 0.5) / 7 + 3).toFixed(1)}">${r}</text>`).join('')}${axes.map(label).join('')}</svg>`;
}

/* ---------- onglet Profil ---------- */
function drawBadge(b) {
  const el = $('rang');
  el.textContent = b.c == null ? 'Rang ?' : rangDe(b.c);
  el.className = b.c == null ? 'r-vide' : 'r-' + rangDe(b.c) + (b.got < b.due ? ' prov' : '');
  el.setAttribute('aria-label', (auProfil() ? 'Revenir au suivi' : 'Mon profil') + (b.c == null ? '' : ', rang ' + rangDe(b.c)));
}
const choixBareme = () => `<div class="versus"><span class="mut">Comparé aux</span><div class="chips">${[['h', 'Hommes'], ['f', 'Femmes']].map(([k, l]) => `<button type="button" data-who="${k}" class="${versus() === k ? 'on' : ''}" aria-pressed="${versus() === k}">${l}</button>`).join('')}</div></div>`;
function profilHtml(b) {
  const some = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`, left = b.due - b.got;
  const head = b.c == null
    ? '<b>Ta toile est vide</b><p class="mut">Ajoute une perf que tu connais déjà. Une seule épreuve par axe suffit pour avoir un rang global.</p><button type="button" data-aller>Ajouter une perf</button>'
    : `<div class="tete">${lettre(b.c, 'geant' + (left ? ' prov' : ''))}<div><b>Rang global${left ? ' provisoire' : ''}</b><div>En moyenne, mieux que ~${pourcent(partCote(b.c))} ${gens()}</div>
      ${left ? `<div class="mut">${some(b.got, 'axe')} sur ${b.due}. Il manque ${b.axes.filter(x => !x.a.apart && x.list.length && x.c == null).map(x => esc((x.a.short || x.a.name).toLowerCase())).join(', ')}.</div>` : ''}</div></div>`;
  return `${choixBareme()}<div class="card">${head}${toile(b.axes)}</div>
    ${b.axes.map(x => `<div class="card"><div class="axe"><b>${esc(x.a.name)}</b>${x.a.apart ? '<span class="mut">hors rang global</span>' : ''}${lettre(x.c)}</div>
      <div class="mut">${x.c == null ? 'Pas encore de perf' : `${x.done > 1 ? 'En moyenne, mieux' : 'Mieux'} que ~${pourcent(partCote(x.c))} ${gens(x.list.every(y => y.t.tous) ? { tous: true } : null)} · ${x.done} épreuve${x.done > 1 ? 's' : ''} sur ${x.list.length}`}</div>
      ${x.list.map(({ t, best, c }) => `<button type="button" class="target" data-test="${esc(t.id)}"><span>${esc(t.name)}</span><span>${best ? `${esc(montre(t, best.value))} ${lettre(c)}` : '<span class="mut">à faire</span>'}</span>${best ? `${barre(c)}<small>${esc(suite(t, best.value))}</small>` : ''}</button>`).join('') || '<p class="mut">Aucune épreuve dans cet axe.</p>'}</div>`).join('')}`;
}

/* ---------- onglet Épreuves ---------- */
function perfForm(t) {
  const s = saisies[t.id] || {}, box = (k, label, attrs) => `<label>${label} <input name="${k}" value="${esc(s[k])}" ${attrs}></label>`, NUM = 'type="number" step="any" inputmode="decimal"', INT = 'type="number" step="1" inputmode="numeric"';
  const fields = ['kg', 'lest'].includes(t.unit) ? box('v', t.unit === 'lest' ? 'Lest (kg)' : 'Charge (kg)', `${NUM} required`) + box('r', 'Répétitions', `${INT} min="1" max="12" placeholder="1"`)
    : TEMPS.includes(t.unit) ? box('min', 'Minutes', `${INT} min="0" placeholder="0"`) + box('sec', 'Secondes', `${NUM} min="0" max="59.99" placeholder="0"`)
    : box('v', { reps: 'Répétitions', cm: 'Centimètres' }[t.unit] || 'Valeur', `${t.unit === 'reps' ? INT : NUM} min="0" required`);
  return `<form class="perf" data-test="${esc(t.id)}" autocomplete="off"><div class="row">${fields}</div>
    <div class="row"><label>Date <input type="date" name="date" max="${today()}" value="${esc(s.date || today())}" required></label><button>Ajouter</button></div>
    ${['kg', 'lest'].includes(t.unit) ? '<p class="hint">Pas besoin d’un vrai max : avec une série de 2 à 12 répétitions proche de l’échec, l’appli l’estime.</p>' : ''}
    <p class="warn" role="status" data-msg></p></form>`;
}
function baremeHtml(t, c) {
  const m = seuils(t), soft = flous(t), word = t.unit === 'chrono' ? 'ou moins' : 'ou plus';
  return `<table class="bareme">${[6, 5, 4, 3, 2, 1, 0].map(i => `<tr class="${c != null && etage(c) === i ? 'ici' : ''}"><td><span class="rang r-${RANGS[i]}">${RANGS[i]}</span></td>
    <td>${i ? `${soft.includes(i - 1) ? '~' : ''}${esc(montre(t, m[i - 1]))} ${word}` : 'en dessous'}</td><td>${i ? TOPS[i - 1] : 'les 20 % du bas'}</td></tr>`).join('')}</table>`;
}
function epreuveHtml({ t, best, c }) {
  const tip = indice(t), list = perfsDe(t), top = best && list.find(p => p.value === best.value && p.date === best.date);
  return `<details data-k="${esc(t.id)}" ${epOpen.has(t.id) ? 'open' : ''}><summary><b>${esc(t.name)}</b><span class="droite">${best ? esc(montre(t, best.value)) + ' ' : ''}${lettre(c)}</span></summary><div class="info">
    ${best ? `<div>Mieux que ${pourcent(partCote(c))} ${gens(t)}, ${esc(suite(t, best.value))}.</div>${barre(c)}` : t.auto === 'tractions' ? '<div class="mut">Se remplit tout seul avec tes tests max de tractions.</div>' : ''}
    ${perfForm(t)}
    ${tip ? `<button type="button" class="ghost" data-compter="${esc(t.id)}">Compter ${esc(montre(t, tip.value))}, noté le ${esc(longDate(tip.date))}</button>` : ''}
    ${list.slice(0, 10).map(p => `<div class="item"><div>${esc(montre(t, p.value))}${p.r > 1 ? ` <span class="mut">estimé, ${esc(montre(t, p.w))} × ${p.r}</span>` : ''}${p === top ? ' <span class="ok">meilleure</span>' : ''}<div class="mut">${esc(longDate(p.date))}${p.auto ? ' · ' + esc(p.auto) : ''}</div></div>${p.auto ? '' : `<button type="button" class="ghost" data-rmperf="${esc(p.id)}" aria-label="Retirer cette perf">✕</button>`}</div>`).join('')}
    <h3>Barème ${versus() === 'f' ? 'femmes' : 'hommes'}</h3>${baremeHtml(t, c)}
    ${t.src ? `<div class="hint">${esc(t.src)}</div>` : ''}
    <button type="button" class="ghost" data-ep="${esc(t.id)}">Modifier l’épreuve ou ses seuils</button></div></details>`;
}
function drawEpreuves(b = bilan()) {
  if (fiche) return void ($('epreuves').innerHTML = ficheHtml());
  const off = [...axeIds().map(axeDef).filter(a => a.off).map(a => ['axe', a]), ...epreuveIds().map(epreuveDef).filter(t => t.off || !axeIds().includes(t.axis)).map(t => ['ep', t])];
  $('epreuves').innerHTML = choixBareme() + b.axes.map(x => `<div class="axe titre"><h2>${esc(x.a.name)}</h2><button type="button" class="ghost small" data-axe="${esc(x.a.id)}">Modifier l’axe</button></div>
    <div class="card">${x.list.map(epreuveHtml).join('') || '<p class="mut">Aucune épreuve dans cet axe.</p>'}</div>`).join('')
    + `<button type="button" class="ghost wide" data-ep="">＋ Nouvelle épreuve</button><button type="button" class="ghost wide" data-axe="">＋ Nouvel axe</button>
    ${off.length ? `<h2>Masqués</h2><div class="chips">${off.map(([k, x]) => `<button type="button" data-${k}="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>` : ''}`;
}
// Appelé à chaque rafraîchissement, y compris après une synchro : une case en cours de saisie n'est pas remplacée.
function drawProfil() {
  const b = bilan(), at = document.activeElement;
  drawBadge(b);
  if (!$('tab-profil').hidden) $('profil').innerHTML = profilHtml(b);
  if (!$('tab-epreuves').hidden && !($('epreuves').contains(at) && ['INPUT', 'SELECT'].includes(at.tagName))) drawEpreuves(b);
}
function voirEpreuve(id) {
  fiche = null;
  if (id) epOpen.add(id);
  show('epreuves');
  if (id) [...$('epreuves').querySelectorAll('details')].find(d => d.dataset.k === id)?.scrollIntoView({ block: 'start' });
}
const enregistrer = () => { persist(); render(); drawEpreuves(); sync(); };

/* ---------- fiche d'une épreuve ou d'un axe ---------- */
const brut = (unit, v) => TEMPS.includes(unit) && v >= 60 ? duree(v) : plain(v);
function ouvrirEpreuve(id) {
  const t = id ? epreuveDef(id) : { name: '', axis: bilan().axes[0]?.a.id, unit: 'kg' };
  fiche = { t: 'ep', key: id || null, name: t.name, axis: t.axis, unit: t.unit, auto: t.auto || '', on: !t.off, who: versus(), m: id ? seuils(t).map(v => brut(t.unit, v)) : Array(6).fill('') };
  drawEpreuves(); scrollTo(0, 0);
}
function ouvrirAxe(id) {
  const a = id ? axeDef(id) : { name: '' };
  fiche = { t: 'axe', key: id || null, name: a.name, counts: !a.apart, on: !a.off };
  drawEpreuves(); scrollTo(0, 0);
}
function ficheHtml() {
  const f = fiche, builtin = !!(f.t === 'ep' ? EPREUVES0 : AXES0)[f.key], part = f.t === 'ep' ? 'epreuves' : 'axes', box = (k, label) => `<label><input type="checkbox" data-x="${k}" ${f[k] ? 'checked' : ''}> ${label}</label>`;
  let body;
  if (f.t === 'axe') body = `<div class="checks">${box('counts', 'Compte dans le rang global')}${box('on', 'Affiché')}</div>`;
  else {
    const other = f.who === 'f' ? 'hommes' : 'femmes', locked = builtin || (f.key && Object.values(data.lib.perfs).some(p => !p.deleted && p.test === f.key));
    const lifts = exCats().flatMap(cat => exNames(cat).filter(n => exCols(cat, n).load).map(n => [libKey(cat, n), `Max mesuré : ${n}`]));
    body = `<label>Axe <select data-x="axis">${options(axeIds().map(a => [a, axeDef(a).name]), f.axis)}</select></label>
      <label>On mesure <select data-x="unit" ${locked ? 'disabled' : ''}>${options(Object.entries(UNITES).map(([k, u]) => [k, u.label]), f.unit)}</select></label>
      ${['kg', 'lest'].includes(f.unit) ? `<label>Perf remplie toute seule avec <select data-x="auto">${options([['', 'Rien, je la saisis'], ['tractions', 'Mes tests max de tractions'], ...lifts], f.auto)}</select></label>` : ''}
      <h2>Seuils du barème ${f.who === 'f' ? 'femmes' : 'hommes'}</h2>
      <p class="hint">Deux seuils suffisent : ceux que tu laisses vides sont déduits.${TEMPS.includes(f.unit) ? ' Écris un temps comme 26:18 ou 58,5.' : ''}${builtin ? '' : ` Sans seuils ${other}, ceux-ci servent aux deux barèmes.`}</p>
      ${[0, 3].map(k => `<div class="row">${[k, k + 1, k + 2].map(i => `<label>${RANGS[i + 1]} · ${TOPS[i]} <input data-m="${i}" value="${esc(f.m[i])}" inputmode="${TEMPS.includes(f.unit) ? 'text' : 'decimal'}"></label>`).join('')}</div>`).join('')}
      <div class="checks">${box('on', 'Compte dans mon profil')}</div>`;
  }
  return `<h2>${esc(f.key ? (f.t === 'ep' ? epreuveDef : axeDef)(f.key).name : f.t === 'ep' ? 'Nouvelle épreuve' : 'Nouvel axe')}</h2>
    <label>Nom <input data-x="name" maxlength="40" value="${esc(f.name)}"></label>${body}
    <p class="warn" id="fichemsg" role="status"></p>
    <button type="button" class="wide" data-act="save">Enregistrer</button>
    <button type="button" class="ghost wide" data-act="cancel">Annuler</button>
    ${builtin && custom(part, f.key) ? '<button type="button" class="ghost wide" data-act="reset">Revenir à l’original</button>' : ''}
    ${f.key && !builtin ? '<button type="button" class="ghost wide" data-act="delete">Supprimer</button>' : ''}`;
}
function saveFiche() {
  const f = fiche, fail = t => { $('fichemsg').textContent = t; }, now = Date.now(), name = f.name.trim(), same = x => x.id !== f.key && x.name.toLowerCase() === name.toLowerCase();
  if (!name) return fail('Donne un nom.');
  if (f.t === 'axe') {
    if (axeIds().map(axeDef).some(same)) return fail('Cet axe existe déjà.');
    const id = f.key || 'axe_' + newId();
    data.lib.axes[id] = { ...(f.key && AXES0[f.key]), id, name, apart: !f.counts, off: !f.on, updatedAt: now };
    if (AXES0[id] && name !== AXES0[id].name) delete data.lib.axes[id].short;
  } else {
    if (epreuveIds().map(epreuveDef).some(same)) return fail('Cette épreuve existe déjà.');
    const read = f.m.map(s => lire(f.unit, s)), down = !!UNITES[f.unit].low;
    if (read.some(v => Number.isNaN(v))) return fail(TEMPS.includes(f.unit) ? 'Écris les seuils comme 26:18 ou 58,5.' : 'Un des seuils n’est pas un nombre.');
    if (read.filter(v => v != null).length < 2) return fail('Remplis au moins deux seuils.');
    const marks = completer(read, f.unit);
    if (marks.some((v, i) => (i && (down ? v >= marks[i - 1] : v <= marks[i - 1])) || (TEMPS.includes(f.unit) && v <= 0))) return fail(`Les seuils doivent ${down ? 'descendre' : 'monter'} de D à Z. Corrige-les, ou remplis-en un de plus.`);
    const id = f.key || 'ep_' + newId(), old = custom('epreuves', id), base = EPREUVES0[id], own = { ...old?.marks }, guess = { ...old?.guess };
    // Des seuils identiques à l'original ne sont pas recopiés : ils suivront ses mises à jour.
    if (base && marks.every((v, i) => v === base.marks[f.who][i])) { delete own[f.who]; delete guess[f.who]; }
    else { own[f.who] = marks; guess[f.who] = TOUS.filter(i => read[i] == null); }
    data.lib.epreuves[id] = { id, name, axis: f.axis, unit: f.unit, auto: ['kg', 'lest'].includes(f.unit) ? f.auto || null : null, off: !f.on, marks: own, guess, updatedAt: now };
    epOpen.add(id);
  }
  fiche = null; enregistrer(); scrollTo(0, 0);
}

/* ---------- évènements ---------- */
// Revenir au suivi : l'onglet du bas, la flèche du haut, le titre ou le badge, qui sert dans les deux sens.
const auProfil = () => !$('nav-profil').hidden;
for (const id of ['retour', 'haut']) $(id).onclick = () => show(avant);
$('titre').onclick = () => { if (auProfil()) show(avant); };
$('rang').onclick = () => show(auProfil() ? avant : 'profil');
for (const box of ['profil', 'epreuves']) $(box).addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  const d = b.dataset, now = Date.now();
  if (d.who) { data.lib.plan.bareme = { id: 'bareme', who: d.who, updatedAt: now }; persist(); render(); if (box === 'epreuves') drawEpreuves(); sync(); }
  else if (d.aller !== undefined) voirEpreuve();
  else if (d.test && b.type !== 'submit') voirEpreuve(d.test);
  else if (d.ep !== undefined) ouvrirEpreuve(d.ep);
  else if (d.axe !== undefined) ouvrirAxe(d.axe);
  else if (d.compter) {
    const tip = indice(epreuveDef(d.compter)), id = newId();
    if (tip) { data.lib.perfs[id] = { id, test: d.compter, date: tip.date, value: tip.value, updatedAt: now }; enregistrer(); }
  } else if (d.rmperf) {
    if (b.textContent === '✕') { b.textContent = 'Sûr ?'; return; }
    data.lib.perfs[d.rmperf] = { ...data.lib.perfs[d.rmperf], deleted: true, updatedAt: now }; enregistrer();
  } else if (d.act === 'save') saveFiche();
  else if (d.act === 'cancel') { fiche = null; drawEpreuves(); scrollTo(0, 0); }
  else if (d.act === 'reset' || d.act === 'delete') {
    const f = fiche;
    if (d.act === 'delete' && f.t === 'axe' && epreuveIds().some(id => epreuveDef(id).axis === f.key)) return void ($('fichemsg').textContent = 'Déplace ou supprime d’abord ses épreuves, ou masque l’axe.');
    if (d.act === 'delete' && b.textContent === 'Supprimer') { b.textContent = 'Sûr ? Appuie encore'; return; }
    data.lib[f.t === 'ep' ? 'epreuves' : 'axes'][f.key] = { id: f.key, [d.act === 'reset' ? 'reset' : 'deleted']: true, updatedAt: now };
    fiche = null; enregistrer(); scrollTo(0, 0);
  }
});
$('epreuves').addEventListener('input', ev => {
  const el = ev.target, { x, m } = el.dataset;
  if (fiche) $('fichemsg').textContent = '';
  if (el.form?.dataset.test) saisies[el.form.dataset.test] = Object.fromEntries(new FormData(el.form));
  else if (fiche && x) fiche[x] = el.type === 'checkbox' ? el.checked : el.value;
  else if (fiche && m) fiche.m[m] = el.value;
});
$('epreuves').addEventListener('change', ev => { if (fiche && ev.target.dataset.x === 'unit') drawEpreuves(); });
$('epreuves').addEventListener('toggle', ev => { const k = ev.target.dataset.k; if (k) ev.target.open ? epOpen.add(k) : epOpen.delete(k); }, true);
$('epreuves').addEventListener('submit', ev => {
  ev.preventDefault();
  const form = ev.target, t = epreuveDef(form.dataset.test), f = Object.fromEntries(new FormData(form)), n = k => f[k] === '' || f[k] == null ? null : Number(f[k]);
  const fail = text => { form.querySelector('[data-msg]').textContent = text; };
  const timed = TEMPS.includes(t.unit), r = n('r') ?? 1, w = timed ? (n('min') || 0) * 60 + (n('sec') || 0) : n('v');
  if (w == null || (!['lest', 'reps', 'nombre'].includes(t.unit) && !(w > 0))) return fail(timed ? 'Indique un temps.' : 'Indique une valeur supérieure à 0.');
  const id = newId(), value = ['kg', 'lest'].includes(t.unit) ? maxEstime(t, w, r) : w;
  data.lib.perfs[id] = { id, test: t.id, date: f.date, value, ...(r > 1 ? { w, r } : {}), updatedAt: Date.now() };
  delete saisies[t.id]; epOpen.add(t.id);
  document.activeElement?.blur(); // ferme le clavier, et laisse la liste se redessiner
  enregistrer();
});
// Flèche retour du téléphone : ferme la fiche, puis remonte vers Profil, puis vers le suivi.
function reculer() {
  if (!$('tab-epreuves').hidden && fiche) { fiche = null; drawEpreuves(); scrollTo(0, 0); }
  else show($('tab-epreuves').hidden ? avant : 'profil');
}
