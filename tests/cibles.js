const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8774,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 let now=new Date('2027-01-14T19:00:00').getTime();const later=async s=>{now+=s*1000;await q.clock.setFixedTime(now);};
 await later(0);await q.goto('http://localhost:8774/');
 const goals=()=>q.evaluate(()=>data.lib.goals), part=(i,k)=>`#prog [data-part="${i}"][data-k=${k}]`, save=()=>q.click('#prog [data-act=save]');
 const card=()=>q.locator('#week .card:has-text("Mon renfo")');
 // cibles par exercice seulement
 await q.click('[data-tab=prog]');await q.click('#prog button[data-conf=goal]:not([data-id])');await q.fill('#prog [data-c=name]','Mon renfo');
 await q.selectOption('#prog [data-c=type]','renfo');await q.selectOption('#prog [data-c=period]','week');await q.fill('#prog [data-c=first]','');
 for(const [i,n,u,f,s] of [[0,'Face pull','reps','30','5'],[1,'Triceps poulie','sets','2','0'],[2,'Extension du poignet','kg','5','0.25']]){
  await q.click('#prog [data-addpart]');await q.selectOption(part(i,'name'),n);await q.selectOption(part(i,'unit'),u);await q.fill(part(i,'first'),f);await q.fill(part(i,'step'),s);}
 await q.screenshot({path:'/tmp/t/cib1.png',fullPage:true});
 await save();let g=Object.values(await goals()).find(x=>x.name==='Mon renfo');assert.equal(g.first,0);assert.equal(g.parts.length,3);
 await q.click('[data-tab=week]');assert((await card().textContent()).includes('0 / 3 objectifs'));
 // « Noter la séance » amène les exercices ; les séries comptent dès qu'elles sont faites
 await card().locator('[data-goalnote]').click();assert.equal(await q.locator('#exlist details[data-info]').count(),3);
 const f=(i,k)=>`#exlist input[data-i="${i}"][data-f=${k}]`;
 await q.fill(f(0,'reps'),'15');await q.click('.run[data-k="0"] [data-run=done]');await later(60);await q.click('.run[data-k="0"] [data-run=done]');
 assert((await q.textContent('#plan')).includes('1 / 3 atteint'));
 await q.fill(f(1,'sets'),'3');await q.fill(f(1,'reps'),'12');await q.fill(f(2,'sets'),'2');await q.fill(f(2,'reps'),'15');await q.fill(f(2,'load'),'4');
 await later(60);await q.click('#save');await q.click('[data-tab=week]');
 let t=await card().textContent();assert(t.includes('2 / 3 objectifs')&&t.includes('30 / 30 reps')&&t.includes('3 / 2 séries')&&t.includes('4 / 5 kg'),t);assert(t.includes('Semaines réussies : 0 sur 1'));
 await q.screenshot({path:'/tmp/t/cib2.png',fullPage:true});
 // la semaine suivante, chaque cible progresse à son rythme
 await later(7*86400);await q.reload();await q.click('[data-tab=week]');t=await card().textContent();assert(t.includes('0 / 35 reps')&&t.includes('0 / 5,25 kg'),t);
 // cible incohérente : on propose de corriger la fiche, puis on revient à l'objectif
 await q.click('[data-tab=prog]');await q.click('#prog button[data-conf=goal]:not([data-id])');await q.fill('#prog [data-c=name]','Souplesse');
 await q.selectOption('#prog [data-c=type]','etirements');await q.click('#prog [data-addpart]');await q.selectOption(part(0,'name'),'Grenouille');await q.fill(part(0,'first'),'10');
 assert((await q.textContent('#prog')).includes('Grenouille ne compte pas de répétitions'));await save();assert((await q.textContent('#confmsg')).includes('Grenouille'));
 await q.click('#prog [data-fixexo]');assert(await q.isVisible('#tab-lib'));assert.equal(await q.inputValue('#lib [data-col=count]'),'reps');
 await q.click('#lib [data-act=cancel]');assert.equal(await q.inputValue('#prog [data-c=name]'),'Souplesse');
 await q.click('#prog [data-fixexo]');await q.click('#lib [data-act=save]');assert(await q.isVisible('#tab-prog'));assert.equal(await q.locator('#prog [data-fixexo]').count(),0);
 // un exercice créé depuis la cible
 await q.click('#prog [data-addpart]');await q.selectOption(part(1,'name'),'__newexo');await q.fill('#lib [data-d=name]','Papillon');await q.click('#lib [data-act=save]');
 assert.equal(await q.inputValue(part(1,'name')),'Papillon');await q.selectOption(part(1,'unit'),'s');await q.fill(part(1,'first'),'60');
 // changer d'activité et revenir ne perd pas les cibles
 await q.selectOption('#prog [data-c=type]','bloc');assert((await q.textContent('#prog')).includes('pas de liste d’exercices'));
 await q.selectOption('#prog [data-c=type]','etirements');assert.equal(await q.inputValue(part(1,'name')),'Papillon');await save();
 g=Object.values(await goals()).find(x=>x.name==='Souplesse');assert(g.first>0&&g.parts.length===2);
 // activité à compléter : la case est déjà cochée
 await q.click('#prog button[data-conf=goal]:not([data-id])');await q.fill('#prog [data-c=name]','Blocs');await q.selectOption('#prog [data-c=type]','bloc');await q.selectOption('#prog [data-c=unit]','reps');
 await q.click('#prog [data-fixtype=reps]');assert(await q.isChecked('#prog input[data-g=fields][value=reps]'));await save();assert.equal(await q.inputValue('#prog [data-c=name]'),'Blocs');await save();
 await q.click('[data-tab=log]');await q.click('#curvepick summary');assert((await q.textContent('#picks')).includes('Mon renfo : Face pull (reps)'));
 assert.deepEqual(errors,[]);console.log('OK cibles');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
