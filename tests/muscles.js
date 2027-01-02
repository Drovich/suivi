const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8771,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await q.clock.setFixedTime(new Date('2027-01-14T19:00:00'));await q.goto('http://localhost:8771/');
 const row=(kind,m)=>q.locator(`#musclebox [data-k="m:${kind}:${m}"]`), value=async(kind,m)=>(await row(kind,m).locator('summary b').textContent()).trim();
 await q.click('[data-type=etirements]');await q.click('#templates button:has-text("Écart avant-arrière")');await q.click('#save');
 await q.click('[data-type=pompes]');await q.fill('#psets','3');await q.fill('#preps','10');await q.click('#save');
 await onglet(q,'log');
 // par côté : la moitié du temps effectif ; les groupes visés restent affichés à zéro
 assert.equal(await value('stretch','flechH'),'2,5 min');assert.equal(await value('stretch','ischios'),'2,5 min');assert.equal(await value('stretch','quadri'),'45 s');
 assert.equal(await value('stretch','adduct'),'0 s');
 assert.equal(await value('force','pecs'),'75 s');assert.equal(await value('force','epaules'),'38 s');assert.equal(await value('force','biceps'),'0 s');
 await row('stretch','flechH').locator('summary').click();assert(await row('stretch','flechH').locator('.mweeks').isVisible());
 await q.click('#musclebox [data-k="m:targets:stretch"] summary');await q.uncheck('#musclebox input[data-g=target-stretch][value=adduct]');assert.equal(await row('stretch','adduct').count(),0);
 // les prioritaires d'abord, même à zéro ; le temps pondéré par l'intensité au carré
 const order=await q.$$eval('#musclebox [data-k^="m:force:"]',l=>l.map(e=>e.dataset.k.split(':')[2]));assert(order.indexOf('biceps')<order.indexOf('pecs'),order.join());assert.equal(await value('force','biceps'),'0 s');
 assert((await row('force','pecs').textContent()).includes('pondéré par l’intensité : 19 s'));
 await q.click('#musclebox [data-k="m:targets:force"] summary');await q.uncheck('#musclebox input[data-g=target-force][value=biceps]');assert.equal(await row('force','biceps').count(),0);
 assert.equal(await row('stretch','adduct').count(),0);
 await q.screenshot({path:'/tmp/t/mus.png',fullPage:true});
 // une fiche modifiée recalcule aussi le passé
 await onglet(q,'lib');await q.click('#libcats [data-cat=renfo]');await q.click('#lib summary:has-text("Pompes")');await q.locator('#lib details[open] button:has-text("Modifier")').click();
 await q.click('#lib [data-muscle=biceps]');await q.click('#lib [data-muscle=pecs]');
 assert.equal(await q.textContent('#lib [data-muscle=pecs]'),'Pectoraux ½');
 await q.screenshot({path:'/tmp/t/mus2.png',fullPage:true});
 await q.click('#lib [data-act=save]');await onglet(q,'log');
 assert.equal(await value('force','biceps'),'75 s');assert.equal(await value('force','pecs'),'38 s');
 // sans max : rien ; avec un max : pourcentage et temps lourd
 assert(!(await q.textContent('#tab-log')).includes('du max)'));
 await onglet(q,'lib');await q.click('#libcats [data-cat=bras]');await q.click('#lib summary:has-text("Pronation lente")');await q.locator('#lib details[open] button:has-text("Modifier")').click();
 await q.fill('#lib [data-d=max]','20');await q.click('#lib [data-act=save]');
 await onglet(q,'add');await q.click('[data-type=bras]');await q.selectOption('#addex','Pronation lente');
 await q.fill('#exlist input[data-f=sets]','5');await q.fill('#exlist input[data-f=reps]','4');await q.fill('#exlist input[data-f=load]','18');
 assert.equal(await q.textContent('.run[data-k="0"] [data-pct]'),'Charge : 90 % du max');
 await q.click('#save');
 await q.click('[data-type=tractions]');await q.selectOption('#kind','test');await q.selectOption('#grip','Neutre');await q.fill('#load','20');await q.click('#save');
 await q.selectOption('#kind','volume');await q.selectOption('#grip','Neutre');await q.fill('#load','5');await q.fill('#sets','3');await q.fill('#reps','4');
 assert.equal(await q.textContent('.run[data-k="main"] [data-pct]'),'Charge : 85 % du max');await q.click('#save');
 await onglet(q,'log');const h=await q.textContent('#history');assert(h.includes('Pronation lente 5×4 à 18 kg (90 % du max)')&&h.includes('à +5 kg (85 % du max)'),h);
 assert((await row('force','pronat').textContent()).includes('dont lourd : 2 min'));assert(!(await row('force','triceps').textContent()).includes('lourd'));
 // le max survit à « Revenir à l'original »
 await onglet(q,'lib');await q.locator('#lib details[open] button:has-text("Modifier")').first().click();await q.click('#lib [data-act=reset]');
 assert((await q.locator('#lib details:has(summary:has-text("Pronation lente"))').first().textContent()).includes('Max mesuré'));
 await onglet(q,'log');await row('force','pronat').locator('summary').click();await q.screenshot({path:'/tmp/t/max.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('OK muscles');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
