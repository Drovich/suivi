const { chromium } = require('playwright'), onglet = require('./onglet');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8777,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:360,height:780},hasTouch:true,isMobile:true,serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const shot=n=>process.env.SHOTS?q.screenshot({path:`${process.env.SHOTS}/${n}.png`,fullPage:true}):null;
 await q.clock.setFixedTime(new Date('2027-01-12T08:00:00'));await q.goto('http://localhost:8777/');
 const ouvert=()=>q.evaluate(()=>TABS.find(t=>!document.getElementById('tab-'+t).hidden)), retour=async()=>{await q.evaluate(()=>history.back());await q.waitForTimeout(250);};
 const reveils=()=>q.evaluate(()=>live().filter(e=>e.type==='reveil').map(e=>[e.date,e.arm,e.elbow,e.wrist]));
 // la douleur au réveil : sur Séance et Semaine, un geste si tout va bien, annulable
 assert(await q.isVisible('#matin'));await shot('n1');await onglet(q,'log');assert(!await q.isVisible('#matin'));await onglet(q,'week');assert(await q.isVisible('#matin'));
 await q.click('[data-matin=rien]');assert.deepEqual(await reveils(),[['2027-01-12',0,0,0]]);assert((await q.textContent('#matin')).includes('aucune douleur'));
 await q.click('[data-matin=annuler]');assert.deepEqual(await reveils(),[]);assert((await q.textContent('#matin')).includes('ce matin'));
 await q.click('[data-matin=ouvrir]');await shot('n2');const s=await q.locator('#matin .slide').nth(1).boundingBox();await q.touchscreen.tap(s.x+s.width*.52,s.y+s.height/2);
 const v=Number(await q.inputValue('#m-elbow'));assert(v>4.5&&v<6,String(v));await q.evaluate(()=>render());assert.equal(Number(await q.inputValue('#m-elbow')),v,'une synchro ne remet pas le curseur à zéro');
 await q.click('[data-matin=noter]');assert.deepEqual(await reveils(),[['2027-01-12',0,v,0]]);assert((await q.textContent('#week')).includes('au réveil'));
 await q.reload();assert(!await q.isVisible('#matin'));await q.clock.setFixedTime(new Date('2027-01-13T08:00:00'));await q.evaluate(()=>render());assert(await q.isVisible('#matin'));
 // la roue : exercices, programme, réglages ; on en sort là où on était
 assert.equal(await q.locator('#nav-suivi button').count(),3);await onglet(q,'log');await q.click('#gear');assert.equal(await ouvert(),'lib');assert(await q.isVisible('#nav-gerer')&&!await q.isVisible('#nav-suivi'));await shot('n3');
 await q.click('#nav-gerer [data-tab=prog]');await q.click('#quitter');assert.equal(await ouvert(),'log');await q.click('#gear');assert.equal(await ouvert(),'prog');await q.click('#gear');assert.equal(await ouvert(),'log');
 await q.click('#gear');await q.click('#vers-suivi');assert.equal(await ouvert(),'log');await q.click('#gear');await q.click('#rang');assert.equal(await ouvert(),'profil');await q.click('#rang');assert.equal(await ouvert(),'log');
 await q.click('#gear');await q.mouse.click(180,400);await retour();assert.equal(await ouvert(),'log');
 await onglet(q,'week');await q.click('[data-versprog]');assert.equal(await ouvert(),'prog');await q.click('#quitter');assert.equal(await ouvert(),'week');
 // une nouvelle activité depuis la séance : on y revient, prête à noter ; annuler ne change rien
 await onglet(q,'add');await q.click('[data-type=bloc]');await q.click('#types [data-newtype]');await q.click('#prog [data-act=cancel]');assert.equal(await ouvert(),'add');assert.equal(await q.evaluate(()=>type),'bloc');
 await q.click('#types [data-newtype]');await q.fill('#prog [data-c=name]','Kettlebell');await q.click('#prog [data-act=save]');assert.equal(await ouvert(),'add');assert((await q.textContent('#types .on')).includes('Kettlebell'));await shot('n4');
 // depuis un exercice : le faire, ou en tirer une séance type
 await onglet(q,'lib');await q.click('#libcats [data-cat=bras]');const ex=q.locator('#lib details:has(b:text-is("Hammer curl"))');await ex.locator('summary').first().click();await shot('n5');
 await ex.locator('[data-tplavec]').click();await q.fill('#lib [data-d=name]','Marteaux');assert.equal(await q.locator('#lib [data-f=name]').inputValue(),'Hammer curl');await q.click('#lib [data-act=save]');
 assert(await q.evaluate(()=>tplNames('bras').includes('Marteaux')));if(!await ex.evaluate(d=>d.open))await ex.locator('summary').first().click();await ex.locator('[data-faire]').click();
 assert.equal(await ouvert(),'add');assert.deepEqual(await q.evaluate(()=>[type,moves.map(m=>m.name)]),['bras',['Hammer curl']]);
 await onglet(q,'lib');const tp=q.locator('#lib details:has(b:text-is("Dimanche A"))');await tp.locator('summary').first().click();await tp.locator('[data-fairetpl]').click();assert.equal(await ouvert(),'add');assert(await q.evaluate(()=>moves.length)>1);
 // l'évolution du rang : calcul refait à une autre date, sans rien modifier
 await q.evaluate(()=>{const put=(id,test,k,n)=>data.lib.perfs[id]={id,test,value:epreuveDef(test).marks.h[k],date:addDays(today(),-n),updatedAt:1};put('a','couche',1,80);put('b','couche',3,5);put('c','pompes',0,200);persist();render();});
 const e=await q.evaluate(()=>{const now=JSON.stringify(bilan()),f=b=>b.axes.find(x=>x.a.id==='force').c,r=[f(bilanAu(addDays(today(),-100))),f(bilanAu(addDays(today(),-40))),f(bilan())];return [r,JSON.stringify(bilan())===now,jour];});
 assert.equal(e[0][0],null);assert.equal(Math.floor(e[0][1]+1e-9),2);assert.equal(Math.floor(e[0][2]+1e-9),4);assert(e[1]);assert.equal(e[2],null);
 await q.click('#rang');assert(await q.isVisible('.evolution'));assert(await q.locator('.toile .avant').count()===1);await shot('n6');
 await q.click('[data-evoaxe=force]');assert(await q.locator('.evolution .evo').count()>5);await q.selectOption('[data-evo=depuis]','0');assert((await q.textContent('#profil')).includes('En gris'));await q.selectOption('[data-evo=depuis]','30');
 for(const t of ['add','week','log','lib','prog','set','profil','epreuves']){await onglet(q,t);assert.equal(await q.evaluate(()=>[...document.querySelectorAll('header *,main *')].filter(e=>!e.closest('svg')&&e.getBoundingClientRect().width&&e.getBoundingClientRect().right>361).map(e=>e.id||e.className||e.tagName).join(' ')),'',t+' déborde');}
 await q.evaluate(()=>mesure());await onglet(q,'set');assert((await q.textContent('#ecran')).includes('Rien ne dépasse'));
 // le bandeau du haut reste en place quand on défile
 for(const t of ['add','week','lib','profil']){await onglet(q,t);await q.evaluate(()=>scrollTo(0,300));await q.waitForTimeout(80);assert.deepEqual(await q.evaluate(()=>[scrollY>100,document.querySelector('header').getBoundingClientRect().top,!!document.elementFromPoint(60,30).closest('header')]),[true,0,true],t);}
 // même si quelque chose dépasse, la barre du bas reste entière à l'écran
 await onglet(q,'week');await q.evaluate(()=>{const d=document.createElement('div');d.id='large';document.getElementById('week').prepend(d);d.style.width='520px';d.style.height='9px';});await q.waitForTimeout(200);
 assert.deepEqual(await q.evaluate(()=>{const b=document.querySelector('#nav-suivi').getBoundingClientRect();return [innerWidth,innerHeight,Math.round(b.right),Math.round(b.bottom)];}),[360,780,360,780]);await onglet(q,'set');assert((await q.textContent('#ecran')).includes('large (week'));
 assert.deepEqual(errors,[]);console.log('OK navigation');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
