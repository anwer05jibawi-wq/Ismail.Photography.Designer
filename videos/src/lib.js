// Every film is a pure function of time: seek(seconds) paints one exact frame.
const C=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),L=(a,b,p)=>a+(b-a)*p,P=(t,a,b)=>C((t-a)/(b-a));
const E={out:p=>1-(1-p)**3,q:p=>1-(1-p)**5,ex:p=>p>=1?1:1-2**(-10*p),in:p=>p**3,in5:p=>p**5,io:p=>p<.5?4*p**3:1-(-2*p+2)**3/2,io5:p=>p<.5?16*p**5:1-(-2*p+2)**5/2};
const spr=(t,f=2,z=.42)=>{if(t<=0)return 0;const w=f*6.2832,d=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(d*t)+z*w/d*Math.sin(d*t))};
const rnd=n=>{let x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)},rr=(n,a,b)=>L(a,b,rnd(n));
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
function S(e,o){if(typeof e==='string')e=$(e);const{x=0,y=0,z=0,s=1,sx=1,sy=1,r=0,rx=0,ry=0,sk=0,o:op,clip,f,persp}=o;
 e.style.transform=(persp?`perspective(${persp}px) `:'')+`translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotate(${r}deg) skewX(${sk}deg) scale(${s*sx},${s*sy})`;
 if(op!==undefined)e.style.opacity=op;if(clip!==undefined)e.style.clipPath=clip;if(f!==undefined)e.style.filter=f;return e}
const img=(n)=>`background-image:url(../../images/${n}.webp)`;
const IC={
wa:'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.600 15L2 22l5.200-1.400A10 10 0 1 0 12 2Zm0 18.200a8.200 8.200 0 0 1-4.200-1.200l-.3-.2-3 .8.800-3-.2-.3A8.200 8.200 0 1 1 12 20.200Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.200-.3.200-.5.100a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.300-.4.700-1.300v-.4l-.8-1.900c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300 2.900 2.900 0 0 0-.9 2.200 5 5 0 0 0 1.100 2.700 11.500 11.500 0 0 0 4.400 3.900c1.600.7 2.300.8 3.100.6a2.600 2.600 0 0 0 1.700-1.200 2.100 2.100 0 0 0 .2-1.200c-.1-.1-.3-.2-.8-.4Z"/></svg>',
tt:'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M16.500 2h-3.400v13.300a2.800 2.800 0 1 1-2.800-2.800c.3 0 .5 0 .8.100V9.100a6.300 6.300 0 1 0 5.400 6.200V8.600a7.600 7.600 0 0 0 4.500 1.500V6.700a4.500 4.500 0 0 1-4.500-4.700Z"/></svg>',
fb:'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M22 12a10 10 0 1 0-11.600 9.900v-7H7.900V12h2.500V9.800c0-2.500 1.500-3.900 3.800-3.900 1.100 0 2.200.2 2.200.2v2.500h-1.200c-1.200 0-1.600.8-1.600 1.600V12h2.700l-.4 2.900h-2.300v7A10 10 0 0 0 22 12Z"/></svg>',
tg:'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M22.300 2.600 1.900 10.500c-1.100.4-1.100 1.300-.2 1.600l5.100 1.600 2 6.100c.3.700.6.900 1.100.4l2.800-2.700 5.300 3.900c1 .5 1.600.3 1.900-.9l3.400-16.300c.3-1.400-.4-2-1-1.600ZM8.100 13.300 18.800 6.500c.5-.3 1 0 .6.300l-8.900 8.100-.4 3.700Z"/></svg>',
cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round"><path d="M3 7.500h4L8.500 5h7L17 7.500h4v12H3Z"/><circle cx="12" cy="13" r="3.800"/></svg>',
ap:'<svg viewBox="-50 -50 100 100" fill="none" stroke="currentColor" stroke-width="5"><circle r="46"/>'+[0,1,2,3,4,5].map(i=>`<path d="M23 -39.800 L-11.500 20" transform="rotate(${i*60})"/>`).join('')+'</svg>'};
const ic=(n,sz,col='',cls='')=>`<span class="${cls}" style="display:inline-block;flex:none;vertical-align:middle;width:${sz}px;height:${sz}px;${col?'color:'+col:''}">${IC[n]}</span>`;
let FILM; // {bpm,beats,scenes:{id:[from,to,fn]},all,q}
function film(d){FILM=d;d.b=60/d.bpm;window.DUR=d.beats*d.b;window.HITS=d.hits.map(([u,k,g=1])=>[u*d.b,k,g]);
 window.seek=t=>{if(d.q)t=Math.floor(t*d.q+1e-6)/d.q;const u=t/d.b;for(const id in d.scenes){const[a,b,fn]=d.scenes[id],on=u>=a&&u<b,e=$('#'+id);e.style.display=on?'block':'none';if(on)fn(u-a,u,e)}d.all&&d.all(u,t)};seek(0)}
