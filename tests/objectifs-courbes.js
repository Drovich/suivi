const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=require('path').join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
let big=false,rawReads=0;
(async()=>{
 await new Promise(r=>srv.listen(8765,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[];
 let remote=null,sha=0,conflicts=0,puts=0;
 const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 await ctx.route('https://api.github.com/**',async route=>{const q=route.request();const h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,PUT'};
  if(q.method()==='OPTIONS')return route.fulfill({status:204,headers:h});
  if(q.method()==='GET'&&/github\.raw/.test(q.headers().accept)){rawReads++;return route.fulfill({status:200,headers:h,body:remote});}
  if(q.method()==='GET')return remote?route.fulfill({status:200,headers:h,contentType:'application/json',body:JSON.stringify({sha:'s'+sha,content:big?'':Buffer.from(remote).toString('base64')})}):route.fulfill({status:404,headers:h,body:'{}'});
  const b=JSON.parse(q.postData());puts++;
  if(conflicts-->0||(remote&&b.sha!=='s'+sha))return route.fulfill({status:409,headers:h,body:'{}'});
  remote=Buffer.from(b.content,'base64').toString();sha++;route.fulfill({status:200,headers:h,body:'{}'});});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error'&&!/40[49]/.test(m.text()))errors.push(m.text())});
 await q.clock.setFixedTime(new Date('2027-01-05T19:00:00'));await q.goto('http://localhost:8765/');
 const tab=t=>onglet(q,t), txt=s=>q.textContent(s), val=(f,i)=>q.inputValue(`#exlist input[data-i="${i}"][data-f="${f}"]`);
 await tab('set');await q.fill('#owner','moi');await q.fill('#token','tok');await q.click('#connect');await q.waitForFunction(()=>document.querySelector('#sync').textContent.startsWith('synchronisé'));
 const at=async d=>q.clock.setFixedTime(new Date(d));
 await at('2026-12-31T08:00:00');await q.reload();await tab('week');let w=await txt('#week');
 assert(w.includes('Commence le 1 janvier 2027')&&w.includes('Commence le 4 janvier 2027')&&w.includes('5 min par jour, 5 jours sur 7, +1 chaque semaine'),w);assert(w.includes('Aujourd’hui · jeudi')&&w.includes('Bloc'),w);
 // lundi 4 janvier : 5 min, depuis la semaine type et en un appui
 await at('2027-01-04T08:00:00');await q.reload();await tab('week');await q.screenshot({path:'week.png',fullPage:true});w=await txt('#week');assert(w.includes('0 / 5 min')&&w.includes('Cette semaine : 0 / 5 jours')&&w.includes('Lundi'),w);
 await q.click('[data-plan="0"]');assert(await q.locator('#tab-add').isVisible());assert((await q.getAttribute('[data-type=renfo]','class')).includes('on'));assert((await txt('#exlist')).includes('Rotation externe'));
 await tab('add');await q.click('[data-type=etirements]');assert.equal(await q.inputValue('#duration'),'5');
 for(const n of ['Écart facial','Head to toes','Pied haut','Épaules'])assert.equal(await q.locator(`[data-tpl="${n}"]`).count(),1,n);assert((await txt('#plan')).includes('Objectif du jour : 5 min'));
 await q.click('[data-type=bloc]');assert.equal(await q.inputValue('#duration'),'');await q.click('[data-type=etirements]');await q.click('[data-tpl="Écart avant-arrière"]');const ex=await txt('#exlist');assert(ex.includes('Secondes')&&!ex.includes('Kg'),ex);assert.equal(await q.locator('#exlist [data-f=load]').count(),0);assert.equal(await val('reps',0),'45');await q.screenshot({path:'stretch.png',fullPage:true});
 await q.fill('#duration','2');await q.click('#save');await tab('week');await q.click('text=J’ai fait les 3 min restantes');w=await txt('#week');assert(w.includes('5 / 5 min')&&w.includes('Cette semaine : 1 / 5 jours'),w);
 for(const d of ['05','06','07','08']){await at(`2027-01-${d}T08:00:00`);await q.reload();await tab('week');await q.click('text=J’ai fait les 5 min restantes');}
 assert((await txt('#week')).includes('quota atteint'));
 await at('2027-01-11T08:00:00');await q.reload();await tab('week');w=await txt('#week');assert(w.includes('0 / 6 min')&&w.includes('Cette semaine : 0 / 5 jours')&&w.includes('Semaines réussies : 1 sur 1'),w);
 await at('2027-12-20T08:00:00');await q.reload();await tab('week');assert((await txt('#week')).includes('0 / 20 min'));
 await at('2027-01-12T08:00:00');await q.reload();
 await tab('log');let h=await txt('#history');assert(h.includes('5/5 min étirements')&&h.includes('2×45'),h.slice(0,600));
 // modifier l'objectif, en créer un autre
 await tab('prog');await q.screenshot({path:'prog.png',fullPage:true});await q.click('[data-conf=goal][data-id=etirements]');await q.fill('[data-c=max]','');await q.fill('[data-c=first]','10');await q.click('[data-act=save]');assert((await txt('#prog')).includes('10 min par jour'));
 await q.click('[data-conf=goal]:not([data-id])');await q.fill('[data-c=name]','Footing');await q.selectOption('[data-c=type]','course');await q.selectOption('[data-c=period]','week');assert.equal(await q.locator('[data-c=perWeek]').count(),0);await q.selectOption('[data-c=unit]','reps');await q.click('[data-act=save]');assert((await txt('#confmsg')).includes('répétitions'));
 await q.selectOption('[data-c=unit]','times');await q.fill('[data-c=first]','2');await q.fill('[data-c=step]','0');await q.screenshot({path:'goal.png',fullPage:true});await q.click('[data-act=save]');
 await tab('week');w=await txt('#week');assert(w.includes('Footing · cette semaine')&&w.includes('0 / 2'),w);await q.click('text=Une séance de faite');assert((await txt('#week')).includes('1 / 2'));
 // semaine type
 await tab('prog');await q.click('[data-conf=day][data-id="5"]');await q.selectOption('[data-addline]','etirements');await q.selectOption('[data-item="0"][data-k=tpl]','Épaules');await q.fill('[data-item="0"][data-k=note]','au calme');await q.screenshot({path:'day.png',fullPage:true});await q.click('[data-act=save]');
 assert((await txt('#prog')).includes('Étirements'));await at('2027-01-16T08:00:00');await q.reload();await tab('week');assert((await txt('#week')).includes('Épaules · au calme'));await q.click('[data-plan="0"]');assert((await txt('#exlist')).includes('Anges au mur'));
 await tab('prog');await q.click('[data-act=resetplan]');await tab('week');assert(!(await txt('#week')).includes('au calme'));
 // tableau des tractions
 await at('2027-01-13T19:00:00');await tab('prog');await q.click('#tablebox summary');await q.click('[data-row="1"]');await q.screenshot({path:'row.png',fullPage:true});await q.fill('[data-c=load]','5');await q.fill('[data-c=reps]','40');await q.check('[data-c=shift]');await q.click('[data-act=save]');
 let t=await txt('#rows');assert(t.includes('Semaine 2 *40 × +5 kg')&&t.includes('Semaine 3 *50 × +6 kg'),t.slice(0,300));await q.screenshot({path:'table.png'});
 await tab('set');await q.click('#connect').catch(()=>{});await q.waitForTimeout(800);assert(JSON.parse(remote).lib.rows['1'].load===5);
 await at('2027-01-14T19:00:00');await tab('prog');if(!await q.locator('[data-act=resetrows]').isVisible())await q.click('#tablebox summary');await q.click('[data-act=resetrows]');await q.click('[data-act=resetrows]');t=await txt('#rows');assert(t.includes('Semaine 2') && t.includes('51 × +2 kg'),t.slice(0,300));
 // gros fichier : le contenu est demandé à part
 big=true;await at('2027-01-15T19:00:00');await tab('add');await q.click('[data-type=reveil]');await q.fill('#arm','2');await q.click('#save');await q.waitForTimeout(800);assert((await txt('#sync')).startsWith('synchronisé'),await txt('#sync'));assert(rawReads>0);assert(Object.values(JSON.parse(remote).entries).some(e=>e.arm===2));
 // mesures et courbes
 big=false;await at('2027-02-01T09:00:00');await q.reload();await tab('log');assert(!(await txt('#chart')).includes('Grand écart'));assert(!(await txt('#measurebox')).includes('Grand écart'));
 let m=0;for(const id of ['splitf','splitl','splitr']){await at(`2027-02-01T09:0${++m}:00`);await tab('prog');await q.click(`[data-conf=metric][data-id=${id}]`);await q.check('[data-c=on]');await q.click('[data-act=save]');}
 await tab('log');let c=await txt('#chart');assert(c.includes('au réveil')&&c.includes('Grand écart facial')&&c.includes('Pas encore de données'),c);
 await q.click('#measurebox summary');await q.click('[data-measure]');assert((await txt('#mmsg')).includes('au moins une'));
 await q.fill('[data-m=splitf]','30');await q.fill('[data-m=splitl]','25');await q.click('[data-measure]');
 await at('2027-03-01T09:00:00');await q.reload();await tab('log');await q.click('#measurebox summary');await q.fill('[data-m=splitf]','26.5');await q.click('[data-measure]');
 c=await txt('#chart');assert(c.includes('26,5 cm du sol')&&c.includes('−3,5'),c);assert(await q.locator('.curve .ok').count()===1);
 await q.click('#curvepick summary');await q.check('input[value="goal:pompes"]');await at('2027-03-01T09:01:00');await q.check('input[value="count:etirements"]');await at('2027-03-01T09:02:00');await q.uncheck('input[value="wake:elbow"]');await at('2027-03-01T09:03:00');
 await q.click('[data-range="0"]');assert(await q.locator('#curvepick[open]').count()===1);c=await txt('#chart');assert(c.includes('Pompes, objectif')&&c.includes('séances par semaine')&&!c.includes('Coude / biceps au réveil'),c);
 await q.screenshot({path:'curves.png',fullPage:true});
 await q.click('[data-range="30"]');assert((await txt('#chart')).includes('26,5'));await q.click('[data-range="0"]');
 await at('2027-03-01T09:04:00');const x=q.locator('[data-drop="splitf|2027-03-01"]');await x.click();await x.click();assert(!(await txt('#chart')).includes('26,5 cm'));
 await q.waitForTimeout(800);const lib=JSON.parse(remote).lib;assert(lib.values['splitf|2027-02-01'].value===30&&lib.values['splitf|2027-03-01'].deleted&&lib.plan.charts.list.includes('goal:pompes'));
 await tab('prog');await q.click('[data-conf=metric]:not([data-id])');await q.fill('[data-c=name]','Suspension max');await q.fill('[data-c=unit]','s');await q.click('[data-act=save]');
 await tab('log');assert((await txt('#chart')).includes('Suspension max'));assert((await txt('#measurebox')).includes('Suspension max (s)'));
 await at('2027-03-01T09:05:00');await tab('prog');await q.click('[data-conf=metric][data-id=splitr]');await q.uncheck('[data-c=on]');await q.click('[data-act=save]');await tab('log');assert(!(await txt('#chart')).includes('droite devant')&&!(await txt('#measurebox')).includes('droite devant'));
 console.log('OK',errors);await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
