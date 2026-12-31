'use strict';
/* ---------- schémas des exercices : dessins en texte, disponibles hors ligne ---------- */
const svg = (label, height, body) => `<svg class="schema" viewBox="0 0 380 ${height}" role="img" aria-label="${label}">${body}</svg>`;
const SCHEMAS = {
  'Dead hang': svg('Suspendu à une barre, bras tendus, les côtés du dos étirés', 240, `
    <path class="deco" stroke-width="7" d="M110 30H270"/>
    <path class="body" d="M170 30L176 106H204L210 30M190 106V166M177 222L190 166L203 222"/><circle class="body" cx="190" cy="83" r="13"/>
    <path class="hot" d="M178 115Q178 138 184 154M202 115Q202 138 196 154"/>
    <path class="lead" d="M214 60H246M208 134H246"/><text x="250" y="65">Bras tendus</text><text x="250" y="139">Dos étiré</text>`),
  'Fente basse': svg('De profil : genou arrière au sol, pied avant devant, buste droit ; rentrer le bassin puis avancer', 232, `
    <path class="deco" stroke-width="2" d="M40 194H340"/>
    <path class="body" d="M64 188H130L170 124L245 130L250 189H276M170 124V56M170 68L148 98L166 120"/><circle class="body" cx="170" cy="38" r="14"/>
    <path class="hot" d="M175 133L150 174"/>
    <path class="arr" d="M180 122Q190 110 180 96M180 105V96H189M196 112H232M225 106L232 112L225 118"/>
    <path class="lead" d="M150 153L106 138"/><text x="102" y="138" text-anchor="end">Étirement</text>
    <text x="192" y="92">1. Rentre le bassin</text><text x="240" y="117">2. Avance</text><text x="188" y="42">Buste droit</text>
    <text x="112" y="216" text-anchor="middle">Genou au sol</text><text x="270" y="216" text-anchor="middle">Genou sur le pied</text>`),
  'Élastique pronation moyenne': svg('Main droite vue de derrière : du pouce en haut à la paume vers le sol, coude à 90 degrés', 308, `
    <text x="190" y="18" text-anchor="middle">Ta main droite, vue de derrière</text>
    <circle class="body" cx="92" cy="102" r="30"/><circle class="body" cx="276" cy="102" r="30"/>
    <path class="body thumb" d="M92 72V50M246 102H224"/>
    <path class="hot thin" d="M98 56L158 50M230 96Q250 60 286 64L346 52"/>
    <path class="deco" stroke-width="7" d="M162 40V62M350 42V64"/>
    <path class="arr" d="M66 60Q46 72 46 96M40 89L46 96L52 89M142 104H196M189 98L196 104L189 110"/>
    <text x="92" y="154" text-anchor="middle">Départ : pouce en haut</text><text x="278" y="154" text-anchor="middle">Arrivée : paume en bas</text>
    <path class="lead" d="M40 170H340M136 252L214 224"/>
    <circle class="body" cx="118" cy="194" r="12"/><path class="body" d="M118 208V276M118 218L124 256H182"/><circle class="body" cx="190" cy="256" r="7"/>
    <text x="218" y="220">Coude à 90°,</text><text x="218" y="237">près du corps</text><text x="190" y="300" text-anchor="middle">Seul l’avant-bras tourne</text>`),
};
// Précision affichée sous un dessin.
const SCHEMA_NOTES = { 'Élastique pronation moyenne': 'Le point d’attache dessiné est une supposition : suis celui de la vidéo.' };
// Replié au départ : on lit d'abord la description et les conseils.
const schemaOpen = new Set();
const schemaHtml = name => SCHEMAS[name] ? `<details class="more" data-schema="${esc(name)}" ${schemaOpen.has(name) ? 'open' : ''}><summary>Voir le schéma</summary>${SCHEMAS[name]}${SCHEMA_NOTES[name] ? `<p class="hint">${SCHEMA_NOTES[name]}</p>` : ''}</details>` : '';
document.addEventListener('toggle', ev => { const n = ev.target.dataset?.schema; if (n) ev.target.open ? schemaOpen.add(n) : schemaOpen.delete(n); }, true);
