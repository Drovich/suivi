const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';try{const b=fs.readFileSync(path.join(dir,p));r.writeHead(200,{'content-type':types[path.extname(p)]});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
 await new Promise(r=>srv.listen(8782,r));
 const br=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const errors=[],q=await (await br.newContext({viewport:{width:360,height:780},serviceWorkers:'block',colorScheme:'dark',locale:'fr-FR'})).newPage();q.on('pageerror',e=>errors.push(e.message));q.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await q.clock.setFixedTime(new Date('2027-01-05T18:00:00'));await q.goto('http://localhost:8782/');
 await q.click('[data-type=muscu]');assert(await q.isVisible('#addex'));assert(await q.isVisible('#go'));
 for(const n of ['Développé couché','Gainage sur les avant-bras','Pistol squat'])await q.selectOption('#addex',n);
 assert.deepEqual(await q.evaluate(()=>[exCols('muscu','Développé couché'),exCols('muscu','Gainage sur les avant-bras').count,zonesSeance('muscu',moves).sort(),EXERCISES.muscu.length]),[{sets:true,count:'reps',load:true},'s',['knee','shoulder'],11]);
 await q.fill('[data-i="0"][data-f=reps]','5');await q.fill('[data-i="0"][data-f=load]','60');await q.click('.run[data-k="0"] [data-run=done]');
 await q.click('#save');
 // la série notée est proposée à l'épreuve du développé couché, et le max mesuré y compte
 const r=await q.evaluate(()=>{const t=epreuveDef('couche');return [t.auto,indice(t)?.value];});assert.equal(r[0],'muscu|Développé couché');assert.equal(r[1],70);
 assert.equal(await q.evaluate(()=>{saveMax('muscu','Développé couché',null,80);return meilleure(epreuveDef('couche')).value;}),80);
 assert.deepEqual(errors,[]);console.log('OK musculation');await br.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
