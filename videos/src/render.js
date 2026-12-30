// node render.js <film> [--sheet t0,t1,..|every] [--fps 60]
const {chromium}=require('playwright'),{spawn,execFileSync}=require('child_process'),fs=require('fs'),path=require('path');
const [,,name,...a]=process.argv,opt=k=>{const i=a.indexOf('--'+k);return i<0?null:a[i+1]};
const fps=+(opt('fps')||60),out=opt('out')||'/tmp/render',sheet=opt('sheet');fs.mkdirSync(out,{recursive:true});
(async()=>{
const open=async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']}),p=await b.newPage({viewport:{width:1080,height:1920}});
 p.on('pageerror',e=>console.log('ERR',e.message));p.on('requestfailed',r=>console.log('MISS',r.url()));
 await p.goto('file://'+path.resolve(__dirname,name+'.html'));
 // paint every scene once so all images and fonts are decoded before capture
 await p.evaluate(async()=>{await Promise.all([...document.fonts].map(f=>f.load()));const u=new Set();document.querySelectorAll('*').forEach(e=>{const m=getComputedStyle(e).backgroundImage.matchAll(/url\("([^"]+)"\)/g);for(const x of m)u.add(x[1])});window.__k=await Promise.all([...u].map(async s=>{const i=new Image;i.src=s;await i.decode();return i}));for(let t=0;t<DUR;t+=.7){seek(t);await new Promise(r=>requestAnimationFrame(r))}});
 return{b,p,cdp:await p.context().newCDPSession(p)}};
const snap=async(w,t,q)=>{await w.p.evaluate(t=>{seek(t)},t);return Buffer.from((await w.cdp.send('Page.captureScreenshot',{format:'jpeg',quality:q,optimizeForSpeed:true})).data,'base64')};
const w0=await open();const dur=await w0.p.evaluate(()=>DUR);
fs.writeFileSync(`${out}/${name}.hits.json`,JSON.stringify(await w0.p.evaluate(()=>({dur:DUR,bpm:FILM.bpm,hits:HITS}))));
const rest=n=>Promise.all(Array.from({length:n},open));
if(sheet!==null){const ts=sheet.includes(',')?sheet.split(',').map(Number):Array.from({length:Math.ceil(dur/+sheet)},(_,i)=>i*+sheet);
 const dir=`${out}/${name}_s`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir);const ws=[w0,...await rest(2)];let n=0;
 await Promise.all(ws.map(async w=>{for(let i;(i=n++)<ts.length;)fs.writeFileSync(`${dir}/${String(i).padStart(4,'0')}.jpg`,await snap(w,ts[i],85))}));
 const cols=Math.min(8,ts.length);execFileSync('ffmpeg',['-y','-v','error','-i',`${dir}/%04d.jpg`,'-vf',`scale=${opt('w')||240}:-1,tile=${cols}x${Math.ceil(ts.length/cols)}:padding=6`,'-frames:v','1',`${out}/${name}.sheet.jpg`]);
 for(const w of ws)await w.b.close();return}
const N=Math.round(dur*fps),dir=`${out}/${name}_f`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
const ws=[w0,...await rest(3)];let n=0;const T=Date.now();
await Promise.all(ws.map(async w=>{for(let i;(i=n++)<N;){fs.writeFileSync(`${dir}/${String(i).padStart(5,'0')}.jpg`,await snap(w,i/fps,96));if(i%300==0)console.log(i,N,(Date.now()-T)/1e3|0)}}));
for(const w of ws)await w.b.close();console.log('done',name,N)})();
