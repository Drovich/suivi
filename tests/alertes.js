const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8776,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await q.clock.setFixedTime(new Date('2027-01-20T19:00:00'));await q.goto('http://localhost:8776/');
 const shot=n=>process.env.SHOTS?q.screenshot({path:`${process.env.SHOTS}/${n}.png`,fullPage:true}):null;
 // [jours avant, réveil, séance]
 const put=(zone,l)=>q.evaluate(([z,l])=>{data.entries={};l.forEach(([age,m,s],i)=>{const date=addDays(today(),-age);if(m!=null)data.entries['m'+i]={id:'m'+i,type:'reveil',date,[z]:m,updatedAt:i+1};if(s!=null)data.entries['s'+i]={id:'s'+i,type:'renfo',date,[z]:s,updatedAt:i+1};});persist();render();prefill();return etatZone(z).n;},[zone,l]);
 assert.equal(await put('elbow',[]),0);
 assert.equal(await put('elbow',[[2,0,null],[1,1.9,2.7],[0,null,.2]]),0,'faible : rien');
 assert.equal(await put('elbow',[[0,2,null]]),1);assert.equal(await put('elbow',[[0,3.2,null]]),2);assert.equal(await put('elbow',[[0,5.5,null]]),3);
 assert.equal(await put('elbow',[[0,0,4]]),2);assert.equal(await put('shoulder',[[0,0,4]]),1);assert.equal(await put('arm',[[0,0,4]]),0,'avant-bras gonflé après la séance');
 assert.equal(await put('elbow',[[2,.5,null],[1,1,null],[0,1.6,null]]),1,'en hausse');assert.equal(await put('elbow',[[2,1.6,null],[1,1,null],[0,.5,null]]),0,'en baisse');
 assert.equal(await put('elbow',[[10,3,null],[8,3.2,null],[5,3.1,null],[3,3,null],[0,3.1,null]]),3,'longtemps');assert.equal(await put('elbow',[[6,6,null]]),0,'trop ancien');
 // selon l'exercice et la zone
 await put('elbow',[[0,3.2,null]]);
 const g=await q.evaluate(()=>[['bras','Hammer curl'],['renfo','Élastique rising'],['renfo','Élastique pronation basse'],['renfo','Triceps poulie'],['etirements','Grenouille']].map(a=>miseEnGarde(...a).n));assert.deepEqual(g,[2,0,1,1,0]);
 await q.click('[data-type=tractions]');assert((await q.textContent('#alerte')).includes('Allège'));await q.selectOption('#kind','lourd');assert((await q.textContent('#alerte')).includes('Évite'));await q.selectOption('#kind','volume');
 await q.click('[data-type=etirements]');assert.equal(await q.textContent('#alerte'),'');
 // dans la séance, puis deux appuis au niveau le plus haut
 await put('elbow',[[0,5.5,null]]);await q.click('[data-type=bras]');await q.selectOption('#addex','Hammer curl');assert((await q.textContent('#exlist .mise')).includes('Évite'));await shot('a1');
 const go=q.locator('.run[data-k="0"] [data-run=go]');await go.click();assert.equal((await go.textContent()).trim(),'▶ Je commence');assert((await q.textContent('.run[data-k="0"]')).includes('Appuie encore'));await go.click();assert.equal((await go.textContent()).trim(),'Annuler le départ');
 await onglet(q,'week');assert((await q.textContent('#week')).includes('médecin du sport'));await shot('a2');
 assert.deepEqual(errors,[]);console.log('OK alertes');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
