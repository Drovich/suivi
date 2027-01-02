const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8781,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],q=await (await br.newContext({viewport:{width:360,height:780},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'})).newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const at=t=>q.clock.setFixedTime(new Date(t)), txt=s=>q.textContent(s), vis=s=>q.isVisible(s);
 const all=()=>q.evaluate(()=>live());
 const done=()=>q.click('.run[data-k=main] [data-run=done]');
 const shot=async n=>{if(process.env.SHOTS)await q.screenshot({path:`${process.env.SHOTS}/${n}.png`,fullPage:true});};
 await at('2027-01-05T07:00:00');await q.goto('http://localhost:8781/');
 // pompes : démarrer, deux séries, terminer
 await q.click('[data-type=pompes]');await q.click('#go');assert(await vis('#chrono'));
 await q.fill('#preps','5');await done();await at('2027-01-05T07:02:00');await done();
 await at('2027-01-05T07:05:00');await q.click('[data-type=bloc]');await q.click('#chrono-stop');
 let r=await txt('#recap');assert(r.includes('Récapitulatif · Pompes'),r);assert(r.includes('2 × 5 reps'),r);assert(r.includes('5:00'),r);assert(r.includes('repos'),r);
 assert(await vis('#zones'));assert(await vis('#note'));assert(!(await vis('#preps')));assert(!(await vis('#types')));assert(!(await vis('#date')));assert.equal(await txt('#save'),'Enregistrer la séance');
 await shot('bilan_pompes');
 await q.click('[data-bilan-retour]');assert(await vis('#preps'));assert.equal(await txt('#recap'),'');
 await q.click('#chrono-stop');assert((await txt('#recap')).includes('2 × 5 reps'));
 await q.fill('#note','ok');await q.click('#save');assert(!(await vis('#chrono')));assert(await vis('#types'));assert.equal(await txt('#recap'),'');
 let l=await all();assert.equal(l.length,1);assert.equal(l[0].count,10);assert.equal(l[0].duration,5);assert.equal(l[0].note,'ok');assert(!l[0].open&&l[0].start&&l[0].end);
 // tractions : deux prises dans la même séance
 await at('2027-01-05T18:00:00');await q.click('[data-type=tractions]');await q.click('#go');
 await q.selectOption('#grip','Neutre');await q.fill('#load','1');await q.fill('#reps','5');await q.fill('#sets','3');await done();await at('2027-01-05T18:03:00');await done();
 await at('2027-01-05T18:08:00');await q.selectOption('#grip','Pronation');await q.fill('#reps','4');await q.fill('#sets','2');await done();await at('2027-01-05T18:11:00');await done();
 await q.selectOption('#grip','Large'); // changé sans série derrière
 await at('2027-01-05T18:20:00');await q.click('#chrono-stop');
 r=await txt('#recap');assert(r.includes('Volume neutre +1 kg'),r);assert(r.includes('Volume pronation +1 kg'),r);assert(r.includes('2 × 4 reps'),r);assert(r.includes('18 reps'),r);assert(!r.includes('large'),r);
 await shot('bilan_tractions');
 await q.click('#save');l=(await all()).filter(e=>e.type==='tractions');assert.equal(l.length,2);assert(l.every(e=>!e.open&&e.duration>0));assert.equal(l.reduce((n,e)=>n+e.duration,0),20);
 // étirements : un exercice prévu et pas validé est signalé, et peut être retiré
 await at('2027-01-05T21:00:00');await q.click('[data-type=etirements]');await q.click('#go');
 await q.evaluate(()=>{moves.push(newMove('Grenouille'),newMove('Écart assis'));for(const m of moves){m.sets=2;m.reps=45;}drawMoves();});
 await q.click('.run[data-k="0"] [data-run=done]');await at('2027-01-05T21:06:00');await q.click('#chrono-stop');
 r=await txt('#recap');assert(r.includes('Grenouille')&&r.includes('Écart assis')&&r.includes('compté comme fait'),r);assert.equal(await q.locator('[data-bilan-rm]').count(),1);
 await shot('bilan_etirements');
 await q.click('[data-bilan-rm]');assert(!(await txt('#recap')).includes('Écart assis'));await q.click('#save');
 const e=(await all()).find(x=>x.type==='etirements');assert.deepEqual(e.ex.map(x=>x.name),['Grenouille']);assert.equal(e.duration,6);
 // sans rien de noté : le chrono seul ; reprendre ferme le récapitulatif
 await q.click('[data-type=course]');await q.click('#go');await at('2027-01-05T21:40:00');await q.click('#chrono-stop');
 assert((await txt('#recap')).includes('Aucune série'));assert(await vis('#distance'));await q.click('#chrono-resume');assert.equal(await txt('#recap'),'');assert(await vis('#types'));
 await q.click('#chrono-drop');await q.click('#chrono-drop');await q.click('[data-type=bras]');await q.click('#go');await at('2027-01-05T23:40:00');await q.click('#chrono-stop');
 assert(await vis('#tags'));assert(await vis('#maxEfforts'));assert(!(await vis('#addex')));
 assert.deepEqual(errors,[]);console.log('OK bilan');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
