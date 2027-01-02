const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8779,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],q=await (await br.newContext({viewport:{width:360,height:780},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'})).newPage();q.on('pageerror',e=>errors.push(e.message));
 await q.clock.setFixedTime(new Date('2027-01-02T12:00:00'));await q.goto('http://localhost:8779/');
 // la séance du 2 janvier : trois étirements enchaînés, deux tours
 const T0=new Date('2027-01-02T10:45:05').getTime();
 await q.evaluate(T=>{const s=(r,b,t,p)=>({r,b:T+b*1000,t:T+t*1000,h:t-b,...(p?{p}:{})});const mk=(id,type,ex)=>{data.entries[id]={id,type,date:'2027-01-02',createdAt:T,updatedAt:T,note:'',ex};};
  mk('et','etirements',[{name:'Fente latérale',sets:2,reps:8,u:'reps',p:7,log:[s(11,0,83,7.5),s(8,206,262,7)]},{name:'Grenouille',sets:2,reps:45,u:'s',log:[s(47,94,141),s(46,268,314)]},{name:'Écart assis',sets:2,reps:45,u:'s',log:[s(46,144,190),s(47,315,362)]}]);
  mk('re','renfo',[{name:'Face pull',sets:1,reps:10,u:'reps',log:[{r:10,t:T-5e6,h:30,w:42}]}]);persist();render();},T0);
 const r=await q.evaluate(()=>{const e=data.entries.et,m=reposDe(listsOf(e)),t=sessionTimes(e),w=muscleWeeks(),k=monday('2027-01-02');return {repos:e.ex.map(x=>x.log.map(s=>m.has(s)?Math.round(m.get(s)/1000):null)),total:t.rest/1000,tout:t.total/1000,w:sessionTimes(data.entries.re).rest/1000,
  quadri:w.force.quadri?.[k],fess:w.force.fessiers?.[k],addF:w.force.adduct?.[k],addS:w.stretch.adduct[k],qs:w.stretch.quadri};});
 assert.deepEqual(r.repos,[[null,16],[11,6],[3,1]]);assert.equal(r.total,37);assert.equal(r.tout,362);assert.equal(r.w,42);
 // les fentes : quadriceps et fessiers au travail, la moitié du temps par jambe ; adducteurs toujours étirés
 assert.equal(r.quadri,69.5);assert.equal(r.fess,69.5);assert.equal(r.addF,34.75);assert.equal(r.addS,69.5+93+93);assert.equal(r.qs,undefined);
 await onglet(q,'log');await q.evaluate(()=>document.querySelectorAll('#history details').forEach(d=>d.open=true));const it=q.locator('#history .item:has-text("Fente latérale")');
 const cases=await it.locator('[data-f=w]').evaluateAll(l=>l.map(i=>i.value));assert.deepEqual(cases,['16','11','6','3','1']);
 assert((await it.textContent()).includes('repos 0:37'),await it.textContent());
 // corriger un repos à la main ne change que celui-là
 await it.locator('[data-f=w]').nth(1).fill('20');await it.locator('[data-f=w]').nth(1).press('Enter');await q.waitForTimeout(200);assert.equal(await q.evaluate(()=>sessionTimes(data.entries.et).rest/1000),46);
 if(process.env.SHOTS)await q.screenshot({path:process.env.SHOTS+'/ench1.png',fullPage:true});
 // la fiche : muscles étirés et muscles qui travaillent, modifiables
 await onglet(q,'lib');await q.click('#libcats [data-cat=etirements]');const ex=q.locator('#lib details:has(b:text-is("Fente latérale"))');await ex.locator('summary').first().click();assert((await ex.textContent()).includes('Muscles qui travaillent aussi'));
 await ex.locator('[data-edit]').click();assert.equal(await q.getAttribute('[data-jeu=travail][data-muscle=fessiers]','class'),'on');if(process.env.SHOTS)await q.screenshot({path:process.env.SHOTS+'/ench2.png',fullPage:true});
 await q.click('[data-jeu=travail][data-muscle=mollets]');await q.click('#lib [data-act=save]');assert.deepEqual(await q.evaluate(()=>[travailOf('etirements','Fente latérale'),musclesOf('etirements','Fente latérale')]),[{quadri:1,fessiers:1,adduct:.5,mollets:1},{adduct:1}]);
 // un exercice créé à la main puis entré dans la liste : une seule ligne, ses textes gardés, le reste rempli
 await q.evaluate(()=>{data.lib.exercises['etirements|Éléphant walk']={cat:'etirements',name:'Éléphant walk',cols:{sets:true,count:'s',load:false},muscles:{},tempo:2.5,desc:'Mon texte',tips:'',video:'',updatedAt:Date.UTC(2027,0,1)};render();renderLib();});
 assert.deepEqual(await q.evaluate(()=>{const i=exInfo('etirements','Éléphant walk');return [exNames('etirements').filter(n=>n==='Éléphant walk').length,i.desc,i.video.includes('1_Pez4vxY-s'),musclesOf('etirements','Éléphant walk'),zonesExo('etirements','Éléphant walk'),!!SCHEMAS['Éléphant walk']];}),[1,'Mon texte',true,{ischios:1,lombaires:.5,mollets:.5},['hip'],true]);
 // en renfo, deux exercices alternés : le vrai repos, et la récup de l'exercice à côté
 await onglet(q,'add');await q.evaluate(()=>{setType('renfo');moves=[newMove('Face pull'),newMove('Hammer curl')];moves[0].reps=moves[1].reps=10;drawMoves();});
 const now=async t=>q.clock.setFixedTime(new Date('2027-01-02T12:'+t)),tap=(k,a)=>q.click(`.run[data-k="${k}"] [data-run=${a}]`);
 await now('10:00');await tap(0,'go');await now('10:30');await tap(0,'done');await now('10:40');await tap(1,'go');await now('11:10');await tap(1,'done');await now('11:30');await tap(0,'go');await now('12:00');await tap(0,'done');
 const txt=await q.textContent('.run[data-k="0"] [data-sets]');assert(txt.includes('dernier repos 0:20 (récup de l’exercice 1:00)'),txt);
 assert.deepEqual(errors,[]);console.log('OK enchainer');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
