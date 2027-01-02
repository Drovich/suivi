const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=require('path').join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8765,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[];
 // 1. saisie + synchro (API GitHub simulée)
 let remote=null,sha=0,conflicts=1,puts=0;
 const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 await ctx.route('https://api.github.com/**',async route=>{const q=route.request();const h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,PUT'};
  if(q.method()==='OPTIONS')return route.fulfill({status:204,headers:h});
  if(q.method()==='GET')return remote?route.fulfill({status:200,headers:h,contentType:'application/json',body:JSON.stringify({sha:'s'+sha,content:Buffer.from(remote).toString('base64')})}):route.fulfill({status:404,headers:h,body:'{}'});
  const b=JSON.parse(q.postData());puts++;
  if(conflicts-->0||(remote&&b.sha!=='s'+sha))return route.fulfill({status:409,headers:h,body:'{}'});
  remote=Buffer.from(b.content,'base64').toString();sha++;route.fulfill({status:200,headers:h,body:'{}'});});
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/40[49]/.test(m.text()))errors.push(m.text())});
 await page.clock.setFixedTime(new Date('2027-01-05T19:00:00'));
 await page.goto('http://localhost:8765/');
 assert.equal(await page.inputValue('#load'),'1');assert.equal(await page.inputValue('#grip'),'Neutre');
 await page.fill('#sets','6');await page.fill('#reps','2');await page.fill('#arm','2');await page.fill('#note','séance facile é ✓ <b>x</b>');
 await page.screenshot({path:'add.png'});
 await page.click('#save');
 await onglet(page,'set');await page.fill('#owner','moi');await page.fill('#repo','suivi-data');await page.fill('#token','tok');await page.click('#connect');
 await page.waitForFunction(()=>document.querySelector('#sync').textContent.startsWith('synchronisé'));
 assert(puts===2,'conflit puis succès');assert(remote.includes('séance facile é ✓'));assert(!remote.includes('tok'));
 // une entrée venue d'un autre appareil est fusionnée
 const r=JSON.parse(remote);r.entries.zz={id:'zz',type:'reveil',date:'2027-01-05',arm:3,elbow:'ok',note:'',createdAt:1,updatedAt:1};remote=JSON.stringify(r);sha++;
 await page.click('#connect');await page.waitForTimeout(600);
 await onglet(page,'week');
 assert((await page.textContent('#week')).includes('12 / 52'));
 await page.screenshot({path:'week.png',fullPage:true});
 await onglet(page,'log');await page.screenshot({path:'log.png',fullPage:true});
 assert((await page.textContent('#history')).includes('<b>x</b>'));
 // validation -> semaine 2 la semaine suivante ; non-validation -> répétée
 await onglet(page,'week');await page.click('text=Valider cette semaine');await page.waitForTimeout(400);
 await page.clock.setFixedTime(new Date('2027-01-12T08:00:00'));await onglet(page,'week');
 assert((await page.textContent('#week .big')).includes('Semaine 2'));
 await page.clock.setFixedTime(new Date('2027-01-19T08:00:00'));await onglet(page,'week');
 assert((await page.textContent('#week')).includes('était-elle réussie'));await page.click('text=À répéter');
 assert((await page.textContent('#week .big')).includes('Semaine 2'));
 // suppression propagée
 await onglet(page,'log');await page.evaluate(()=>document.querySelectorAll('#history details').forEach(d=>d.open=true));const b=page.locator('[data-del=zz]');await b.click();await page.locator('[data-del=zz]').click();await page.waitForTimeout(600);
 assert(JSON.parse(remote).entries.zz.deleted);
 // 2. hors ligne avec le service worker
 const c2=await br.newContext({viewport:{width:390,height:844}});const p2=await c2.newPage();p2.on('pageerror',e=>errors.push(e.message));
 await p2.goto('http://localhost:8765/');await p2.evaluate(()=>navigator.serviceWorker.ready);await p2.waitForTimeout(800);
 await c2.setOffline(true);await p2.reload();
 await p2.fill('#load','1');await p2.fill('#sets','3');await p2.fill('#reps','2');await p2.click('#save');await p2.reload();
 await onglet(p2,'log');assert((await p2.textContent('#history')).includes('3×2'));
 await p2.screenshot({path:'offline.png'});
 console.log('OK',{puts},errors);await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
