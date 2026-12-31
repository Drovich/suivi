const { chromium } = require('playwright');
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
 await page.click('[data-tab=set]');await page.fill('#owner','moi');await page.fill('#repo','suivi-data');await page.fill('#token','tok');await page.click('#connect');
 await page.waitForFunction(()=>document.querySelector('#sync').textContent.startsWith('synchronisé'));
 assert(puts===2,'conflit puis succès');assert(remote.includes('séance facile é ✓'));assert(!remote.includes('tok'));
 // une entrée venue d'un autre appareil est fusionnée
 const r=JSON.parse(remote);r.entries.zz={id:'zz',type:'reveil',date:'2027-01-05',arm:3,elbow:'ok',note:'',createdAt:1,updatedAt:1};remote=JSON.stringify(r);sha++;
 await page.click('#connect');await page.waitForTimeout(600);
 await page.click('nav [data-tab=week]');
 assert((await page.textContent('#week')).includes('12 / 52'));
 await page.screenshot({path:'week.png',fullPage:true});
 await page.click('nav [data-tab=log]');await page.screenshot({path:'log.png',fullPage:true});
 assert((await page.textContent('#history')).includes('<b>x</b>'));
 // validation -> semaine 2 la semaine suivante ; non-validation -> répétée
 await page.click('nav [data-tab=week]');await page.click('text=Valider cette semaine');await page.waitForTimeout(400);
 await page.clock.setFixedTime(new Date('2027-01-12T08:00:00'));await page.click('nav [data-tab=week]');
 assert((await page.textContent('#week .big')).includes('Semaine 2'));
 await page.clock.setFixedTime(new Date('2027-01-19T08:00:00'));await page.click('nav [data-tab=week]');
 assert((await page.textContent('#week')).includes('était-elle réussie'));await page.click('text=À répéter');
 assert((await page.textContent('#week .big')).includes('Semaine 2'));
 // suppression propagée
 await page.click('nav [data-tab=log]');const b=page.locator('[data-del=zz]');await b.click();await page.locator('[data-del=zz]').click();await page.waitForTimeout(600);
 assert(JSON.parse(remote).entries.zz.deleted);
 // 3. nouveautés
 const c3=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});const p=await c3.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.clock.setFixedTime(new Date('2026-12-29T23:00:00'));await p.goto('http://localhost:8765/');
 for(const [d,l,g] of [['2027-01-04','1','Neutre'],['2027-02-01','5','Supination'],['2027-02-22','7','Pronation'],['2027-03-15','10','Neutre']]){await p.fill('#date',d);assert.equal(await p.inputValue('#load'),l,d);assert.equal(await p.inputValue('#grip'),g,d);}
 console.log(await p.textContent('#plan'));
 await p.fill('#date','2027-01-05');
 for(let i=0;i<8;i++){await p.fill('#date','2027-01-05');await p.fill('#sets','1');await p.fill('#reps','2');await p.click('#save');}
 await p.click('[data-type=renfo]');await p.click('text=Antagonistes lundi');await p.fill('[data-i="0"][data-f=load]','2');await p.screenshot({path:'renfo.png',fullPage:true});await p.click('#save');
 await p.click('[data-type=renfo]');await p.click('text=Antagonistes vendredi');assert.equal(await p.inputValue('[data-i="0"][data-f=load]'),'2');
 await p.click('[data-type=bras]');assert.equal(await p.locator('.ex').count(),0);await p.check('input[value=Sparring]');await p.fill('#maxEfforts','4');await p.click('text=Dimanche A');await p.fill('#effort','8');await p.screenshot({path:'bras.png',fullPage:true});await p.click('#save');
 await p.click('[data-type=bloc]');await p.fill('#before5','9');await p.fill('#back2','3');await p.click('#save');
 await p.click('nav [data-tab=log]');const h=await p.textContent('#history');assert(h.includes('16 reps en 8 séries'),h);assert(h.includes('4 efforts max')&&h.includes('9 blocs avant 5/10'));
 await p.click('#history summary');await p.screenshot({path:'hist.png',fullPage:true});
 await p.locator('details [data-del]').first().click();await p.locator('details [data-del]').first().click();assert((await p.textContent('#history')).includes('14 reps en 7'));assert(await p.locator('details[open]').count()===1);
 await p.locator('.day > .item [data-edit]').first().click();await p.click('#save');
 // 4. défi pompes
 const c4=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});const q=await c4.newPage();q.on('pageerror',e=>errors.push(e.message));
 await q.clock.setFixedTime(new Date('2026-12-30T09:00:00'));await q.goto('http://localhost:8765/');await q.click('nav [data-tab=week]');assert((await q.textContent('#week')).includes('1 janvier 2027'));
 await q.clock.setFixedTime(new Date('2027-01-05T09:00:00'));await q.reload();await q.click('[data-type=pompes]');assert.equal(await q.inputValue('#psets'),'1');assert.equal(await q.inputValue('#preps'),'5');
 await q.fill('#preps','1');await q.fill('#psets','2');await q.click('#save');await q.click('[data-type=pompes]');assert.equal(await q.inputValue('#preps'),'1');assert((await q.textContent('#plan')).includes('reste : 3'));
 await q.click('nav [data-tab=week]');assert((await q.locator('#week .big').nth(1).textContent()).includes('2 / 5'));await q.click('text=J’ai fait les 3 restantes');assert((await q.textContent('#week')).includes('Jours réussis : 1 sur 5'));await q.screenshot({path:'push.png'});
 await q.click('nav [data-tab=log]');const t=await q.textContent('#history');assert(t.includes('5/5 pompes')&&t.includes('5 en 3 séries')&&t.includes('2×1 pompes'),t);
 await q.click('nav [data-tab=add]');await q.fill('#date','2027-12-31');assert.equal(await q.inputValue('#preps'),'1');await q.fill('#date','2027-02-01');assert.equal(await q.inputValue('#psets'),'1');
 await q.click('[data-type=tractions]');assert.equal(await q.locator('#push').isHidden(),true);await q.fill('#sets','1');await q.fill('#reps','2');await q.fill('#date','2027-01-05');await q.click('#save');assert((await q.textContent('#msg')).includes('enregistrée'));
 await q.click('[data-type=pompes]');assert(await q.locator('#wrist').isVisible());await q.fill('#psets','1');await q.fill('#preps','1');await q.fill('#wrist','3');assert.equal(await q.textContent('#wrist-out'),'3/10');await q.click('#save');
 await q.click('[data-type=reveil]');assert(await q.locator('#wrist').isVisible());await q.click('#save');assert((await q.textContent('#msg')).includes('curseur'));assert.equal(await q.textContent('#arm-out'),'à placer');await q.screenshot({path:'wrist.png',fullPage:true});await q.fill('#arm','2.4');await q.fill('#wrist','6.5');await q.locator('#wrist').scrollIntoViewIfNeeded();await q.screenshot({path:'scales.png'});await q.click('#save');
 await q.click('[data-type=bras]');assert(await q.locator('#wrist').isHidden());
 await q.click('[data-type=renfo]');await q.click('text=Antagonistes vendredi');await q.click('#save');
 await q.click('[data-type=pompes]');assert((await q.textContent('#plan')).includes('déjà fait : 6'));
 await q.click('nav [data-tab=log]');const hw=await q.textContent('#history');assert(hw.includes('poignet : 3/10')&&hw.includes('poignet : 6,5/10')&&hw.includes('avant-bras 2,4/10')&&hw.includes('poignet signalé')&&hw.includes('6/5 pompes'),hw);
 await q.evaluate(()=>{const d=JSON.parse(localStorage.getItem('suivi:data'));d.entries.old={id:'old',type:'autre',date:'2027-01-04',createdAt:1,updatedAt:1,arm:4,elbow:'douleur',note:''};localStorage.setItem('suivi:data',JSON.stringify(d))});
 await q.reload();await q.click('nav [data-tab=log]');assert((await q.textContent('#history')).includes('coude : douleur'));
 await q.click('[data-edit=old]');assert.equal(await q.inputValue('#elbow'),'6');assert.equal(await q.inputValue('#arm'),'4');assert.equal(await q.textContent('#arm-out'),'4/10');
 await q.click('#save');await q.click('nav [data-tab=week]');
 await q.click('nav [data-tab=add]');for(const [t,v] of [['bloc',true],['renfo',true],['reveil',false],['pompes',false],['bras',false]]){await q.click(`[data-type=${t}]`);assert.equal(await q.locator('#fingers').isVisible(),v,t);}
 await q.click('[data-type=bloc]');await q.fill('#fingers','3.5');await q.click('#save');await q.click('nav [data-tab=log]');assert((await q.textContent('#history')).includes('doigts : 3,5/10'));
 await q.click('nav [data-tab=add]');await q.click('[data-type=bloc]');assert.equal(await q.inputValue('#fingers'),'0');
 console.log('OK',errors);await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
