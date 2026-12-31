const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8768,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await q.clock.setFixedTime(new Date('2027-01-07T19:00:00'));await q.goto('http://localhost:8768/');
 await q.click('[data-type=etirements]');await q.click('#templates button:has-text("Écart avant-arrière")');
 // 2×45 + 2×45 + 2×30, chaque fois des deux côtés = 480 s
 await q.waitForFunction(()=>document.querySelector('#tension').textContent.includes('8 min'));
 assert.equal(await q.inputValue('#duration'),'8');
 await q.fill('#exlist input[data-i="0"][data-f="reps"]','90');
 await q.waitForFunction(()=>document.querySelector('#duration').value==='11');
 await q.click('#save');await q.click('[data-tab=log]');
 assert((await q.textContent('#history')).includes('11 min · effectif ~11 min'));
 // secondes par répétition : réglée dans la fiche, pré-remplie, puis modifiable pendant la séance
 await q.click('[data-tab=lib]');await q.click('#libcats [data-cat=renfo]');
 await q.click('#lib summary:has-text("Élastique rising")');await q.locator('#lib details[open] button:has-text("Modifier")').click();
 assert.equal(await q.inputValue('#lib [data-d=tempo]'),'1.5');await q.fill('#lib [data-d=tempo]','2');await q.click('#lib [data-act=save]');
 await q.click('[data-tab=add]');await q.click('[data-type=renfo]');await q.selectOption('#addex','Élastique rising');
 assert.equal(await q.inputValue('#exlist input[data-f=p]'),'2');
 await q.fill('#exlist input[data-f=sets]','3');await q.fill('#exlist input[data-f=reps]','20');await q.fill('#exlist input[data-f=p]','1');
 await q.waitForFunction(()=>document.querySelector('#tension').textContent.includes('60 s'));
 await q.click('[data-type=pompes]');assert.equal(await q.inputValue('#setsec'),'2.5');
 await q.fill('#preps','10');await q.fill('#setsec','1');await q.click('#serie [data-run=done]');
 await q.clock.setFixedTime(new Date('2027-01-07T19:01:00'));await q.click('#serie [data-run=done]');
 await q.click('[data-tab=log]');assert((await q.textContent('#history')).includes('repos ~0:50'));
 assert.deepEqual(errors,[]);console.log('OK tension');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
