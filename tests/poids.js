const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8776,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 let now=new Date('2027-01-14T19:00:00').getTime();const later=async s=>{now+=s*1000;await q.clock.setFixedTime(now);};
 const shot=n=>process.env.SHOTS?q.screenshot({path:`${process.env.SHOTS}/${n}.png`,fullPage:true}):null;
 await later(0);await q.goto('http://localhost:8776/');
 await q.evaluate(()=>{const put=(id,test,value,kg)=>data.lib.perfs[id]={id,test,value,date:today(),updatedAt:1,...(kg?{kg}:{})};put('a','couche',110);put('b','m100',13.5);put('c','tractions',9);put('f','squats',45);put('d','km5',1320);put('e','detente',60);persist();render();});
 // toutes les catégories, à tout âge : des seuils qui montent, et l'absolu sans aucun changement
 const faux=await q.evaluate(()=>{const out=[],keep=data.lib.plan.bareme,poids=Object.fromEntries(axesPoids().map(a=>[a,true]));
  for(const who of ['h','f'])for(const a of AGES){data.lib.plan.bareme={id:'bareme',who,age:a[0],poids};for(const id of epreuveIds()){const t=epreuveDef(id),s=sens(t),abs=JSON.stringify(seuils(t));let avant=null;
   for(const kg of [45,55,65,75,85,95,105,130]){if(JSON.stringify(seuils(t,kg))!==abs)out.push(id+' absolu');maCategorie=true;const m=seuils(t,kg);maCategorie=false;
    if(m.some((v,i)=>v==null?m[i-1]!=null:!Number.isFinite(v))||m.some((v,i)=>i&&m[i-1]!=null&&s*(v-m[i-1])<=0))out.push(`${id} ${who} ${a[0]} ${kg} ${m}`);
    if(['vitesse','explosivite'].includes(t.axis)&&JSON.stringify(m)!==abs)out.push(id+' ne doit pas bouger');
    if(avant&&['couche','squat','terre'].includes(id)&&m[3]<avant[3])out.push(id+' plus lourd, plus facile');if(avant&&['tractions','pompes','squats'].includes(id)&&m[3]>avant[3])out.push(id+' plus lourd, plus dur');if(avant&&t.axis==='endurance'&&m[3]<avant[3])out.push(id+' plus lourd, plus dur');avant=m;}}}
  data.lib.plan.bareme=keep;return [...new Set(out)];});assert.deepEqual(faux,[]);
 assert.deepEqual(await q.evaluate(()=>[60,60.5,80,80.5,111].map(k=>classeTxt(k))),['60 kg et moins','60 à 70 kg','70 à 80 kg','80 à 90 kg','plus de 110 kg']);
 // au départ : l'absolu ; la catégorie ne touche que la force, et le badge du haut reste absolu
 await q.click('#rang');const abs=await q.evaluate(()=>bilan().axes.map(x=>x.c)),badge=await q.textContent('#rang');assert.equal(await q.getAttribute('#profil [data-categorie=""]','aria-pressed'),'true');
 await q.click('#profil [data-categorie="1"]');const t1=await q.textContent('#profil');assert(t1.includes('Dans ma catégorie')&&t1.includes('En absolu')&&t1.includes('70 à 80 kg'));
 assert.deepEqual(await q.locator('#profil [data-poids]').evaluateAll(l=>l.map(e=>[e.dataset.poids,e.checked,e.parentElement.textContent.includes('expérimental')])),[['force',true,false],['endurance',false,true],['maitrise',false,true]]);
 const cat=await q.evaluate(()=>bilan().axes.map(x=>x.c));assert(cat[0]>abs[0]);assert.deepEqual(cat.slice(1),abs.slice(1));assert.equal(await q.textContent('#rang'),badge);await shot('w1');
 // axe par axe, et le choix est gardé
 await q.check('#profil [data-poids=maitrise]');await q.uncheck('#profil [data-poids=force]');const c2=await q.evaluate(()=>bilan().axes.map(x=>x.c));assert.equal(c2[0],abs[0]);assert(c2[4]!==abs[4]);
 await q.selectOption('#profil [data-bareme=age]','40');assert.deepEqual(await q.evaluate(()=>custom('plan','bareme').poids),{maitrise:true,force:false});await q.selectOption('#profil [data-bareme=age]','0');
 await q.click('#nav-profil [data-tab=epreuves]');await q.locator('#epreuves details[data-k=tractions] summary').click();const ep=await q.locator('#epreuves details[data-k=tractions]').textContent();assert(ep.includes('expérimental')&&ep.includes('70 à 80 kg'));await shot('w2');
 // une perf garde le poids du jour
 await q.locator('#epreuves details[data-k=couche] summary').click();await q.locator('#epreuves details[data-k=couche] [name=v]').fill('112.5');await q.locator('#epreuves details[data-k=couche] .perf button').click();
 assert.equal(await q.evaluate(()=>Object.values(data.lib.perfs).find(p=>p.value===112.5).kg),80);await q.evaluate(()=>{data.settings.bw=92;data.lib.plan.bareme.poids.force=true;render();});
 assert((await q.locator('#epreuves details[data-k=couche]').textContent()).includes('à 80 kg'));assert(await q.evaluate(()=>cote(epreuveDef('couche'),110,80)>cote(epreuveDef('couche'),110,92)));
 await q.setViewportSize({width:360,height:780});for(const t of ['profil','epreuves']){await q.click(`#nav-profil [data-tab=${t}]`);assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),t);}
 // après un rechargement, on revient à l'absolu, et les choix par axe restent
 await q.reload();assert.deepEqual(await q.evaluate(()=>[maCategorie,poidsActif('maitrise'),poidsActif('endurance')]),[false,true,false]);
 assert.deepEqual(errors,[]);console.log('OK poids');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
