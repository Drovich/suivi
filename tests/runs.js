const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8769,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 let now=new Date('2027-01-12T19:00:00').getTime();
 const wait=async s=>{now+=s*1000;await q.clock.setFixedTime(now);await q.waitForTimeout(650);};
 const all=()=>q.evaluate(()=>Object.values(JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>localStorage.getItem(k).includes('"entries"')))).entries).filter(e=>!e.deleted));
 const live=k=>q.textContent(`.run[data-k="${k}"] [data-live]`), cls=k=>q.getAttribute(`.run[data-k="${k}"] [data-live]`,'class');
 const tap=(k,a)=>q.click(`.run[data-k="${k}"] [data-run=${a}]`);
 await wait(0);await q.goto('http://localhost:8769/');
 // tractions : deux boutons, repos visé, vitesse mesurée
 await q.fill('#sets','5');await q.fill('#reps','4');await q.fill('#load','2');await q.fill('#setq','120');
 await tap('main','go');await wait(16);assert((await live('main')).includes('en cours 0:16'));
 await tap('main','done');assert.equal(await q.inputValue('#setsec'),'4');
 await wait(60);assert((await live('main')).includes('1:00 / 2:00'));assert((await cls('main')).includes('wait'));
 await wait(70);assert((await cls('main')).includes('reached'));
 await tap('main','go');await wait(12);await tap('main','done');
 let e=(await all())[0];assert.equal(e.sets,2);assert.equal(e.n,5);assert.equal(e.count,8);assert.equal(e.q,120);
 assert.equal(await q.inputValue('#sets'),'2');
 await q.reload();await wait(1);assert.equal(await q.inputValue('#sets'),'2');assert.equal((await all()).length,1);
 assert((await q.textContent('.run[data-k="main"] [data-sets]')).includes('2 / 5'));assert((await q.textContent('.run[data-k="main"] [data-sets]')).includes('2:10'));
 await q.screenshot({path:'/tmp/t/run1.png'});
 // changer de lest remet le compte à zéro, revenir le retrouve
 await q.fill('#load','3');assert.equal(await q.inputValue('#sets'),'');await q.fill('#load','2');
 // détail dépliable : totaux, correction d'une série, suppression
 await q.click('#seancedetail summary');
 assert((await q.textContent('#seancedetail summary')).includes('sous tension 0:28'));assert((await q.textContent('#seancedetail summary')).includes('repos 2:10'));
 const cell=(i,f)=>`#seancedetail input[data-i="${i}"][data-f="${f}"]`;
 assert.equal(await q.inputValue(cell(0,'p')),'4');assert.equal(await q.inputValue(cell(1,'w')),'130');
 await q.fill(cell(1,'w'),'90');await q.press(cell(1,'w'),'Enter');await wait(1);
 assert((await q.textContent('#seancedetail summary')).includes('repos 1:30'));assert.equal((await all()).length,1,'Entrée n’enregistre pas la séance');
 await q.fill(cell(0,'r'),'3');await q.click(cell(0,'p'));await wait(1);
 assert.equal((await all())[0].count,7);assert(await q.locator(cell(0,'p')).evaluate(x=>x===document.activeElement),'la case suivante garde le curseur');
 await q.locator('#seancedetail [data-rmset]').nth(1).click();await q.locator('#seancedetail [data-rmset]').nth(1).click();await wait(1);
 assert.equal((await all())[0].series.length,1);assert.equal(await q.inputValue('#sets'),'1');
 await tap('main','done');await wait(1);assert.equal((await all())[0].series.length,2);
 await q.screenshot({path:'/tmp/t/det1.png',fullPage:true});
 await q.click('#save');e=(await all())[0];assert.equal((await all()).length,1);assert.equal(e.series.length,2);assert(!e.n);assert.equal(e.arm===undefined,false);
 // étirements : tenue visée en couleur, temps mesuré
 await q.click('[data-type=etirements]');await q.selectOption('#addex','Grenouille');
 await q.fill('#exlist input[data-i="0"][data-f=sets]','2');await q.fill('#exlist input[data-i="0"][data-f=reps]','45');
 await tap(0,'go');await wait(20);assert((await live(0)).includes('0:20 / 0:45'));assert((await cls(0)).includes('wait'));
 await wait(30);assert((await cls(0)).includes('reached'));await tap(0,'done');
 // enchaînement sans repos sur un autre exercice, puis retour
 await q.selectOption('#addex','Fente basse');await q.fill('#exlist input[data-i="1"][data-f=reps]','30');await wait(5);await tap(1,'done');await wait(10);
 // circuit : un seul gros chrono, sur le dernier exercice fait
 assert((await live(1)).startsWith('Repos'));assert((await live(0)).startsWith('récup'));assert((await cls(0)).includes('aside'));
 await tap(0,'go');await wait(1);assert((await live(1)).startsWith('récup'));await tap(0,'go');
 await tap(0,'done');
 e=(await all()).find(x=>x.type==='etirements');assert.equal(e.ex[0].log.length,2);assert.equal(e.ex[0].log[0].r,50);assert.equal(e.ex[1].log[0].h,60);assert.equal(e.duration,3);
 await q.reload();await wait(1);await q.click('[data-type=etirements]');
 assert.equal(await q.locator('.run').count(),3);assert.equal(await q.inputValue('#exlist input[data-i="0"][data-f=sets]'),'2');
 await tap(1,'undo');e=(await all()).find(x=>x.type==='etirements');assert(!e.ex[1].log);
 await q.screenshot({path:'/tmp/t/run2.png',fullPage:true});
 await q.click('#save');assert.equal((await all()).filter(x=>x.type==='etirements').length,1);
 // modification depuis l'historique : le détail reste
 await q.click('[data-tab=log]');await q.evaluate(()=>document.querySelectorAll('#history details').forEach(d=>d.open=true));
 await q.locator('#history .item:has-text("Étirements") [data-edit]').click();await q.click('#save');
 e=(await all()).find(x=>x.type==='etirements');assert.equal(e.ex[0].log.length,2);assert.equal((await all()).length,2);
 // depuis l'historique
 await q.click('[data-tab=log]');await q.evaluate(()=>document.querySelectorAll('#history details').forEach(d=>d.open=true));await wait(1);
 const card=q.locator('#history .item:has-text("Tractions")');
 await card.locator('input[data-f=r]').first().fill('6');await card.locator('input[data-f=r]').first().press('Tab');await wait(1);
 assert.equal((await all()).find(x=>x.type==='tractions').series[0].r,6);assert((await card.textContent()).includes('Détail'));
 await q.screenshot({path:'/tmp/t/det2.png',fullPage:true});
 // bloc : chaque bloc chronométré, avec son repos
 await q.click('[data-tab=add]');await q.click('[data-type=bloc]');assert.equal(await q.textContent('.run[data-k="main"] [data-run=done]'),'✓ Bloc fait');assert(!(await q.isVisible('#setsec')));
 await tap('main','go');await wait(40);await tap('main','done');await wait(120);await tap('main','go');await wait(30);await tap('main','done');
 assert((await q.textContent('.run[data-k="main"] [data-sets]')).includes('Blocs : 2'));
 await q.click('#seancedetail summary');const sum=await q.textContent('#seancedetail summary');assert(sum.includes('en bloc 1:10')&&sum.includes('repos 2:00'),sum);
 await q.click('#save');await q.click('[data-tab=log]');assert((await q.textContent('#history')).includes('2 blocs'));
 // séance saisie d'un coup : le détail est reconstitué, puis corrigeable
 await q.click('[data-tab=add]');await q.click('[data-type=pompes]');await q.fill('#psets','3');await q.fill('#preps','10');await q.click('#save');await q.click('[data-tab=log]');
 const p=q.locator('#history .item:has-text("3×10 pompes")');await p.locator('summary').click();
 assert((await p.locator('summary').textContent()).includes('sous tension ~1:15'));assert.equal(await p.locator('input[data-f=r]').count(),3);
 await p.locator('input[data-f=r]').nth(2).fill('8');await p.locator('input[data-f=r]').nth(2).press('Tab');await wait(1);
 let x=(await all()).find(y=>y.type==='pompes');assert.equal(x.count,28);assert.equal(x.series.length,3);
 // une séance en cours ne compte pas les exercices pas encore faits
 await q.click('[data-tab=add]');await q.click('[data-type=renfo]');await q.selectOption('#addex','Face pull');await q.selectOption('#addex','Triceps poulie');
 await q.fill('#exlist input[data-i="0"][data-f=reps]','12');await q.fill('#exlist input[data-i="1"][data-f=reps]','12');await tap(0,'done');
 x=(await all()).find(y=>y.type==='renfo');assert(x.open);await q.click('[data-tab=log]');
 const r=await q.locator('#history .item:has-text("Renfo")').textContent();assert(r.includes('Face pull')&&!r.includes('Triceps'),r);
 await q.screenshot({path:'/tmp/t/det3.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('OK runs');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
