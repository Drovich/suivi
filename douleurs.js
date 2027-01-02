'use strict';
/* ---------- quelles douleurs suivre : d'après ce qui est fait ---------- */
// En renfo, en musculation et aux étirements, les exercices choisis décident. Ailleurs, l'activité a ses zones, et un exercice peut en ajouter.
const SELON_EXOS = ['renfo', 'muscu', 'etirements'];
// Zones directement chargées ; à défaut, les plus chargées ; et un peu chargées seulement si elles sont déjà douloureuses.
function zonesSuivies(poids) {
  const on = zoneIds().filter(z => poids[z] > 0), top = Math.min(1, Math.max(0, ...on.map(z => poids[z])));
  return on.filter(z => poids[z] >= top || etatZone(z).n);
}
const zonesExo = (cat, name) => saved('exercises', cat, name)?.zones?.filter(z => zoneIds().includes(z)) ?? zonesSuivies(zonesDe(cat, name));
function zonesSeance(t, list) {
  const base = typeDef(t).zones;
  if (t === 'reveil') return zonesReveil();
  if (!typeDef(t).fields.includes('exercises') || !list.length) return base;
  const par = list.map(m => zonesExo(t, m.name)), inconnu = list.some((m, i) => !par[i].length && !saved('exercises', t, m.name)?.zones);
  // Les zones créées par l'utilisateur et cochées pour l'activité restent toujours là.
  const fixes = !SELON_EXOS.includes(t) || inconnu ? base : base.filter(z => !ZONES0[z]), all = new Set([...fixes, ...par.flat()]);
  return zoneIds().filter(z => all.has(z));
}
// Au réveil : les zones habituelles, et celles qui ont fait mal à l'entraînement ces trois derniers jours.
function zonesReveil() {
  const base = typeDef('reveil').zones, day = today();
  const mal = z => etatZone(z).n || live().some(e => e.type !== 'reveil' && e[z] >= 3 && e.date <= day && days(e.date, day) <= 3);
  return [...base, ...zoneIds().filter(z => !base.includes(z) && mal(z))];
}
// Ajoutées à la main pour cette séance. Elles reviennent la fois d'après tant qu'elles font mal.
const zonesPlus = new Set();
function zonesHabituelles(t) {
  const last = live().find(e => e.type === t && e.id !== editing && !e.open && days(e.date, today()) >= 0 && days(e.date, today()) <= 14);
  return (last?.zplus || []).filter(z => last[z] > 0 && zoneIds().includes(z));
}
let plusOuvert = false;
function drawZonePlus() {
  const la = [...$('zones').querySelectorAll('input')].map(el => el.id), reste = zoneIds().filter(z => !la.includes(z));
  $('zoneplus').innerHTML = plusOuvert
    ? `<div class="chips">${reste.map(z => `<button type="button" data-zplus="${esc(z)}">${esc(zoneName(z))}</button>`).join('')}</div>
      <div class="row"><input id="newzone" maxlength="40" placeholder="Autre endroit" aria-label="Autre endroit"><button type="button" data-zneuve>Ajouter</button><button type="button" class="ghost" data-zfermer>Fermer</button></div>`
    : '<button type="button" class="ghost small" data-zouvrir>＋ Une autre douleur</button>';
}
function ajouteZone(z) { zonesPlus.add(z); plusOuvert = false; drawZones(); $(z).closest('.scale').scrollIntoView({ block: 'center' }); }
function nouvelleZone() {
  const name = $('newzone').value.trim();
  if (!name) return $('newzone').focus();
  let id = zoneIds().find(z => [zoneName(z), zoneShort(z)].some(n => n.toLowerCase() === name.toLowerCase()));
  if (!id) { id = 'zone_' + newId(); data.lib.zones[id] = { id, name, updatedAt: Date.now() }; persist(); sync(); }
  ajouteZone(id);
}
$('zoneplus').addEventListener('click', ev => {
  const d = ev.target.closest('button')?.dataset;
  if (!d) return;
  if (d.zplus) return ajouteZone(d.zplus);
  if (d.zneuve !== undefined) return nouvelleZone();
  plusOuvert = d.zouvrir !== undefined; drawZonePlus();
});
$('zoneplus').addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'newzone') { ev.preventDefault(); nouvelleZone(); } });
// Fiche d'un exercice : zones déduites des muscles, tant qu'on n'a rien coché soi-même.
const zonesFiche = d => d.zones ?? zonesSuivies(chargeZones(d.name, d.muscles, d.travail));
const zonesFicheHtml = d => `<details class="travail"><summary><b>Douleurs à suivre</b></summary><p class="hint">Déduites des muscles. Change-les si besoin.</p><div class="checks">${zoneIds().map(z => `<label><input type="checkbox" data-dz="${esc(z)}" ${zonesFiche(d).includes(z) ? 'checked' : ''}> ${esc(zoneName(z))}</label>`).join('')}</div></details>`;
$('lib').addEventListener('change', ev => { if (draft && ev.target.dataset.dz) draft.zones = [...$('lib').querySelectorAll('[data-dz]:checked')].map(c => c.dataset.dz); });
$('lib').addEventListener('click', ev => {
  if (!draft || draft.zones || !ev.target.closest('[data-muscle]')) return;
  const on = zonesFiche(draft);
  for (const c of $('lib').querySelectorAll('[data-dz]')) c.checked = on.includes(c.dataset.dz);
});
