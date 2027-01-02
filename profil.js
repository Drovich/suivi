'use strict';
/* ---------- mon profil : la toile, les épreuves et leurs seuils ---------- */
let fiche = null; // formulaire ouvert : une épreuve ou un axe
const epOpen = new Set(), saisies = {}; // épreuves dépliées, perfs commencées
const gens = (t, pese) => (versus() === 'f' ? 'des femmes' : 'des hommes') + (trancheAge() ? ' ' + AGES[trancheAge()][2] : '') + (pese ? (trancheAge() ? ', ' : ' ') + `d’environ ${plain(poidsLe())} kg` : '') + (t?.tous ? '' : ' qui s’entraînent');
// Le rang en un mot.
const enMot = c => etage(c) ? NIVEAUX[etage(c) - 1] : 'débutant', EnMot = c => enMot(c)[0].toUpperCase() + enMot(c).slice(1);
// Sous 20 % de confiance, la lettre pâlit et porte un « ? ».
const ecrit = (c, conf) => c == null ? '–' : rangDe(c) + (conf < DOUTE ? '?' : '');
// Le cadre d'un rang pas encore sûr : un pointillé, recouvert d'un trait continu à mesure que la confiance monte (entier à PLEIN).
const plein = conf => Math.min(1, Math.max(0, conf) / PLEIN).toFixed(3);
const cadre = conf => `<svg class="cadre" viewBox="0 0 32 26" preserveAspectRatio="none" aria-hidden="true">${['fond', 'fait'].map(k => `<rect class="${k}" x="1" y="1" width="30" height="24" rx="7" pathLength="${k === 'fond' ? 24 : 1}" stroke-dasharray="${k === 'fond' ? '0.45 0.55' : plein(conf) + ' 1'}"/>`).join('')}</svg>`;
const eclat = conf => conf > 1.001 ? ' eclat' : '';
const etoile = (x, y, r) => `<path class="etoile" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/>`;
const lettre = (c, conf = 1, cls = '') => c == null ? `<span class="rang r-vide">–</span>` : `<span class="rang r-${rangDe(c)} ${cls}${conf < DOUTE ? ' doute' : ''}${eclat(conf)}">${ecrit(c, conf)}${cls === 'prov' ? cadre(conf) : ''}</span>`;
const barre = c => `<progress max="1" value="${etage(c) === 6 ? 1 : (c - etage(c)).toFixed(3)}"></progress>`;
// Ce qu'il manque pour le rang suivant.
function suite(t, v, kg) {
  const c = cote(t, v, kg), i = c == null ? premier(seuils(t, kg)) : etage(c);
  if (i === 6) return 'rang maximal';
  const gap = Math.abs(seuils(t, kg)[i] - v), n = TEMPS.includes(t.unit) ? duree(gap) : montre({ unit: t.unit === 'lest' ? 'kg' : t.unit }, gap);
  return t.unit === 'chrono' ? `${n} de moins pour ${RANGS[i + 1]}` : `encore ${n} pour ${RANGS[i + 1]}`;
}

const depuis = date => { const d = days(date, today()); return d < 60 ? `il y a ${d} jour${d > 1 ? 's' : ''}` : d < 700 ? `il y a ${Math.round(d / 30.4)} mois` : `il y a ${Math.round(d / 365)} ans`; };
const ageTxt = x => x.f < 0.5 ? ` · ${depuis(perfsDe(x.t)[0].date)}, ${x.f ? 'à refaire' : 'ne compte plus'}` : '';
const confTxt = v => `<div class="conf"><span>Confiance ${v > 0 && v < 0.01 ? 'moins de 1' : Math.round(v * 100)} %</span><progress max="1" value="${Math.min(1, v).toFixed(3)}"></progress></div>`;
// Le rang global : un cadre en pointillés qui se remplit avec la confiance, entier à 90 % ; le rang devient plein à 98 %, doublé à 100 %, il brille au-delà et se triple à 105 %. Sous 20 %, la lettre aussi est en pointillés, sous un « ? ».
function sceau(c, conf) {
  const full = conf >= REMPLI, doute = conf < DOUTE;
  const ring = (k, w, extra = '') => `<rect x="${k}" y="${k}" width="${96 - 2 * k}" height="${96 - 2 * k}" rx="${Math.max(4, 24 - k)}" stroke-width="${w}" ${extra}/>`;
  return `<svg class="sceau r-${rangDe(c)}${full ? ' plein' : ''}${eclat(conf)}" viewBox="0 0 96 96" role="img" aria-label="Rang ${rangDe(c)}${doute ? ' à confirmer' : ''}, confiance ${Math.round(conf * 100)} %">
    ${conf >= 1.05 ? ring(1, 1.5, 'class="anneau"') : ''}${conf >= 0.995 ? ring(5, 1.5, 'class="anneau"') : ''}${full ? ring(11, 4) : ring(11, 2, 'class="fond" pathLength="32" stroke-dasharray="0.45 0.55"') + ring(11, 4, `class="fait" pathLength="1" stroke-dasharray="${plein(conf)} 1"`)}
    <text x="48" y="${doute ? 71 : 64}" text-anchor="middle"${doute ? ' class="vague"' : ''}>${rangDe(c)}</text>${doute ? '<text x="48" y="61" text-anchor="middle" class="ask">?</text>' : ''}${eclat(conf) ? etoile(94, 3, 10) + etoile(2, 93, 7) : ''}</svg>`;
}

/* ---------- la toile ---------- */
function toile(axes, avant) {
  const n = axes.length;
  if (n < 3) return '';
  const X = 170, Y = 134, R = 92;
  const dir = i => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [Math.cos(a), Math.sin(a)]; };
  // La toile s'arrête au bout de S (cote 6). Un Z la crève : sa pointe passe derrière la lettre et le nom de l'axe, et ressort au-delà.
  const vers = (i, r) => { const [x, y] = dir(i); return [X + x * r, Y + y * r]; }, ecrire = p => p.map(v => v.toFixed(1)).join();
  // Sur les côtés, les noms sont plus larges : la pointe va plus loin.
  const pointe = (i, c) => vers(i, c < 6 ? R * c / 6 : R + 50 + 30 * Math.abs(dir(i)[0]) + (c - 6) * 12), at = (i, c) => ecrire(pointe(i, c));
  const bord = (i, c) => ecrire(vers(i, R * c / 6));
  const ring = c => `<polygon class="grille${c === 6 ? ' bord' : ''}" points="${axes.map((_, i) => bord(i, c)).join(' ')}"/>`;
  const avants = avant ? axes.map(x => avant.axes.find(y => y.a.id === x.a.id)?.c ?? 0) : [];
  // Le dessin s'agrandit seulement quand une pointe sort du cadre habituel.
  const H = n % 2 ? 250 : 268, dehors = [axes.map(x => x.c ?? 0), avants].flatMap(l => l.map((c, i) => pointe(i, c)));
  const marge = Math.ceil(Math.max(0, ...dehors.map(([x]) => Math.max(8 - x, x + 8 - 340)))), haut = Math.ceil(Math.max(0, ...dehors.map(([, y]) => 8 - y))), bas = Math.ceil(Math.max(0, ...dehors.map(([, y]) => y + 8 - H)));
  const label = (x, i) => {
    const [dx, dy] = dir(i), anchor = Math.abs(dx) < 0.3 ? 'middle' : dx > 0 ? 'start' : 'end';
    const lx = (X + dx * (R + 9)).toFixed(1), ly = Y + dy * (R + 9) + (dy < -0.5 ? -17 : dy > 0.5 ? 10 : -4), name = x.a.short || x.a.name;
    return `<text x="${lx}" y="${ly.toFixed(1)}" text-anchor="${anchor}">${esc(name.length > 14 ? name.slice(0, 13) + '…' : name)}</text>
      <text class="lettre ${x.c == null ? 'r-vide' : 'r-' + rangDe(x.c)}" x="${lx}" y="${(ly + 17).toFixed(1)}" text-anchor="${anchor}">${ecrit(x.c, x.conf)}</text>`;
  };
  return `<svg class="toile" viewBox="${-marge} ${-haut} ${340 + 2 * marge} ${H + haut + bas}" role="img" aria-label="Toile. ${esc(axes.map(x => `${x.a.name} : ${x.c == null ? 'pas de perf' : rangDe(x.c)}`).join(', '))}">
    ${[1, 2, 3, 4, 5, 6].map(ring).join('')}${axes.map((_, i) => `<path class="grille${axes[i].c == null ? ' absent' : ''}" d="M${X},${Y}L${bord(i, 6)}"/>`).join('')}
    ${avant ? `<polygon class="avant" points="${avants.map((c, i) => at(i, c)).join(' ')}"/>` : ''}
    <polygon class="zone" points="${axes.map((x, i) => at(i, x.c ?? 0)).join(' ')}"/>
    ${axes.map((x, i) => x.c == null ? '' : `<circle class="point${x.c >= 6 ? ' z r-Z' : ''}${x.conf < 0.5 ? ' flou' : ''}" r="3.5" cx="${at(i, x.c).split(',')[0]}" cy="${at(i, x.c).split(',')[1]}"/>`).join('')}
    ${RANGS.slice(0, 6).map((r, i) => `<text class="cran" x="${X + 3}" y="${(Y - R * (i + 0.5) / 6 + 3).toFixed(1)}">${r}</text>`).join('')}${axes.map(label).join('')}</svg>`;
}

/* ---------- onglet Profil ---------- */
function drawBadge(b) {
  const el = $('rang');
  if (b.c != null && b.conf < DOUTE) el.innerHTML = `<svg viewBox="0 0 30 28" aria-hidden="true"><text x="15" y="25" text-anchor="middle" class="vague">${rangDe(b.c)}</text><text x="15" y="20.5" text-anchor="middle" class="ask">?</text></svg>`;
  else el.textContent = b.c == null ? 'Rang ?' : rangDe(b.c);
  if (b.c != null && b.conf < REMPLI) el.insertAdjacentHTML('beforeend', cadre(b.conf));
  el.className = b.c == null ? 'r-vide' : 'r-' + rangDe(b.c) + (b.conf < REMPLI ? ' prov' : '') + (b.conf < DOUTE ? ' doute' : '') + eclat(b.conf);
  el.setAttribute('aria-label', (auProfil() ? 'Revenir au suivi' : 'Mon profil') + (b.c == null ? '' : ', rang ' + rangDe(b.c) + (b.conf < DOUTE ? ' à confirmer' : '')));
}
// Se peser : la dernière pesée, une nouvelle avec sa date, et les précédentes.
function peseeHtml() {
  const list = values('poids').reverse(), last = list.find(v => v.date <= today());
  return `<form class="pesee" autocomplete="off"><b>Mon poids : ${plain(poidsLe())} kg</b> <span class="mut">${last ? `pesé le ${esc(longDate(last.date))}` : 'jamais pesé'}</span>
    <div class="row"><label>Poids (kg) <input name="kg" type="number" step="0.1" min="30" max="250" inputmode="decimal" required></label><label>Date <input name="date" type="date" max="${today()}" value="${today()}" required></label></div>
    <button class="wide">Enregistrer la pesée</button>
    ${list.slice(0, 5).map(v => `<div class="line"><span>${esc(longDate(v.date))}</span><span>${plain(v.value)} kg <button type="button" class="ghost small" data-rmpesee="${esc(v.id)}" aria-label="Supprimer cette pesée">✕</button></span></div>`).join('')}
    <p class="hint">Chaque perf est comparée au poids que tu faisais ce jour-là, estimé en ligne droite entre deux pesées. Tu peux ajouter d’anciennes pesées. Les seuils suivent ton poids sans à-coup. La courbe est dans Suivi, « Choisir les courbes ».</p></form>`;
}
const choixBareme = () => `<div class="versus"><span class="mut">Comparé aux</span><select data-bareme="who" aria-label="Hommes ou femmes">${options([['h', 'Hommes'], ['f', 'Femmes']], versus())}</select><select data-bareme="age" aria-label="Tranche d’âge">${options(AGES, AGES[trancheAge()][0])}</select></div>
  <div class="chips petits categorie" role="group" aria-label="Poids"><button type="button" data-categorie="" class="${maCategorie ? '' : 'on'}" aria-pressed="${!maCategorie}">Absolu</button><button type="button" data-categorie="1" class="${maCategorie ? 'on' : ''}" aria-pressed="${maCategorie}">Ma catégorie : autour de ${plain(Math.round(poidsLe()))} kg</button></div>
  ${maCategorie ? `<div class="card"><div class="mut">Axes où le poids change les seuils</div><div class="checks">${axesPoids().map(a => `<label><input type="checkbox" data-poids="${esc(a)}" ${poidsActif(a) ? 'checked' : ''}> ${esc(axeDef(a).name)}${experimental(a) ? ' <span class="warn">expérimental</span>' : ''}</label>`).join('')}</div>
    <p class="hint">Les autres axes gardent le même barème à tout poids.</p>${peseeHtml()}</div>` : ''}`;
function profilHtml(b) {
  const low = b.axes.filter(x => !x.a.apart && x.list.length).sort((x, y) => x.conf - y.conf)[0], nom = x => esc((x.a.short || x.a.name).toLowerCase());
  const empty = b.axes.filter(x => !x.a.apart && x.list.length && x.c == null);
  const head = b.c == null
    ? '<b>Ta toile est vide</b><p class="mut">Ajoute une perf que tu connais déjà. Une seule épreuve par axe suffit pour avoir un rang global.</p><button type="button" data-aller>Ajouter une perf</button>'
    : `<div class="tete">${sceau(b.c, b.conf)}<div><b>${maCategorie ? 'Dans ma catégorie' : 'Rang global'}</b>${maCategorie ? `<div class="mut">En absolu : ${ecrit(...(a => [a.c, a.conf])(enAbsolu(bilan)))}</div>` : ''}<div>${b.conf < DOUTE ? 'À confirmer : pas assez de perfs récentes.' : `${EnMot(b.c)}, comparé à ${gens(null, maCategorie)}`}</div>${b.bonus >= 0.05 ? `<div class="mut">Bonus d’athlète complet : +${plain(Math.round(b.bonus * 20) / 20)} rang${b.bonus > BONUS * 0.95 ? '' : `, sur ${plain(BONUS)} possible`}</div>` : ''}${confTxt(b.conf)}
      ${b.conf >= 1 ? '' : `<div class="mut">${empty.length ? `Il manque ${empty.map(nom).join(', ')}.` : `Pour la faire monter : une perf récente en ${nom(low)}.`}</div>`}</div></div>`;
  const old = toileAvant(b);
  return `${choixBareme()}<div class="card">${head}${toile(b.axes, old)}${old && toile(b.axes) ? `<div class="hint centre">En gris : le ${esc(longDate(old.date))}</div>` : ''}
      <details class="regle"><summary>Comment c’est calculé ?</summary><ul><li>Une perf perd du poids avec l’âge. Elle en perd la moitié en ${esc(b.axes.map(x => `${VIES.find(v => v[0] === vieAxe(x.a.id))?.[1] || vieAxe(x.a.id) + ' mois'} (${(x.a.short || x.a.name).toLowerCase()})`).join(', '))}, et ne compte plus après trois fois et demie ce délai. Ça se change dans « Gérer les épreuves ».</li><li>Une perf récente moins bonne fait baisser le niveau peu à peu, le vieux record s’efface doucement.</li><li>Dans un axe, les bons rangs pèsent un peu plus : ×1,3 pour B, ×1,5 pour S.</li><li>Un axe est sûr à 100 % avec 60 % de ses épreuves faites récemment. En faire plus monte jusqu’à 110 %.</li><li>Le rang global est la moyenne des axes, plus un bonus d’athlète complet, d’un demi-rang au plus. Un axe en E fait fondre ce bonus.</li><li>Un axe plus sûr compte davantage dans le rang global, et un axe sans perf réduit le bonus.</li><li>Sous 20 % de confiance, le rang porte un « ? ».</li></ul></details></div>
    ${evolutionHtml(b)}
    ${b.axes.map(x => `<div class="card"><div class="axe"><b>${esc(x.a.name)}</b>${x.a.apart ? '<span class="mut">hors rang global</span>' : ''}${lettre(x.c, x.conf, x.conf < REMPLI ? 'prov' : '')}</div>
      <div class="mut">${x.c == null ? (x.list.some(y => y.record != null) ? 'Perfs trop anciennes pour compter' : 'Pas encore de perf') : `${EnMot(x.c)}, comparé à ${gens(x.list.every(y => y.t.tous) ? { tous: true } : null, x.list.some(y => pese(y.t)))} · ${x.done} épreuve${x.done > 1 ? 's' : ''} sur ${x.list.length}`}</div>${x.c == null ? '' : confTxt(x.conf)}
      ${x.list.map(({ t, best, c, f, record }) => `<button type="button" class="target" data-test="${esc(t.id)}"><span>${esc(t.name)}</span><span>${best ? `${esc(montre(t, best.value))} ${lettre(c, f)}` : '<span class="mut">à faire</span>'}</span>${best ? `${record == null ? '' : barre(record)}<small>${esc(suite(t, best.value, poidsLe(best.date)))}${etage(record) !== etage(c) ? `, record de rang ${rangDe(record)}` : ''}${esc(ageTxt({ t, f }))}</small>` : ''}</button>`).join('') || '<p class="mut">Aucune épreuve dans cet axe.</p>'}
      <button type="button" class="ghost small gerer" data-axe="${esc(x.a.id)}">Gérer les épreuves</button></div>`).join('')}`;
}

/* ---------- onglet Épreuves ---------- */
const longue = t => t.unit === 'chrono' && seuils(t)[0] >= 3000; // une case pour les heures
function perfForm(t) {
  const s = saisies[t.id] || {}, box = (k, label, attrs) => `<label>${label} <input name="${k}" value="${esc(s[k])}" ${attrs}></label>`, NUM = 'type="number" step="any" inputmode="decimal"', INT = 'type="number" step="1" inputmode="numeric"';
  const fields = ['kg', 'lest'].includes(t.unit) ? box('v', t.unit === 'lest' ? 'Lest (kg)' : 'Charge (kg)', `${NUM} required`) + box('r', 'Répétitions', `${INT} min="1" max="12" placeholder="1"`)
    : TEMPS.includes(t.unit) ? (longue(t) ? box('h', 'Heures', `${INT} min="0" placeholder="0"`) : '') + box('min', 'Minutes', `${INT} min="0" placeholder="0"`) + box('sec', 'Secondes', `${NUM} min="0" max="59.99" placeholder="0"`)
    : box('v', { reps: 'Répétitions', cm: 'Centimètres' }[t.unit] || 'Valeur', `${t.unit === 'reps' ? INT : NUM} min="0" required`);
  return `<form class="perf" data-test="${esc(t.id)}" autocomplete="off"><div class="row">${fields}</div>
    <div class="row"><label>Date <input type="date" name="date" max="${today()}" value="${esc(s.date || today())}" required></label><button>Ajouter</button></div>
    ${['kg', 'lest'].includes(t.unit) ? '<p class="hint">Pas besoin d’un vrai max : avec une série de 2 à 12 répétitions proche de l’échec, l’appli l’estime.</p>' : ''}
    <p class="warn" role="status" data-msg></p></form>`;
}
function baremeHtml(t, c, kg) {
  const m = seuils(t, kg), soft = flous(t), word = t.unit === 'chrono' ? 'ou moins' : 'ou plus';
  return `<table class="bareme">${[6, 5, 4, 3, 2, 1, 0].map(i => `<tr class="${c != null && etage(c) === i ? 'ici' : ''}"><td><span class="rang r-${RANGS[i]}">${RANGS[i]}</span></td>
    <td>${i ? m[i - 1] == null ? '–' : `${soft.includes(i - 1) ? '~' : ''}${esc(montre(t, m[i - 1]))} ${word}` : m[0] == null ? '–' : 'en dessous'}</td><td>${m[0] == null ? '' : enMot(i)}</td></tr>`).join('')}</table>`;
}
function epreuveHtml({ t, best, c, f, record }) {
  const tip = indice(t), list = perfsDe(t), top = best && list.find(p => p.value === best.value && p.date === best.date);
  return `<details data-k="${esc(t.id)}" ${epOpen.has(t.id) ? 'open' : ''}><summary><b>${esc(t.name)}</b>${coefDe(t) !== 1 ? `<span class="mut"> ×${plain(coefDe(t))}</span>` : ''}<span class="droite">${best ? esc(montre(t, best.value)) + ' ' : ''}${lettre(c, f)}</span></summary><div class="info">
    ${best ? `<div>${record == null ? `Pas de rang : trop peu de gens y arrivent pour départager les autres. Cette perf ne compte pas dans la moyenne. Il te faut ${esc(suite(t, best.value, poidsLe(best.date)))}` : `${EnMot(record)}, comparé à ${gens(t, pese(t))} : ${esc(suite(t, best.value, poidsLe(best.date)))}`}.</div>${record == null ? '' : barre(record)}${record - c > 0.05 ? `<div class="mut">Ton record date et tu as fait moins bien depuis : ton niveau actuel est estimé à ${rangDe(c)}.</div>` : ''}${f < 0.5 ? `<div class="warn">Dernière perf ${esc(depuis(list[0].date))}${f ? ` : elle ne compte plus que pour ${Math.round(f * 100)} %` : ', trop vieille pour compter'}. À refaire quand tu peux.</div>` : ''}` : t.auto === 'tractions' ? '<div class="mut">Se remplit tout seul avec tes tests max de tractions.</div>' : ''}
    ${perfForm(t)}
    ${tip ? `<button type="button" class="ghost" data-compter="${esc(t.id)}">Compter ${esc(montre(t, tip.value))}, noté le ${esc(longDate(tip.date))}</button>` : ''}
    ${list.slice(0, 10).map(p => `<div class="item"><div>${esc(montre(t, p.value))}${p.r > 1 ? ` <span class="mut">estimé, ${esc(montre(t, p.w))} × ${p.r}</span>` : ''}${p === top ? ' <span class="ok">meilleure</span>' : ''}<div class="mut">${esc(longDate(p.date))}${p.auto ? ' · ' + esc(p.auto) : ''}${pese(t) && poidsLe(p.date) !== poidsLe() ? ` · tu pesais ${plain(poidsLe(p.date))} kg` : ''}</div></div>${p.auto ? '' : `<button type="button" class="ghost" data-rmperf="${esc(p.id)}" aria-label="Retirer cette perf">✕</button>`}</div>`).join('')}
    <div class="axe"><h3>Barème ${versus() === 'f' ? 'femmes' : 'hommes'}, ${AGES[trancheAge()][1].toLowerCase()}${pese(t) ? `, autour de ${plain(best ? poidsLe(best.date) : poidsLe())} kg` : ''}</h3><button type="button" class="ghost small" data-ep="${esc(t.id)}" data-seuils>Modifier les seuils</button></div>${baremeHtml(t, record, best ? poidsLe(best.date) : undefined)}
    ${t.deduit === versus() ? '<div class="hint">Seuils femmes déduits de tes changements côté hommes.</div>' : ''}
    ${t.src || trancheAge() ? `<div class="hint">${esc(t.src || '')}${trancheAge() ? ' Seuils des moins de 40 ans, adaptés à cette tranche d’âge.' : ''}</div>` : ''}
    ${pese(t) ? `<div class="hint">Seuils adaptés à ta catégorie de poids${SUR.includes(t.id) ? '' : ' <b>(expérimental)</b>'}.</div>` : ''}
    <button type="button" class="ghost" data-ep="${esc(t.id)}">Modifier l’épreuve</button></div></details>`;
}
function drawEpreuves(b = bilan()) {
  if (fiche) return void ($('epreuves').innerHTML = ficheHtml());
  const off = [...axeIds().map(axeDef).filter(a => a.off).map(a => ['axe', a]), ...epreuveIds().map(epreuveDef).filter(t => t.off || !axeIds().includes(t.axis)).map(t => ['ep', t])];
  $('epreuves').innerHTML = choixBareme() + b.axes.map(x => `<div class="axe titre"><h2>${esc(x.a.name)}</h2><button type="button" class="ghost small" data-epdans="${esc(x.a.id)}">＋ Épreuve</button><button type="button" class="ghost small" data-axe="${esc(x.a.id)}">Modifier</button></div>
    <div class="card">${x.list.map(epreuveHtml).join('') || '<p class="mut">Aucune épreuve dans cet axe.</p>'}</div>`).join('')
    + `<button type="button" class="ghost wide" data-axe="">＋ Nouvel axe</button>
    ${off.length ? `<h2>Masqués</h2><div class="chips">${off.map(([k, x]) => `<button type="button" data-${k}="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>` : ''}`;
}
// Appelé à chaque rafraîchissement, y compris après une synchro : une case en cours de saisie n'est pas remplacée.
function drawProfil() {
  const b = bilan(), at = document.activeElement;
  drawBadge(maCategorie ? enAbsolu(bilan) : b); // en haut, toujours l'absolu
  if (!$('tab-profil').hidden && !at?.closest('.pesee')) $('profil').innerHTML = profilHtml(b);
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
const QUI = { h: 'Hommes', f: 'Femmes' };
const NIVEAUX = ['débutant régulier', 'en progrès', 'bon niveau', 'très fort', 'exceptionnel', 'athlète régional à national'];
const brut = (unit, v) => TEMPS.includes(unit) && v >= 60 ? duree(v) : plain(v);
// Les seuils à modifier. Ceux que l'appli avait déduits restent vides, pour être recalculés.
function casesDe(t, who) {
  const m = t.marks?.[who], guess = t.guess?.[who] || [];
  return TOUS.map(i => m && m[i] != null && !guess.includes(i) ? brut(t.unit, m[i]) : '');
}
const COEFS = [['0.5', 'Peu (×0,5)'], ['1', 'Normal (×1)'], ['1.5', 'Plus (×1,5)'], ['2', 'Beaucoup (×2)']];
function ouvrir(f) {
  fiche = { ...f, tab: f.tab || (auProfil() && $('tab-epreuves').hidden ? 'profil' : 'epreuves') };
  show('epreuves'); drawEpreuves();
}
// from : l'axe dont la fiche est à rouvrir ensuite.
function ouvrirEpreuve(id, { axis, from, tab, seuils: aller } = {}) {
  const t = id ? epreuveDef(id) : { name: '', axis: axis || bilan().axes[0]?.a.id, unit: 'kg' };
  ouvrir({ t: 'ep', key: id || null, name: t.name, axis: t.axis, unit: t.unit, auto: t.auto || '', on: !t.off, coef: String(coefDe(t)), vie: String(t.vie || ''), who: versus(), ms: { h: casesDe(t, 'h'), f: casesDe(t, 'f') }, from, tab });
  if (aller) $('seuils').scrollIntoView({ block: 'start' });
}
function ouvrirAxe(id, tab) {
  const a = id ? axeDef(id) : { name: '' };
  ouvrir({ t: 'axe', key: id || null, name: a.name, counts: !a.apart, on: !a.off, vie: String(vieAxe(id)), list: id ? epreuveIds().map(epreuveDef).filter(t => t.axis === id).map(t => ({ id: t.id, on: !t.off, coef: String(coefDe(t)) })) : [], tab });
}
// Après « Enregistrer », « Annuler », « Supprimer » ou la flèche retour.
function fermer(id) {
  const { t, from, tab, key } = fiche;
  fiche = null;
  if (from && axeIds().includes(from)) return ouvrirAxe(from, tab);
  if (tab === 'profil') return show('profil');
  const ep = t === 'ep' && (id || key);
  voirEpreuve(ep && epreuveIds().includes(ep) ? ep : null);
}
// Ce que l'appli mettra dans les cases vides, montré en gris pendant la saisie.
function deduits() {
  const f = fiche, read = f.ms[f.who].map(s => lire(f.unit, s));
  const other = f.ms[f.who === 'h' ? 'f' : 'h'].map(s => lire(f.unit, s)), ok = l => l.every(v => !Number.isNaN(v)) && l.filter(v => v != null).length > 1;
  const empty = read.every(v => v == null), base = EPREUVES0[f.key]?.marks[f.who];
  const m = ok(read) ? completer(read, f.unit) : empty && base ? base : empty && ok(other) ? completer(other, f.unit) : null;
  return TOUS.map(i => m && m[i] != null ? '~' + brut(f.unit, m[i]) : '');
}
const MESURE = { kg: 'En kilos.', lest: 'En kilos ajoutés à ton poids.', reps: 'En répétitions.', chrono: 'Écris 26:18, ou 58,5 pour des secondes.', tenue: 'Écris 1:30, ou 45 pour des secondes.', cm: 'En centimètres.', nombre: '' };
function seuilsHtml() {
  const f = fiche, base = EPREUVES0[f.key], gris = deduits(), other = f.who === 'f' ? 'hommes' : 'femmes', low = UNITES[f.unit].low;
  return `<h2 id="seuils">Seuils de chaque rang</h2>
    <p class="hint">Pour les moins de 40 ans. L’appli les adapte ensuite à ta tranche d’âge.</p>
    <div class="chips">${Object.entries(QUI).map(([k, l]) => `<button type="button" data-fwho="${k}" class="${f.who === k ? 'on' : ''}" aria-pressed="${f.who === k}">${l}</button>`).join('')}</div>
    <p class="hint">${low ? 'Le temps à ne pas dépasser' : 'La perf minimum'} pour entrer dans le rang. ${MESURE[f.unit]} <b>Deux cases suffisent</b>, par exemple D et A : l’appli déduit les autres, en gris. Sur une épreuve d’origine, les seuils femmes suivent tes changements côté hommes tant que tu ne les règles pas à part.${base ? ' Tout vider remet les seuils d’origine.' : ` Si tu laisses « ${QUI[f.who]} » vide, les seuils ${other} servent pour les deux.`}</p>
    ${TOUS.map(i => `<label class="seuil"><span class="rang r-${RANGS[i + 1]}">${RANGS[i + 1]}</span><span>${NIVEAUX[i]}</span><input data-m="${i}" aria-label="Seuil du rang ${RANGS[i + 1]}" value="${esc(f.ms[f.who][i])}" placeholder="${esc(gris[i])}" inputmode="${TEMPS.includes(f.unit) ? 'text' : 'decimal'}"></label>`).join('')}`;
}
// Le vieillissement choisi dans la fiche, en clair.
function vieTxt() {
  const v = Number(fiche.vie) || vieAxe(fiche.axis), p = m => Math.round(reste(m, v) * 100), n = m => p(m) ? p(m) + ' %' : 'rien';
  return `Poids d’une perf : ${n(6)} à six mois, ${n(12)} à un an, ${n(24)} à deux ans. Plus rien après ${finVie(v)}.`;
}
const vieHtml = (label, first = []) => `<label>${label} <select data-x="vie">${options([...first, ...VIES.map(([m, l]) => [String(m), l])], fiche.vie)}</select></label><p class="hint" id="vietxt">${vieTxt()}</p>`;
function ficheHtml() {
  const f = fiche, builtin = !!(f.t === 'ep' ? EPREUVES0 : AXES0)[f.key], part = f.t === 'ep' ? 'epreuves' : 'axes', box = (k, label) => `<label><input type="checkbox" data-x="${k}" ${f[k] ? 'checked' : ''}> ${label}</label>`;
  const nom = `<label>Nom <input data-x="name" maxlength="40" value="${esc(f.name)}" ${f.t === 'axe' ? '' : 'placeholder="Dips lestés, 1 000 m…"'}></label>`;
  let body;
  if (f.t === 'axe') {
    const ailleurs = epreuveIds().map(epreuveDef).filter(t => !f.list.some(x => x.id === t.id));
    body = `${nom}<h2>Épreuves de cet axe</h2>
      ${f.list.length ? `<p class="hint">Coche celles qui comptent : le rang de l’axe est leur moyenne, et chacune pèse selon le poids choisi à droite.</p><div class="card">${f.list.map((x, i) => `<div class="ligne"><label><input type="checkbox" data-epon="${i}" ${x.on ? 'checked' : ''}> ${esc(epreuveDef(x.id).name)}</label><select data-epcoef="${i}" aria-label="Poids de ${esc(epreuveDef(x.id).name)}">${options(COEFS.map(([v]) => [v, '×' + plain(Number(v))]), x.coef)}</select><button type="button" class="ghost small" data-eplie="${esc(x.id)}">Seuils</button></div>`).join('')}</div>` : '<p class="mut">Aucune pour l’instant.</p>'}
      <button type="button" class="ghost wide" data-eplie="">＋ Créer une épreuve</button>
      ${ailleurs.length ? `<label>Ou déplacer ici une épreuve d’un autre axe <select data-prendre>${options([['', 'Choisir…'], ...ailleurs.map(t => [t.id, `${t.name} (${axeIds().includes(t.axis) ? axeDef(t.axis).name : 'sans axe'})`])], '')}</select></label>` : ''}
      ${vieHtml('Une perf perd la moitié de son poids en')}
      <div class="checks">${box('counts', 'L’axe compte dans le rang global')}${box('on', 'Axe affiché')}</div>`;
  } else {
    const locked = builtin || (f.key && Object.values(data.lib.perfs).some(p => !p.deleted && p.test === f.key));
    const exos = exCats().flatMap(cat => exNames(cat).map(n => [libKey(cat, n), `${typeName(cat)} : ${n}`]));
    const lien = `<label>${f.key ? 'Exercice relié (facultatif)' : 'Partir d’un exercice de l’appli (facultatif)'} <select data-x="auto">${options([['', f.key ? 'Aucun' : 'Non, autre chose'], ['tractions', 'Mes tests max de tractions'], ...exos], f.auto)}</select></label>
      <p class="hint">Ton max mesuré compte alors tout seul, et l’appli te propose tes meilleures séries notées.</p>`;
    body = `${f.key ? nom : lien + nom}
      <label>Axe <select data-x="axis">${options(axeIds().map(a => [a, axeDef(a).name]), f.axis)}</select></label>
      <label>On mesure <select data-x="unit" ${locked ? 'disabled' : ''}>${options(Object.entries(UNITES).map(([k, u]) => [k, u.label]), f.unit)}</select></label>
      ${seuilsHtml()}
      ${f.key && !TEMPS.slice(0, 1).includes(f.unit) && f.unit !== 'cm' ? lien : ''}
      ${vieHtml('Une perf perd la moitié de son poids en', [['', 'Comme l’axe']])}
      <label>Poids dans l’axe <select data-x="coef">${options(COEFS, f.coef)}</select></label>
      <div class="checks">${box('on', 'Compte dans le rang de l’axe')}</div>`;
  }
  return `<h2>${esc(f.key ? (f.t === 'ep' ? epreuveDef : axeDef)(f.key).name : f.t === 'ep' ? 'Nouvelle épreuve' : 'Nouvel axe')}</h2>${body}
    <p class="warn" id="fichemsg" role="status"></p>
    <button type="button" class="wide" data-act="save">Enregistrer</button>
    <button type="button" class="ghost wide" data-act="cancel">Annuler</button>
    ${builtin && custom(part, f.key) ? '<button type="button" class="ghost wide" data-act="reset">Revenir à l’original</button>' : ''}
    ${f.key && !builtin ? '<button type="button" class="ghost wide" data-act="delete">Supprimer</button>' : ''}`;
}
// Renvoie l'identifiant enregistré, ou rien si la fiche est refusée.
function saveFiche() {
  const f = fiche, now = Date.now(), name = f.name.trim(), same = x => x.id !== f.key && x.name.toLowerCase() === name.toLowerCase();
  const fail = t => { $('fichemsg').textContent = t; $('fichemsg').scrollIntoView({ block: 'center' }); };
  if (!name) return fail('Donne un nom.');
  if (f.t === 'axe') {
    if (axeIds().map(axeDef).some(same)) return fail('Cet axe existe déjà.');
    const id = f.key || 'axe_' + newId(), old = f.key && axeDef(id);
    if (!old || old.name !== name || !old.apart !== f.counts || !old.off !== f.on || vieAxe(id) !== Number(f.vie)) {
      data.lib.axes[id] = { ...AXES0[id], id, name, apart: !f.counts, off: !f.on, vie: Number(f.vie), updatedAt: now };
      if (AXES0[id] && name !== AXES0[id].name) data.lib.axes[id].short = '';
    }
    for (const x of f.list) {
      const t = epreuveDef(x.id);
      if (t.axis !== id || !t.off !== x.on || coefDe(t) !== Number(x.coef)) data.lib.epreuves[x.id] = { ...reglages(x.id), id: x.id, axis: id, off: !x.on, coef: Number(x.coef), updatedAt: now };
    }
    return id;
  }
  if (epreuveIds().map(epreuveDef).some(same)) return fail('Cette épreuve existe déjà.');
  const base = EPREUVES0[f.key], down = !!UNITES[f.unit].low, marks = {}, guess = {};
  for (const w of ['h', 'f']) {
    const no = t => { if (f.who !== w) { f.who = w; drawEpreuves(); } return fail(`${QUI[w]} : ${t}`); }, read = f.ms[w].map(s => lire(f.unit, s));
    if (read.every(v => v == null)) continue;
    if (read.some(v => Number.isNaN(v))) return no(TEMPS.includes(f.unit) ? 'écris les seuils comme 26:18 ou 58,5.' : 'un des seuils n’est pas un nombre.');
    if (read.filter(v => v != null).length < 2) return no('remplis au moins deux seuils.');
    const all = completer(read, f.unit);
    if (all.some((v, i) => (i && croise(all[i - 1], v, down)) || (TEMPS.includes(f.unit) && v != null && v <= 0))) return no(`les seuils doivent ${down ? 'descendre' : 'monter'} de D à Z. Corrige-les, ou remplis-en un de plus.`);
    // Des seuils identiques à l'original ne sont pas recopiés : ils suivront ses mises à jour.
    // Un côté jamais modifié à la main non plus : celui des femmes continue de suivre celui des hommes.
    if (base && !reglages(f.key)?.marks?.[w] && casesDe(epreuveDef(f.key), w).every((s, i) => s === f.ms[w][i])) continue;
    if (base && all.every((v, i) => v === base.marks[w][i])) continue;
    marks[w] = all; guess[w] = TOUS.filter(i => read[i] == null);
  }
  if (!base && !marks.h && !marks.f) return fail('Remplis au moins deux seuils.');
  const id = f.key || 'ep_' + newId();
  data.lib.epreuves[id] = { id, name, axis: f.axis, unit: f.unit, auto: f.auto || null, off: !f.on, vie: Number(f.vie) || null, coef: Number(f.coef), marks, guess, updatedAt: now };
  return id;
}
const garder = () => { persist(); sync(); };

/* ---------- évènements ---------- */
// Passer du suivi au profil : l'interrupteur du haut, le badge (dans les deux sens), et « ← Suivi » en bas.
const auProfil = () => !$('nav-profil').hidden;
for (const id of ['retour', 'vers-suivi']) $(id).onclick = () => show(avant);
$('vers-profil').onclick = () => show('profil');
$('rang').onclick = () => show(auProfil() ? avant : 'profil');
for (const box of ['profil', 'epreuves']) $(box).addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  const d = b.dataset, now = Date.now();
  if (d.aller !== undefined) voirEpreuve();
  else if (d.test && b.type !== 'submit') voirEpreuve(d.test);
  else if (d.ep !== undefined) ouvrirEpreuve(d.ep, { seuils: d.seuils !== undefined });
  else if (d.epdans) ouvrirEpreuve(null, { axis: d.epdans });
  else if (d.eplie !== undefined) { // depuis la fiche d'un axe : on l'enregistre, et on y revient ensuite
    const { tab } = fiche, id = saveFiche();
    if (id) { garder(); ouvrirEpreuve(d.eplie || null, { axis: id, from: id, tab, seuils: !!d.eplie }); }
  } else if (d.fwho) { fiche.who = d.fwho; drawEpreuves(); }
  else if (d.axe !== undefined) ouvrirAxe(d.axe);
  else if (d.compter) {
    const tip = indice(epreuveDef(d.compter)), id = newId();
    if (tip) { data.lib.perfs[id] = { id, test: d.compter, date: tip.date, value: tip.value, updatedAt: now }; enregistrer(); }
  } else if (d.rmperf) {
    if (b.textContent === '✕') { b.textContent = 'Sûr ?'; return; }
    data.lib.perfs[d.rmperf] = { ...data.lib.perfs[d.rmperf], deleted: true, updatedAt: now }; enregistrer();
  } else if (d.act === 'save') { const id = saveFiche(); if (id) { garder(); fermer(id); } }
  else if (d.act === 'cancel') fermer();
  else if (d.act === 'reset' || d.act === 'delete') {
    const f = fiche;
    if (d.act === 'delete' && f.t === 'axe' && epreuveIds().some(id => epreuveDef(id).axis === f.key)) return void ($('fichemsg').textContent = 'Déplace ou supprime d’abord ses épreuves, ou masque l’axe.');
    if (d.act === 'delete' && b.textContent === 'Supprimer') { b.textContent = 'Sûr ? Appuie encore'; return; }
    data.lib[f.t === 'ep' ? 'epreuves' : 'axes'][f.key] = { id: f.key, [d.act === 'reset' ? 'reset' : 'deleted']: true, updatedAt: now };
    garder(); fermer();
  }
});
$('epreuves').addEventListener('input', ev => {
  const el = ev.target, { x, m } = el.dataset;
  if (fiche) $('fichemsg').textContent = '';
  if (el.form?.dataset.test) saisies[el.form.dataset.test] = Object.fromEntries(new FormData(el.form));
  else if (fiche && x) fiche[x] = el.type === 'checkbox' ? el.checked : el.value;
  else if (fiche && el.dataset.epon) fiche.list[el.dataset.epon].on = el.checked;
  else if (fiche && el.dataset.epcoef) fiche.list[el.dataset.epcoef].coef = el.value;
  else if (fiche && m) { fiche.ms[fiche.who][m] = el.value; const gris = deduits(); $('epreuves').querySelectorAll('[data-m]').forEach(i => { i.placeholder = gris[i.dataset.m]; }); }
});
// À qui on se compare : hommes ou femmes, et la tranche d'âge.
for (const box of ['profil', 'epreuves']) $(box).addEventListener('change', ev => {
  const { bareme: k, poids: axe } = ev.target.dataset, old = custom('plan', 'bareme');
  if (!k && !axe) return;
  data.lib.plan.bareme = { ...old, id: 'bareme', who: versus(), age: AGES[trancheAge()][0], ...(k ? { [k]: ev.target.value } : { poids: { ...old?.poids, [axe]: ev.target.checked } }), updatedAt: Date.now() };
  persist(); render();
  if (box === 'epreuves') drawEpreuves();
  $(box).querySelector(k ? `[data-bareme="${k}"]` : `[data-poids="${axe}"]`).focus();
  sync();
});
for (const box of ['profil', 'epreuves']) $(box).addEventListener('click', ev => {
  const b = ev.target.closest('[data-categorie]');
  if (!b) return;
  maCategorie = !!b.dataset.categorie;
  drawProfil();
  if (box === 'epreuves') drawEpreuves();
  $(box).querySelector(`[data-categorie="${b.dataset.categorie}"]`).focus();
});
$('epreuves').addEventListener('change', ev => {
  const { x, prendre } = ev.target.dataset, f = fiche;
  if (!f) return;
  if (x === 'vie' || x === 'axis') $('vietxt').textContent = vieTxt();
  if (prendre !== undefined && ev.target.value) { f.list.push({ id: ev.target.value, on: true, coef: String(coefDe(epreuveDef(ev.target.value))) }); drawEpreuves(); }
  // Partir d'un exercice remplit le nom et ce qu'on mesure.
  if (x === 'auto' && !f.key && f.auto) {
    const [cat, n] = exoDe(f), cols = cat && exCols(cat, n);
    f.name = cat ? n : 'Traction lestée'; f.unit = !cat || (cols.load && CORPS[n] === 1) ? 'lest' : cols.count === 's' ? 'tenue' : cols.load ? 'kg' : 'reps';
  }
  if (x === 'unit' || x === 'auto') drawEpreuves();
});
$('epreuves').addEventListener('toggle', ev => { const k = ev.target.dataset.k; if (k) ev.target.open ? epOpen.add(k) : epOpen.delete(k); }, true);
for (const box of ['profil', 'epreuves']) $(box).addEventListener('submit', ev => {
  if (!ev.target.matches('.pesee')) return;
  ev.preventDefault();
  const { kg, date } = Object.fromEntries(new FormData(ev.target));
  peser(date, Number(kg));
  document.activeElement?.blur();
  enregistrer();
});
for (const box of ['profil', 'epreuves']) $(box).addEventListener('click', ev => {
  const b = ev.target.closest('[data-rmpesee]');
  if (!b) return;
  if (b.textContent === '✕') return void (b.textContent = 'Sûr ?');
  data.lib.values[b.dataset.rmpesee] = { ...data.lib.values[b.dataset.rmpesee], deleted: true, updatedAt: Date.now() };
  b.blur();
  enregistrer();
});
$('epreuves').addEventListener('submit', ev => {
  if (ev.target.matches('.pesee')) return;
  ev.preventDefault();
  const form = ev.target, t = epreuveDef(form.dataset.test), f = Object.fromEntries(new FormData(form)), n = k => f[k] === '' || f[k] == null ? null : Number(f[k]);
  const fail = text => { form.querySelector('[data-msg]').textContent = text; };
  const timed = TEMPS.includes(t.unit), r = n('r') ?? 1, w = timed ? (n('h') || 0) * 3600 + (n('min') || 0) * 60 + (n('sec') || 0) : n('v');
  if (w == null || (!['lest', 'reps', 'nombre'].includes(t.unit) && !(w > 0))) return fail(timed ? 'Indique un temps.' : 'Indique une valeur supérieure à 0.');
  const id = newId(), value = ['kg', 'lest'].includes(t.unit) ? maxEstime(t, w, r, f.date) : w;
  // Une perf d'athlète est le plus souvent une faute de frappe.
  if (cote(t, value) >= 6 && form.dataset.sur !== String(value)) { form.dataset.sur = value; return fail(`${montre(t, value)}, c’est un niveau d’athlète national. Vérifie, puis appuie encore sur « Ajouter » si c’est bien ça.`); }
  data.lib.perfs[id] = { id, test: t.id, date: f.date, value, ...(r > 1 ? { w, r } : {}), updatedAt: Date.now() };
  delete saisies[t.id]; epOpen.add(t.id);
  document.activeElement?.blur(); // ferme le clavier, et laisse la liste se redessiner
  enregistrer();
});
// Flèche retour du téléphone : ferme la fiche, puis remonte vers Profil, puis vers le suivi.
function reculer() {
  if (!$('tab-epreuves').hidden && fiche) fermer();
  else show($('tab-epreuves').hidden ? avant : 'profil');
}
