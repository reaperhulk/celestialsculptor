const {chromium}=require('@playwright/test');(async()=>{const b=await chromium.launch({channel:process.env.LOCAL?undefined:'chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(let run=0;run<4;run++){const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
await p.goto('http://localhost:4173/');await p.waitForSelector('#play:not([disabled])');await p.click('#sandbox');await p.click('#generate');await p.selectOption('#generate-style','swarm');await p.selectOption('#generate-count','8191');await p.fill('#generate-chaos','0');await p.uncheck('#generate-play');await p.click('#generate-form button[type=submit]');
await p.waitForFunction(()=>/8192 bodies/.test(document.querySelector('#playback-note').textContent));await p.click('#play');await p.waitForFunction(()=>Number(document.querySelector('#universe').dataset.tick)>24,null,{timeout:60000});await p.click('#play');
await b.startTracing(p,{categories:['devtools.timeline','v8','blink','cc','toplevel','disabled-by-default-devtools.timeline','disabled-by-default-v8.gc','gpu','viz']});
await p.click('.mobile-tabs [data-panel="observe"]');await p.waitForTimeout(3500);
const t=JSON.parse((await b.stopTracing()).toString()).traceEvents;
const main=t.find(e=>e.name==='thread_name'&&e.args.name==='CrRendererMain'&&t.some(x=>x.pid===e.pid&&x.tid===e.tid&&x.name==='EventDispatch'));
const ev=t.filter(e=>e.ph==='X'&&main&&e.pid===main.pid&&e.tid===main.tid);const long=ev.filter(e=>/RunTask/.test(e.name)&&e.dur>150e3);
console.log('== run',run,'long tasks',long.length);
for(const l of long){console.log('TASK',Math.round(l.dur/1000)+' ms','cpu',Math.round((l.tdur||0)/1000));const kids=ev.filter(e=>e!==l&&e.ts>=l.ts&&e.ts+e.dur<=l.ts+l.dur+1&&e.dur>25e3).sort((a,b)=>a.ts-b.ts||b.dur-a.dur).slice(0,24);for(const k of kids)console.log('   ',k.name,Math.round(k.dur/1000)+' ms','cpu',Math.round((k.tdur||0)/1000),(k.args?.data?.functionName||k.args?.data?.type||k.args?.src_func||'')+'')}
await p.close()}await b.close()})()
