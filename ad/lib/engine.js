// Render engine: three.js scene -> HDR buffer -> camera/transition blur -> bloom -> grade.
// Everything is a pure function of time, so frames can be rendered in any order.
import * as THREE from 'three';
export { THREE };

/* ---------- maths ---------- */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const prog = (t, a, d) => clamp((t - a) / d);
export const E = {
  out: p => 1 - Math.pow(1 - p, 3), out5: p => 1 - Math.pow(1 - p, 5), in: p => p * p * p,
  io: p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, expo: p => p >= 1 ? 1 : 1 - Math.pow(2, -10 * p),
  back: p => 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2),
};
export const ease = (t, a, d, f = E.out) => f(prog(t, a, d));
export const bump = (t, c, before, after) => t < c ? (t < c - before ? 0 : Math.pow(1 - (c - t) / before, 2)) : (t > c + after ? 0 : Math.pow(1 - (t - c) / after, 2));
export const spring = (t, a, f = 3, d = 6) => t < a ? 0 : 1 - Math.exp(-d * (t - a)) * Math.cos(2 * Math.PI * f * (t - a) * .5);
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* speed ramp: monotone time-warp through [t,value] keys, steep where keys are close */
export const keys = (t, ks, f = E.io) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return lerp(ks[i - 1][1], ks[i][1], (ks[i][2] || f)(prog(t, ks[i - 1][0], ks[i][0] - ks[i - 1][0]))); return ks[ks.length - 1][1]; };

/* ---------- palette: change these to re-colour the whole film ---------- */
export const TH = {
  deep: [5, 9, 40], mid: [18, 38, 150], glow: [62, 104, 255],        // backdrop ramp (dark -> light)
  acc: '#ff5436', accL: '#ff8a6b', accD: '#c42a17', ice: '#eaf1ff', on: '#ffffff',
  grad: ['#ffd9cc', '#ff8f70', '#ff5436', '#e23a20', '#ffa389'],      // accent lettering
};
const ramp = v => { const a = v < .4 ? TH.deep : TH.mid, b = v < .4 ? TH.mid : TH.glow, p = v < .4 ? v / .4 : clamp((v - .4) / .6); return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * p)).join(',')})`; };
export const back = hex => { const n = parseInt(hex.slice(1), 16), full = hex.length === 7; const v = full ? Math.max(n >> 16, n >> 8 & 255, n & 255) / 255 : 0; return ramp(clamp((v - .012) * 2.1)); };
/* ---------- renderer ---------- */
const q = new URLSearchParams(location.search);
export const W = +(q.get('w') || 1080), H = Math.round(W * 16 / 9), K = W / 1080;
export const canvas = document.getElementById('c');
export const gl = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, alpha: false });
gl.setPixelRatio(1); gl.setSize(W, H, false); gl.autoClear = true; gl.setClearColor(0, 1);
gl.toneMapping = THREE.NoToneMapping; gl.outputColorSpace = THREE.LinearSRGBColorSpace;
export const scene = new THREE.Scene(); export const cam = new THREE.PerspectiveCamera(35, 9 / 16, .05, 300);

const mk2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace; return { c, x, t, w, h }; };
export const Bk = mk2d(W, H), Fr = mk2d(W, H), SUB_H = 260, Sb = mk2d(W, Math.round(SUB_H * K));
export const SUB_Y = 1235;

/* studio environment: dark room with warm softboxes and one cool rim */
{
  const s = new THREE.Scene(); s.background = new THREE.Color(.030, .045, .13);
  const box = (x, y, z, w, h, r, g, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(0, 9, 2, 9, 3.5, 11.667, 11.9, 13.067); box(0, 2.5, 13, 16, 7, 0.683, 0.697, 0.765); box(-5, -3, 11, 7, 3, 0.353, 0.36, 0.396); box(5, 5, 9, 3, 2, 4.267, 4.352, 4.779); box(-8, 2, 3, 1.6, 10, 8.4, 8.568, 9.408); box(8, 3, 1, 1.2, 9, 6.467, 6.596, 7.243); box(3, 1, 9, 1, 5, 3.333, 3.4, 3.733); box(-3, -4, -8, 8, 1, 1.367, 1.394, 1.531); box(6, -2, -7, 1, 7, 2.8, 2.856, 3.136); box(-6, 6, -6, 3, 1, 5, 5.1, 5.6);
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(s, .02).texture;
}

/* ---------- post ---------- */
const RT = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.round(w), Math.round(h), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
const rtA = RT(W, H, { depthBuffer: true, samples: 4 }), rtB = RT(W, H);
const lv = [4, 8, 16, 32].map(d => [RT(W / d, H / d), RT(W / d, H / d)]);
const qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); qs.add(qm); qm.frustumCulled = false;
const V = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const mat = (f, u, d = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])), depthTest: false, depthWrite: false, defines: d });
const pass = (m, rt) => { qm.material = m; gl.setRenderTarget(rt); gl.render(qs, qc); };
const XF = `uniform vec2 off; uniform float scl, rot; const float A=16./9.;
 vec2 mir(vec2 p){ p=mod(p,2.); return 1.-abs(1.-p); }
 vec2 xf(vec2 p){ p-=.5; p.y*=A; float c=cos(rot),s=sin(rot); p=mat2(c,-s,s,c)*p; p/=scl; p.y/=A; return p+.5+off; }
 vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
 vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }`;
const PRE = `varying vec2 v; uniform sampler2D a,f; uniform vec2 dir; uniform float rad,expo; ${XF}
 vec3 S(vec2 p){ p=mir(p); vec3 c=aces(texture2D(a,p).rgb*expo); vec4 t=texture2D(f,p); t.rgb/=max(t.a,1e-4); return mix(c,lin(t.rgb),t.a); }
 void main(){
 #ifdef BLUR
  vec3 c=vec3(0.); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  for(int i=0;i<14;i++){ float k=(float(i)+j)/14.-.5; vec2 p=v+dir*k; p=.5+(p-.5)*(1.+rad*k); c+=S(xf(p)); } gl_FragColor=vec4(c/14.,1.);
 #else
  gl_FragColor=vec4(S(xf(v)),1.);
 #endif
 }`;
const pu = { a: rtA.texture, f: Fr.t, dir: new THREE.Vector2(), rad: 0, expo: 1, off: new THREE.Vector2(), scl: 1, rot: 0 };
const mPre = mat(PRE, pu), mPreB = mat(PRE, pu, { BLUR: 1 }); mPreB.uniforms = mPre.uniforms;
const mBr = mat(`varying vec2 v; uniform sampler2D a,f; uniform float expo,tg; uniform vec2 px; ${XF}
 void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=(vec2(mod(float(i),2.),floor(float(i)/2.))-.5)*px; vec2 p=mir(xf(v+o)); vec4 t=texture2D(f,p); vec3 h=min(texture2D(a,p).rgb*expo,vec3(14.))*(1.-t.a); float l=max(h.r,max(h.g,h.b)); c+=h*max(0.,l-.9)/max(l,1e-3); c+=lin(t.rgb)*tg*.5; } gl_FragColor=vec4(c/4.,1.); }`,
  { a: rtA.texture, f: Fr.t, expo: 1, tg: .1, px: new THREE.Vector2(2 / W, 2 / H), off: pu.off, scl: 1, rot: 0 });
const mBl = mat(`varying vec2 v; uniform sampler2D a; uniform vec2 d; void main(){ vec3 c=texture2D(a,v).rgb*.196; c+=(texture2D(a,v+d*1.41).rgb+texture2D(a,v-d*1.41).rgb)*.297; c+=(texture2D(a,v+d*3.29).rgb+texture2D(a,v-d*3.29).rgb)*.0945; c+=(texture2D(a,v+d*5.2).rgb+texture2D(a,v-d*5.2).rgb)*.0105; gl_FragColor=vec4(c,1.); }`, { a: null, d: new THREE.Vector2() });
const mFin = mat(`varying vec2 v; uniform sampler2D s,b0,b1,b2,b3,sub; uniform float bloom,ca,vig,grain,seed,flash,leak,leakT,flareI,iris,irisR,fade,box,glitch,warm,subA; uniform vec2 flare,subR; const float A=16./9.;
 float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
 vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
 void main(){ vec2 p=v; vec2 d=(p-.5);
  if(glitch>0.){ float r=floor(p.y*38.); float n=h1(vec2(r,floor(seed*.5))); if(n>1.-glitch*.55) p.x+=(h1(vec2(r,seed))-.5)*.16*glitch; }
  float k=ca*(.35+dot(d,d)*2.)+glitch*.012; vec3 c=vec3(texture2D(s,p+d*k).r,texture2D(s,p).g,texture2D(s,p-d*k).b);
  vec3 bl=texture2D(b0,p).rgb*.30+texture2D(b1,p).rgb*.28+texture2D(b2,p).rgb*.26+texture2D(b3,p).rgb*.30; c+=bl*bloom;
  vec2 q=vec2(d.x,d.y*A);
  // organic light leak
  if(leak>0.){ float x=v.x+.25*sin(v.y*3.+leakT*2.1)+.12*sin(v.y*7.-leakT*3.); float l=exp(-pow((x-.5-.75*sin(leakT*2.4))*2.1,2.)); float m=exp(-pow((v.y-.5+.6*cos(leakT*1.7))*1.7,2.)); c+=leak*(vec3(1.,.20,.12)*l*1.1+vec3(1.,.55,.45)*l*m*1.4+vec3(.15,.25,1.)*m*.6); }
  // anamorphic flare
  if(flareI>0.){ vec2 f=vec2(flare.x,flare.y*A); vec2 e=q-f; float st=exp(-abs(e.y)*85.)*exp(-abs(e.x)*2.6); float gl=.018/(dot(e,e)*9.+.02); float rn=smoothstep(.02,.0,abs(length(e)-.21))*.10; vec3 fc=vec3(.45,.68,1.)*st*1.5+vec3(.75,.86,1.)*gl*.7+vec3(1.,.4,.3)*rn;
   for(int i=0;i<4;i++){ float g=-.45*float(i+1)+.2; vec2 z=q-f*g; float r=.03+.028*float(i); float o=smoothstep(r,r*.82,length(z)); fc+=o*.055*mix(vec3(1.,.35,.25),vec3(.4,.6,1.),float(i)*.3); } c+=fc*flareI; }
  c*=1.-vig*smoothstep(.25,1.15,length(vec2(d.x*1.35,d.y*1.15))*1.5);
  // grade: warm highlights, faint teal in the shadows, gentle contrast
  float L=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,c*vec3(1.03,1.0,1.0),warm*smoothstep(.05,.8,L)); c+=vec3(-.0003,.0002,.0009)*(1.-smoothstep(0.,.25,L)); 
  c=c*fade*(1.+flash*7.)+flash*.04*vec3(.6,.75,1.);
  // aperture blades
  if(iris<1.){ float a=atan(q.y,q.x)+irisR; float R=iris*1.25; float n=7.; float sg=6.2831853/n; float m=mod(a,sg)-sg*.5; float rr=length(q); float pd=rr*cos(m); float msk=smoothstep(R,R+.0022,pd);
    float sw=mod(a+ (rr-R)*1.7,sg)/sg; vec3 bc=vec3(.012,.022,.11)+vec3(.09,.15,.55)*pow(sw,5.)+vec3(.03,.05,.16)*pow(1.-sw,9.); bc*=1.-.55*smoothstep(.1,1.1,rr); bc+=vec3(1.,.30,.18)*(smoothstep(.985,1.,sw)*.9*exp(-(pd-R)*2.)+.9*smoothstep(.012,.0,abs(pd-R))); c=mix(c,bc,msk); }
  c=mix(c,vec3(0.),step(abs(d.y),.5)*step(.5-box,abs(d.y)));
  c=pow(max(c,0.),vec3(1./2.2)); float g=h1(gl_FragCoord.xy+seed*17.13)-.5; c+=g*grain*(1.-.6*L);
  vec2 sp=(v.y-subR.x)/subR.y>0.&&(v.y-subR.x)/subR.y<1.?vec2(v.x,(v.y-subR.x)/subR.y):vec2(-1.); if(sp.x>=0.&&subA>0.){ vec4 t=texture2D(sub,sp)*subA; c=c*(1.-t.a)+t.rgb; }
  gl_FragColor=vec4(c,1.); }`,
  { s: rtB.texture, b0: lv[0][0].texture, b1: lv[1][0].texture, b2: lv[2][0].texture, b3: lv[3][0].texture, sub: Sb.t, bloom: 1, ca: .004, vig: .7, grain: .035, seed: 0, flash: 0, leak: 0, leakT: 0, flareI: 0, iris: 1, irisR: 0, fade: 1, box: 0, glitch: 0, warm: 1, subA: 1, flare: new THREE.Vector2(), subR: new THREE.Vector2(1 - (SUB_Y + SUB_H) / 1920, SUB_H / 1920) });

export const P = {};
export const resetP = () => Object.assign(P, { ox: 0, oy: 0, scl: 1, rot: 0, dx: 0, dy: 0, rad: 0, expo: 1, tg: .10, bloom: .85, ca: .003, vig: .75, grain: .035, flash: 0, leak: 0, leakT: 0, flareI: 0, fx: 0, fy: 0, iris: 1, irisR: 0, fade: 1, box: 0, glitch: 0, warm: 1, front: true, sub: false });
export function present(t) {
  Bk.t.needsUpdate = true; Fr.t.needsUpdate = true; Sb.t.needsUpdate = P.sub;
  gl.setRenderTarget(rtA); gl.render(scene, cam);
  const u = mPre.uniforms; u.off.value.set(P.ox, P.oy); u.scl.value = P.scl; u.rot.value = P.rot; u.dir.value.set(P.dx, P.dy); u.rad.value = P.rad; u.expo.value = P.expo;
  pass(Math.abs(P.dx) + Math.abs(P.dy) + Math.abs(P.rad) > .002 ? mPreB : mPre, rtB);
  const b = mBr.uniforms; b.off.value.set(P.ox, P.oy); b.scl.value = P.scl; b.rot.value = P.rot; b.expo.value = P.expo; b.tg.value = P.tg; pass(mBr, lv[0][0]);
  lv.forEach(([x, y], i) => { let src = i ? lv[i - 1][0] : x; for (let n = 0; n < 2; n++) { mBl.uniforms.a.value = n ? x.texture : src.texture; mBl.uniforms.d.value.set((1 + n) / x.width, 0); pass(mBl, y); mBl.uniforms.a.value = y.texture; mBl.uniforms.d.value.set(0, (1 + n) / x.height); pass(mBl, x); } });
  const f = mFin.uniforms; for (const k of ['bloom', 'ca', 'vig', 'grain', 'flash', 'leak', 'leakT', 'flareI', 'iris', 'irisR', 'fade', 'box', 'glitch', 'warm']) f[k].value = P[k];
  f.seed.value = Math.round(t * 30) % 997; f.flare.value.set(P.fx, P.fy); f.subA.value = P.sub ? 1 : 0; pass(mFin, null);
}

/* ---------- materials & geometry ---------- */
const std = o => new THREE.MeshStandardMaterial(o);
export const M = {
  gold: std({ color: new THREE.Color(1, 0.24, 0.115), metalness: 1, roughness: .2, envMapIntensity: 1.25 }),
  goldS: std({ color: new THREE.Color(1, 0.24, 0.115), metalness: 1, roughness: .38, envMapIntensity: 1.1 }),
  silver: std({ color: new THREE.Color(.92, .92, .94), metalness: 1, roughness: .26, envMapIntensity: 1.15 }),
  black: std({ color: new THREE.Color(.010, .022, .13), metalness: .2, roughness: .16, envMapIntensity: .9 }),
  blackM: std({ color: new THREE.Color(.014, .03, .17), metalness: .3, roughness: .5 }),
  grey: std({ color: new THREE.Color(.10, .15, .38), metalness: .1, roughness: .55 }),
  glass: std({ color: new THREE.Color(.10, .14, .30), metalness: 0, roughness: .03, transparent: true, opacity: .34, envMapIntensity: 2.6, depthWrite: false }),
};
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
export const group = (...c) => { const g = new THREE.Group(); c.forEach(x => g.add(x)); return g; };
export const rrect = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI); return s; };
export const rbox = (w, h, d, r, bev = .03) => { const g = new THREE.ExtrudeGeometry(rrect(w - 2 * bev, h - 2 * bev, Math.max(.001, r - bev)), { depth: d - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 4, curveSegments: 12 }); g.translate(0, 0, -(d - 2 * bev) / 2); return g; };
export const card = (w, h, r, tex, ar, foc = [.5, .5], mul = 1) => { const g = new THREE.ShapeGeometry(rrect(w, h, r), 10), p = g.attributes.position, u = g.attributes.uv, ca = w / h; let sx = 1, sy = 1; if (ar) { if (ar > ca) sx = ca / ar; else sy = ar / ca; } for (let i = 0; i < p.count; i++) u.setXY(i, lerp((1 - sx) * foc[0], (1 - sx) * foc[0] + sx, p.getX(i) / w + .5), lerp((1 - sy) * foc[1], (1 - sy) * foc[1] + sy, p.getY(i) / h + .5)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(mul, mul, mul), side: 2 })); };
export const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export const loadTex = u => new Promise((ok, no) => new THREE.TextureLoader().load(u, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.ar = t.image.width / t.image.height; ok(t); }, undefined, () => no(new Error('image not found: ' + u))));

let GL; export const loadGlyphs = async () => { GL = await (await fetch('assets/glyphs.json')).json(); };
export function text3d(key, size, depth, m, bev = .018) {
  const d = GL[key], g = new THREE.Group();
  for (const q of d.g) { const sp = new THREE.ShapePath(); for (const [op, a] of q.c) { if (op === 'moveTo') sp.moveTo(...a[0]); else if (op === 'lineTo') sp.lineTo(...a[0]); else if (op === 'curveTo') sp.bezierCurveTo(...a[0], ...a[1], ...a[2]); else if (op === 'qCurveTo') { for (let i = 0; i < a.length - 1; i++) { const e = i === a.length - 2 ? a[i + 1] : [(a[i][0] + a[i + 1][0]) / 2, (a[i][1] + a[i + 1][1]) / 2]; sp.quadraticCurveTo(...a[i], ...e); } } }
    if (!sp.subPaths.length) continue; const sh = toShapes(sp); if (!sh.length) continue;
    const geo = new THREE.ExtrudeGeometry(sh, { depth: depth / size, bevelEnabled: true, bevelSize: bev, bevelThickness: bev * 1.4, bevelSegments: 3, curveSegments: 10 }); const o = new THREE.Mesh(geo, m); o.position.set((q.x - d.w / 2) * size, q.y * size, -depth / 2); o.scale.setScalar(size); g.add(o); }
  g.userData.w = d.w * size; return g;
}
// orientation-aware contour nesting (font outlines: holes run opposite to outers)
function toShapes(sp) { const area = p => THREE.ShapeUtils.area(p); const cs = sp.subPaths.map(s => ({ s, p: s.getPoints(8) })).filter(c => c.p.length > 2); cs.forEach(c => c.a = area(c.p)); const big = cs.reduce((m, c) => Math.abs(c.a) > Math.abs(m.a) ? c : m, cs[0]); const sg = Math.sign(big.a); const outs = cs.filter(c => Math.sign(c.a) === sg).map(c => { const s = new THREE.Shape(); s.curves = c.s.curves; s.currentPoint = c.s.currentPoint; return { s, c }; }); const inside = (pt, poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i].y > pt.y) !== (poly[j].y > pt.y) && pt.x < (poly[j].x - poly[i].x) * (pt.y - poly[i].y) / (poly[j].y - poly[i].y) + poly[i].x) r = !r; return r; }; cs.filter(c => Math.sign(c.a) !== sg).forEach(h => { const o = outs.filter(o => inside(h.p[0], o.c.p)).sort((x, y) => Math.abs(x.c.a) - Math.abs(y.c.a))[0]; if (o) { const pa = new THREE.Path(); pa.curves = h.s.curves; o.s.holes.push(pa); } }); return outs.map(o => o.s); }

/* background canvas drawn behind everything 3D */
{ const m = new THREE.ShaderMaterial({ vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,.9999,1.); }`, fragmentShader: `varying vec2 v; uniform sampler2D a; void main(){ vec4 t=texture2D(a,v); gl_FragColor=vec4(pow(t.rgb,vec3(2.2))*1.15,1.); }`, uniforms: { a: { value: Bk.t } }, depthTest: false, depthWrite: false }); const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.renderOrder = -1000; scene.add(o); }

/* ---------- particles ---------- */
export function particles(n, seed, o = {}) {
  const r = rng(seed), a = new Float32Array(n * 3), b = new Float32Array(n * 4), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { if (o.pos) { const p = o.pos(i, r); a.set(p, i * 3); } else { const z = r() * 2 - 1, th = r() * 6.2832, k = Math.sqrt(1 - z * z); a.set([k * Math.cos(th), k * Math.sin(th), z], i * 3); } b.set([r(), r(), r(), r()], i * 4); if (o.col) c.set(o.col(i, r), i * 3); else c.set(r() < .55 ? [1, .26 + .12 * r(), .14 + .1 * r()] : [.55, .75, 1], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('s', new THREE.BufferAttribute(b, 4)); g.setAttribute('col', new THREE.BufferAttribute(c, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.solid ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { t: { value: 0 }, p: { value: 0 }, amt: { value: 1 }, size: { value: (o.size || .03) }, hh: { value: H }, amp: { value: o.amp || 1 } },
    vertexShader: `attribute vec4 s; attribute vec3 col; varying vec3 vc; varying float va; uniform float t,p,size,hh,amp,amt;
     void main(){ vec3 q=position; float al=1.; float sz=.4+s.w*s.w*1.6; ${o.motion} vec4 mv=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*mv; gl_PointSize=max(1.2*hh/1920.,size*sz*hh*1.585/max(.1,-mv.z)); vc=col; va=al*amt; if(va<.003) gl_Position=vec4(9.,9.,9.,1.); }`,
    fragmentShader: `varying vec3 vc; varying float va; void main(){ vec2 d=gl_PointCoord-.5; float r=length(d)*2.; ${o.solid ? 'float a=1.;' : 'float a=pow(max(0.,1.-r),1.8);'} gl_FragColor=vec4(vc*${o.solid ? '1.05' : '2.6'},a*va); }` });
  const q = new THREE.Points(g, m); q.frustumCulled = false; q.u = m.uniforms; return q;
}
export const MOTION = {
  dust: `q=vec3(q.x*(.4+s.x),q.y*(.4+s.y),q.z*(.4+s.z))*amp; q+=vec3(sin(t*.5+s.x*20.),t*.12*(s.y+.3),cos(t*.4+s.z*20.))*.35; q.y=mod(q.y+amp,2.*amp)-amp; al=(.25+.75*pow(.5+.5*sin(t*(1.+3.*s.y)+s.x*40.),3.));`,
  burst: `float v=(1.2+s.x*s.x*7.)*amp; float k=2.4; q*=v*(1.-exp(-k*t))/k; q.y-=.55*t*t*s.y; al=t<=0.?0.:exp(-t*(.7+1.6*s.z))*(.6+.4*sin(t*30.*s.w+s.x*50.));`,
  form: `float d=clamp((p-s.x*.45)/.55,0.,1.); d=1.-pow(1.-d,3.); vec3 o=vec3(s.y-.5,s.z-.5,s.w-.2)*amp*2.; float an=(1.-d)*3.*(s.y-.5); o.xy=mat2(cos(an),-sin(an),sin(an),cos(an))*o.xy; q=mix(o,q,d); al=smoothstep(0.,.1,p);`,
  dissolve: `float e=clamp(p*1.7-(uv2()),0.,1.); vec3 w=vec3(sin(s.x*40.+q.y*3.),1.+s.y*1.5,(s.z-.3)*3.); q+=w*e*e*amp; q.x+=e*e*(1.+s.w*2.)*amp; sz=mix(1.,.55+s.w,e); al=(1.-smoothstep(.55,1.,e))*step(.002,e);`,
};
MOTION.dissolve = MOTION.dissolve.replace('uv2()', '(q.x*.22+.5)*.45+s.x*.25');
/* volumetric-looking light cone */
export const cone = (r, h, col = [.45, .62, 1]) => { const g = new THREE.CylinderGeometry(.06, r, h, 40, 1, true); g.translate(0, -h / 2, 0); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: 2, uniforms: { i: { value: 1 }, c: { value: new THREE.Color(...col) } }, vertexShader: `varying vec2 v; varying vec3 n,e; void main(){ v=uv; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`, fragmentShader: `varying vec2 v; varying vec3 n,e; uniform float i; uniform vec3 c; void main(){ float f=pow(abs(dot(n,e)),2.2); gl_FragColor=vec4(c*i*f*pow(v.y,1.6)*.5,1.); }` }); const o = new THREE.Mesh(g, m); o.u = m.uniforms; return o; };
/* soft smoke card */
const smokeTex = canvasTex(256, 256, (x) => { const r = rng(5); for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = r() * 70, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d, R = 20 + r() * 40; const g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, `rgba(255,255,255,${.05 + r() * .05})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); } });
export const smoke = (n, seed, spread, size, col = [.3, .24, .16]) => { const r = rng(seed), g = new THREE.Group(); for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: new THREE.Color(...col), transparent: true, opacity: .25, depthWrite: false, rotation: r() * 6 })); s.userData = { x: (r() - .5) * spread[0], y: (r() - .5) * spread[1], z: (r() - .5) * spread[2], k: r(), s: size * (.6 + r()) }; g.add(s); } g.up = (t, o) => g.children.forEach(s => { const u = s.userData; s.position.set(u.x + Math.sin(t * .3 + u.k * 9) * .5 + t * .12 * (u.k - .5), u.y + Math.sin(t * .25 + u.k * 5) * .15, u.z); s.scale.setScalar(u.s); s.material.rotation = u.k * 6 + t * .12 * (u.k - .5); s.material.opacity = o * (.6 + .4 * u.k); }); return g; };
/* expanding shock ring */
export const ring = () => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { p: { value: 0 } }, vertexShader: `varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `varying vec2 v; uniform float p; void main(){ float r=length(v)*2.; float w=.015+.10*p; float a=smoothstep(w,0.,abs(r-p*.95))*pow(1.-p,1.6); a+=.10*smoothstep(p,p*.4,r)*step(r,p)*pow(1.-p,4.); gl_FragColor=vec4(vec3(1.,.42,.32)*3.*a,1.); }` }); const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); o.up = (t, d, s) => { const p = clamp(t / d); o.visible = t > 0 && p < 1; m.uniforms.p.value = E.out(p); o.scale.setScalar(s); }; return o; };

/* ---------- 2D type ---------- */
export const GOLD = (x, y0, y1, sh = 0) => { const g = x.createLinearGradient(0, y0, 0, y1); [0, .32, .55, .75, 1].forEach((s, i) => g.addColorStop(s, TH.grad[i])); return g; };
export const font = (px, w = 900, f = 'Alexandria') => `${w} ${px}px ${f}`;
/* Animated line. o: {t0,d,mode:'rise'|'slam'|'wipe'|'track', out, fill, w, align, stroke} */
export function type(x, s, cx, y, px, t, o = {}) {
  const { t0 = 0, d = .45, mode = 'rise', out = 1e9, od = .22, fill = '#fff', w = 900, stroke, sheen } = o; if (t < t0 || t > out + od) return 0;
  const p = prog(t, t0, d), q = prog(t, out, od); x.save(); x.direction = /[\u0600-\u06ff]/.test(s) ? 'rtl' : 'ltr'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = font(px, w, o.f); let tw = x.measureText(s).width; const MX = o.max || 930; if (tw > MX) { px *= MX / tw; x.font = font(px, w, o.f); tw = x.measureText(s).width; } let al = 1 - E.in(q);
  x.translate(cx, y);
  if (mode === 'rise') { x.beginPath(); x.rect(-tw / 2 - 60, -px * 1.12, tw + 120, px * 1.62); x.clip(); x.translate(0, (1 - E.expo(p)) * px * 1.5 - E.in(q) * px * 1.5); al = 1; }
  if (mode === 'slam') { const k = lerp(2.6, 1, E.expo(p)) + .035 * Math.min(1.2, t - t0); x.translate(0, -px * .35); x.scale(k, k); x.translate(0, px * .35); al *= clamp(p * 5); }
  if (mode === 'wipe') { const ww = tw + 120, k = E.io(p); x.beginPath(); x.rect(ww / 2 - ww * k, -px * 1.4, ww * k * (1 - E.in(q)), px * 2.2); x.clip(); al = 1; }
  if (mode === 'track') { const k = lerp(1.25, 1, E.expo(p)); x.scale(k, 1); al *= clamp(p * 3); }
  x.globalAlpha = al; x.fillStyle = fill === 'gold' ? GOLD(x, -px * .95, px * .35) : fill;
  if (stroke) { x.lineWidth = stroke; x.strokeStyle = o.sc || '#ff5436'; x.lineJoin = 'round'; x.strokeText(s, 0, 0); } else { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = px * .16; x.shadowOffsetY = px * .04; x.fillText(s, 0, 0); x.shadowColor = 'transparent';
    if (sheen !== undefined) { const u = prog(t, sheen, .7); if (u > 0 && u < 1) { const X = lerp(tw * .75, -tw * .75, E.io(u)), g = x.createLinearGradient(X - px * .7, 0, X + px * .7, px * .3); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillText(s, 0, 0); } } }
  x.restore(); return tw;
}
export const project = v => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * 1080, (1 - p.y) / 2 * 1920, p.z]; };
