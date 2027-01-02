'use strict';
/* ---------- la douleur au réveil, notée en un geste ---------- */
// La carte reste en haut de Séance et de Semaine tant que le réveil du jour n'est pas noté.
// Elle vit hors des onglets : une synchro ne la redessine pas pendant qu'on place un curseur.
let matinOuvert = false, matinNote = null, matinVu = '';
const reveilDu = date => live().find(e => e.type === 'reveil' && e.date === date);
function drawMatin() {
  const box = $('matin'), day = today(), zones = shown('reveil') ? typeDef('reveil').zones : [], deja = reveilDu(day);
  if (matinNote && !(deja?.id === matinNote)) matinNote = null;
  const ici = !$('tab-add').hidden || !$('tab-week').hidden;
  box.hidden = !ici || !zones.length || !!editing || (type === 'reveil' && !$('tab-add').hidden) || (!!deja && !matinNote);
  const vu = [day, zones.join(), matinOuvert, matinNote].join('|');
  if (vu === matinVu) return;
  matinVu = vu;
  if (matinNote) {
    const mal = zones.filter(z => level(deja[z]) > 0).map(z => `${zoneName(z)} ${score(level(deja[z]))}`);
    box.innerHTML = `<div class="card fait"><span class="ok">✓ Réveil noté : ${esc(mal.join(', ') || 'aucune douleur')}</span><button type="button" class="ghost small" data-matin="annuler">Annuler</button></div>`;
    return;
  }
  const noms = zones.map(z => zoneShort(z)), liste = noms.length > 1 ? noms.slice(0, -1).join(', ') + ' et ' + noms.at(-1) : noms[0];
  box.innerHTML = `<div class="card"><b>Douleur au réveil ce matin ?</b><div class="mut">${esc(liste ? liste[0].toUpperCase() + liste.slice(1) : '')}</div>
    ${matinOuvert ? zones.map(z => `<div class="scale"><label for="m-${esc(z)}">${esc(zoneName(z))} <output id="m-${esc(z)}-out" for="m-${esc(z)}"></output></label>
      <div class="slide"><input type="range" id="m-${esc(z)}" data-z="${esc(z)}" min="0" max="10" step="0.1" value="0"></div></div>`).join('')
      + '<div class="row"><button type="button" data-matin="noter">Enregistrer</button><button type="button" class="ghost" data-matin="fermer">Fermer</button></div>'
    : '<div class="row"><button type="button" data-matin="rien">Aucune</button><button type="button" class="ghost" data-matin="ouvrir">Oui, un peu</button></div>'}</div>`;
  for (const el of box.querySelectorAll('input')) setScale(el.id, 0);
}
$('matin').addEventListener('click', ev => {
  const k = ev.target.closest('button')?.dataset.matin;
  if (!k) return;
  if (k === 'ouvrir' || k === 'fermer') { matinOuvert = k === 'ouvrir'; return drawMatin(); }
  const now = Date.now();
  if (k === 'annuler') data.entries[matinNote] = { ...data.entries[matinNote], deleted: true, updatedAt: now };
  else {
    const id = newId(), e = { id, type: 'reveil', date: today(), createdAt: now, updatedAt: now, note: '' };
    for (const z of typeDef('reveil').zones) e[z] = k === 'noter' ? Number($('m-' + z).value) : 0;
    data.entries[id] = e; matinNote = id;
  }
  matinOuvert = false; persist(); render(); sync();
  drawAlerte(); if (!$('moves').hidden) drawMoves();
});
curseurs($('matin'));
