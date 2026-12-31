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
 await q.reload();await wait(1);assert.equal(await q.inputValue('#sets'),'5');assert.equal((await all()).length,1);
 assert((await q.textContent('.run[data-k="main"] [data-sets]')).includes('2 / 5'));assert((await q.textContent('.run[data-k="main"] [data-sets]')).includes('2:10'));
 await q.screenshot({path:'/tmp/t/run1.png'});
 await q.click('#save');e=(await all())[0];assert.equal((await all()).length,1);assert.equal(e.series.length,2);assert(!e.n);assert.equal(e.arm===undefined,false);
 // étirements : tenue visée en couleur, temps mesuré
 await q.click('[data-type=etirements]');await q.selectOption('#addex','Grenouille');
 await q.fill('#exlist input[data-i="0"][data-f=sets]','2');await q.fill('#exlist input[data-i="0"][data-f=reps]','45');
 await tap(0,'go');await wait(20);assert((await live(0)).includes('0:20 / 0:45'));assert((await cls(0)).includes('wait'));
 await wait(30);assert((await cls(0)).includes('reached'));await tap(0,'done');
 // enchaînement sans repos sur un autre exercice, puis retour
 await q.selectOption('#addex','Fente basse');await q.fill('#exlist input[data-i="1"][data-f=reps]','30');await tap(1,'done');await tap(0,'done');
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
 assert.deepEqual(errors,[]);console.log('OK runs');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
