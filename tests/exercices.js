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
 // modifier Dimanche A : lest par défaut, séries, ajout et retrait
 await tab('lib');assert((await txt('#lib')).includes('Dimanche A'));await q.click('[data-k="tpl|bras|Dimanche A"] summary');await q.screenshot({path:'lib.png'});
 await q.click('[data-edit=tpl][data-name="Dimanche A"]');assert.equal(await q.locator('[data-d=name]').getAttribute('readonly'),'');
 await q.fill('#lib input[data-i="0"][data-f="load"]','7.5');await q.fill('#lib input[data-i="0"][data-f="sets"]','4');await q.click('#lib [data-rm="1"]');await q.selectOption('#lib [data-addline]','Hammer curl');
 await q.screenshot({path:'edit.png',fullPage:true});await q.click('[data-act=save]');assert((await txt('#lib')).includes('modifié'));
 await tab('add');await q.click('[data-type=bras]');await q.click('[data-tpl="Dimanche A"]');
 assert.equal(await val('load',0),'7.5');assert.equal(await val('sets',0),'4');assert.equal(await q.locator('#exlist .ex').count(),4);assert((await txt('#exlist')).includes('Hammer curl'));assert(!(await txt('#exlist')).includes('Iso cupping'));
 // fiche dépliable
 const d=q.locator('#exlist details').first();assert.equal(await d.locator('.info').isVisible(),false);await d.locator('summary').first().click();assert((await d.textContent()).includes('paume vers le bas'));
 await q.screenshot({path:'how.png'});
 // créer un exercice depuis la séance, puis retour
 await q.fill('#note','en cours');await q.selectOption('#addex','__new');assert(await q.locator('#tab-lib').isVisible());
 await q.click('[data-act=save]');assert((await txt('#draftmsg')).includes('nom'));
 await q.fill('[data-d=name]','Riser <poulie>');await q.fill('[data-d=desc]','Ligne 1\nLigne 2');await q.fill('[data-d=video]','javascript:alert(1)');await q.click('[data-act=save]');assert((await txt('#draftmsg')).includes('https'));
 await q.fill('[data-d=video]','https://example.org/v');await q.click('[data-act=save]');
 assert(await q.locator('#tab-add').isVisible());assert.equal(await q.inputValue('#note'),'en cours');assert((await txt('#exlist')).includes('Riser <poulie>'));assert.equal(await q.locator('#exlist .ex').count(),5);
 await q.click('#save');await q.waitForTimeout(500);assert(JSON.parse(remote).lib.exercises['bras|Riser <poulie>'].desc.includes('Ligne 2'));
 // nouvelle séance type renfo + saisie non perdue quand la page se rafraîchit
 await tab('lib');await q.click('[data-cat=renfo]');await q.click('[data-new=tpl]');await q.fill('[data-d=name]','Poignets');await q.selectOption('[data-addline]','Extension du poignet');await q.fill('#lib input[data-i="0"][data-f="load"]','3');
 await tab('week');await tab('lib');assert.equal(await q.inputValue('[data-d=name]'),'Poignets');await q.click('[data-act=save]');
 await tab('add');await q.click('[data-type=renfo]');await q.click('[data-tpl=Poignets]');assert.equal(await val('load',0),'3');
 // revenir à l'original, supprimer
 await q.clock.setFixedTime(new Date('2027-01-06T19:00:00'));
 await tab('lib');await q.click('[data-cat=bras]');await q.click('[data-k="tpl|bras|Dimanche A"] summary').catch(()=>{});
 if(!await q.locator('[data-edit=tpl][data-name="Dimanche A"]').isVisible())await q.click('[data-k="tpl|bras|Dimanche A"] summary');
 await q.click('[data-edit=tpl][data-name="Dimanche A"]');await q.click('[data-act=reset]');assert(!(await txt('#lib')).includes('modifié'));
 await q.click('[data-k="exo|bras|Riser <poulie>"] summary');await q.click('[data-edit=exo][data-name="Riser <poulie>"]');await q.click('[data-act=delete]');await q.click('[data-act=delete]');assert(!(await txt('#lib')).includes('Riser'));
 await q.waitForTimeout(500);assert(JSON.parse(remote).lib.exercises['bras|Riser <poulie>'].deleted);
 await q.reload();await tab('lib');await q.click('[data-cat=renfo]');assert((await txt('#lib')).includes('Poignets'));
 console.log('OK',errors);await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
