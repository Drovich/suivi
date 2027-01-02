const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8766,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const at=t=>q.clock.setFixedTime(new Date(t)), val=s=>q.inputValue(s), txt=s=>q.textContent(s);
 const saved=()=>q.evaluate(()=>Object.values(JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k!=='suivi-chrono'&&localStorage.getItem(k).includes('"entries"')))).entries));
 await at('2027-01-05T19:00:00');await q.goto('http://localhost:8766/');
 assert(!(await q.isVisible('#go')),'pas de durée pour les tractions');
 await q.click('[data-type=bloc]');await q.click('#go');assert(await q.isVisible('#chrono'));assert(!(await q.isVisible('#go')));
 await at('2027-01-05T20:12:00');await q.reload();   // l'appli a été fermée entre-temps
 assert((await txt('#chrono-text')).includes('1:12:00'));
 await onglet(q,'log');await q.click('#chrono-stop');
 assert.equal(await val('#duration'),'72');
 await q.click('#chrono-resume');assert.equal(await val('#duration'),'');
 await q.click('#chrono-stop');assert.equal(await val('#duration'),'72');
 await q.screenshot({path:'/tmp/t/chrono.png'});
 await q.click('#save');assert(!(await q.isVisible('#chrono')));
 let e=(await saved())[0];assert.equal(e.duration,72);assert(e.start&&e.end);
 // enregistrer sans appuyer sur Terminer
 await q.click('[data-type=renfo]');await q.click('#go');await at('2027-01-05T20:42:00');await q.click('#save');
 e=(await saved()).find(x=>x.type==='renfo');assert.equal(e.duration,30);assert(!(await q.isVisible('#chrono')));
 // chrono oublié : pas de durée inventée
 await q.click('[data-type=course]');await q.click('#go');await at('2027-01-06T08:00:00');await q.reload();await q.click('#chrono-stop');
 assert.equal(await val('#duration'),'');assert((await txt('#msg')).includes('toi-même'));
 await q.click('#chrono-drop');assert(await q.isVisible('#chrono'));await q.click('#chrono-drop');assert(!(await q.isVisible('#chrono')));
 assert.deepEqual(errors,[]);console.log('OK chrono');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
