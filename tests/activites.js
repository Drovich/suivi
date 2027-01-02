const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=require('path').join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8765,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[];
 let remote=null,sha=0,conflicts=0,puts=0;
 const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 await ctx.route('https://api.github.com/**',async route=>{const q=route.request();const h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,PUT'};
  if(q.method()==='OPTIONS')return route.fulfill({status:204,headers:h});
  if(q.method()==='GET')return remote?route.fulfill({status:200,headers:h,contentType:'application/json',body:JSON.stringify({sha:'s'+sha,content:Buffer.from(remote).toString('base64')})}):route.fulfill({status:404,headers:h,body:'{}'});
  const b=JSON.parse(q.postData());puts++;
  if(conflicts-->0||(remote&&b.sha!=='s'+sha))return route.fulfill({status:409,headers:h,body:'{}'});
  remote=Buffer.from(b.content,'base64').toString();sha++;route.fulfill({status:200,headers:h,body:'{}'});});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error'&&!/40[49]/.test(m.text()))errors.push(m.text())});
 await q.clock.setFixedTime(new Date('2027-01-05T19:00:00'));await q.goto('http://localhost:8765/');
 const tab=t=>onglet(q,t), txt=s=>q.textContent(s), val=(f,i)=>q.inputValue(`#exlist input[data-i="${i}"][data-f="${f}"]`);
 await tab('set');await q.fill('#owner','moi');await q.fill('#token','tok');await q.click('#connect');await q.waitForFunction(()=>document.querySelector('#sync').textContent.startsWith('synchronisé'));
 const zones=async()=>(await q.locator('#zones input').evaluateAll(l=>l.map(e=>e.id)));
 // entrée bloc créée avant tout réglage
 await tab('add');
 await q.click('[data-type=bloc]');await q.fill('#fingers','4');await q.fill('#duration','60');await q.click('#save');
 // nouvelle douleur « Dos », pour le bloc
 await tab('prog');await q.screenshot({path:'prog.png',fullPage:true});await q.click('[data-conf=zone]:not([data-id])');await q.fill('[data-c=name]','Dos');await q.check('[data-g=types][value=bloc]');await q.click('[data-act=save]');
 await tab('add');await q.click('[data-type=bloc]');assert.equal((await zones()).length,4);assert((await txt('#zones')).includes('Dos à la fin')===false&&(await txt('#zones')).includes('Dos'));
 const zid=(await zones())[3];assert(zid.startsWith('zone_'));
 // nouvelle activité « Pole dance » avec exercices
 await tab('prog');await q.click('[data-conf=type]:not([data-id])');await q.fill('[data-c=name]','Pole dance');await q.check('[data-g=fields][value=exercises]');await q.check('[data-g=fields][value=effort]');await q.check('[data-g=fields][value=reps]');await q.check(`[data-g=zones][value=${zid}]`);await q.check('[data-g=zones][value=wrist]');await q.screenshot({path:'conf.png',fullPage:true});await q.click('[data-act=save]');
 await tab('add');await q.click('text=Pole dance');assert.deepEqual(await zones(),[zid,'wrist']);assert(await q.locator('#duration').isVisible());assert(await q.locator('#effort').isVisible());assert(await q.locator('#distance').isHidden());assert(await q.locator('#psets').isVisible());assert(await q.locator('#pull').isHidden());
 await q.selectOption('#addex','__new');await q.fill('[data-d=name]','Spin');await q.click('[data-act=save]');assert((await txt('#exlist')).includes('Spin'));
 await q.fill('#duration','45');await q.fill('#psets','3');await q.fill('#preps','2');await q.fill(`#${zid}`,'5');await q.click('#save');
 await tab('log');let h=await txt('#history');assert(h.includes('Pole dance')&&h.includes('3×2')&&h.includes('dos : 5/10')&&h.includes('Spin'),h);
 await tab('lib');assert((await txt('#libcats')).includes('Pole dance'));
 // masquer tractions et pompes
 for(const t of ['tractions','pompes']){await tab('prog');await q.click(`[data-conf=type][data-id=${t}]`);await q.uncheck('[data-c=show]');await q.click('[data-act=save]');}
 assert(await q.locator('#pullsettings').isHidden());
 await tab('add');assert(!(await txt('#types')).includes('Tractions'));assert(!(await txt('#types')).includes('Pompes'));
 await tab('week');const w=await txt('#week');assert(w.includes('Pole dance')&&!w.includes('Semaine 1')&&!w.includes('Pompes du jour'),w);
 await tab('log');assert(await q.locator('#testsbox').isHidden());
 // supprimer activité et douleur : l'historique reste lisible et modifiable
 await q.clock.setFixedTime(new Date('2027-01-06T19:00:00'));
 await tab('prog');await q.click('[data-conf=type][data-id^=type_]');assert.equal(await q.inputValue('[data-c=name]'),'Pole dance');await q.click('[data-act=delete]');await q.click('[data-act=delete]');
 await q.click(`[data-conf=zone][data-id=${zid}]`);await q.click('[data-act=delete]');await q.click('[data-act=delete]');
 await tab('log');h=await txt('#history');assert(h.includes('Pole dance')&&h.includes('dos : 5/10'),h);
 await q.locator('.item',{hasText:'Pole dance'}).locator('[data-edit]').click();assert((await zones()).includes(zid));assert.equal(await q.inputValue('#duration'),'45');await q.click('#save');
 await tab('log');assert((await txt('#history')).includes('dos : 5/10'));
 await q.waitForTimeout(600);const R=JSON.parse(remote);assert(Object.values(R.lib.types).some(x=>x.name==='Pole dance'&&x.deleted));
 // renommer une activité et revenir à l'original, rechargement
 await tab('prog');await q.click('[data-conf=type][data-id=bloc]');await q.fill('[data-c=name]','Escalade');await q.click('[data-act=save]');await q.reload();await tab('add');assert((await txt('#types')).includes('Escalade'));
 await q.clock.setFixedTime(new Date('2027-01-07T19:00:00'));await tab('prog');await q.click('[data-conf=type][data-id=bloc]');await q.click('[data-act=reset]');await tab('add');assert((await txt('#types')).includes('Bloc'));
 await tab('set');assert(await q.locator('#token').isVisible());await q.screenshot({path:'set.png'});
 console.log('OK',errors);await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
