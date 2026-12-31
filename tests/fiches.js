const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8773,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'});
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await q.clock.setFixedTime(new Date('2027-01-14T19:00:00'));await q.goto('http://localhost:8773/');
 const on=()=>q.textContent('#libcats .on'), save=()=>q.click('#prog [data-act=save]');
 // modifier l'activité affichée, puis revenir
 await q.click('[data-tab=lib]');await q.click('#libcats [data-cat=renfo]');await q.screenshot({path:'/tmp/t/fic.png'});
 await q.click('#lib [data-edittype]');assert.equal(await q.inputValue('#prog [data-c=name]'),'Renfo');
 await q.fill('#prog [data-c=name]','Renfo maison');await save();assert(await q.isVisible('#tab-lib'));assert.equal(await on(),'Renfo maison');
 // annuler ramène aussi à Exercices
 await q.click('#lib [data-edittype]');await q.click('#prog [data-act=cancel]');assert(await q.isVisible('#tab-lib'));
 // en créer une : elle s'ouvre, prête à recevoir des exercices
 await q.click('#libcats [data-newtype]');await q.fill('#prog [data-c=name]','Yoga');await save();assert.equal(await on(),'Yoga');
 // depuis un objectif, sans perdre ce qui est déjà rempli
 await q.click('[data-tab=prog]');await q.click('#prog button[data-conf=goal]:not([data-id])');await q.fill('#prog [data-c=name]','Nager');await q.fill('#prog [data-c=first]','20');
 await q.selectOption('#prog select[data-c=type]','__new');await q.click('#prog [data-act=cancel]');assert.equal(await q.inputValue('#prog [data-c=name]'),'Nager');
 await q.selectOption('#prog select[data-c=type]','__new');await q.fill('#prog [data-c=name]','Natation');await save();
 assert.equal(await q.inputValue('#prog [data-c=name]'),'Nager');assert.equal(await q.inputValue('#prog [data-c=first]'),'20');
 assert.equal(await q.locator('#prog select[data-c=type] option:checked').textContent(),'Natation');
 await save();assert((await q.textContent('#prog')).includes('Nager'));
 await q.click('[data-tab=add]');assert((await q.textContent('#types')).includes('Natation'));
 // depuis Programme, on reste dans Programme
 await q.click('[data-tab=prog]');await q.click('#prog [data-conf=type][data-id=bloc]');await save();assert(await q.isVisible('#tab-prog'));
 assert.deepEqual(errors,[]);console.log('OK fiches');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
