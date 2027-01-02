const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8778,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],q=await (await br.newContext({viewport:{width:360,height:780},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'})).newPage();q.on('pageerror',e=>errors.push(e.message));
 await q.clock.setFixedTime(new Date('2027-03-11T12:00:00'));await q.goto('http://localhost:8778/');
 await q.evaluate(()=>{const add=(date,type,x)=>{const id='h'+date+type;data.entries[id]={id,type,date,createdAt:1,updatedAt:1,note:'',...x};};
  for(let n=0;n<100;n++){const d=addDays(today(),-n);add(d,'reveil',{arm:0,elbow:0,wrist:0});if(n%2===0)add(d,'pompes',{count:10,sets:1});if(n%3===0)add(d,'tractions',{kind:'volume',grip:'Neutre',load:5,sets:4,reps:3});}persist();render();});
 await onglet(q,'log');const h=q.locator('#history'),pli=k=>q.locator(`[data-pli="${k}"]`),on=k=>pli(k).evaluate(d=>d.open),clic=k=>pli(k).locator('summary').first().click();
 // au départ : cette semaine, aujourd'hui et hier ouverts, le reste plié
 assert.deepEqual(await q.$$eval('#history [data-pli]',l=>l.filter(d=>d.open).map(d=>d.dataset.pli)),['s2027-03-08','j2027-03-11','j2027-03-10']);
 assert.deepEqual(await q.$$eval('#history>details>summary>b',l=>l.map(b=>b.textContent)),['Cette semaine','Semaine dernière','22 févr. au 28 févr.','15 févr. au 21 févr.','Début février 2027','Janvier 2027','Décembre 2026']);
 assert((await pli('s2027-03-08').locator('summary').first().textContent()).includes('3 jours · 4 séances · 24 tractions'),await pli('s2027-03-08').locator('summary').first().textContent());
 assert((await pli('j2027-03-09').textContent()).includes('Pompes'));if(process.env.SHOTS)await q.screenshot({path:process.env.SHOTS+'/hist1.png',fullPage:true});
 // un mois se remplit quand on l'ouvre, et tout reste comme on l'a laissé après une synchro
 assert.equal(await pli('m2027-01').locator('.item').count(),0);await clic('m2027-01');await pli('s2027-01-11').waitFor();await clic('s2027-01-11');await clic('j2027-01-14');await clic('j2027-03-11');await q.waitForTimeout(80);
 await q.evaluate(()=>render());await q.waitForTimeout(80);assert.deepEqual([await on('m2027-01'),await on('s2027-01-11'),await on('j2027-01-14'),await on('j2027-03-11'),await on('j2027-03-10')],[true,true,true,false,true]);
 if(process.env.SHOTS)await q.screenshot({path:process.env.SHOTS+'/hist2.png',fullPage:true});
 // modifier une vieille séance marche toujours
 await pli('j2027-01-14').locator('[data-edit]').first().click();assert(await q.isVisible('#cancel'));await q.click('#cancel');
 // le lendemain, avant-hier se plie tout seul
 await q.clock.setFixedTime(new Date('2027-03-12T12:00:00'));await q.evaluate(()=>render());assert.equal(await on('j2027-03-10'),false);
 assert.equal(await q.evaluate(()=>Object.keys(data.entries).length),184);
 assert.deepEqual(errors,[]);console.log('OK historique');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
