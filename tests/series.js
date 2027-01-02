const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8767,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const at=t=>q.clock.setFixedTime(new Date(t)), val=s=>q.inputValue(s), txt=s=>q.textContent(s);
 const all=()=>q.evaluate(()=>Object.values(JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>localStorage.getItem(k).includes('"entries"')))).entries).filter(e=>!e.deleted));
 await at('2027-01-20T08:00:00');await q.goto('http://localhost:8767/');
 await q.click('[data-type=pompes]');await q.fill('#preps','10');await q.click('#serie [data-run=done]');
 assert.equal((await all()).length,1,'enregistrée dès la première série');assert.equal(await val('#psets'),'1');
 await at('2027-01-20T08:01:30');await q.reload();await q.click('[data-type=pompes]');
 assert((await txt('#serie [data-live]')).includes('1:30'));assert.equal(await val('#preps'),'10');
 await q.click('#serie [data-run=done]');await at('2027-01-20T08:03:00');await q.fill('#preps','5');await q.click('#serie [data-run=done]');
 let e=(await all())[0];assert.equal(e.count,25);assert.equal(e.series.length,3);assert.equal(e.sets,3);assert.equal(e.reps,null);
 await q.screenshot({path:'/tmp/t/serie.png'});
 await q.click('#serie [data-run=done]');await q.click('#serie [data-run=undo]');assert.equal((await all())[0].count,25);
 await q.click('#save');let list=await all();assert.equal(list.length,1,'pas de doublon');assert.equal(list[0].count,25);
 assert.equal(await txt('#serie [data-sets]'),'');assert((await txt('#history')).includes('25 pompes · repos ~1:05'));
 // modifier sans toucher aux totaux garde le détail ; les retaper le remplace
 const edit=async()=>{await onglet(q,'log');await q.evaluate(()=>document.querySelectorAll('#history details').forEach(d=>d.open=true));await q.click('#history [data-edit]');};
 await edit();await q.click('#save');assert.equal((await all())[0].series.length,3);
 await edit();await q.fill('#preps','40');await q.click('#save');e=(await all())[0];assert(!e.series);assert.equal(e.count,120);
 // saisie classique inchangée
 await onglet(q,'add');await q.click('[data-type=pompes]');await q.fill('#psets','2');await q.fill('#preps','8');await q.click('#save');
 assert.equal((await all()).filter(x=>x.count===16).length,1);
 assert.deepEqual(errors,[]);console.log('OK series');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
