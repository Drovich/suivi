'use strict';
const $ = id => document.getElementById(id);
const KEY = 'suivi:data', CFG = 'suivi:github', FILE = 'seances.json';
const TYPES = { tractions: 'Tractions', pompes: 'Pompes', reveil: 'Réveil', bras: 'Bras de fer', bloc: 'Bloc', renfo: 'Renfo', course: 'Course', autre: 'Autre' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const monday = s => { const d = parse(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
const today = () => iso(new Date());
const fr = s => parse(s).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const num = id => $(id).value === '' ? null : Number($(id).value);
// Douleur sur 0-10. Les anciennes saisies du coude et du poignet étaient des mots.
const level = v => typeof v === 'number' ? v : v === 'gene' ? 3 : v === 'douleur' ? 6 : 0;
const score = v => String(Math.round(v * 10) / 10).replace('.', ',') + '/10';
const painText = v => typeof v === 'string' ? (v === 'gene' ? 'gêne' : v === 'douleur' ? 'douleur' : '') : v > 0 ? score(v) : '';
const flagged = (list, f) => list.some(e => level(e[f]) >= 2);

const empty = () => ({ version: 1, entries: {}, weeks: {}, lib: { exercises: {}, templates: {} }, settings: { updatedAt: 0, start: '2027-01-04', bw: 80, offset: 0 } });
// Fusion : pour chaque élément, la modification la plus récente gagne.
function merge(a, b) {
  const out = empty();
  for (const part of ['entries', 'weeks']) {
    for (const src of [a, b]) for (const [k, v] of Object.entries((src && src[part]) || {})) {
      if (!out[part][k] || v.updatedAt > out[part][k].updatedAt) out[part][k] = v;
    }
  }
  for (const part of ['exercises', 'templates']) {
    for (const src of [a, b]) for (const [k, v] of Object.entries((src && src.lib && src.lib[part]) || {})) {
      if (!out.lib[part][k] || v.updatedAt > out.lib[part][k].updatedAt) out.lib[part][k] = v;
    }
  }
  for (const src of [a, b]) if (src && src.settings && src.settings.updatedAt >= out.settings.updatedAt) out.settings = src.settings;
  return out;
}
const stable = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(n => [n, x[n]])) : x);

let data = empty();
try { data = merge(empty(), JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* première ouverture */ }
const persist = () => localStorage.setItem(KEY, JSON.stringify(data));
const live = () => Object.values(data.entries).filter(e => !e.deleted)
  .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

/* ---------- synchronisation GitHub ---------- */
// Un jeton ne contient que lettres, chiffres et « _ » : on retire tout caractère collé par erreur.
const clean = c => c && ({ owner: String(c.owner || '').replace(/[^A-Za-z0-9-]/g, ''), repo: String(c.repo || '').replace(/[^A-Za-z0-9._-]/g, ''), token: String(c.token || '').replace(/[^A-Za-z0-9_]/g, '') });
const cfg = () => { try { return clean(JSON.parse(localStorage.getItem(CFG))); } catch (e) { return null; } };
const detail = t => { $('detail').textContent = t; };
const toB64 = s => { let bin = ''; for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b); return btoa(bin); };
const fromB64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
let syncing = false, again = false;
function status(t) { $('sync').textContent = t; }
async function sync() {
  const c = cfg();
  if (!c || !c.token) return status('local');
  if (!c.owner || !c.repo) return status('réglages incomplets : pseudo ou dépôt vide');
  if (!navigator.onLine) return status('hors ligne, envoi plus tard');
  if (syncing) { again = true; return; }
  syncing = true; status('synchro…');
  const url = `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${FILE}`;
  const headers = { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json' };
  try {
    for (let attempt = 0; ; attempt++) {
      const got = await fetch(url + '?t=' + Date.now(), { headers });
      let remote = null, sha;
      if (got.ok) { const j = await got.json(); sha = j.sha; remote = JSON.parse(fromB64(j.content)); }
      else if (got.status !== 404) throw new Error(got.status === 401 ? 'jeton refusé' : 'erreur ' + got.status);
      data = merge(remote, data); persist();
      if (remote && stable(remote) === stable(data)) break;
      const put = await fetch(url, { method: 'PUT', headers, body: JSON.stringify({ message: 'Mise à jour des séances', content: toB64(JSON.stringify(data, null, 1)), sha }) });
      if (put.ok) break;
      if ((put.status === 409 || put.status === 422) && attempt < 3) continue;
      throw new Error(put.status === 404 ? 'dépôt introuvable ou jeton sans accès' : put.status === 403 ? 'jeton sans droit d’écriture' : 'erreur ' + put.status);
    }
    detail('');
    status('synchronisé ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
    render(); fillSettings();
  } catch (e) {
    status('non synchronisé : ' + (e instanceof TypeError ? 'réseau' : e.message));
    let info = 'Détail : ' + String(e.message).split(c.token).join('***') + (/^(github_pat_|ghp_)/.test(c.token) ? '' : ' · Le jeton ne commence pas par github_pat_.');
    // Requête sans jeton : distingue un GitHub bloqué d'un problème lié à la requête avec jeton.
    if (e instanceof TypeError) info += await fetch('https://api.github.com/zen?t=' + Date.now()).then(() => ' · GitHub est joignable sans jeton.', () => ' · GitHub est injoignable depuis ce navigateur.');
    detail(info);
  } finally {
    syncing = false;
    if (again) { again = false; sync(); }
  }
}

/* ---------- défi pompes 2027 : n pompes le n-ième jour de l'année ---------- */
const pushTarget = date => { const n = Math.round((parse(date) - parse('2027-01-01')) / 864e5) + 1; return n >= 1 && n <= 365 ? n : 0; };
// Seules les saisies « Pompes » comptent : celles du renfo sont en bonus.
const pushIn = e => e.type === 'pompes' ? e.count : 0;
const hasWrist = t => t === 'pompes' || t === 'reveil';
const hasFingers = t => t === 'renfo' || t === 'bloc';
const pushDays = () => live().reduce((m, e) => m.set(e.date, (m.get(e.date) || 0) + pushIn(e)), new Map());
function pushCard() {
  const date = today(), target = pushTarget(date);
  if (!target) return date < '2027-01-01' ? '<div class="card"><b>Pompes</b><div>Le défi commence le 1ᵉʳ janvier 2027 avec 1 pompe.</div></div>' : '';
  const days = pushDays(), done = days.get(date) || 0, left = Math.max(0, target - done);
  let ok = 0, total = 0;
  for (const [d, n] of days) { const t = pushTarget(d); if (t && d <= date) { total += n; if (n >= t) ok++; } }
  return `<div class="card"><div class="mut">Pompes du jour</div><div class="big">${done} / ${target}</div>
    <progress max="${target}" value="${Math.min(done, target)}"></progress>
    <div class="mut">Jours réussis : ${ok} sur ${target} · ${total} pompes depuis le 1ᵉʳ janvier</div>
    ${left ? `<button data-push="${left}">J’ai fait les ${left} restantes</button>` : '<div>Objectif du jour atteint.</div>'}</div>`;
}

/* ---------- programme ---------- */
function weekInfo(date) {
  const wk = monday(date), start = monday(data.settings.start);
  const cur = monday(today()), base = wk < cur ? wk : cur;
  const done = Object.entries(data.weeks).filter(([k, v]) => v.validated && k >= start && k < base).length;
  // Date future : on suppose que les semaines d'ici là sont toutes validées.
  const ahead = wk > cur ? Math.max(0, Math.round((parse(wk) - parse(cur > start ? cur : start)) / 6048e5)) : 0;
  const i = Math.min(done + ahead, PROGRAM.length - 1), row = PROGRAM[i];
  const load = Math.max(0, row.load - (row.light ? 0 : data.settings.offset || 0));
  return { wk, start, i, row, load, before: wk < start, future: wk > cur };
}
const lastTest = grip => live().find(e => e.type === 'tractions' && e.kind === 'test' && e.grip === grip && e.load != null);
function heavyText(friday) {
  if (friday === 'Aucune') return 'Pas de séance lourde.';
  if (friday.startsWith('Test')) return friday + ' (remplace la séance lourde).';
  const one = g => {
    if (g === 'Supination') return 'Supination : au ressenti, 1 à 3 reps, 2 en réserve, jamais plus lourd qu’en neutre.';
    const t = lastTest(g);
    return `${g} : ` + (t ? `+${Math.max(0, t.load - 12)} à +${Math.max(0, t.load - 8)} kg (max testé +${t.load})` : 'à calculer après ton test (max − 8 à 12 kg)');
  };
  const list = friday === 'Pronation + neutre' ? ['Pronation', 'Neutre'] : [friday];
  return 'Lourd, ' + (list.length > 1 ? '2 séries chacune : ' : '3 à 4 séries de 1 à 3 : ') + list.map(one).join(' ; ');
}
function renderWeek() {
  const w = weekInfo(today()), bw = data.settings.bw;
  const end = parse(w.wk); end.setDate(end.getDate() + 6);
  const inWeek = live().filter(e => e.date >= w.wk && e.date <= iso(end));
  const vol = inWeek.filter(e => e.type === 'tractions' && e.kind === 'volume');
  const good = vol.filter(e => e.load >= w.load).reduce((s, e) => s + e.sets * e.reps, 0);
  const all = vol.reduce((s, e) => s + e.sets * e.reps, 0);
  const tonnage = vol.reduce((s, e) => s + e.sets * e.reps * (bw + e.load), 0);
  const marks = ['15 à 25 %', '35 à 50 %', '35 à 50 %', '70 à 80 %', '100 %', '100 %', '100 %'];
  const day = (new Date().getDay() + 6) % 7;
  const pain = inWeek.some(e => level(e.elbow) >= 4);
  const validated = !!(data.weeks[w.wk] && data.weeks[w.wk].validated);
  const prevDate = parse(w.wk); prevDate.setDate(prevDate.getDate() - 7);
  const prev = iso(prevDate);
  const askPrev = prev >= w.start && !data.weeks[prev];
  $('week').innerHTML = `
    ${askPrev ? `<div class="card">La semaine du ${esc(fr(prev))} était-elle réussie ?<div class="row"><button data-week="${prev}" data-ok="1">Validée</button><button class="ghost" data-week="${prev}" data-ok="0">À répéter</button></div></div>` : ''}
    <div class="card">
      <div class="mut">${w.before ? 'Le programme commence le ' + esc(fr(w.start)) + '. Aperçu :' : 'Cette semaine'}</div>
      <div class="big">${esc(w.row.label)}</div>
      <div>${w.row.reps} répétitions à +${w.load} kg, prise ${esc(w.row.grip.toLowerCase())}</div>
      <p><progress max="${w.row.reps}" value="${Math.min(good, w.row.reps)}"></progress>
      <b>${good} / ${w.row.reps}</b> à la bonne charge${all > good ? ` <span class="mut">(+ ${all - good} plus légères)</span>` : ''}</p>
      <div class="mut">Repère de ce soir : ${marks[day]} · tonnage fait ${Math.round(tonnage)} kg sur ${w.row.reps * (bw + w.load)} kg</div>
    </div>
    ${pushCard()}
    <div class="card"><b>Vendredi</b><div>${esc(heavyText(w.row.friday))}</div></div>
    ${pain ? '<div class="card warn">Douleur au coude ou au biceps notée cette semaine : arrête la charge lourde et les tractions qui la réveillent. Fais-la voir si elle persiste.</div>' : ''}
    ${w.before ? '' : `<div class="card"><div class="mut">Validée : au moins 90 % des reps à la bonne charge, avec au moins 1 en réserve, et la séance lourde si elle est prévue.</div>
      <button data-week="${w.wk}" data-ok="${validated ? 0 : 1}" class="${validated ? 'ghost' : ''}">${validated ? 'Semaine validée · annuler' : 'Valider cette semaine'}</button></div>`}`;
}
$('week').addEventListener('click', ev => {
  const p = ev.target.closest('button[data-push]');
  if (p) {
    const id = newId();
    data.entries[id] = { id, type: 'pompes', date: today(), createdAt: Date.now(), updatedAt: Date.now(), sets: 1, reps: Number(p.dataset.push), count: Number(p.dataset.push), arm: null, elbow: 0, note: '' };
    persist(); render(); return sync();
  }
  const b = ev.target.closest('button[data-week]');
  if (!b) return;
  data.weeks[b.dataset.week] = { validated: b.dataset.ok === '1', updatedAt: Date.now() };
  persist(); render(); sync();
});

/* ---------- bibliothèque : exercices et séances types ---------- */
const CATS = { bras: 'Bras de fer', renfo: 'Renfo' };
const libKey = (cat, name) => cat + '|' + name;
// Fiche ou séance enregistrée par l'utilisateur (« reset » = revenue à l'original).
const saved = (part, cat, name) => { const v = data.lib[part][libKey(cat, name)]; return v && !v.reset && !v.deleted ? v : null; };
function names(part, builtin, cat) {
  const mine = Object.values(data.lib[part]).filter(v => v.cat === cat && !v.deleted && !v.reset && !builtin.includes(v.name)).map(v => v.name);
  return [...builtin, ...mine.sort((a, b) => a.localeCompare(b, 'fr'))];
}
const builtinNames = (part, cat) => part === 'templates' ? Object.keys(TEMPLATES[cat]) : EXERCISES[cat];
const exNames = cat => names('exercises', EXERCISES[cat], cat);
const tplNames = cat => names('templates', Object.keys(TEMPLATES[cat]), cat);
function exInfo(cat, name) {
  const [desc = '', tips = '', video = ''] = DESCRIPTIONS[name] || [];
  return saved('exercises', cat, name) || { desc, tips, video };
}
function tplLines(cat, name) {
  const own = saved('templates', cat, name);
  return own ? own.ex : (TEMPLATES[cat][name] || []).map(([n, sets, reps]) => ({ name: n, sets, reps, load: null }));
}
const isLink = u => /^https:\/\/\S+$/.test(u || '');
function infoHtml(cat, name) {
  const x = exInfo(cat, name);
  return (x.desc ? `<p><b>Le geste</b><br>${esc(x.desc)}</p>` : '') + (x.tips ? `<p><b>Conseils</b><br>${esc(x.tips)}</p>` : '')
    + (isLink(x.video) ? `<p><a href="${esc(x.video)}" target="_blank" rel="noopener noreferrer">Voir la vidéo ↗</a></p>` : '')
    || '<p class="mut">Pas encore de description. Tu peux l’ajouter dans l’onglet Exercices.</p>';
}
const dose = l => l.name + (l.sets != null ? ` ${l.sets}×${l.reps ?? '?'}` : '') + (l.load != null ? ` à ${l.load} kg` : '');

let libCat = 'bras', draft = null;
const libOpen = new Set();
function renderLib() {
  $('libcats').hidden = !!draft;
  $('libcats').innerHTML = Object.entries(CATS).map(([k, l]) => `<button type="button" data-cat="${k}" class="${k === libCat ? 'on' : ''}">${l}</button>`).join('');
  if (draft) return void ($('lib').innerHTML = draftForm());
  const fold = (kind, part, name, body) => {
    const k = `${kind}|${libCat}|${name}`, builtin = builtinNames(part, libCat).includes(name);
    const tag = !builtin ? 'perso' : saved(part, libCat, name) ? 'modifié' : '';
    return `<details data-k="${esc(k)}" ${libOpen.has(k) ? 'open' : ''}><summary><b>${esc(name)}</b>${tag ? ` <span class="mut">${tag}</span>` : ''}</summary>
      <div class="info">${body}<button type="button" class="ghost" data-edit="${kind}" data-name="${esc(name)}">Modifier</button></div></details>`;
  };
  $('lib').innerHTML = `<h2>Séances types</h2><div class="card">${tplNames(libCat).map(n => fold('tpl', 'templates', n, `<ul>${tplLines(libCat, n).map(l => `<li>${esc(dose(l))}</li>`).join('')}</ul>`)).join('')}</div>
    <button type="button" class="ghost wide" data-new="tpl">＋ Nouvelle séance type</button>
    <h2>Exercices</h2><div class="card">${exNames(libCat).map(n => fold('exo', 'exercises', n, infoHtml(libCat, n))).join('')}</div>
    <button type="button" class="ghost wide" data-new="exo">＋ Nouvel exercice</button>`;
}
function draftForm() {
  const d = draft, part = d.t === 'tpl' ? 'templates' : 'exercises';
  const builtin = d.key != null && builtinNames(part, d.cat).includes(d.key);
  const lock = builtin || (d.t === 'exo' && d.key != null);
  const opts = current => [...new Set([...exNames(d.cat), current].filter(Boolean))].map(n => `<option ${n === current ? 'selected' : ''}>${esc(n)}</option>`).join('');
  const body = d.t === 'exo'
    ? `<label>Le geste <textarea data-d="desc" rows="5">${esc(d.desc)}</textarea></label>
      <label>Conseils <textarea data-d="tips" rows="4">${esc(d.tips)}</textarea></label>
      <label>Lien vidéo ou schéma (facultatif) <input type="url" data-d="video" value="${esc(d.video)}" placeholder="https://…"></label>`
    : d.ex.map((l, i) => `<div class="ex"><label class="full">Exercice <select data-i="${i}" data-f="name">${opts(l.name)}</select></label>${numberFields(l, i)}</div>`).join('')
      + `<label>Ajouter un exercice <select data-addline><option value="">Choisir…</option>${exNames(d.cat).map(n => `<option>${esc(n)}</option>`).join('')}</select></label>
      <p class="hint">Kg est le lest par défaut. Une case vide reprend ta dernière valeur pour cet exercice.</p>`;
  return `<h2>${esc(d.key ?? (d.t === 'tpl' ? 'Nouvelle séance type' : 'Nouvel exercice'))} · ${CATS[d.cat]}</h2>
    <label>Nom <input data-d="name" maxlength="60" value="${esc(d.name)}" ${lock ? 'readonly' : ''}></label>${body}
    <p class="warn" id="draftmsg" role="status"></p>
    <button type="button" class="wide" data-act="save">Enregistrer</button>
    <button type="button" class="ghost wide" data-act="cancel">Annuler</button>
    ${builtin && saved(part, d.cat, d.key) ? '<button type="button" class="ghost wide" data-act="reset">Revenir à l’original</button>' : ''}
    ${d.key != null && !builtin ? '<button type="button" class="ghost wide" data-act="delete">Supprimer</button>' : ''}`;
}
function closeDraft(added) {
  const back = draft.back && draft.cat === type;
  draft = null;
  if (back) { if (added) { moves.push(newMove(added)); drawMoves(); } return show('add'); }
  renderLib(); scrollTo(0, 0);
}
function saveDraft() {
  const d = draft, part = d.t === 'tpl' ? 'templates' : 'exercises', name = d.name.trim(), now = Date.now();
  const fail = t => { $('draftmsg').textContent = t; };
  if (!name) return fail('Donne un nom.');
  if (names(part, builtinNames(part, d.cat), d.cat).some(n => n !== d.key && n.toLowerCase() === name.toLowerCase())) return fail('Ce nom existe déjà.');
  if (d.t === 'tpl' && !d.ex.length) return fail('Ajoute au moins un exercice.');
  if (d.t === 'exo' && d.video.trim() && !isLink(d.video.trim())) return fail('Le lien doit commencer par https://');
  if (d.key != null && d.key !== name) data.lib[part][libKey(d.cat, d.key)] = { cat: d.cat, name: d.key, deleted: true, updatedAt: now };
  data.lib[part][libKey(d.cat, name)] = d.t === 'tpl'
    ? { cat: d.cat, name, ex: d.ex.map(l => ({ name: l.name, sets: l.sets, reps: l.reps, load: l.load })), updatedAt: now }
    : { cat: d.cat, name, desc: d.desc.trim(), tips: d.tips.trim(), video: d.video.trim(), updatedAt: now };
  persist(); closeDraft(d.t === 'exo' ? name : null); sync();
}
$('libcats').onclick = ev => { const b = ev.target.closest('button[data-cat]'); if (b) { libCat = b.dataset.cat; renderLib(); } };
$('lib').addEventListener('toggle', ev => { const k = ev.target.dataset.k; if (k) ev.target.open ? libOpen.add(k) : libOpen.delete(k); }, true);
$('lib').addEventListener('input', ev => {
  const { d, f, i } = ev.target.dataset, v = ev.target.value;
  if (d) draft[d] = v;
  if (f) draft.ex[i][f] = f === 'name' ? v : v === '' ? null : Number(v);
});
$('lib').addEventListener('change', ev => {
  if (ev.target.dataset.addline === undefined || !ev.target.value) return;
  draft.ex.push({ name: ev.target.value, sets: null, reps: null, load: null }); renderLib();
});
$('lib').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  const { edit, name, act, rm } = b.dataset;
  if (edit || b.dataset.new) {
    const t = edit || b.dataset.new, key = edit ? name : null;
    draft = t === 'tpl' ? { t, cat: libCat, key, name: key || '', ex: key ? tplLines(libCat, key).map(l => ({ ...l })) : [] }
      : { t, cat: libCat, key, name: key || '', video: '', desc: '', tips: '', ...(key ? exInfo(libCat, key) : {}) };
    draft.name = key || '';
    renderLib(); scrollTo(0, 0);
  } else if (rm !== undefined) { draft.ex.splice(Number(rm), 1); renderLib(); }
  else if (act === 'save') saveDraft();
  else if (act === 'cancel') closeDraft(null);
  else if (act === 'delete' || act === 'reset') {
    if (act === 'delete' && b.textContent === 'Supprimer') { b.textContent = 'Sûr ? Appuie encore'; return; }
    const part = draft.t === 'tpl' ? 'templates' : 'exercises';
    data.lib[part][libKey(draft.cat, draft.key)] = { cat: draft.cat, name: draft.key, [act === 'delete' ? 'deleted' : 'reset']: true, updatedAt: Date.now() };
    persist(); closeDraft(null); sync();
  }
});

/* ---------- saisie ---------- */
let type = 'tractions', editing = null;
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function setType(t) {
  type = t;
  for (const b of $('types').children) b.classList.toggle('on', b.dataset.type === t);
  $('pull').hidden = t !== 'tractions';
  $('push').hidden = t !== 'pompes';
  $('wristbox').hidden = !hasWrist(t);
  $('fingersbox').hidden = !hasFingers(t);
  $('psets').required = $('preps').required = t === 'pompes';
  $('sport').hidden = t === 'tractions' || t === 'reveil' || t === 'pompes';
  $('moves').hidden = t !== 'bras' && t !== 'renfo';
  $('tags').hidden = $('maxlabel').hidden = t !== 'bras';
  $('climb').hidden = t !== 'bloc';
  if (!$('moves').hidden) buildMoves(t);
  showPlan();
  document.querySelector('.effort').hidden = t === 'course';
  document.querySelector('.dist').hidden = t !== 'course';
  $('armlabel').textContent = t === 'reveil' ? 'Avant-bras au réveil' : 'Avant-bras à la fin';
  syncKind();
}
/* ---------- exercices ---------- */
let moves = [];
const lastMove = name => { for (const e of live()) { const m = (e.ex || []).find(x => x.name === name); if (m) return m; } return null; };
// La séance type prime ; une case vide reprend la dernière valeur saisie pour cet exercice.
const newMove = (name, sets = null, reps = null, load = null) => {
  const last = lastMove(name) || {};
  return { name, sets: sets ?? last.sets ?? null, reps: reps ?? last.reps ?? null, load: load ?? last.load ?? null };
};
const openInfo = new Set();
function fillPickers(t) {
  $('addex').innerHTML = '<option value="">Choisir…</option>' + exNames(t).map(n => `<option>${esc(n)}</option>`).join('') + '<option value="__new">＋ Créer un exercice…</option>';
  $('templates').innerHTML = tplNames(t).map(n => `<button type="button" data-tpl="${esc(n)}">${esc(n)}</button>`).join('');
}
function buildMoves(t) {
  if (moves.kind !== t) { moves = []; moves.kind = t; }
  fillPickers(t);
  drawMoves();
}
const numberFields = (m, i) => [['sets', 'Séries'], ['reps', 'Reps'], ['load', 'Kg']].map(([f, l]) => `<label>${l} <input type="number" min="0" step="any" inputmode="decimal" data-i="${i}" data-f="${f}" value="${esc(m[f])}"></label>`).join('')
  + `<button type="button" class="ghost" data-rm="${i}" aria-label="Retirer">✕</button>`;
function drawMoves() {
  $('exlist').innerHTML = moves.map((m, i) => `<div class="ex">
    <details data-info="${esc(m.name)}" ${openInfo.has(m.name) ? 'open' : ''}><summary><b>${esc(m.name)}</b><span class="how">Comment faire</span></summary><div class="info">${infoHtml(moves.kind, m.name)}</div></details>
    ${numberFields(m, i)}</div>`).join('');
}
$('exlist').addEventListener('toggle', ev => { const n = ev.target.dataset.info; if (n) ev.target.open ? openInfo.add(n) : openInfo.delete(n); }, true);
$('addex').onchange = () => {
  const name = $('addex').value;
  $('addex').value = '';
  if (name === '__new') { libCat = type; draft = { t: 'exo', cat: type, key: null, name: '', desc: '', tips: '', video: '', back: true }; return show('lib'); }
  if (name) moves.push(newMove(name));
  drawMoves();
};
$('templates').onclick = ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  for (const l of tplLines(type, b.dataset.tpl)) if (!moves.some(m => m.name === l.name)) moves.push(newMove(l.name, l.sets, l.reps, l.load));
  drawMoves();
};
$('exlist').oninput = ev => { const d = ev.target.dataset; if (d.f) moves[d.i][d.f] = ev.target.value === '' ? null : Number(ev.target.value); };
$('exlist').onclick = ev => { const b = ev.target.closest('button[data-rm]'); if (b) { moves.splice(Number(b.dataset.rm), 1); drawMoves(); } };

function syncKind() {
  const test = $('kind').value === 'test';
  document.querySelectorAll('.notest').forEach(el => el.hidden = test);
  $('sets').required = $('reps').required = type === 'tractions' && !test;
  $('load').required = type === 'tractions';
}
/* ---------- curseurs de douleur ---------- */
// Tant que l'avant-bras n'a pas été touché, il reste « non noté » (différent de 0).
function showScale(id) {
  const el = $(id), unset = el.dataset.unset === '1';
  el.classList.toggle('unset', unset);
  $(id + '-out').textContent = unset ? 'à placer' : score(Number(el.value));
}
function setScale(id, v) {
  $(id).value = v == null ? 0 : level(v);
  $(id).dataset.unset = id === 'arm' && v == null ? '1' : '';
  showScale(id);
}
const resetScales = () => { setScale('arm', null); setScale('elbow', 0); setScale('wrist', 0); setScale('fingers', 0); };
for (const id of ['arm', 'elbow', 'wrist', 'fingers']) for (const ev of ['input', 'click']) $(id).addEventListener(ev, () => { $(id).dataset.unset = ''; $('msg').textContent = ''; showScale(id); });
function showPlan() {
  if (type === 'pompes' && $('date').value) {
    const t = pushTarget($('date').value), done = pushDays().get($('date').value) || 0;
    return $('plan').textContent = t ? `Objectif du jour : ${t} pompes · déjà fait : ${done} · reste : ${Math.max(0, t - done)}` : 'Hors du défi 2027.';
  }
  if (type !== 'tractions' || !$('date').value) return $('plan').textContent = '';
  const w = weekInfo($('date').value);
  $('plan').textContent = `${w.before ? 'Avant le début · aperçu ' : ''}${w.row.label}${w.future ? ' (si tout est validé d’ici là)' : ''} : ${w.row.reps} reps à +${w.load} kg, ${w.row.grip.toLowerCase()} · vendredi : ${w.row.friday.toLowerCase()}`;
}
function prefill() {
  showPlan();
  if (editing || !$('date').value) return;
  if (type === 'pompes') {
    // Une série, de la taille de la dernière saisie, sans dépasser ce qui reste.
    const left = Math.max(0, pushTarget($('date').value) - (pushDays().get($('date').value) || 0));
    const last = live().find(e => e.type === 'pompes' && e.reps);
    $('psets').value = left ? 1 : '';
    $('preps').value = left ? Math.min(last ? last.reps : left, left) : '';
    return;
  }
  if (type !== 'tractions') return;
  const w = weekInfo($('date').value), k = $('kind').value;
  if (k === 'volume') { $('grip').value = w.row.grip; $('load').value = w.load; }
  else {
    const g = w.row.friday.replace('Test max ', '').replace(' + neutre', '');
    const grip = g === 'Aucune' ? w.row.grip : g[0].toUpperCase() + g.slice(1);
    $('grip').value = grip;
    const t = lastTest(grip);
    $('load').value = k === 'lourd' && t ? Math.max(0, t.load - 10) : '';
  }
}
function reset() {
  editing = null;
  $('form').reset();
  resetScales();
  moves = [];
  $('date').value = today();
  $('cancel').hidden = true;
  setType(type); prefill();
}
for (const [k, label] of Object.entries(TYPES)) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.type = k; b.textContent = label;
  b.onclick = () => { setType(k); prefill(); };
  $('types').append(b);
}
$('kind').onchange = () => { syncKind(); prefill(); };
$('date').onchange = $('date').oninput = prefill;
$('cancel').onclick = reset;
$('form').onsubmit = ev => {
  ev.preventDefault();
  const armSet = $('arm').dataset.unset !== '1';
  if (type === 'reveil' && !armSet) return void ($('msg').textContent = 'Place le curseur de l’avant-bras.');
  const id = editing || newId();
  const e = { id, type, date: $('date').value, createdAt: editing ? data.entries[id].createdAt : Date.now(), updatedAt: Date.now(),
    arm: armSet ? num('arm') : null, elbow: num('elbow'), note: $('note').value.trim() };
  if (hasWrist(type)) e.wrist = num('wrist');
  if (hasFingers(type)) e.fingers = num('fingers');
  if (type === 'tractions') {
    const test = $('kind').value === 'test';
    Object.assign(e, { kind: $('kind').value, grip: $('grip').value, load: num('load'), sets: test ? 1 : num('sets'), reps: test ? 1 : num('reps') });
  } else if (type === 'pompes') {
    Object.assign(e, { sets: num('psets'), reps: num('preps'), count: num('psets') * num('preps') });
  } else if (type !== 'reveil') {
    Object.assign(e, { duration: num('duration') });
    if (type === 'course') e.distance = num('distance'); else e.effort = num('effort');
    if (type === 'bloc') Object.assign(e, { before5: num('before5'), back2: num('back2') });
    if (type === 'bras' || type === 'renfo') e.ex = moves.map(m => ({ name: m.name, sets: m.sets, reps: m.reps, load: m.load }));
    if (type === 'bras') Object.assign(e, { tags: [...$('tags').querySelectorAll(':checked')].map(c => c.value), maxEfforts: num('maxEfforts') });
  }
  data.entries[id] = e; persist(); reset(); render(); sync();
  $('msg').textContent = 'Séance enregistrée.';
  setTimeout(() => $('msg').textContent = '', 2500);
};

/* ---------- suivi ---------- */
function describe(e) {
  const p = [];
  if (e.type === 'tractions') p.push(e.kind === 'test' ? `test max ${e.grip.toLowerCase()} +${e.load} kg` : `${e.kind} ${e.grip.toLowerCase()} ${e.sets}×${e.reps} à +${e.load} kg`);
  if (e.type === 'pompes') p.push(e.sets ? `${e.sets}×${e.reps} pompes` : e.count + ' pompes');
  if (e.duration != null) p.push(e.duration + ' min');
  if (e.distance != null) p.push(e.distance + ' km');
  if (e.effort != null) p.push('intensité ' + e.effort + '/10');
  if (e.tags && e.tags.length) p.push(e.tags.join(', ').toLowerCase());
  if (e.maxEfforts != null) p.push(e.maxEfforts + ' efforts max');
  if (e.before5 != null) p.push(e.before5 + ' blocs avant 5/10');
  if (e.back2 != null) p.push('retour à 2/10 en ' + e.back2 + ' min');
  for (const m of e.ex || []) p.push(m.name + (m.sets != null ? ` ${m.sets}×${m.reps ?? '?'}` : '') + (m.load != null ? ` à ${m.load} kg` : ''));
  if (e.arm != null) p.push('avant-bras ' + score(e.arm));
  if (painText(e.elbow)) p.push('coude : ' + painText(e.elbow));
  if (painText(e.wrist)) p.push('poignet : ' + painText(e.wrist));
  if (painText(e.fingers)) p.push('doigts : ' + painText(e.fingers));
  return p.join(' · ');
}
function renderLog() {
  const pts = live().filter(e => e.type === 'reveil' && e.arm != null).slice(0, 56).reverse();
  if (!pts.length) $('chart').innerHTML = '<p class="mut">Ajoute une entrée « Réveil » pour voir la courbe.</p>';
  else {
    const x = i => 28 + (pts.length === 1 ? 145 : i * 290 / (pts.length - 1)), y = v => 110 - v * 10;
    $('chart').innerHTML = `<svg viewBox="0 0 330 130" role="img" aria-label="Note d’avant-bras au réveil">
      ${[0, 3, 5, 10].map(v => `<line x1="24" x2="322" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" ${v === 3 ? 'stroke-dasharray="4 3"' : ''}/><text x="4" y="${y(v) + 4}">${v}</text>`).join('')}
      <polyline fill="none" stroke="var(--acc)" stroke-width="2" points="${pts.map((p, i) => x(i) + ',' + y(p.arm)).join(' ')}"/>
      ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.arm)}" r="3" fill="var(--acc)"/>`).join('')}
      <text x="28" y="126">${esc(fr(pts[0].date))}</text><text x="322" y="126" text-anchor="end">${esc(fr(pts[pts.length - 1].date))}</text></svg>`;
  }
  const done = live().filter(e => e.type === 'tractions' && e.kind === 'test').reverse();
  $('tests').innerHTML = (done.length ? `<table><tr><th>Date</th><th>Prise</th><th>Max</th></tr>${done.map(e => `<tr><td>${esc(fr(e.date))}</td><td>${esc(e.grip)}</td><td>+${esc(e.load)}</td></tr>`).join('')}</table>` : '<p class="mut">Aucun test pour l’instant.</p>')
    + `<p class="mut">Attendu pour viser +50 (départ supposé +28) :</p><table><tr><th>Période 2027</th><th>Pronation</th><th>Neutre</th><th>Large</th></tr>${EXPECTED.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
  drawHistory();
}
const open = new Set();
const item = e => `<div class="item"><div><b>${esc(TYPES[e.type])}</b><br>${esc(describe(e))}${e.note ? `<br><span class="mut">${esc(e.note)}</span>` : ''}</div>
  <button class="ghost" data-edit="${esc(e.id)}">Modifier</button><button class="ghost" data-del="${esc(e.id)}" aria-label="Supprimer">✕</button></div>`;
function drawHistory() {
  const days = new Map();
  for (const e of live()) { if (!days.has(e.date)) days.set(e.date, []); days.get(e.date).push(e); }
  $('history').innerHTML = [...days].slice(0, 90).map(([date, list]) => {
    // Les séries de volume de même prise et même lest sont réunies sur une ligne.
    const groups = new Map();
    for (const e of [...list].reverse()) {
      const k = e.type === 'pompes' ? `${date}|pompes` : e.type === 'tractions' && e.kind === 'volume' ? `${date}|${e.grip}|${e.load}` : e.id;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(e);
    }
    const total = list.filter(e => e.type === 'tractions' && e.kind === 'volume').reduce((n, e) => n + e.sets * e.reps, 0);
    const push = list.reduce((n, e) => n + pushIn(e), 0), goal = pushTarget(date);
    return `<div class="card day"><h3>${esc(fr(date))}${total ? ` · ${total} reps de volume` : ''}${push ? ` · ${push}${goal ? '/' + goal : ''} pompes` : ''}</h3>${[...groups].map(([k, g]) => {
      if (g.length === 1) return item(g[0]);
      if (g[0].type === 'pompes') return `<details data-k="${esc(k)}" ${open.has(k) ? 'open' : ''}><summary><b>Pompes</b> : ${g.reduce((n, e) => n + e.count, 0)} en ${g.reduce((n, e) => n + (e.sets || 1), 0)} séries${flagged(g, 'elbow') ? ' · <span class="warn">coude signalé</span>' : ''}${flagged(g, 'wrist') ? ' · <span class="warn">poignet signalé</span>' : ''}</summary>${g.map(item).join('')}</details>`;
      const reps = g.reduce((n, e) => n + e.sets * e.reps, 0), sets = g.reduce((n, e) => n + e.sets, 0);
      const arms = g.filter(e => e.arm != null).map(e => e.arm), pain = flagged(g, 'elbow');
      return `<details data-k="${esc(k)}" ${open.has(k) ? 'open' : ''}><summary><b>Tractions</b> volume ${esc(g[0].grip.toLowerCase())} +${esc(g[0].load)} kg : ${reps} reps en ${sets} séries${arms.length ? ` · avant-bras max ${score(Math.max(...arms))}` : ''}${pain ? ' · <span class="warn">coude signalé</span>' : ''}</summary>${g.map(item).join('')}</details>`;
    }).join('')}</div>`;
  }).join('') || '<p class="mut">Rien pour l’instant.</p>';
}
$('history').addEventListener('toggle', ev => { const k = ev.target.dataset.k; if (k) ev.target.open ? open.add(k) : open.delete(k); }, true);
$('history').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.dataset.del) {
    if (b.textContent === '✕') { b.textContent = 'Sûr ?'; return; }
    data.entries[b.dataset.del] = { ...data.entries[b.dataset.del], deleted: true, note: '', updatedAt: Date.now() };
    persist(); render(); sync();
  } else {
    const e = data.entries[b.dataset.edit];
    reset(); editing = e.id; setType(e.type);
    for (const f of ['date', 'kind', 'grip', 'load', 'sets', 'reps', 'duration', 'effort', 'distance', 'note', 'maxEfforts', 'before5', 'back2']) if (e[f] != null) $(f).value = e[f];
    for (const id of ['arm', 'elbow', 'wrist', 'fingers']) setScale(id, e[id] ?? (id === 'arm' ? null : 0));
    if (e.type === 'pompes') { $('psets').value = e.sets || 1; $('preps').value = e.reps || e.count; }
    moves = (e.ex || []).map(m => ({ ...m })); moves.kind = e.type; drawMoves();
    for (const c of $('tags').querySelectorAll('input')) c.checked = (e.tags || []).includes(c.value);
    syncKind(); showPlan(); $('cancel').hidden = false; show('add');
  }
});

/* ---------- réglages ---------- */
function fillSettings() {
  if (document.activeElement && $('tab-set').contains(document.activeElement)) return;
  const c = cfg() || {};
  $('owner').value = c.owner || ''; $('repo').value = c.repo || 'suivi-data'; $('token').value = c.token || '';
  $('start').value = data.settings.start; $('bw').value = data.settings.bw; $('offset').value = data.settings.offset;
}
$('connect').onclick = () => {
  localStorage.setItem(CFG, JSON.stringify({ owner: $('owner').value.trim(), repo: $('repo').value.trim(), token: $('token').value.trim() }));
  document.activeElement.blur(); sync();
};
for (const id of ['start', 'bw', 'offset']) $(id).onchange = () => {
  if ($(id).value === '') return;
  data.settings = { ...data.settings, [id]: id === 'start' ? $(id).value : Number($(id).value), updatedAt: Date.now() };
  persist(); render(); prefill(); sync();
};
$('export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  a.download = `suivi-${today()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('import').onchange = async ev => {
  try {
    const j = JSON.parse(await ev.target.files[0].text());
    if (!j.entries) throw new Error();
    data = merge(data, j); persist(); render(); fillSettings(); status('fichier importé'); sync();
  } catch (e) { status('fichier illisible'); }
  ev.target.value = '';
};

/* ---------- navigation ---------- */
function show(tab) {
  for (const s of ['add', 'week', 'log', 'lib', 'set']) $('tab-' + s).hidden = s !== tab;
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  render();
  if (tab === 'lib') renderLib();
  scrollTo(0, 0);
}
function render() {
  renderWeek(); renderLog();
  if (!draft) renderLib(); // ne pas écraser une saisie en cours
  if (!$('moves').hidden) fillPickers(type);
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => show(b.dataset.tab));
addEventListener('online', sync);
addEventListener('offline', () => status('hors ligne'));
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); sync(); } });
reset(); render(); fillSettings(); sync();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
