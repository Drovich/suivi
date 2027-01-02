'use strict';
const $ = id => document.getElementById(id);
const KEY = 'suivi:data', CFG = 'suivi:github', FILE = 'seances.json';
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

const empty = () => ({ version: 1, entries: {}, weeks: {}, lib: { exercises: {}, templates: {}, types: {}, zones: {}, goals: {}, plan: {}, rows: {}, metrics: {}, values: {}, axes: {}, epreuves: {}, perfs: {} }, settings: { updatedAt: 0, start: '2027-01-04', bw: 80, offset: 0 } });
// Fusion : pour chaque élément, la modification la plus récente gagne.
function merge(a, b) {
  const out = empty();
  for (const part of ['entries', 'weeks']) {
    for (const src of [a, b]) for (const [k, v] of Object.entries((src && src[part]) || {})) {
      if (!out[part][k] || v.updatedAt > out[part][k].updatedAt) out[part][k] = v;
    }
  }
  for (const src of [a, b]) for (const [part, items] of Object.entries((src && src.lib) || {})) {
    out.lib[part] = out.lib[part] || {};
    for (const [k, v] of Object.entries(items)) if (!out.lib[part][k] || v.updatedAt > out.lib[part][k].updatedAt) out.lib[part][k] = v;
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
      const got = await fetch(url + '?t=' + Date.now(), { headers: { ...headers, Accept: 'application/vnd.github.object+json' } });
      let remote = null, sha;
      if (got.ok) {
        const j = await got.json(); sha = j.sha;
        let text = j.content ? fromB64(j.content) : '';
        // Au-delà de 1 Mo, le contenu n'est pas joint : on le demande à part.
        if (!text) {
          const raw = await fetch(url + '?raw=' + Date.now(), { headers: { ...headers, Accept: 'application/vnd.github.raw+json' } });
          if (!raw.ok) throw new Error('erreur ' + raw.status);
          text = await raw.text();
        }
        remote = JSON.parse(text);
      }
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

/* ---------- activités et douleurs suivies, modifiables dans l'onglet Programme ---------- */
const ZONES0 = { arm: ['Avant-bras', 'avant-bras'], elbow: ['Coude / biceps', 'coude'], wrist: ['Poignet', 'poignet'], fingers: ['Doigts', 'doigts'], shoulder: ['Épaule', 'épaule'], hip: ['Hanche / adducteurs', 'hanche'], knee: ['Genou', 'genou'] };
const FIELDS = { duration: 'Durée', effort: 'Intensité', distance: 'Distance', reps: 'Séries × répétitions', exercises: 'Exercices et séances types' };
// « fixed » : formulaire propre à l'activité, on ne change pas ses champs.
const TYPE_DEFS = {
  tractions: { name: 'Tractions', fixed: true, fields: [], zones: ['arm', 'elbow', 'fingers'] },
  pompes: { name: 'Pompes', fixed: true, fields: [], zones: ['arm', 'elbow', 'wrist'] },
  reveil: { name: 'Réveil', fixed: true, fields: [], zones: ['arm', 'elbow', 'wrist'] },
  bras: { name: 'Bras de fer', fields: ['duration', 'effort', 'exercises'], zones: ['arm', 'elbow'] },
  bloc: { name: 'Bloc', fields: ['duration', 'effort'], zones: ['arm', 'elbow', 'fingers'] },
  renfo: { name: 'Renfo', fields: ['duration', 'effort', 'exercises'], zones: ['arm', 'elbow', 'fingers'] },
  muscu: { name: 'Musculation', fields: ['duration', 'effort', 'exercises'], zones: ['elbow', 'shoulder', 'knee'] },
  etirements: { name: 'Étirements', fields: ['duration', 'exercises'], zones: ['shoulder', 'hip'] },
  course: { name: 'Course', fields: ['duration', 'distance'], zones: ['arm', 'elbow'] },
  autre: { name: 'Autre', fields: ['duration', 'effort'], zones: ['arm', 'elbow'] },
};
const custom = (part, id) => { const v = data.lib[part][id]; return v && !v.reset ? v : null; };
const gone = (part, id) => !!(data.lib[part][id] && data.lib[part][id].deleted);
function typeDef(id) {
  const d = { name: id, fields: [], zones: [], ...TYPE_DEFS[id], ...custom('types', id) };
  return { ...d, zones: d.zones.filter(z => !gone('zones', z)) };
}
const allIds = (part, builtin) => [...Object.keys(builtin), ...Object.values(data.lib[part])
  .filter(v => !v.deleted && !v.reset && !builtin[v.id]).sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(v => v.id)];
const typeIds = () => allIds('types', TYPE_DEFS);
const zoneIds = () => allIds('zones', ZONES0);
const zoneKeys = () => [...new Set([...Object.keys(ZONES0), ...Object.keys(data.lib.zones)])]; // y compris supprimées, pour l'historique
const shown = id => !typeDef(id).hidden && !gone('types', id);
const typeName = id => typeDef(id).name;
const zoneName = id => custom('zones', id)?.name ?? ZONES0[id]?.[0] ?? id;
const zoneShort = id => custom('zones', id)?.name.toLowerCase() ?? ZONES0[id]?.[1] ?? id;

/* ---------- programme tractions ---------- */
function weekInfo(date) {
  const wk = monday(date), start = monday(data.settings.start);
  const cur = monday(today()), base = wk < cur ? wk : cur;
  const done = Object.entries(data.weeks).filter(([k, v]) => v.validated && k >= start && k < base).length;
  // Date future : on suppose que les semaines d'ici là sont toutes validées.
  const ahead = wk > cur ? Math.max(0, Math.round((parse(wk) - parse(cur > start ? cur : start)) / 6048e5)) : 0;
  const i = Math.min(done + ahead, PROGRAM.length - 1), row = progRow(i);
  const load = Math.max(0, row.load - (row.light ? 0 : data.settings.offset || 0));
  return { wk, start, i, row, load, before: wk < start, future: wk > cur };
}
const progRow = i => ({ ...PROGRAM[i], ...custom('rows', String(i)) });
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
const VERS_PROG = '<button type="button" class="ghost wide" data-versprog>Modifier mon programme</button>';
function renderWeek() {
  const w = weekInfo(today()), bw = poidsLe();
  const end = parse(w.wk); end.setDate(end.getDate() + 6);
  const inWeek = live().filter(e => e.date >= w.wk && e.date <= iso(end));
  const vol = inWeek.filter(e => e.type === 'tractions' && e.kind === 'volume');
  const good = vol.filter(e => e.load >= w.load).reduce((s, e) => s + volume(e), 0);
  const all = vol.reduce((s, e) => s + volume(e), 0);
  const tonnage = vol.reduce((s, e) => s + volume(e) * (bw + e.load), 0);
  const marks = ['15 à 25 %', '35 à 50 %', '35 à 50 %', '70 à 80 %', '100 %', '100 %', '100 %'];
  const day = (new Date().getDay() + 6) % 7;
  const validated = !!(data.weeks[w.wk] && data.weeks[w.wk].validated);
  const prevDate = parse(w.wk); prevDate.setDate(prevDate.getDate() - 7);
  const prev = iso(prevDate);
  const askPrev = prev >= w.start && !data.weeks[prev];
  if (!shown('tractions')) {
    const count = new Map();
    for (const e of inWeek) count.set(e.type, (count.get(e.type) || 0) + 1);
    $('week').innerHTML = `${alertCards()}${planCards()}<div class="card"><div class="mut">Cette semaine</div>${[...count].map(([t, n]) => `<div><b>${esc(typeName(t))}</b> : ${n} fois</div>`).join('') || '<div>Aucune séance pour l’instant.</div>'}</div>
      ${goalCards()}${VERS_PROG}`;
    return;
  }
  $('week').innerHTML = `
    ${alertCards()}${planCards()}
    ${askPrev ? `<div class="card">La semaine du ${esc(fr(prev))} était-elle réussie ?<div class="row"><button data-week="${prev}" data-ok="1">Validée</button><button class="ghost" data-week="${prev}" data-ok="0">À répéter</button></div></div>` : ''}
    <div class="card">
      <div class="mut">${w.before ? 'Le programme commence le ' + esc(fr(w.start)) + '. Aperçu :' : 'Cette semaine'}</div>
      <div class="big">${esc(w.row.label)}</div>
      <div>${w.row.reps} répétitions à +${w.load} kg, prise ${esc(w.row.grip.toLowerCase())}</div>
      <p><progress max="${w.row.reps}" value="${Math.min(good, w.row.reps)}"></progress>
      <b>${good} / ${w.row.reps}</b> à la bonne charge${all > good ? ` <span class="mut">(+ ${all - good} plus légères)</span>` : ''}</p>
      <div class="mut">Repère de ce soir : ${marks[day]} · tonnage fait ${Math.round(tonnage)} kg sur ${w.row.reps * (bw + w.load)} kg</div>
    </div>
    ${goalCards()}
    <div class="card"><b>Vendredi</b><div>${esc(heavyText(w.row.friday))}</div></div>
    ${w.before ? '' : `<div class="card"><div class="mut">Validée : au moins 90 % des reps à la bonne charge, avec au moins 1 en réserve, et la séance lourde si elle est prévue.</div>
      <button data-week="${w.wk}" data-ok="${validated ? 0 : 1}" class="${validated ? 'ghost' : ''}">${validated ? 'Semaine validée · annuler' : 'Valider cette semaine'}</button></div>`}${VERS_PROG}`;
}
$('week').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-week]');
  if (!b) return;
  data.weeks[b.dataset.week] = { validated: b.dataset.ok === '1', updatedAt: Date.now() };
  persist(); render(); sync();
});

/* ---------- bibliothèque : exercices et séances types ---------- */
const libKey = (cat, name) => cat + '|' + name;
// Fiche ou séance enregistrée par l'utilisateur (« reset » = revenue à l'original).
const saved = (part, cat, name) => { const v = data.lib[part][libKey(cat, name)]; return v && !v.reset && !v.deleted ? part === 'exercises' ? complete(v) : v : null; };
// Exercices créés par l'utilisateur puis entrés dans la liste de base : ses textes restent, les cases qu'il avait laissées vides sont remplies.
const ADOPTES = { 'Éléphant walk': Date.UTC(2027, 0, 2, 10, 30) };
const complete = v => v.updatedAt < ADOPTES[v.name] ? { ...v, video: v.video || DESCRIPTIONS[v.name][2], muscles: Object.keys(v.muscles || {}).length ? v.muscles : undefined } : v;
function names(part, builtin, cat) {
  const mine = Object.values(data.lib[part]).filter(v => v.cat === cat && !v.deleted && !v.reset && !builtin.includes(v.name)).map(v => v.name);
  return [...builtin, ...mine.sort((a, b) => a.localeCompare(b, 'fr'))];
}
const builtinNames = (part, cat) => part === 'templates' ? Object.keys(TEMPLATES[cat] || {}) : EXERCISES[cat] || [];
const exNames = cat => names('exercises', builtinNames('exercises', cat), cat);
const tplNames = cat => names('templates', builtinNames('templates', cat), cat);
const exCats = () => typeIds().filter(t => shown(t) && typeDef(t).fields.includes('exercises'));
function exInfo(cat, name) {
  const [desc = '', tips = '', video = ''] = DESCRIPTIONS[name] || [];
  return saved('exercises', cat, name) || { desc, tips, video };
}
function tplLines(cat, name) {
  const own = saved('templates', cat, name);
  return own ? own.ex : ((TEMPLATES[cat] || {})[name] || []).map(([n, sets, reps]) => ({ name: n, sets, reps, load: null }));
}
const isLink = u => /^https:\/\/\S+$/.test(u || '');
function infoHtml(cat, name) {
  const x = exInfo(cat, name);
  return ((x.desc ? `<p><b>Le geste</b><br>${esc(x.desc)}</p>` : '') + (x.tips ? `<p><b>Conseils</b><br>${esc(x.tips)}</p>` : '')
    + (isLink(x.video) ? `<p><a href="${esc(x.video)}" target="_blank" rel="noopener noreferrer">Voir la vidéo${LONGUES.includes(x.video) ? ' (longue)' : ''} ↗</a></p>` : '')
    || '<p class="mut">Pas encore de description. Tu peux l’ajouter dans l’onglet Exercices.</p>') + maxText(cat, name) + musclesText(cat, name) + schemaHtml(name);
}
// Les cases d'un exercice : séries, répétitions ou secondes, lest.
const exCols = (cat, name) => saved('exercises', cat, name)?.cols || COLS0[name]
  || { sets: true, count: cat === 'etirements' && !MOUVEMENTS.includes(name) ? 's' : 'reps', load: cat !== 'etirements' };
function dose(l, cat) {
  const n = l.reps == null ? '' : l.reps + (exCols(cat, l.name).count === 's' ? ' s' : '');
  return l.name + (l.sets != null ? ` ${l.sets}×${n || '?'}` : n ? ' ' + n : '') + (l.load != null ? ` à ${l.load} kg` : '');
}

let libCat = 'bras', draft = null;
const libOpen = new Set();
function renderLib() {
  const cats = exCats();
  if (!draft && !cats.includes(libCat)) libCat = cats[0];
  $('libcats').hidden = !!draft;
  $('libcats').innerHTML = cats.map(k => `<button type="button" data-cat="${esc(k)}" class="${k === libCat ? 'on' : ''}">${esc(typeName(k))}</button>`).join('') + '<button type="button" class="add" data-newtype>＋ Activité</button>';
  if (draft) return void ($('lib').innerHTML = draftForm());
  if (!libCat) return void ($('lib').innerHTML = '<p class="mut">Aucune activité n’a de liste d’exercices. Appuie sur « ＋ Activité » pour en créer une.</p>');
  const fold = (kind, part, name, body) => {
    const k = `${kind}|${libCat}|${name}`, builtin = builtinNames(part, libCat).includes(name);
    const tag = !builtin ? 'perso' : saved(part, libCat, name) ? 'modifié' : '';
    return `<details data-k="${esc(k)}" ${libOpen.has(k) ? 'open' : ''}><summary><b>${esc(name)}</b>${tag ? ` <span class="mut">${tag}</span>` : ''}</summary>
      <div class="info">${body}${kind === 'exo' ? `<div class="row"><button type="button" class="ghost" data-faire="${esc(name)}">▶ Faire maintenant</button><button type="button" class="ghost" data-tplavec="${esc(name)}">＋ Séance type</button></div>` : `<button type="button" class="ghost" data-fairetpl="${esc(name)}">▶ Faire maintenant</button>`}<button type="button" class="ghost" data-edit="${kind}" data-name="${esc(name)}">Modifier</button></div></details>`;
  };
  $('lib').innerHTML = `<button type="button" class="ghost small" data-edittype>Modifier l’activité ${esc(typeName(libCat))}</button>
    <h2>Séances types</h2><div class="card">${tplNames(libCat).map(n => fold('tpl', 'templates', n, `<ul>${tplLines(libCat, n).map(l => `<li>${esc(dose(l, libCat))}</li>`).join('')}</ul>`)).join('')}</div>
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
    ? `<div class="checks"><label><input type="checkbox" data-col="sets" ${d.cols.sets ? 'checked' : ''}> Noter des séries</label>
        <label><input type="checkbox" data-col="load" ${d.cols.load ? 'checked' : ''}> Noter un lest (kg)</label>
        <label><input type="checkbox" data-col="run" ${d.cols.run !== false ? 'checked' : ''}> Boutons « Série faite » et repos</label></div>
      <label>Et aussi <select data-col="count">${[['reps', 'Des répétitions'], ['s', 'Des secondes'], ['', 'Rien']].map(([v, l]) => `<option value="${v}" ${d.cols.count === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Secondes par répétition <input type="number" min="0" step="any" inputmode="decimal" data-d="tempo" value="${esc(d.tempo)}"></label>
      <label>Repos entre séries, en secondes (facultatif) <input type="number" min="0" inputmode="numeric" data-d="rest" value="${esc(d.rest)}"></label>
      ${d.cols.load ? `<label>Max mesuré, en kg${CORPS[d.name] ? ' ajoutés à ton poids' : ''} (facultatif) <input type="number" step="any" inputmode="decimal" data-d="max" value="${esc(d.max)}"></label><p class="hint">Le plus lourd que tu fais une fois proprement. Tes séances afficheront alors le % de ce max.</p>` : ''}
      <p><b>${d.cat === 'etirements' ? 'Muscles étirés' : 'Muscles travaillés'}</b><br><span class="hint">Un appui : principal. Deux : secondaire (compte à moitié).</span></p>${muscleChips(d.muscles)}${d.cat === 'etirements' ? `<details class="travail" ${Object.keys(d.travail).length ? 'open' : ''}><summary><b>Muscles qui travaillent aussi</b></summary><p class="hint">Pour un étirement actif, comme les fentes. Compté dans « Sous tension ».</p>${muscleChips(d.travail, 'travail')}</details>` : ''}${zonesFicheHtml(d)}
      <label>Le geste <textarea data-d="desc" rows="5">${esc(d.desc)}</textarea></label>
      <label>Conseils <textarea data-d="tips" rows="4">${esc(d.tips)}</textarea></label>
      <label>Lien vidéo ou schéma (facultatif) <input type="url" data-d="video" value="${esc(d.video)}" placeholder="https://…"></label>`
    : d.ex.map((l, i) => `<div class="ex"><label class="full">Exercice <select data-i="${i}" data-f="name">${opts(l.name)}</select></label>${numberFields(l, i, d.cat)}</div>`).join('')
      + `<label>Ajouter un exercice <select data-addline><option value="">Choisir…</option>${exNames(d.cat).map(n => `<option>${esc(n)}</option>`).join('')}</select></label>
      <p class="hint">Une case vide reprend ta dernière valeur pour cet exercice.</p>`;
  return `<h2>${esc(d.key ?? (d.t === 'tpl' ? 'Nouvelle séance type' : 'Nouvel exercice'))} · ${esc(typeName(d.cat))}</h2>
    <label>Nom <input data-d="name" maxlength="60" value="${esc(d.name)}" ${lock ? 'readonly' : ''}></label>${body}
    <p class="warn" id="draftmsg" role="status"></p>
    <button type="button" class="wide" data-act="save">Enregistrer</button>
    <button type="button" class="ghost wide" data-act="cancel">Annuler</button>
    ${builtin && saved(part, d.cat, d.key) ? '<button type="button" class="ghost wide" data-act="reset">Revenir à l’original</button>' : ''}
    ${d.key != null && !builtin ? '<button type="button" class="ghost wide" data-act="delete">Supprimer</button>' : ''}`;
}
const exoDraft = (cat, key) => ({ video: '', desc: '', tips: '', ...(key ? exInfo(cat, key) : {}), t: 'exo', cat, key, name: key || '',
  cols: { ...exCols(cat, key || '') }, tempo: tempoOf(cat, key || ''), rest: restOf(cat, key || ''), muscles: { ...musclesOf(cat, key || '') }, travail: { ...travailOf(cat, key || '') }, zones: key ? saved('exercises', cat, key)?.zones : undefined, max: key ? maxList(cat, key).pop()?.value : undefined });
function closeDraft(added) {
  const back = draft.back && draft.cat === type, { part } = draft;
  draft = null;
  if (part !== undefined && conf?.t === 'goal') { if (added && conf.parts[part]) conf.parts[part].name = added; return show('prog'); }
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
    : { cat: d.cat, name, cols: { ...d.cols }, muscles: d.muscles, travail: d.cat === 'etirements' ? d.travail : undefined, zones: d.zones ?? undefined, tempo: d.tempo === '' || d.tempo == null ? undefined : Number(d.tempo), rest: d.rest === '' || d.rest == null ? undefined : Number(d.rest), desc: d.desc.trim(), tips: d.tips.trim(), video: d.video.trim(), updatedAt: now };
  if (d.t === 'exo') saveMax(d.cat, name, d.key, d.max);
  persist(); closeDraft(d.t === 'exo' ? name : null); render(); sync();
}
$('libcats').onclick = ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.dataset.newtype !== undefined) return editType(null, { lib: true, fields: ['duration', 'effort', 'exercises'] });
  libCat = b.dataset.cat; renderLib();
};
$('lib').addEventListener('toggle', ev => { const k = ev.target.dataset.k; if (k) ev.target.open ? libOpen.add(k) : libOpen.delete(k); }, true);
$('lib').addEventListener('input', ev => {
  const { d, f, i, col } = ev.target.dataset, v = ev.target.value;
  if (col) draft.cols[col] = ev.target.type === 'checkbox' ? ev.target.checked : v;
  if (d) draft[d] = v;
  if (f) draft.ex[i][f] = f === 'name' ? v : v === '' ? null : Number(v);
});
$('lib').addEventListener('change', ev => {
  if (ev.target.dataset.f === 'name') return renderLib(); // les cases dépendent de l'exercice
  if (ev.target.dataset.addline === undefined || !ev.target.value) return;
  draft.ex.push({ name: ev.target.value, sets: null, reps: null, load: null }); renderLib();
});
$('lib').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  const { edit, name, act, rm } = b.dataset;
  if (b.dataset.edittype !== undefined) return editType(libCat, { lib: true });
  if (b.dataset.tplavec) { draft = { t: 'tpl', cat: libCat, key: null, name: '', ex: [{ name: b.dataset.tplavec, sets: null, reps: null, load: null }] }; renderLib(); return scrollTo(0, 0); }
  const exo = b.dataset.faire, tpl = b.dataset.fairetpl;
  if (exo || tpl) { // ouvre la séance de l'activité, sans perdre ce qui y est déjà
    if (editing) reset();
    if (type !== libCat) { setType(libCat); prefill(); resume(); }
    if (tpl) loadTemplate(tpl);
    else if (!moves.some(m => m.name === exo)) { moves.push(newMove(exo)); drawMoves(); }
    return show('add');
  }
  if (edit || b.dataset.new) {
    const t = edit || b.dataset.new, key = edit ? name : null;
    draft = t === 'tpl' ? { t, cat: libCat, key, name: key || '', ex: key ? tplLines(libCat, key).map(l => ({ ...l })) : [] } : exoDraft(libCat, key);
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
  const fields = typeDef(t).fields, has = k => fields.includes(k);
  for (const b of $('types').children) b.classList.toggle('on', b.dataset.type === t);
  $('pull').hidden = t !== 'tractions';
  $('push').hidden = t !== 'pompes' && !has('reps');
  $('psets').required = $('preps').required = t === 'pompes';
  $('sport').hidden = !has('duration') && !has('effort') && !has('distance');
  document.querySelector('.dur').hidden = !has('duration');
  document.querySelector('.effort').hidden = !has('effort');
  document.querySelector('.dist').hidden = !has('distance');
  $('moves').hidden = !has('exercises');
  $('tags').hidden = $('maxlabel').hidden = t !== 'bras';
  $('climb').hidden = t !== 'bloc';
  drawZones();
  if (has('exercises')) buildMoves(t);
  showPlan();
  syncKind();
}
function drawTypes() {
  $('types').innerHTML = typeIds().filter(shown).map(id => `<button type="button" data-type="${esc(id)}" class="${id === type ? 'on' : ''}">${esc(typeName(id))}</button>`).join('') + '<button type="button" class="add" data-newtype>＋ Activité</button>';
}
/* ---------- exercices ---------- */
let moves = [];
const lastMove = name => { for (const e of live()) { const m = (e.ex || []).find(x => x.name === name); if (m) return m; } return null; };
// La séance type prime ; une case vide reprend la dernière valeur saisie pour cet exercice.
const newMove = (name, sets = null, reps = null, load = null) => {
  const last = lastMove(name) || {}, c = exCols(type, name);
  return { name, sets: c.sets ? sets ?? last.sets ?? null : null, reps: c.count ? reps ?? last.reps ?? null : null, load: c.load ? load ?? last.load ?? null : null, p: c.count === 'reps' ? tempoOf(type, name) : null, q: restOf(type, name) };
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
// Secondes par répétition : le réglage de l'exercice, sinon la valeur d'origine.
const tempoOf = (cat, name) => saved('exercises', cat, name)?.tempo ?? TEMPO[name] ?? SEC_REP;
const REPOS0 = { 'Iso pronation': 120, 'Iso cupping': 120, 'Iso back pressure': 120, 'Iso side pressure': 120, 'Pronation lente': 150, 'Cupping lent': 150, 'Back pressure lent': 150, 'Supination / hook': 150 };
const restOf = (cat, name) => saved('exercises', cat, name)?.rest ?? REPOS0[name] ?? null;
// Secondes sous tension d'une liste d'exercices. L'unité notée à l'enregistrement (u) prime sur le réglage actuel.
const tension = (lines, cat) => (lines || []).reduce((total, l) => {
  const per = (l.u || exCols(cat, l.name).count) === 's' ? 1 : l.p ?? tempoOf(cat, l.name);
  if (l.log?.length) return total + l.log.reduce((n, x) => n + held(x), 0);
  return total + (l.sets ?? 1) * (l.reps || 0) * per * (PAR_COTE.includes(l.name) ? 2 : 1);
}, 0);
const span = sec => sec < 90 ? Math.round(sec) + ' s' : Math.round(sec / 60) + ' min';
const tensionText = (sec, cat) => sec ? `${cat === 'etirements' ? 'Étirement effectif' : 'Sous tension'} : ~${span(sec)}` : '';
function drawTension() {
  $('tension').textContent = tensionText(tension(moves, type), type);
  if (type === 'etirements') prefill();
}
const numberFields = (m, i, cat, live) => { const c = exCols(cat, m.name); return [c.sets && ['sets', 'Séries'], c.count && ['reps', c.count === 's' ? 'Secondes' : 'Reps'], c.load && ['load', 'Kg'], live && c.count === 'reps' && ['p', 's/rép.'], live && c.sets && c.run !== false && ['q', 'Repos s']].filter(Boolean).map(([f, l]) => `<label>${l} <input type="number" min="0" step="any" inputmode="decimal" data-i="${i}" data-f="${f}" value="${esc(f === 'p' ? m.p ?? tempoOf(cat, m.name) : m[f])}"></label>`).join('')
  + `<button type="button" class="ghost" data-rm="${i}" aria-label="Retirer">✕</button>`; };
function drawMoves() {
  if (moves.kind === type) drawZones();
  queueMicrotask(drawTension); // une fois la liste à jour
  $('exlist').innerHTML = moves.map((m, i) => `<div class="ex">
    <details data-info="${esc(m.name)}" ${openInfo.has(m.name) ? 'open' : ''}><summary><b>${esc(m.name)}</b><span class="how">Comment faire</span></summary><div class="info">${infoHtml(moves.kind, m.name)}</div></details>${editing ? '' : miseHtml(moves.kind, m.name)}
    ${numberFields(m, i, moves.kind, true)}${!editing && exCols(moves.kind, m.name).run !== false ? runHtml(i) : ''}</div>`).join('');
}
$('exlist').addEventListener('toggle', ev => { const n = ev.target.dataset.info; if (n) ev.target.open ? openInfo.add(n) : openInfo.delete(n); }, true);
$('addex').onchange = () => {
  const name = $('addex').value;
  $('addex').value = '';
  if (name === '__new') { libCat = type; draft = { t: 'exo', cat: type, key: null, name: '', desc: '', tips: '', video: '', cols: { ...exCols(type, '') }, tempo: SEC_REP, muscles: {}, back: true }; return show('lib'); }
  if (name) moves.push(newMove(name));
  drawMoves();
};
$('templates').onclick = ev => { const b = ev.target.closest('button'); if (b) loadTemplate(b.dataset.tpl); };
function loadTemplate(name) {
  for (const l of tplLines(type, name)) if (!moves.some(m => m.name === l.name)) moves.push(newMove(l.name, l.sets, l.reps, l.load));
  drawMoves();
}
$('exlist').oninput = ev => { const d = ev.target.dataset; if (d.f) { moves[d.i][d.f] = ev.target.value === '' ? null : Number(ev.target.value); drawTension(); } };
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
const scaleValue = el => el.dataset.unset === '1' ? null : Number(el.value);
// Les curseurs de la séance (douleurs.js dit lesquels) ; les valeurs déjà placées sont gardées d'une activité à l'autre.
let zonesPour = '';
function drawZones(extra = []) {
  const kept = {}, pour = type + '|' + (editing || ''), same = pour === zonesPour;
  for (const el of $('zones').querySelectorAll('input')) kept[el.id] = scaleValue(el);
  if (!same) { zonesPlus.clear(); zonesPour = pour; }
  // Un curseur déjà placé reste, même si l'exercice est retiré.
  const places = same ? Object.keys(kept).filter(z => kept[z] > 0) : [], list = [...new Set([...zonesSeance(type, $('moves').hidden ? [] : moves), ...(editing ? [] : zonesHabituelles(type)), ...zonesPlus, ...places, ...extra])];
  if (same && list.length && list.join() === Object.keys(kept).join()) return drawZonePlus();
  const avant = editing ? data.entries[editing] : null;
  $('zones').innerHTML = list.map(id => `<div class="scale">
    <label for="${esc(id)}">${esc(zoneName(id) + (id === 'arm' ? (type === 'reveil' ? ' au réveil' : ' à la fin') : ''))} <output id="${esc(id)}-out" for="${esc(id)}"></output></label>
    <div class="slide"><input type="range" id="${esc(id)}" min="0" max="10" step="0.1" value="0"></div>
    <div class="ends"><span>Aucune douleur</span><span>Pire imaginable</span></div></div>`).join('');
  for (const id of list) setScale(id, id in kept ? kept[id] : avant?.[id] ?? (id === 'arm' ? null : 0));
  drawZonePlus();
}
// Au doigt, la case ne reçoit pas le toucher (style.css) : on attend de savoir si le geste est horizontal, vertical ou un simple appui.
let slide = null, scrolled = 0;
addEventListener('scroll', () => { scrolled = Date.now(); }, { passive: true });
function slideTo(input, x) {
  const r = input.getBoundingClientRect(), k = Math.min(1, Math.max(0, (x - r.left - 15) / (r.width - 30)));
  input.value = k * 10;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
// Une seule direction par geste : curseur s'il est nettement horizontal, sinon défilement. Quand le navigateur
// a déjà renoncé à défiler (départ un peu de travers), on fait défiler la page nous-mêmes, avec l'élan à la fin.
let coast = 0;
function glide(speed) {
  let last = performance.now();
  const step = now => {
    const dt = Math.min(40, now - last); last = now;
    scrollBy(0, speed * dt); speed *= Math.pow(0.996, dt);
    coast = Math.abs(speed) > 0.03 ? requestAnimationFrame(step) : 0;
  };
  coast = requestAnimationFrame(step);
}
addEventListener('pointerdown', () => { cancelAnimationFrame(coast); coast = 0; }, true);
function curseurs(box_) {
  box_.addEventListener('pointerdown', ev => {
    const box = ev.target.classList.contains('slide') ? ev.target : null, input = box && box.firstElementChild;
    // Un appui qui sert à arrêter le défilement ne compte pas.
    slide = box ? { box, input, id: ev.pointerId, x: ev.clientX, y: ev.clientY, mode: '', before: scaleValue(input), tap: Date.now() - scrolled > 200 } : null;
  });
  box_.addEventListener('pointermove', ev => {
    const s = slide;
    if (!s || ev.pointerId !== s.id) return;
    const dx = Math.abs(ev.clientX - s.x), dy = Math.abs(ev.clientY - s.y);
    const scroll = () => { s.mode = 'scroll'; s.lastY = ev.clientY; s.lastT = ev.timeStamp; s.speed = 0; };
    if (!s.mode) {
      if (dx > 8 || dy > 8) { s.tap = false; s.box.setPointerCapture(s.id); }
      if (dy > 8 && dy >= dx) scroll();
      else if (dx > 18 && dx > dy * 1.7) { s.mode = 'slide'; s.since = ev.timeStamp; }
    } else if (s.mode === 'slide' && ev.timeStamp - s.since < 350 && dy > 30 && dy > dx) {
      setScale(s.input.id, s.before); scroll(); // c'était finalement un défilement
    }
    if (s.mode === 'slide') slideTo(s.input, ev.clientX);
    if (s.mode === 'scroll') {
      const d = s.lastY - ev.clientY, dt = ev.timeStamp - s.lastT;
      if (d) scrollBy(0, d);
      if (dt > 0) s.speed = 0.7 * d / dt + 0.3 * s.speed;
      s.lastY = ev.clientY; s.lastT = ev.timeStamp;
    }
  });
  box_.addEventListener('pointerup', ev => {
    const s = slide;
    slide = null;
    if (!s || ev.pointerId !== s.id) return;
    if (s.mode === 'slide' || (!s.mode && s.tap)) slideTo(s.input, ev.clientX);
    if (s.mode === 'scroll' && ev.timeStamp - s.lastT < 60 && Math.abs(s.speed) > 0.1) glide(s.speed);
  });
  box_.addEventListener('pointercancel', () => { slide = null; });
  for (const name of ['input', 'click']) box_.addEventListener(name, ev => {
    if (ev.target.type !== 'range') return;
    ev.target.dataset.unset = ''; $('msg').textContent = ''; showScale(ev.target.id);
  });
}
curseurs($('zones'));
function showPlan() {
  const date = $('date').value;
  if (!date) return $('plan').textContent = '';
  if (type !== 'tractions') return $('plan').textContent = activeGoals().filter(g => g.type === type && goalState(g, date).list.length).map(g => goalLine(g, date)).join(' ');
  const w = weekInfo(date);
  $('plan').textContent = `${w.before ? 'Avant le début · aperçu ' : ''}${w.row.label}${w.future ? ' (si tout est validé d’ici là)' : ''} : ${w.row.reps} reps à +${w.load} kg, ${w.row.grip.toLowerCase()} · vendredi : ${w.row.friday.toLowerCase()}`;
}
// Une valeur proposée par l'application est effacée quand on change d'activité ; une valeur tapée reste.
const propose = (id, v) => { if ($(id).value !== '' && !$(id).dataset.auto) return; $(id).value = v; $(id).dataset.auto = v === '' ? '' : '1'; };
for (const id of ['duration', 'psets', 'preps']) $(id).addEventListener('input', () => { $(id).dataset.auto = ''; });
function prefill() {
  showPlan(); drawChrono(); showGuesses(); drawAlerte();
  if (editing || !$('date').value) return;
  for (const id of ['duration', 'psets', 'preps']) if ($(id).dataset.auto) { $(id).value = ''; $(id).dataset.auto = ''; }
  const date = $('date').value, goal = activeGoals().find(g => g.type === type && goalTarget(g, date));
  const left = goal ? Math.max(0, goalTarget(goal, date) - goalDone(goal, date)) : 0;
  if (goal && goal.unit === 'min') propose('duration', left || '');
  const held = type === 'etirements' ? tension(moves, type) : 0;
  if (held) propose('duration', Math.max(1, Math.round(held / 60)));
  const c = chronoHere();
  if (c && c.end && minutes(c) <= TROP) propose('duration', minutes(c));
  else if (c && c.end) propose('duration', '');
  if (type === 'pompes' || (goal && goal.unit === 'reps')) {
    // Une série, de la taille de la dernière saisie, sans dépasser ce qui reste.
    const last = live().find(e => e.type === type && e.reps);
    const reps = goal ? (left ? Math.min(last ? last.reps : left, left) : '') : last ? last.reps : '';
    propose('psets', reps === '' ? '' : 1);
    propose('preps', reps);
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
/* ---------- chrono de séance ---------- */
// Gardé sur ce téléphone seulement : on retient l'heure de début, le temps se calcule, appli fermée ou non.
const CHRONO = 'suivi-chrono', TROP = 4 * 60; // au-delà (en minutes), on suppose un chrono oublié
const chrono = () => { try { const c = JSON.parse(localStorage.getItem(CHRONO)); return c && typeDef(c.type) && c.start ? c : null; } catch (e) { return null; } };
const setChrono = c => { c ? localStorage.setItem(CHRONO, JSON.stringify(c)) : localStorage.removeItem(CHRONO); drawChrono(); };
const dayOf = ms => iso(new Date(ms));
const minutes = c => Math.max(1, Math.round(((c.end || Date.now()) - c.start) / 60000));
// Le chrono concerne-t-il la saisie affichée ?
// Les activités qui se démarrent : celles qui notent une durée, plus les pompes et les tractions.
const chronometre = t => t === 'pompes' || t === 'tractions' || (t !== 'reveil' && typeDef(t).fields.includes('duration'));
const chronoHere = () => { const c = chrono(), d = $('date').value; return c && !editing && c.type === type && chronometre(type) && (d === dayOf(c.start) || (!c.end && d === today())) ? c : null; };
function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), two = v => String(v).padStart(2, '0');
  return (h ? h + ':' + two(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + two(s % 60);
}
function drawChrono() {
  const c = chrono();
  $('go').hidden = !!c || !!editing || $('date').value !== today() || !chronometre(type);
  $('chrono').hidden = !c;
  document.body.classList.toggle('timing', !!c);
  drawBilan();
  if (!c) return;
  $('chrono-text').textContent = c.end ? `${typeName(c.type)} · ${minutes(c)} min, à enregistrer` : `${typeName(c.type)} · ${clock(Date.now() - c.start)}`;
  $('chrono-stop').textContent = c.end ? 'Voir' : 'Terminer';
  $('chrono-resume').hidden = !c.end;
}
$('go').onclick = () => { setChrono({ type, start: Date.now() }); $('msg').textContent = ''; };
$('chrono-stop').onclick = () => {
  const c = chrono();
  if (!c) return drawChrono();
  c.end ||= Date.now();
  setChrono(c);
  if (editing) reset();
  show('add');
  // Venu d'une autre activité ou d'un autre jour : on reprend d'abord la séance, sinon ses séries ne seraient pas à l'écran.
  const ailleurs = type !== c.type || $('date').value !== dayOf(c.start);
  if (type !== c.type) setType(c.type);
  $('date').value = dayOf(c.start);
  if (ailleurs) resume();
  prefill();
  $('msg').textContent = minutes(c) > TROP ? `Chrono lancé il y a ${Math.round(minutes(c) / 60)} h : indique la durée toi-même.` : '';
  ouvrirBilan(c);
};
$('chrono-resume').onclick = () => { const c = chrono(); if (!c) return; delete c.end; setChrono(c); if ($('duration').dataset.auto) { $('duration').value = ''; $('duration').dataset.auto = ''; } };
$('chrono-drop').onclick = () => {
  const b = $('chrono-drop');
  if (b.textContent === '✕') { b.textContent = 'Sûr ?'; setTimeout(() => b.textContent = '✕', 3000); return; }
  b.textContent = '✕'; setChrono(null);
};
setInterval(() => { const c = chrono(); if (c && !c.end) drawChrono(); }, 1000);
const REPOS_MAX = 60 * 60000; // au-delà, ce n'est plus un repos
const SEC_REP = 2.5; // durée supposée d'une répétition
// Répétitions et séries d'une séance, qu'elle ait été notée série par série ou d'un coup.
const volume = e => e.count ?? (e.sets || 0) * (e.reps || 0);
let dirty = false; // saisie commencée et pas encore enregistrée
function reset(keepBlank) {
  editing = null;
  dirty = false;
  delete $('sets').dataset.done;
  $('form').reset();
  for (const id of ['duration', 'psets', 'preps']) $(id).dataset.auto = '';
  $('zones').innerHTML = ''; zonesPlus.clear(); plusOuvert = false;
  moves = [];
  $('date').value = today();
  $('cancel').hidden = true;
  if (!shown(type)) type = typeIds().find(shown);
  drawTypes(); setType(type); prefill();
  if (!keepBlank) resume();
}
$('types').onclick = ev => { const b = ev.target.closest('button'); if (b?.dataset.newtype !== undefined) editType(null, { seance: true, fields: ['duration', 'effort', 'exercises'] }); else if (b) { setType(b.dataset.type); prefill(); resume(); drawMatin(); } };
$('kind').onchange = () => { syncKind(); prefill(); drawRuns(); };
$('date').onchange = () => { prefill(); resume(); };
$('date').oninput = prefill;
$('cancel').onclick = () => reset();
// Totaux affichés à l'ouverture d'une séance : s'ils sont retapés, le détail série par série est abandonné.
let filled = '';
const totals = () => type === 'tractions' ? $('sets').value + '|' + $('reps').value : $('psets').value + '|' + $('preps').value;
function collect(id, before, full, series) {
  // On garde ce que le formulaire actuel n'affiche plus.
  const old = before && before.type === type ? before : {};
  const e = { ...old, id, type, date: $('date').value, createdAt: old.createdAt ?? Date.now(), updatedAt: Date.now(), note: $('note').value.trim() };
  delete e.deleted;
  if (full) delete e.open; else e.open = true;
  if (full) {
    for (const el of $('zones').querySelectorAll('input')) e[el.id] = scaleValue(el);
    const plus = [...$('zones').querySelectorAll('input')].map(el => el.id).filter(z => !zonesSeance(type, $('moves').hidden ? [] : moves).includes(z));
    if (plus.length) e.zplus = plus; else delete e.zplus;
  }
  if (type === 'tractions') {
    const test = $('kind').value === 'test';
    Object.assign(e, { kind: $('kind').value, grip: $('grip').value, load: num('load'), sets: test ? 1 : num('sets'), reps: test ? 1 : num('reps') });
  } else if (type === 'pompes') {
    Object.assign(e, { sets: num('psets'), reps: num('preps'), count: num('psets') * num('preps') });
  } else if (type !== 'reveil') {
    const fields = typeDef(type).fields;
    for (const f of ['duration', 'effort', 'distance']) if (fields.includes(f) && (full || !$(f).dataset.auto)) e[f] = num(f);
    if (fields.includes('reps')) Object.assign(e, { sets: num('psets'), reps: num('preps') });
    if (fields.includes('exercises')) e.ex = moves.map(m => {
      // En modification, un nombre de séries retapé remplace le détail.
      const u = exCols(type, m.name).count, log = editing && m.log && m.sets !== m.log.length ? undefined : m.log, done = log?.length;
      // n : le nombre de séries prévu, gardé tant que la séance est en cours.
      return { name: m.name, sets: done || m.sets, n: done && !full ? m.sets : undefined, reps: m.reps, load: m.load, u, p: u === 'reps' ? m.p ?? tempoOf(type, m.name) : null, q: m.q ?? undefined, log: done ? log : undefined };
    });
    if (type === 'bloc') Object.assign(e, { before5: num('before5'), back2: num('back2') });
    if (type === 'bras') Object.assign(e, { tags: [...$('tags').querySelectorAll(':checked')].map(c => c.value), maxEfforts: num('maxEfforts') });
    // Étirements jamais « enregistrés » : la durée vient des séries faites.
    if (!full && type === 'etirements' && $('duration').dataset.auto !== '') e.duration = Math.round(tension((e.ex || []).filter(m => m.log), type) / 60) || null;
  }
  if (hasMain()) {
    e.q = num('setq') ?? undefined;
    if (series?.length && !(editing && totals() !== filled)) {
      if (!full) e.n = type === 'tractions' ? old.n ?? (old.series ? undefined : num('sets') ?? undefined) : undefined;
      else delete e.n;
      Object.assign(e, tally(series));
    } else { delete e.series; delete e.n; if (type === 'tractions') delete e.count; }
  }
  return e;
}
// Remet une séance dans le formulaire (modification, ou reprise de la séance du jour).
function fill(e) {
  for (const f of ['date', 'kind', 'grip', 'load', 'sets', 'reps', 'duration', 'effort', 'distance', 'note', 'maxEfforts', 'before5', 'back2']) if (e[f] != null) { $(f).value = e[f]; if ($(f).dataset.auto) $(f).dataset.auto = ''; }
  drawZones(zoneKeys().filter(z => level(e[z]) > 0));
  for (const el of $('zones').querySelectorAll('input')) setScale(el.id, e[el.id] ?? (el.id === 'arm' ? null : 0));
  const last = e.series?.at(-1);
  if (e.type === 'pompes' || typeDef(e.type).fields.includes('reps')) { $('psets').value = e.sets ?? (e.count ? 1 : ''); $('preps').value = e.reps ?? last?.r ?? e.count ?? ''; $('psets').dataset.auto = $('preps').dataset.auto = ''; }
  if (e.type === 'tractions' && e.series) { $('sets').value = e.sets; $('reps').value = e.reps ?? last.r; if (!editing) $('sets').dataset.done = '1'; }
  moves = (e.ex || []).map(m => ({ ...m, sets: m.n ?? m.sets })); moves.kind = e.type; drawMoves();
  for (const c of $('tags').querySelectorAll('input')) c.checked = (e.tags || []).includes(c.value);
  syncKind(); filled = totals();
}
const resume = () => { const e = going(); if (e) fill(e); $('setsec').value = ''; $('setq').value = ''; drawRuns(); };
$('form').onsubmit = ev => {
  ev.preventDefault();
  if (type === 'reveil' && $('arm') && $('arm').dataset.unset === '1') return void ($('msg').textContent = 'Place le curseur de l’avant-bras.');
  const run = current(), id = editing || (run ? run.id : newId());
  const e = collect(id, editing ? data.entries[id] : run, true, run?.series ?? (editing ? data.entries[id].series : null));
  if (run) keep(ENCOURS, type, null);
  for (const key in stored(DEBUT)) if (key.startsWith(type + '|')) keep(DEBUT, key, null);
  const c = chronoHere();
  if (c) {
    c.end ||= Date.now();
    Object.assign(e, { start: c.start, end: c.end });
    // Une durée tapée à la main reste ; sinon c'est celle du chrono.
    const pris = cloreAutres(c, id);
    if ((e.duration == null || $('duration').dataset.auto) && minutes(c) <= TROP) e.duration = Math.max(1, minutes(c) - pris);
    data.entries[id] = e;
    setChrono(null);
  }
  data.entries[id] = e; persist(); reset(); render(); sync();
  $('msg').textContent = 'Séance enregistrée.';
  if ($('records').innerHTML) scrollTo(0, 0);
  setTimeout(() => $('msg').textContent = '', 2500);
};

/* ---------- suivi ---------- */
function describe(e) {
  const p = [];
  if (e.type === 'tractions') p.push(e.kind === 'test' ? `test max ${e.grip.toLowerCase()} +${e.load} kg` : `${e.kind} ${e.grip.toLowerCase()} ${e.reps ? `${e.sets}×${e.reps}` : `${e.count} reps en ${e.sets} séries`} à +${e.load} kg${pctText(pullPercent(e.grip, e.load, e.date))}`);
  if (e.type === 'pompes') p.push(e.sets && e.reps ? `${e.sets}×${e.reps} pompes` : e.count + ' pompes');
  else if (e.type !== 'tractions' && e.sets && e.reps) p.push(`${e.sets}×${e.reps}`);
  else if (e.type === 'bloc' && e.series) p.push(e.series.length + ' blocs');
  else if (e.type !== 'tractions' && e.series) p.push(e.count + ' reps');
  const gaps = [...reposDe([{ list: e.series }, ...(e.ex || []).map(m => ({ list: m.log }))]).values()].sort((a, b) => a - b);
  if (gaps.length) p.push('repos ~' + clock(gaps[Math.floor((gaps.length - 1) / 2)]));
  if (e.duration != null) p.push(e.duration + ' min');
  const ex = (e.ex || []).filter(m => !e.open || m.log);
  const held = tension(ex, e.type);
  if (held) p.push(`${e.type === 'etirements' ? 'effectif' : 'sous tension'} ~${span(held)}`);
  if (e.distance != null) p.push(e.distance + ' km');
  if (e.effort != null) p.push('intensité ' + e.effort + '/10');
  if (e.tags && e.tags.length) p.push(e.tags.join(', ').toLowerCase());
  if (e.maxEfforts != null) p.push(e.maxEfforts + ' efforts max');
  if (e.before5 != null) p.push(e.before5 + ' blocs avant 5/10');
  if (e.back2 != null) p.push('retour à 2/10 en ' + e.back2 + ' min');
  for (const m of ex) p.push(dose(m, e.type) + pctText(exPercent(e.type, m.name, m.load, e.date)));
  if (e.arm != null) p.push(zoneShort('arm') + ' ' + score(e.arm));
  for (const z of zoneKeys()) if (z !== 'arm' && painText(e[z])) p.push(zoneShort(z) + ' : ' + painText(e[z]));
  return p.join(' · ');
}
const flags = g => zoneKeys().filter(z => z !== 'arm' && flagged(g, z)).map(z => ` · <span class="warn">${esc(zoneShort(z))} signalé</span>`).join('');
function renderLog() {
  $('testsbox').hidden = !shown('tractions');
  renderMeasures();
  renderCurves(); renderCharge(); renderMuscles();
  const done = live().filter(e => e.type === 'tractions' && e.kind === 'test').reverse();
  $('tests').innerHTML = (done.length ? `<table><tr><th>Date</th><th>Prise</th><th>Max</th></tr>${done.map(e => `<tr><td>${esc(fr(e.date))}</td><td>${esc(e.grip)}</td><td>+${esc(e.load)}</td></tr>`).join('')}</table>` : '<p class="mut">Aucun test pour l’instant.</p>')
    + `<p class="mut">Attendu pour viser +50 (départ supposé +28) :</p><table><tr><th>Période 2027</th><th>Pronation</th><th>Neutre</th><th>Large</th></tr>${EXPECTED.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
  drawHistory();
}
const open = new Set();
const item = e => `<div class="item"><div><b>${esc(typeName(e.type))}</b><br>${esc(describe(e))}${e.note ? `<br><span class="mut">${esc(e.note)}</span>` : ''}</div>
  <button class="ghost" data-edit="${esc(e.id)}">Modifier</button><button class="ghost" data-del="${esc(e.id)}" aria-label="Supprimer">✕</button>${detailHtml(e, 'h')}</div>`;
// L'historique se plie : des jours, dans des semaines, dans des mois. Ouverts au départ : cette semaine, aujourd'hui et hier.
// « plis » ne retient que ce que l'utilisateur a changé par rapport à ce départ.
const plis = new Map();
const pli = (key, def, cls, head, body) => `<details class="${cls}" data-pli="${key}" data-def="${def ? 1 : ''}" ${plis.get(key) ?? def ? 'open' : ''}><summary>${head}</summary>${body}</details>`;
const nb = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const volumeDe = list => list.filter(e => e.type === 'tractions' && e.kind === 'volume').reduce((n, e) => n + volume(e), 0);
function bilanPli(list) { // résumé d'une semaine ou d'un mois ; le réveil n'est pas une séance
  const s = list.filter(e => e.type !== 'reveil'), reps = volumeDe(list);
  return `<div class="mut">${s.length ? `${nb(new Set(s.map(e => e.date)).size, 'jour')} · ${nb(s.length, 'séance')}` : 'Réveil seulement'}${reps ? ` · ${nb(reps, 'traction')}` : ''}</div>`;
}
function jourHtml(date, list) {
  // Les séries de volume de même prise et même lest sont réunies sur une ligne.
  const groups = new Map();
  for (const e of [...list].reverse()) {
    const k = e.type === 'pompes' ? `${date}|pompes` : e.type === 'tractions' && e.kind === 'volume' ? `${date}|${e.grip}|${e.load}` : e.id;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  const total = volumeDe(list), noms = [...new Set([...list].reverse().map(e => typeName(e.type)))].join(', ');
  return pli('j' + date, date >= addDays(today(), -1), 'card day', `<b>${esc(fr(date))}</b>${total ? ` · ${total} reps de volume` : ''}${esc(goalHeader(date))}<div class="mut vu">${esc(noms)}</div>`, [...groups].map(([k, g]) => {
    if (g.length === 1) return item(g[0]);
    if (g[0].type === 'pompes') return `<details data-k="${esc(k)}" ${open.has(k) ? 'open' : ''}><summary><b>Pompes</b> : ${g.reduce((n, e) => n + e.count, 0)} en ${g.reduce((n, e) => n + (e.sets || 1), 0)} séries${flags(g)}</summary>${g.map(item).join('')}</details>`;
    const reps = g.reduce((n, e) => n + volume(e), 0), sets = g.reduce((n, e) => n + e.sets, 0);
    const arms = g.filter(e => e.arm != null).map(e => e.arm);
    return `<details data-k="${esc(k)}" ${open.has(k) ? 'open' : ''}><summary><b>Tractions</b> volume ${esc(g[0].grip.toLowerCase())} +${esc(g[0].load)} kg : ${reps} reps en ${sets} séries${arms.length ? ` · avant-bras max ${score(Math.max(...arms))}` : ''}${flags(g)}</summary>${g.map(item).join('')}</details>`;
  }).join(''));
}
function semaineHtml(lundi, list) {
  const now = monday(today()), court = d => parse(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const nom = lundi === now ? 'Cette semaine' : lundi === addDays(now, -7) ? 'Semaine dernière' : `${court(lundi)} au ${court(addDays(lundi, 6))}`;
  const jours = par(list, e => e.date);
  return pli('s' + lundi, lundi >= now, 'sem', `<b>${esc(nom)}</b>${bilanPli(list)}`, [...jours].map(([d, l]) => jourHtml(d, l)).join(''));
}
function par(list, cle) { const m = new Map(); for (const e of list) { const k = cle(e); if (!m.has(k)) m.set(k, []); m.get(k).push(e); } return m; }
function drawHistory() {
  // Une case du détail en cours de saisie n'est pas remplacée par une synchronisation.
  if (document.activeElement?.tagName === 'INPUT' && document.activeElement.closest('#history')) return;
  const limite = addDays(monday(today()), -21), semaines = [...par(live(), e => monday(e.date))];
  // Les quatre dernières semaines sont en vue ; les autres sont rangées par mois, selon leur jeudi.
  const html = semaines.filter(([l]) => l >= limite).map(([l, list]) => semaineHtml(l, list));
  for (const [m, sem] of par(semaines.filter(([l]) => l < limite), ([l]) => addDays(l, 3).slice(0, 7))) {
    const key = 'm' + m, entame = semaines.some(([l]) => l >= limite && addDays(l, 3).slice(0, 7) === m); // la suite du mois est déjà en vue au-dessus
    const nom = (entame ? 'début ' : '') + parse(m + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    // Un mois plié n'est pas rempli : l'historique reste léger au bout de plusieurs années.
    html.push(pli(key, false, 'sem mois', `<b>${esc(nom[0].toUpperCase() + nom.slice(1))}</b>${bilanPli(sem.flatMap(x => x[1]))}`, plis.get(key) ? sem.map(([l, list]) => semaineHtml(l, list)).join('') : ''));
  }
  $('history').innerHTML = html.join('') || '<p class="mut">Rien pour l’instant.</p>';
}
$('history').addEventListener('toggle', ev => {
  const { k, pli: p, def } = ev.target.dataset, on = ev.target.open;
  if (k) on ? open.add(k) : open.delete(k);
  if (!p) return;
  on === !!def ? plis.delete(p) : plis.set(p, on);
  if (p[0] === 'm' && on && ev.target.children.length === 1) drawHistory();
}, true);
$('history').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b || !(b.dataset.del || b.dataset.edit)) return;
  if (b.dataset.del) {
    if (b.textContent === '✕') { b.textContent = 'Sûr ?'; return; }
    data.entries[b.dataset.del] = { ...data.entries[b.dataset.del], deleted: true, note: '', updatedAt: Date.now() };
    persist(); render(); sync();
  } else {
    const e = data.entries[b.dataset.edit];
    reset(true); editing = e.id; setType(e.type);
    for (const id of ['duration', 'psets', 'preps']) if ($(id).dataset.auto) { $(id).value = ''; $(id).dataset.auto = ''; }
    $('setq').value = e.q ?? '';
    fill(e); showPlan(); drawChrono(); drawRuns(); $('cancel').hidden = false; show('add');
  }
});

/* ---------- réglages ---------- */
function fillSettings() {
  if (document.activeElement && (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) && ($('tab-set').contains(document.activeElement) || $('tab-prog').contains(document.activeElement))) return;
  const c = cfg() || {};
  $('owner').value = c.owner || ''; $('repo').value = c.repo || 'suivi-data'; $('token').value = c.token || '';
  $('start').value = data.settings.start; $('bw').value = poidsLe(); $('offset').value = data.settings.offset;
}
$('connect').onclick = () => {
  localStorage.setItem(CFG, JSON.stringify({ owner: $('owner').value.trim(), repo: $('repo').value.trim(), token: $('token').value.trim() }));
  document.activeElement.blur(); sync();
};
for (const id of ['start', 'bw', 'offset']) $(id).onchange = () => {
  if ($(id).value === '') return;
  if (id === 'bw') peser(today(), Number($('bw').value)); // une pesée d'aujourd'hui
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
const TABS = ['add', 'week', 'log', 'lib', 'prog', 'set', 'profil', 'epreuves'];
const PROFIL = ['profil', 'epreuves'], GERER = ['lib', 'prog', 'set'];
let avant = 'add', gere = 'lib'; // le dernier onglet du suivi, et le dernier derrière la roue
const ecran = tab => PROFIL.includes(tab) ? 'profil' : GERER.includes(tab) ? 'gerer' : 'suivi';
const enGestion = () => !$('nav-gerer').hidden;
// Ce qui dépasse à droite de l'écran qu'on quitte : affiché dans Réglages, pour trouver un défaut propre à un téléphone.
const depasse = new Set();
function mesure() {
  const w = document.documentElement.clientWidth;
  for (const e of document.querySelectorAll('header *, main *')) {
    if (depasse.size > 5 || e.closest('svg')) continue;
    const b = e.getBoundingClientRect();
    if (b.width && b.right > w + 1) depasse.add(`${e.id || e.className || e.tagName.toLowerCase()} (${avant}, +${Math.round(b.right - w)})`);
  }
}
function show(tab) {
  mesure();
  for (const s of TABS) $('tab-' + s).hidden = s !== tab;
  const mode = ecran(tab);
  if (mode === 'suivi') avant = tab;
  if (mode === 'gerer') gere = tab;
  for (const id of ['suivi', 'profil']) { $('vers-' + id).classList.toggle('on', id === mode); $('vers-' + id).setAttribute('aria-pressed', id === mode); }
  $('gear').classList.toggle('on', mode === 'gerer');
  for (const id of ['suivi', 'profil', 'gerer']) $('nav-' + id).hidden = id !== mode;
  $('titre').textContent = { suivi: 'Suivi', profil: 'Mon profil', gerer: 'Exercices et programme' }[mode];
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  render();
  if (tab === 'lib') renderLib();
  if (tab === 'prog') { renderProg(); fillSettings(); }
  if (tab === 'set') $('ecran').textContent = `Écran : ${screen.width} × ${screen.height}, page : ${innerWidth} × ${innerHeight}, zoom : ${comma(Math.round((window.visualViewport?.scale || 1) * 100) / 100)}. ${depasse.size ? 'Dépasse à droite : ' + [...depasse].join(', ') : 'Rien ne dépasse.'}`;
  scrollTo(0, 0);
}
function render() {
  renderWeek(); renderLog();
  if (!draft) renderLib(); // ne pas écraser une saisie en cours
  if (!conf) renderProg();
  if (!editing && !shown(type)) reset(); else drawTypes();
  if (!$('moves').hidden) fillPickers(type);
  drawProfil(); drawMatin(); drawRecords();
}
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => show(b.dataset.tab));
$('gear').onclick = () => show(enGestion() ? avant : gere);
$('quitter').onclick = () => show(avant);
addEventListener('online', sync);
addEventListener('offline', () => status('hors ligne'));
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); sync(); } });
