const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8775,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 let now=new Date('2027-01-14T19:00:00').getTime();const later=async s=>{now+=s*1000;await q.clock.setFixedTime(now);};
 const shot=n=>process.env.SHOTS?q.screenshot({path:`${process.env.SHOTS}/${n}.png`,fullPage:true}):null;
 await later(0);await q.goto('http://localhost:8775/');
 const ep=id=>q.locator(`#epreuves details[data-k="${id}"]`), openEp=async id=>{if(!await ep(id).evaluate(d=>d.open))await ep(id).locator('summary').click();};
 const perf=async(id,f)=>{await later(5);await openEp(id);for(const [k,v] of Object.entries(f))await ep(id).locator(`[name=${k}]`).fill(v);await ep(id).locator('.perf button').click();};
 const rank=async id=>(await ep(id).locator('summary .rang').textContent()).trim();
 // le calcul : seuils, sens, continuité
 const calc=await q.evaluate(()=>{
   const out=[];
   for(const who of ['h','f'])for(const id of epreuveIds()){const t=epreuveDef(id),m=t.marks[who];data.lib.plan.bareme={id:'bareme',who};
     if(m.length!==6||m[5]==null||m.some((v,i)=>i&&(m[i-1]==null?false:v==null||sens(t)*(v-m[i-1])<=0)))out.push(id+' seuils '+who);
     m.forEach((v,i)=>{if(v==null)return;if(rangDe(cote(t,v))!==RANGS[i+1])out.push(`${id} ${who} ${v} -> ${rangDe(cote(t,v))}`);const sous=cote(t,v-sens(t)*1e-3);if(i&&m[i-1]==null?sous!==null:rangDe(sous)!==RANGS[i])out.push(`${id} ${who} juste sous ${v}`);});
     if(m[0]==null)continue;let last=-1;for(let k=0;k<=60;k++){const v=m[0]+(m[5]-m[0])*(k/50-.1),c=cote(t,v);if(!(c>last&&c>=0&&c<7))out.push(`${id} ${who} non croissant en ${v}`);last=c;}
   }
   delete data.lib.plan.bareme;
   return {out,epley:[maxEstime({unit:'kg'},100,5),maxEstime({unit:'lest'},10,5),maxEstime({unit:'kg'},80,1)],lus:[lire('chrono','26:18'),lire('chrono','58,5'),lire('chrono','1:02:03'),lire('lest','-5'),lire('kg','')],nan:Number.isNaN(lire('chrono','abc')),dit:[duree(1578),duree(3723),duree(58.5),duree(119.96)]};
 });
 assert.deepEqual(calc.out,[]);assert.deepEqual(await q.evaluate(()=>axeIds().map(a=>epreuveIds().filter(t=>epreuveDef(t).axis===a).length)),[5,4,4,5,8]);assert.deepEqual(calc.epley,[116.5,25,80]);
 assert.deepEqual(calc.lus,[1578,58.5,3723,-5,null]);assert(calc.nan);assert.deepEqual(calc.dit,['26:18','1:02:03','58,5 s','2:00']);
 // vide au départ : on entre dans le profil, la barre du bas change, et on en ressort où on était
 await onglet(q,'week');assert.equal(await q.textContent('#rang'),'Rang ?');await q.click('#rang');
 assert(await q.isVisible('#nav-profil')&&!await q.isVisible('#nav-suivi'));assert.equal(await q.textContent('#titre'),'Mon profil');assert((await q.textContent('#profil')).includes('Ta toile est vide'));await shot('p0');
 await q.click('#retour');assert(await q.isVisible('#tab-week')&&await q.isVisible('#nav-suivi'));assert.equal(await q.textContent('#titre'),'Suivi');
 await q.click('#rang');await q.click('#profil [data-aller]');assert(await q.isVisible('#tab-epreuves'));
 // en haut aussi : l'interrupteur et le badge ramènent au suivi, même page défilée
 for(const id of ['#vers-suivi','#rang']){
  await q.click('#nav-profil [data-tab=profil]');await q.evaluate(()=>scrollTo(0,600));const b=await q.locator(id).boundingBox();assert(b.y>=0&&b.y<60,id+' visible');
  await q.click(id);assert(await q.isVisible('#tab-week'),id);assert.equal(await q.getAttribute('#vers-suivi','aria-pressed'),'true');await q.click('#vers-suivi');assert(await q.isVisible('#tab-week'));await q.click('#vers-profil');assert(await q.isVisible('#tab-profil'));
 }
 await q.click('#nav-profil [data-tab=epreuves]');
 // une perf par axe
 await perf('couche',{v:'85',r:'5'});{const s=await ep('couche').locator('.bareme').textContent();assert(s.includes('très fort')&&s.includes('débutant')&&!s.includes('%'),s);}assert.equal(await rank('couche'),'C');assert((await ep('couche').textContent()).includes('99 kg estimé, 85 kg × 5'));
 assert.equal(await q.textContent('#rang .vague'),'C');assert.equal(await q.textContent('#rang .ask'),'?');assert(await q.evaluate(()=>document.getElementById('rang').classList.contains('prov')));
 await perf('km5',{min:'27',sec:'0'});assert.equal(await rank('km5'),'E');assert((await ep('km5').textContent()).includes('42 s de moins pour D'));
 await perf('km5',{min:'23',sec:'0'});assert.equal(await rank('km5'),'C');assert.equal(await ep('km5').locator('.item').count(),2);
 await perf('detente',{v:'55'});assert.equal(await rank('detente'),'C');
 await perf('m400',{min:'1',sec:'3'});assert.equal(await rank('m400'),'C');
 await perf('tractions',{v:'12'});await perf('muscleup',{v:'0'});assert.equal(await rank('tractions'),'C');assert.equal(await rank('muscleup'),'–');
 {const s=await ep('muscleup').textContent();assert(s.includes('Pas de rang')&&s.includes('encore 1 rep pour C')&&!s.includes('trop vieille'),s);}
 // zéro muscle-up compte pour la confiance, pas pour la moyenne
 assert.deepEqual(await q.evaluate(()=>{const x=bilan().axes.find(a=>a.a.id==='maitrise'),m=x.list.find(y=>y.t.id==='muscleup');return [x.done,x.c===x.list.find(y=>y.t.id==='tractions').c,m.record,m.f];}),[1,true,null,1]);
 // repères de sprint : 12,8 s et 59 s sont encore B, 12 s et 54,4 s font S
 assert.deepEqual(await q.evaluate(()=>[['m100',12.8],['m400',59],['m100',12],['m400',54.4],['couche',110],['couche',120],['couche',160],['muscleup',3],['pompes',75]].map(([id,v])=>rangDe(cote(epreuveDef(id),v))).join('')),'BBSSBASBS');
 // un temps vide est refusé
 await openEp('m100');await ep('m100').locator('.perf button').click();assert((await ep('m100').textContent()).includes('Indique un temps'));await shot('p1');
 await q.click('#nav-profil [data-tab=profil]');assert(!(await q.textContent('#profil')).includes('provisoire'));assert.equal(await q.locator('.toile .point').count(),5);
 assert((await q.textContent('#profil')).includes('des hommes qui s’entraînent'));const before=await q.evaluate(()=>bilan().c);assert(before>2.5&&before<3.5,String(before));await shot('p2');
 // le barème change à tout moment, sans rien perdre
 await q.selectOption('#profil [data-bareme=who]','f');assert((await q.textContent('#profil')).includes('des femmes qui s’entraînent'));assert((await q.evaluate(()=>bilan().c))>before+.5);
 await q.reload();assert.equal(await q.evaluate(()=>versus()),'f');await q.click('#rang');await q.selectOption('#profil [data-bareme=who]','h');assert.equal(await q.evaluate(()=>bilan().c),before);
 // la tranche d'âge : plus on est âgé, plus le même résultat vaut cher, et le choix hommes/femmes reste
 const ages=await q.evaluate(()=>{const out=[],keep=data.lib.plan.bareme;for(const who of ['h','f']){let prev={};for(const a of AGES){data.lib.plan.bareme={id:'bareme',who,age:a[0]};for(const id of epreuveIds()){const t=epreuveDef(id),m=seuils(t),s=sens(t);if(m.some((v,i)=>v==null?m[i-1]!=null:!Number.isFinite(v))||m.some((v,i)=>i&&m[i-1]!=null&&s*(v-m[i-1])<=0))out.push(`${id} ${who} ${a[0]} ${m}`);if(prev[id]&&(m.some((v,i)=>s*(v-prev[id][i])>1.01)||m[3]!=null&&s*(m[3]-prev[id][3])>0))out.push(`${id} ${who} ${a[0]} pas plus facile : ${m}`);prev[id]=m;}}}data.lib.plan.bareme=keep;return out;});assert.deepEqual(ages,[]);
 await q.selectOption('#profil [data-bareme=age]','50');assert((await q.textContent('#profil')).includes('des hommes de 50 à 59 ans'));assert(await q.evaluate(()=>bilan().c)>before+.5);await shot('p10');
 await q.selectOption('#profil [data-bareme=who]','f');assert.deepEqual(await q.evaluate(()=>[versus(),trancheAge()]),['f',2]);await q.reload();assert.deepEqual(await q.evaluate(()=>[versus(),trancheAge()]),['f',2]);
 await q.click('#rang');await q.selectOption('#profil [data-bareme=who]','h');await q.click('#nav-profil [data-tab=epreuves]');await q.selectOption('#epreuves [data-bareme=age]','0');assert.equal(await q.evaluate(()=>bilan().c),before);await q.click('#nav-profil [data-tab=profil]');
 // un test max noté dans le suivi compte tout seul
 await q.click('#retour');await q.click('[data-type=tractions]');await q.selectOption('#kind','test');await q.selectOption('#grip','Neutre');await q.fill('#load','40');await q.click('#save');
 await q.click('#rang');await q.click('#profil [data-test=lestee]');assert(await q.isVisible('#tab-epreuves'));assert.equal(await rank('lestee'),'B');assert((await ep('lestee').textContent()).includes('test max, prise neutre'));assert((await ep('lestee').textContent()).includes('meilleure'));
 // une bonne série déjà notée est proposée, pas comptée d'office
 await q.click('#nav-profil [data-tab=profil]');await q.click('#retour');await q.click('[data-type=pompes]');await q.fill('#psets','2');await q.fill('#preps','25');await q.click('#save');
 await q.click('#rang');await q.click('#nav-profil [data-tab=epreuves]');await openEp('pompes');assert.equal(await rank('pompes'),'–');await ep('pompes').locator('[data-compter]').click();assert.equal(await rank('pompes'),'C');
 // heures pour les longues distances, et une perf d'élite demande confirmation
 await openEp('semi');assert.equal(await ep('semi').locator('[name=h]').count(),1);assert.equal(await ep('km5').locator('[name=h]').count(),0);
 await perf('semi',{min:'2',sec:'33'});assert((await ep('semi').textContent()).includes('niveau d’athlète national'));assert.equal(await rank('semi'),'–');await perf('semi',{h:'2',min:'33',sec:'28'});assert.equal(await rank('semi'),'E');await shot('p8');
 // fraîcheur et confiance : sans seuil, saturées, jusqu'à 110 %
 const g=await q.evaluate(()=>{const ago=n=>addDays(today(),-n),keep=data.lib.perfs,r=x=>Math.round(x*100)/100,out={};
   const mk=l=>{data.lib.perfs={};l.forEach(([test,value,age],i)=>data.lib.perfs['x'+i]={id:'x'+i,test,value,date:ago(age),updatedAt:i});return bilan();},ax=b=>b.axes.find(a=>a.a.id==='endurance');
   out.f=[0,30,182,365,730].map(n=>r(frais(ago(n))));
   out.vies=[[0,91,182,365,660].map(n=>r(frais(ago(n),6))),[0,30,91,182,730,1830].map(n=>r(frais(ago(n),12)))];out.conf=[1,2,3,4,5].map(n=>r(ax(mk(['km1','km5','km10','semi','marathon'].slice(0,n).map(t=>[t,epreuveDef(t).marks.h[1],0]))).conf));
   out.old=r(ax(mk(['km1','km5','km10','semi','marathon'].map(t=>[t,epreuveDef(t).marks.h[1],365]))).conf);
   out.vieux=(b=>[ax(b).c,ax(b).conf,niveau(epreuveDef('km5')).f])(mk([['km5',1186,1000]]));const lvl=l=>{mk(l);return niveau(epreuveDef('km5')).c;};const good=1186,bad=1426;
   out.lvl=[lvl([['km5',good,365]]),lvl([['km5',good,1],['km5',bad,0]]),lvl([['km5',good,182.5],['km5',bad,0]]),lvl([['km5',bad,365],['km5',good,0]])].map(r);
   const b=mk([['km1',epreuveDef('km1').marks.h[3],0],['km5',epreuveDef('km5').marks.h[0],0]]);out.mean=ax(b).c;
   const two=mk([['km5',epreuveDef('km5').marks.h[0],0],['km1',epreuveDef('km1').marks.h[0],0],['km10',epreuveDef('km10').marks.h[0],0],['couche',epreuveDef('couche').marks.h[3],700]]);out.glob=two.c;
   data.lib.perfs=keep;return out;});
 assert.deepEqual(g.f,[1,.98,.78,.5,.14]);assert.deepEqual(g.vies,[[1,.78,.5,.14,0],[1,.98,.92,.78,.14,0]]);assert.deepEqual(g.conf,[.17,.5,1,1.05,1.1]);assert.equal(g.old,.23);
 assert.deepEqual(g.lvl,[4,4,3,4]);assert.deepEqual(g.vieux,[null,0,0]);assert(g.mean>2&&g.mean<2.3,'le bon rang pèse plus, le 1 km deux fois moins : '+g.mean);assert(g.glob<2.5,'un axe peu sûr pèse moins : '+g.glob);
 const pipes=await q.evaluate(()=>[.1,.3,.92,1,1.1].map(v=>{const d=document.createElement('div');d.innerHTML=sceau(3,v);return [d.querySelectorAll('rect').length,!!d.querySelector('[stroke-dasharray]')].concat(d.querySelector('.ask')?'?':[]);}));assert.deepEqual(pipes,[[2,true,'?'],[2,true],[2,true],[2,false],[3,false]]);
 // le rang global : bas du D partout reste D, haut du D avec un axe en haut du C reste C, S partout avec un E donne A, et monter un axe ne fait jamais baisser
 const gl=await q.evaluate(()=>{const f=(...l)=>Math.round(rangGlobal(l.map(c=>({c,p:1})),5).c*100)/100;let pire=0;for(let i=0;i<4000;i++){const l=Array.from({length:5},(_,k)=>((i*(k+3)*37)%690)/100),m=[...l];m[i%5]=Math.min(6.99,m[i%5]+.1);pire=Math.min(pire,rangGlobal(m.map(c=>({c,p:1})),5).c-rangGlobal(l.map(c=>({c,p:1})),5).c);}
   return [f(1,1,1,1,1),f(1.5,1.5,1.5,1.5,1.5),Math.floor(f(1.95,1.95,1.95,1.95,2.95)),Math.floor(f(5,5,5,5,0)),Math.floor(f(5.5,5.5,5.5,5.5,.5)),f(0,0,0,0,0),Math.round(rangGlobal([{c:2,p:1},{c:2,p:1}],5).c*100)/100,rangGlobal([],5).c,pire>=0];});
 assert.deepEqual(gl,[1.5,2,2,4,4,0,2.2,null,true]);
 // un seul S avec le reste en haut du D : B
 assert.deepEqual(await q.evaluate(()=>[[1.75,1.75,1.75,1.75,5.5],[1.9,1.9,1.9,1.9,5],[1.1,1.1,1.1,1.1,5]].map(l=>rangDe(rangGlobal(l.map(c=>({c,p:1})),5).c)).join('')),'BBC');
 // le trait continu suit la confiance, entier à 90 % ; le rang brille au-delà de 100 %
 assert.deepEqual(await q.evaluate(()=>[1,1.05].map(v=>sceau(3,v).includes('eclat'))),[false,true]);
 assert.deepEqual(await q.evaluate(()=>[.1,.45,.9].map(plein)),['0.111','0.500','1.000']);
 // un côté modifié entraîne l'autre, dans les mêmes proportions, sans rien enregistrer pour lui
 const prop=await q.evaluate(()=>{const keep=data.lib.epreuves,out={};data.lib.epreuves={gainage:{id:'gainage',marks:{h:[200,320,510,840,1680,4200]},updatedAt:Date.now()}};const t=epreuveDef('gainage');out.f=t.marks.f;out.deduit=t.deduit;
   data.lib.epreuves={lestee:{id:'lestee',marks:{h:[13,25,34,47.5,72.5,90]},updatedAt:Date.now()}};out.lest=epreuveDef('lestee').marks.f;
   ouvrirEpreuve('lestee');fiche.ms.h=['20','30','40','55','75','95'];saveFiche();out.saved=Object.keys(data.lib.epreuves.lestee.marks);out.suit=epreuveDef('lestee').marks.f[0]>-5;data.lib.epreuves={detente:{id:'detente',off:false,vie:4,marks:{h:[41,49,54,62,73,90]},guess:{h:[]},updatedAt:Date.UTC(2027,0,2,12)}};const d=epreuveDef('detente');out.ancien=[d.marks.h[0],d.marks.f[0],d.vie,d.deduit??null];
   data.lib.epreuves={};ouvrirEpreuve('muscleup');out.vide=[fiche.ms.h.join(),fiche.ms.f.join()];saveFiche();out.mu=Object.keys(data.lib.epreuves.muscleup.marks);fiche.ms.h=['','','','2','12',''];saveFiche();out.mu2=data.lib.epreuves.muscleup.marks.h;
   data.lib.epreuves=keep;fiche=null;drawEpreuves();return out;});
 assert.deepEqual(prop,{f:[140,220,360,600,1200,2880],deduit:'f',lest:[-5,3,10,20,38,50],saved:['h'],suit:true,ancien:[47,32,4,null],vide:[',1,3,10,18,25',',,,1,4,10'],mu:[],mu2:[null,null,null,2,12,22]});
 // l'épaulé est masqué au départ : l'explosivité repose sur trois épreuves
 assert.deepEqual(await q.evaluate(()=>bilan().axes.find(x=>x.a.id==='explosivite').list.map(x=>x.t.id)),['detente','longueur','triple']);
 // la toile s'arrête à S ; un Z la dépasse, au-delà du nom de l'axe, et le dessin s'agrandit pour le montrer
 const web=await q.evaluate(()=>{const d=document.createElement('div'),mk=l=>{d.innerHTML=toile(l.map((c,i)=>({a:{id:'a'+i,name:'Axe '+i},c,conf:1,list:[]})));const s=d.querySelector('svg'),r=[...s.querySelectorAll('.point')].map(p=>Math.round(Math.hypot(p.getAttribute('cx')-170,p.getAttribute('cy')-134)));return {r,view:s.getAttribute('viewBox'),crans:[...s.querySelectorAll('.cran')].map(e=>e.textContent).join(''),z:s.querySelectorAll('.point.z').length};};return [mk([5.99,3,1,3,2]),mk([6,6.9,1,3,2])];});
 assert.deepEqual([web[0].r[0],web[0].view,web[0].crans,web[0].z],[92,'0 0 340 250','EDCBAS',0]);assert.deepEqual([web[1].r[0],web[1].r[1],web[1].z],[142,181,2]);assert.notEqual(web[1].view,'0 0 340 250');
 // le vieillissement se règle par axe, et par épreuve
 await q.click('#epreuves [data-axe=endurance]');assert.equal(await q.inputValue('#epreuves [data-x=vie]'),'6');assert((await q.textContent('#vietxt')).includes('50 % à six mois, 6 % à un an')||(await q.textContent('#vietxt')).includes('50 % à six mois'));
 // le poids de chaque épreuve dans son axe se règle ici ou dans sa fiche
 assert.deepEqual(await q.evaluate(()=>['dips','militaire','m400','triple','semi','marathon'].map(id=>coefDe(epreuveDef(id)))),[1.5,.5,.5,.5,1,1]);
 const poidsDe=()=>q.evaluate(()=>epreuveIds().map(epreuveDef).filter(t=>t.axis==='endurance').map(t=>coefDe(t)));
 assert.deepEqual(await poidsDe(),[.5,1,1.5,1,1]);await q.selectOption('#epreuves [aria-label="Poids de 5 km"]','2');await shot('p11');
 await q.selectOption('#epreuves [data-x=vie]','12');assert((await q.textContent('#vietxt')).includes('78 % à six mois, 50 % à un an, 14 % à deux ans. Plus rien après 3,5 ans'));await shot('p9');await q.click('#epreuves [data-act=save]');assert.deepEqual(await poidsDe(),[.5,2,1.5,1,1]);
 assert.deepEqual(await q.evaluate(()=>[vieAxe('endurance'),vieDe(epreuveDef('km5')),vieAxe('force'),vieAxe('inconnu')]),[12,12,12,12]);
 await openEp('km5');await ep('km5').locator('[data-ep]:not([data-seuils])').click();assert.equal(await q.inputValue('#epreuves [data-x=vie]'),'');await q.selectOption('#epreuves [data-x=vie]','4');await q.click('#epreuves [data-act=save]');
 assert.deepEqual(await q.evaluate(()=>[vieDe(epreuveDef('km5')),vieDe(epreuveDef('km1'))]),[4,12]);assert.equal(await rank('km5'),'C');
 await q.click('#epreuves [data-axe=endurance]');await q.selectOption('#epreuves [data-x=vie]','6');await q.click('#epreuves [data-act=save]');
 // retirer une perf
 await ep('pompes').locator('[data-rmperf]').click();await ep('pompes').locator('[data-rmperf]').click();assert.equal(await rank('pompes'),'–');
 // seuils modifiés, refusés s'ils se contredisent, puis retour à l'original
 await openEp('tractions');await ep('tractions').locator('[data-seuils]').click();assert((await q.locator('#seuils').boundingBox()).y<120);await shot('p6');await q.fill('#epreuves [data-m="1"]','30');await q.click('#epreuves [data-act=save]');assert((await q.textContent('#fichemsg')).includes('monter'));
 await q.fill('#epreuves [data-m="1"]','12.5');await q.click('#epreuves [data-act=save]');assert.equal(await rank('tractions'),'D');
 await openEp('tractions');await ep('tractions').locator('[data-ep]:not([data-seuils])').click();await q.click('#epreuves [data-act=reset]');assert.equal(await rank('tractions'),'C');
 // les deux barèmes se modifient sans changer de comparaison ; tout vider remet l'original
 await openEp('tractions');await ep('tractions').locator('[data-seuils]').click();await q.click('#epreuves [data-fwho=f]');await q.fill('#epreuves [data-m="0"]','3');await q.click('#epreuves [data-act=save]');
 assert.deepEqual(await q.evaluate(()=>[versus(),epreuveDef('tractions').marks.f[0],epreuveDef('tractions').marks.h[0]]),['h',3,5]);
 await openEp('tractions');await ep('tractions').locator('[data-seuils]').click();await q.click('#epreuves [data-fwho=f]');for(let i=0;i<6;i++)await q.fill(`#epreuves [data-m="${i}"]`,'');assert.equal(await q.getAttribute('#epreuves [data-m="0"]','placeholder'),'~2');await q.click('#epreuves [data-act=save]');assert.equal(await q.evaluate(()=>epreuveDef('tractions').marks.f[0]),2);
 // nouvel axe hors du rang global : on y crée une épreuve avec deux seuils, puis on y déplace une autre
 const whole=await q.evaluate(()=>bilan().c);
 await q.click('#epreuves [data-axe=""]');await q.click('#epreuves [data-eplie=""]');assert((await q.textContent('#fichemsg')).includes('Donne un nom'));
 await q.fill('#epreuves [data-x=name]','Poigne');await q.uncheck('#epreuves [data-x=counts]');await q.click('#epreuves [data-eplie=""]');
 await q.fill('#epreuves [data-x=name]','Suspension à une main');assert.equal(await q.locator('#epreuves [data-x=axis] option:checked').textContent(),'Poigne');await q.selectOption('#epreuves [data-x=unit]','tenue');assert.equal(await q.inputValue('#epreuves [data-x=name]'),'Suspension à une main');
 await q.fill('#epreuves [data-m="0"]','10');await q.click('#epreuves [data-act=save]');assert((await q.textContent('#fichemsg')).includes('au moins deux'));
 await q.fill('#epreuves [data-m="3"]','40');assert.equal(await q.getAttribute('#epreuves [data-m="1"]','placeholder'),'~20,5');await shot('p3');await q.click('#epreuves [data-act=save]');
 assert.equal(await q.inputValue('#epreuves [data-x=name]'),'Poigne');assert((await q.textContent('#epreuves .ligne')).includes('Suspension à une main'));
 await q.selectOption('#epreuves [data-prendre]','squat');await shot('p7');await q.click('#epreuves [data-act=save]');assert.equal(await q.evaluate(()=>epreuveDef('squat').axis!=='force'&&epreuveDef('squat').name),'Squat');
 const id=await q.evaluate(()=>epreuveIds().find(x=>epreuveDef(x).name==='Suspension à une main'));assert.deepEqual(await q.evaluate(i=>epreuveDef(i).marks.h,id),[10,20.5,29.5,40,56.2,72]);
 // depuis Profil : décocher une épreuve la retire du rang de l'axe, puis on revient à Profil
 await q.click('#nav-profil [data-tab=profil]');await q.click('#profil [data-axe=maitrise]');const mu=q.locator('#epreuves .ligne:has-text("Muscle-ups") input');await mu.uncheck();await q.click('#epreuves [data-act=save]');
 assert(await q.isVisible('#tab-profil'));assert.equal(await q.evaluate(()=>bilan().axes.find(x=>x.a.id==='maitrise').list.length),7);
 await q.click('#profil [data-axe=maitrise]');await mu.check();await q.click('#epreuves [data-act=save]');await q.click('#nav-profil [data-tab=epreuves]');
 // partir d'un exercice de l'appli : nom et mesure remplis, max mesuré compté
 await q.evaluate(()=>saveMax('bras','Hammer curl',null,'20'));await q.click('#epreuves [data-epdans=force]');await q.selectOption('#epreuves [data-x=auto]','bras|Hammer curl');
 assert.equal(await q.inputValue('#epreuves [data-x=name]'),'Hammer curl');assert.equal(await q.inputValue('#epreuves [data-x=unit]'),'kg');await q.fill('#epreuves [data-m="0"]','12');await q.fill('#epreuves [data-m="3"]','24');await q.click('#epreuves [data-act=save]');
 const hc=await q.evaluate(()=>epreuveIds().find(x=>epreuveDef(x).name==='Hammer curl'));assert.equal(await rank(hc),'B');
 await ep(hc).locator('[data-ep]:not([data-seuils])').click();await q.click('#epreuves [data-act=delete]');await q.click('#epreuves [data-act=delete]');assert.equal(await ep(hc).count(),0);
 await perf(id,{sec:'30'});assert.equal(await rank(id),'B');assert(Math.abs(await q.evaluate(()=>bilan().c)-whole)<.1);
 await q.click('#nav-profil [data-tab=profil]');assert.equal(await q.locator('.toile .point').count(),6);assert(await q.evaluate(()=>{const s=document.querySelector('.toile'),r=s.getBoundingClientRect();return [...s.querySelectorAll('text')].every(t=>{const b=t.getBoundingClientRect();return b.bottom<=r.bottom+1&&b.left>=r.left&&b.right<=r.right})}),'étiquettes entières');assert((await q.textContent('#profil')).includes('hors rang global'));await shot('p4');
 // flèche retour : fiche, Épreuves, Profil, puis le suivi
 await q.click('#nav-profil [data-tab=epreuves]');await openEp('squat');await ep('squat').locator('[data-seuils]').click();
 await q.goBack();assert(await q.isVisible('#tab-epreuves')&&await ep('squat').isVisible());await q.click('#sync');await q.goBack();assert(await q.isVisible('#tab-profil'));await q.click('#sync');await q.goBack();assert(await q.isVisible('#nav-suivi'));
 // rien ne dépasse de l'écran
 await q.click('#rang');assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await q.click('#nav-profil [data-tab=epreuves]');assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await q.setViewportSize({width:360,height:780});for(const s of ['synchronisé 12:33','non synchronisé : dépôt introuvable ou jeton sans accès']){await q.evaluate(t=>status(t),s);assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),s);}await shot('p5');
 assert.deepEqual(errors,[]);console.log('OK profil');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
