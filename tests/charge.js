const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8772,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await q.clock.setFixedTime(new Date('2027-01-14T19:00:00'));await q.goto('http://localhost:8772/');
 const all=()=>q.evaluate(()=>Object.values(JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>localStorage.getItem(k).includes('"entries"')))).entries));
 const box=()=>q.textContent('#chargebox'), row=m=>q.textContent(`#musclebox [data-k="m:force:${m}"] summary`);
 // rien de rempli : la séance s'enregistre, la charge est supposée, rien d'inventé dans les données
 await q.click('[data-type=bras]');assert.equal(await q.getAttribute('#duration','placeholder'),'~180');assert.equal(await q.getAttribute('#effort','placeholder'),'~7');
 await q.click('#save');let e=(await all())[0];assert.equal(e.duration??null,null);assert.equal(e.effort??null,null);
 await onglet(q,'log');assert((await q.textContent('#chargebox .big')).includes('~1260'));
 assert((await row('pronat')).includes('11 min')||(await row('pronat')).includes('10,8 min'),await row('pronat'));assert((await row('pronat')).includes('table et bloc'));
 // rempli : valeurs exactes, puis elles servent d'habitude
 await onglet(q,'add');await q.click('[data-type=bras]');await q.fill('#duration','120');await q.fill('#effort','8');await q.click('#save');
 await q.click('[data-type=bras]');assert.equal(await q.getAttribute('#duration','placeholder'),'~120');
 await onglet(q,'log');assert((await box()).includes('~1920'),await box());   // 960 + 120×8 estimé
 // séries de tractions étalées : pas de durée absurde
 await onglet(q,'add');await q.click('[data-type=tractions]');await q.fill('#sets','8');await q.fill('#reps','4');await q.fill('#load','2');await q.click('#save');
 await onglet(q,'log');const t=await q.evaluate(()=>loadOf(live().find(e=>e.type==='tractions')));assert(t>80&&t<200,String(t));
 await q.screenshot({path:'/tmp/t/chg.png'});
 // curseurs au doigt : défiler ne change rien, glisser et toucher oui
 await onglet(q,'add');await q.click('[data-type=bras]');await q.locator('#elbow').scrollIntoViewIfNeeded();
 await q.evaluate(()=>document.getElementById('elbow').scrollIntoView({block:'center'}));await q.waitForTimeout(100);await q.clock.setFixedTime(new Date('2027-01-14T19:01:00'));
 const cdp=await ctx.newCDPSession(q), touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 const at=()=>q.locator('#elbow').boundingBox(), v=async()=>Number(await q.inputValue('#elbow'));
 let b=await at(), y=b.y+b.height/2;const s0=await q.evaluate(()=>scrollY);
 await touch('touchStart',250,y);for(let i=1;i<=12;i++)await touch('touchMove',250,y+i*10);await touch('touchEnd');await q.waitForTimeout(300);
 assert.equal(await v(),0,'défiler ne bouge pas le curseur');assert((await q.evaluate(()=>scrollY))!==s0,'la page défile');
 await q.clock.setFixedTime(new Date('2027-01-14T19:02:00'));b=await at();y=b.y+b.height/2;
 await touch('touchStart',40,y);for(let i=1;i<=10;i++)await touch('touchMove',40+i*15,y);await touch('touchEnd');
 const slid=await v();assert(slid>4&&slid<6,'glisser : '+slid);
 await touch('touchStart',b.x+b.width-16,y);await touch('touchEnd');assert(await v()>9.8,'toucher');
 // départ de travers puis vertical : la page défile, le curseur garde sa valeur
 const path=async pts=>{await touch('touchStart',...pts[0]);for(const p of pts.slice(1)){await touch('touchMove',...p);await q.waitForTimeout(16);}await touch('touchEnd');await q.waitForTimeout(900);};
 const top=()=>q.evaluate(()=>scrollY);
 for(const side of [12,16,30]){
  await q.evaluate(()=>scrollTo(0,300));await q.clock.setFixedTime(new Date(Date.parse('2027-01-14T19:03:00')+side*1000));await q.waitForTimeout(300);
  b=await at();y=b.y+b.height/2;const v0=await v(),t0=await top();
  await path([[200,y],[200+side/2,y+1],[200+side,y+2],...Array.from({length:12},(_,i)=>[200+side,y+2+(i+1)*8])]);
  assert.equal(await v(),v0,'valeur gardée, départ de '+side);assert(await top()<t0-40,'défile, départ de '+side+' : '+t0+' → '+await top());
 }
 // glisser en dérivant un peu vers le bas : la page ne bouge pas
 await q.evaluate(()=>scrollTo(0,300));await q.clock.setFixedTime(new Date('2027-01-14T19:09:00'));await q.waitForTimeout(300);
 b=await at();y=b.y+b.height/2;const t1=await top();
 await path([[330,y],...Array.from({length:15},(_,i)=>[330-(i+1)*14,y+(i+1)*2])]);
 assert(await v()<4,'glisser avec dérive');assert.equal(await top(),t1,'la page reste en place');
 assert.deepEqual(errors,[]);console.log('OK charge');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
