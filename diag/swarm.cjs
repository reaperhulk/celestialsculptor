const {chromium,devices}=require('@playwright/test');(async()=>{const b=await chromium.launch({channel:'chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});p.on('pageerror',e=>console.log(String(e)));
await p.addInitScript(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){const c=g.call(this,t,...a);if(this.id==='universe'&&c&&!window.GL){window.GL=c}return c}});
await p.goto((process.argv[2]||'http://localhost:4173/'));await p.waitForSelector('#play:not([disabled])');
await p.click('#sandbox');await p.click('#generate');await p.selectOption('#generate-style','swarm');await p.selectOption('#generate-count','8191');await p.fill('#generate-chaos','0');await p.uncheck('#generate-play');await p.click('#generate-form button[type=submit]');
await p.waitForFunction(()=>/8192 bodies/.test(document.querySelector('#playback-note').textContent));
const r=await p.evaluate(async()=>{const m=await import('./renderer.js');const proto=m.Renderer.prototype;const d=proto.draw;let R;proto.draw=function(t){R=this;return d.call(this,t)};await new Promise(r=>setTimeout(r,2500));proto.draw=function(){return false};await new Promise(r=>setTimeout(r,1200));
const gl=R.gl,px=new Uint8Array(4),out={size:[gl.canvas.width,gl.canvas.height],res:R.resolution};
const time=(n=3)=>{const a=[];for(let i=0;i<n;i++){const t=performance.now();d.call(R,performance.now()/1000);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);a.push(Math.round(performance.now()-t))}return a};
R.steady=true;
for(const s of [1,.5,.25]){R.resolution=s;out['full@'+s]=time()}
R.resolution=1;
for(const name of ['drawArrays','drawArraysInstanced','drawElements','drawElementsInstanced']){const f=gl[name];gl[name]=function(...a){(window.calls||=[]).push([name,...a].join());return f.apply(this,a)}}
window.calls=[];time(1);out.calls=window.calls;
// time per call
for(const name of ['drawArrays','drawArraysInstanced']){const f=gl[name];gl[name]=function(...a){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);const t=performance.now();const r=f.apply(this,a);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);(window.cost||=[]).push([name,a.at(-1),a[2],Math.round(performance.now()-t)].join());return r}}
window.cost=[];time(1);out.cost=window.cost;
return out});console.log(JSON.stringify(r,null,1));await b.close()})()
