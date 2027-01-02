const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8780,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],q=await (await br.newContext({viewport:{width:360,height:780},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'})).newPage();q.on('pageerror',e=>errors.push(e.message));
 await q.clock.setFixedTime(new Date('2027-01-05T12:00:00'));await q.goto('http://localhost:8780/');
 const Z=()=>q.locator('#zones input').evaluateAll(l=>l.map(e=>e.id).sort()),shot=n=>process.env.SHOTS?q.screenshot({path:`${process.env.SHOTS}/${n}.png`,fullPage:true}):null;
 const S=(...l)=>l.sort();
 // l'activité décide, puis les exercices en renfo et aux étirements
 await q.click('[data-type=tractions]');assert.deepEqual(await Z(),S('arm','elbow','fingers'));
 await q.click('[data-type=renfo]');assert.deepEqual(await Z(),S('arm','elbow','fingers'));
 await q.selectOption('#addex','Face pull');assert.deepEqual(await Z(),['shoulder']);
 await q.selectOption('#addex','Triceps poulie');assert.deepEqual(await Z(),S('elbow','shoulder'));
 // une valeur placée reste quand la liste change, et le curseur ne part pas avec l'exercice
 await q.fill('#elbow','4');await q.selectOption('#addex','Extension du poignet');assert.deepEqual(await Z(),S('arm','elbow','shoulder'));assert.equal(await q.inputValue('#elbow'),'4');
 await q.click('#exlist [data-rm="2"]');await q.click('#exlist [data-rm="1"]');assert.deepEqual(await Z(),S('elbow','shoulder'));assert.equal(await q.inputValue('#elbow'),'4');
 // ajout rapide : une zone existante, puis un endroit nouveau
 await q.click('[data-zouvrir]');await q.click('[data-zplus=knee]');assert((await Z()).includes('knee'));await q.fill('#knee','2');
 await q.click('[data-zouvrir]');await shot('z1');await q.fill('#newzone','Omoplate');await q.press('#newzone','Enter');const om=(await Z()).find(z=>z.startsWith('zone_'));assert(om);assert.equal(await q.evaluate(()=>live().length),0,'Entrée n’enregistre pas la séance');
 await q.click('[data-zouvrir]');await q.fill('#newzone','omoplate');await q.click('[data-zneuve]');assert.equal((await Z()).filter(z=>z.startsWith('zone_')).length,1);await shot('z2');
 await q.click('#save');let e=await q.evaluate(()=>live()[0]);assert.deepEqual([e.elbow,e.shoulder,e.knee,e[om],e.arm],[4,0,2,0,undefined]);assert.deepEqual(e.zplus.sort(),['elbow','knee',om].sort());
 // la fois d'après : seulement celles qui faisaient mal
 await q.click('[data-type=renfo]');await q.selectOption('#addex','Face pull');assert.deepEqual(await Z(),S('elbow','knee','shoulder'));await q.click('[data-type=pompes]');assert(!(await Z()).includes('knee'));
 // modifier une ancienne séance garde ses valeurs
 await onglet(q,'log');await q.click('#history [data-edit]');assert.deepEqual(await q.evaluate(()=>['elbow','knee','shoulder'].map(z=>document.getElementById(z).value)),['4','2','0']);await q.click('#save');e=await q.evaluate(()=>live()[0]);assert.deepEqual([e.elbow,e.knee,e[om]],[4,2,0]);
 // étirements : hanche, et genou avec les fentes
 await onglet(q,'add');await q.click('[data-type=etirements]');await q.selectOption('#addex','Grenouille');assert.deepEqual(await Z(),['hip']);await q.selectOption('#addex','Fente latérale');assert.deepEqual(await Z(),S('hip','knee'));
 await q.fill('#hip','3.5');await q.click('#save');
 // bras de fer : la table compte toujours, l'exercice ajoute
 await q.click('[data-type=bras]');assert.deepEqual(await Z(),S('arm','elbow'));await q.selectOption('#addex','Iso cupping');assert.deepEqual(await Z(),S('arm','elbow','fingers','wrist'));
 // le lendemain, le réveil demande aussi ce qui a fait mal
 await q.clock.setFixedTime(new Date('2027-01-06T08:00:00'));await q.evaluate(()=>render());assert((await q.textContent('#matin')).includes('hanche'),await q.textContent('#matin'));await q.click('[data-matin=rien]');
 assert.equal(await q.evaluate(()=>live().find(e=>e.type==='reveil').hip),0);
 // la fiche : zones déduites, suivent les muscles, puis choisies à la main
 await onglet(q,'lib');await q.click('#libcats [data-cat=renfo]');const ex=q.locator('#lib details:has(b:text-is("Triceps poulie"))');await ex.locator('summary').first().click();await ex.locator('[data-edit]').click();
 const coche=()=>q.locator('[data-dz]:checked').evaluateAll(l=>l.map(c=>c.dataset.dz).sort());assert.deepEqual(await coche(),['elbow']);await q.click('[data-muscle=epaules]');assert.deepEqual(await coche(),['elbow','shoulder']);
 await q.click('details.travail:has([data-dz]) summary');await q.check('[data-dz=wrist]');await q.click('#lib [data-act=save]');assert((await q.evaluate(()=>zonesExo('renfo','Triceps poulie'))).includes('wrist'));
 assert.deepEqual(errors,[]);console.log('OK zones');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
