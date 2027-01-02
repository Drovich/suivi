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
 // pas de saut : 100 g de plus ne changent jamais un seuil de plus de l'arrondi, et 79 et 81 kg se valent presque
 const sauts=await q.evaluate(()=>{const out=[],t=epreuveDef('couche'),keep=data.lib.plan.bareme;maCategorie=true;for(const who of ['h','f']){data.lib.plan.bareme={id:'bareme',who};for(let k=400;k<1400;k++){const a=seuils(t,k/10),b=seuils(t,(k+1)/10);if(a.some((v,i)=>Math.abs(v-b[i])>.5))out.push(k/10);}}data.lib.plan.bareme=keep;const d=[seuils(t,79)[3],seuils(t,81)[3],cote(t,110,79)-cote(t,110,81)];maCategorie=false;return [out,d];});
 assert.deepEqual(sauts[0],[]);assert(sauts[1][1]-sauts[1][0]<=2.5&&sauts[1][2]>0&&sauts[1][2]<.2,JSON.stringify(sauts[1]));
 // repère : un double champion du monde des moins de 66 kg est Z sur les trois barres à son poids, comme en absolu, et au moins S à 110 kg
 const champion=await q.evaluate(()=>{const out=[],go=(quoi,l,kg,cat,min)=>{maCategorie=cat;for(const [id,v] of l){const c=cote(epreuveDef(id),v,kg);if(c<min)out.push([quoi,id,c]);}maCategorie=false;};
  const a=[['squat',285],['couche',187.5],['terre',300]];go('74 kg',a,73.8,true,6);go('66 kg',[['squat',250],['couche',178],['terre',290]],65.7,true,6);go('110 kg',a,110,true,5);go('absolu',a,73.8,false,6);return out;});assert.deepEqual(champion,[]);
 // au départ : l'absolu ; la catégorie ne touche que la force, et le badge du haut reste absolu
 await q.click('#rang');const abs=await q.evaluate(()=>bilan().axes.map(x=>x.c)),badge=await q.textContent('#rang');assert.equal(await q.getAttribute('#profil [data-categorie=""]','aria-pressed'),'true');
 await q.click('#profil [data-categorie="1"]');const t1=await q.textContent('#profil');assert(t1.includes('Dans ma catégorie')&&t1.includes('En absolu')&&t1.includes('autour de 80 kg'));
 assert.deepEqual(await q.locator('#profil [data-poids]').evaluateAll(l=>l.map(e=>[e.dataset.poids,e.checked,e.parentElement.textContent.includes('expérimental')])),[['force',true,false],['endurance',false,true],['maitrise',false,true]]);
 const cat=await q.evaluate(()=>bilan().axes.map(x=>x.c));assert(cat[0]>abs[0]);assert.deepEqual(cat.slice(1),abs.slice(1));assert.equal(await q.textContent('#rang'),badge);await shot('w1');
 // axe par axe, et le choix est gardé
 await q.check('#profil [data-poids=maitrise]');await q.uncheck('#profil [data-poids=force]');const c2=await q.evaluate(()=>{data.settings.bw=62;const r=bilan().axes.map(x=>x.c);data.settings.bw=80;return r;});assert.equal(c2[0],abs[0]);assert(c2[4]!==abs[4]);
 await q.selectOption('#profil [data-bareme=age]','40');assert.deepEqual(await q.evaluate(()=>custom('plan','bareme').poids),{maitrise:true,force:false});await q.selectOption('#profil [data-bareme=age]','0');
 await q.click('#nav-profil [data-tab=epreuves]');await q.locator('#epreuves details[data-k=tractions] summary').click();const ep=await q.locator('#epreuves details[data-k=tractions]').textContent();assert(ep.includes('expérimental')&&ep.includes('autour de 80 kg'));await shot('w2');
 // une perf garde le poids du jour
 await q.locator('#epreuves details[data-k=couche] summary').click();await q.locator('#epreuves details[data-k=couche] [name=v]').fill('112.5');await q.locator('#epreuves details[data-k=couche] .perf button').click();
 await q.check('#epreuves [data-poids=force]');
 // se peser : chaque perf prend le poids de sa date
 assert((await q.textContent('#epreuves .pesee')).includes('80 kg')&&(await q.textContent('#epreuves .pesee')).includes('jamais pesé'));
 const pese1=async(box,kg,date)=>{await q.fill(box+' .pesee [name=kg]',String(kg));if(date)await q.fill(box+' .pesee [name=date]',date);await q.click(box+' .pesee button.wide');};
 await q.evaluate(()=>{data.lib.perfs.vieux={id:'vieux',test:'couche',value:100,date:'2026-06-01',updatedAt:1};});
 await pese1('#epreuves',82);assert.deepEqual(await q.evaluate(()=>[poidsLe(),poidsLe('2026-06-01')]),[82,82]);assert((await q.textContent('#epreuves [data-categorie="1"]')).includes('autour de 82 kg'));
 await later(5);await pese1('#epreuves',74,'2026-05-20');assert.deepEqual(await q.evaluate(()=>[poidsLe(),poidsLe('2026-06-01'),poidsLe('2026-05-01')]),[82,74.4,74]);
 // en ligne droite entre deux pesées, sans dépasser après la dernière
 assert.deepEqual(await q.evaluate(()=>['2026-09-16','2027-01-13','2027-06-01'].map(d=>poidsLe(d))),[78,82,82]);
 assert((await q.locator('#epreuves details[data-k=couche]').textContent()).includes('tu pesais 74,4 kg'));
 assert(await q.evaluate(()=>{const l=bilan().axes[0].list.find(x=>x.t.id==='couche');return cote(l.t,100,poidsLe('2026-06-01'))>cote(l.t,100,poidsLe());}));await shot('w3');
 // une synchro pendant la saisie ne vide pas la case ; une pesée se supprime ; et le réglage du programme compte comme une pesée
 await q.click('#nav-profil [data-tab=profil]');await q.fill('#profil .pesee [name=kg]','81.4');await q.evaluate(()=>render());assert.equal(await q.inputValue('#profil .pesee [name=kg]'),'81.4');await q.click('#profil .pesee button.wide');assert.equal(await q.evaluate(()=>poidsLe()),81.4);
 const rm=q.locator('#profil [data-rmpesee]').last();await rm.click();await rm.click();assert.equal(await q.evaluate(()=>poidsLe('2026-06-01')),81.4);
 await onglet(q,'week');await onglet(q,'prog');assert.equal(await q.inputValue('#bw'),'81.4');await q.fill('#bw','83');await q.locator('#bw').blur();assert.equal(await q.evaluate(()=>values('poids').pop().value),83);
 await onglet(q,'log');assert((await q.textContent('#measurebox')).includes('Poids de corps (kg)'));assert(await q.evaluate(()=>curves().some(c=>c.key==='metric:poids'&&c.points().length===1)));
 await onglet(q,'week');await q.click('#rang');await q.click('#profil [data-categorie="1"]');
 await q.setViewportSize({width:360,height:780});for(const t of ['profil','epreuves']){await q.click(`#nav-profil [data-tab=${t}]`);assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),t);}
 // après un rechargement, on revient à l'absolu, et les choix par axe restent
 await q.reload();assert.deepEqual(await q.evaluate(()=>[maCategorie,poidsActif('maitrise'),poidsActif('endurance')]),[false,true,false]);
 assert.deepEqual(errors,[]);console.log('OK poids');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
