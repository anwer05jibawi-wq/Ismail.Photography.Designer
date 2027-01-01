// GymMaster Pro ERP promo. Pure function of time: window.seek(t) paints frame t.
// Idea: every feature is a weight plate loaded on the bar; then the bar is lifted.
import * as M from './lib/motion.js';
const { W, H, FORMAT, E, prog, lerp, clamp, springU, SPRING, wobble, ring, font, fill, rrect, shake, mix } = M;
const SQ = FORMAT.square;
const C = { ink: '#062019', deep: '#064e3b', em: '#10b981', lime: '#a3e635', paper: '#f8fafc', navy: '#0f172a', steel: '#e2e8f0' };
const F = 'Cairo';
const pick = (p, s) => (SQ ? s : p);
const L0 = 72, R0 = pick(940, 1008), CX = W / 2;

const HITS = [
  [0, 'word 1', 'thud'], [0.5, 'word 2', 'thud'], [1.25, 'word 3', 'thud'], [2, 'word 4', 'impact'],
  [2.5, 'marker', 'whoosh', { len: 0.25 }],
  [4, 'question 1', 'tok', { pitch: 'F4' }], [4.75, 'question 2', 'tok', { pitch: 'G#4' }], [5.5, 'question 3', 'tok', { pitch: 'C5' }],
  [7.1, 'strike', 'whoosh', { len: 0.3 }], [8, 'plate slam / reveal', 'impact'],
  [10.5, 'name', 'thud'], [12, 'dashboard', 'whoosh', { len: 0.4 }], [13, 'chart grows', 'tok', { pitch: 'F4' }], [13.5, 'chart', 'tok', { pitch: 'G#4' }], [14, 'chart', 'tok', { pitch: 'C5' }],
  [16, 'plate 1', 'thud'], [16.5, 'bell', 'bell', { pitch: 'F5' }], [18, 'bubble', 'pop', { pitch: 'C5' }],
  [20, 'plate 2', 'thud'], [20.5, 'bars', 'riser', { len: 0.4 }], [22, 'trend', 'bell', { pitch: 'G#5' }],
  [24, 'plate 3', 'thud'], [24.5, 'slot', 'tick'], [25, 'slot', 'tick'], [25.5, 'slot', 'tick'], [26, 'slot', 'tick'],
  [28, 'plate 4', 'thud'], [29.5, 'scan', 'blip', { pitch: 'C6' }], [30.5, 'scan', 'blip', { pitch: 'C6' }],
  [32, 'lift', 'impact'], [33, 'row 1', 'thud'], [34, 'row 2', 'thud'], [35, 'row 3', 'thud'], [36, 'row 4', 'thud'],
  [39, 'old price', 'tok', { pitch: 'F4' }], [40.2, 'strike', 'whoosh', { len: 0.25 }],
  [41, 'new price', 'impact'], [41.5, 'coins', 'coins'], [43, 'save chip', 'pop', { pitch: 'C5' }], [44, 'included', 'pop', { pitch: 'F5' }], [45, '3 days', 'pop', { pitch: 'G#5' }],
  [48, 'end card', 'impact'], [49, 'qr', 'pop', { pitch: 'F5' }], [50, 'button', 'pop', { pitch: 'C5' }], [51.5, 'tap', 'click'], [52, 'resolve', 'bell', { pitch: 'F5' }],
];

// ---- Arabic type: whole words only (per-glyph animation breaks the joins)
function T(ctx, s, x, y, size, color, { w = 900, a = 'right' } = {}) {
  ctx.direction = 'rtl'; ctx.letterSpacing = '0px'; ctx.textAlign = a; ctx.font = font(size, w, F); ctx.fillStyle = color; ctx.fillText(s, x, y);
}
const tw = (ctx, s, size, w = 900) => { ctx.direction = 'rtl'; ctx.letterSpacing = '0px'; ctx.font = font(size, w, F); return ctx.measureText(s).width; };
const fit = (ctx, s, max, size, w = 900) => Math.min(size, Math.floor(100 * max / tw(ctx, s, 100, w)));
// a line that rises out of its own baseline mask
function rise(ctx, s, x, y, size, color, p, o) {
  if (p <= 0) return;
  ctx.save(); ctx.beginPath(); ctx.rect(0, y - size * 1.12, W, size * 1.62); ctx.clip();
  T(ctx, s, x, y + (1 - p) * size * 1.6, size, color, o); ctx.restore();
}
const box = (ctx, x, y, w, h, r, c) => { rrect(ctx, x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); };

// ---- 1. the notebook (0..8)
function notebook(ctx, u) {
  fill(ctx, C.paper);
  const pg = E.inOutCubic(prog(u, 3.55, 4.1)) * H;
  const gap = 84;
  ctx.fillStyle = mix(C.paper, C.em, 0.28);
  for (let y = -((pg * 1) % gap); y < H; y += gap) ctx.fillRect(0, y, W, 3);
  ctx.fillRect(W - 56, 0, 5, H);
  for (let y = 60 - (pg % 240); y < H + 60; y += 240) { ctx.beginPath(); ctx.arc(28, y, 15, 0, 7); ctx.fillStyle = C.ink; ctx.fill(); }
  ctx.save(); ctx.translate(0, -pg);
  shake(ctx, u, 2, 16);
  const rows = pick([['مازلت'], ['تسيّر'], ['قاعتك'], ['بالكرّاس؟']], [['مازلت', 'تسيّر'], ['قاعتك'], ['بالكرّاس؟']]);
  const size = Math.min(...rows.map((q) => fit(ctx, q.join('  '), R0 - L0 - 20, pick(232, 205)))), y0 = pick(500, 300), lh = pick(258, 262);
  const at = [-0.4, 0.5, 1.25, 2]; let n = 0;
  if (!SQ) for (let g = 0; g < 10; g++) { const gx = R0 - 30 - (g % 5) * 172, gy = 1440 + Math.floor(g / 5) * 168; ctx.strokeStyle = C.em; ctx.lineWidth = 13; ctx.lineCap = 'round'; for (let j = 0; j < 5; j++) { const pp = clamp(u * 9 + 22 - g * 5 - j); if (pp <= 0) continue; const a = j < 4 ? [gx - j * 28, gy, gx - j * 28 - 5, gy + 104] : [gx + 18, gy + 84, gx - 106, gy + 20]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(lerp(a[0], a[2], pp), lerp(a[1], a[3], pp)); ctx.stroke(); } }
  rows.forEach((r, i) => {
    let x = R0;
    r.forEach((w) => {
      const k = springU(u, at[n] - 0.1, SPRING.snappy), last = n === 3, y = y0 + i * lh; n++;
      const wd = tw(ctx, w, size);
      if (k > 0) {
        if (last) { const m = E.outQuint(prog(u, 2.3, 2.9)); box(ctx, x + 14 - (wd + 28) * m, y - size * 0.62, (wd + 28) * m, size * 0.86, 14, C.lime); }
        ctx.save(); ctx.translate(x - wd / 2, y - size * 0.3); const s = lerp(1.9, 1, k); ctx.scale(s, s); ctx.rotate((1 - k) * (n % 2 ? 0.12 : -0.12));
        ctx.globalAlpha = clamp(k * 3); T(ctx, w, 0, size * 0.3, size, C.ink, { a: 'center' }); ctx.restore();
      }
      x -= wd + size * 0.25;
    });
  });
  ctx.restore();
  // page two: the questions every owner asks
  ctx.save(); ctx.translate(0, H - pg);
  ['شكون خلّص؟', 'شكون كمّل اشتراكه؟', 'وين راحت السلعة؟'].forEach((q, i) => {
    const s = fit(ctx, q, R0 - L0, pick(158, 150)), y = pick(590, 330) + i * pick(290, 250);
    const p = E.outQuint(prog(u, 3.95 + i * 0.75, 4.35 + i * 0.75));
    rise(ctx, q, R0, y, s, C.ink, p);
    const st = E.outCubic(prog(u, 6.95 + i * 0.13, 7.2 + i * 0.13));
    if (st > 0) { const wd = tw(ctx, q, s); ctx.save(); ctx.translate(R0 + 16, y - s * 0.26); ctx.rotate(0.03 * (i % 2 ? 1 : -1)); box(ctx, -(wd + 32) * st, -11, (wd + 32) * st, 22, 11, C.em); ctx.restore(); }
  });
  ctx.restore();
  // a plate falls on the notebook; its face becomes the next shot
  const d = E.inCubic(prog(u, 7.35, 8));
  if (d > 0) box(ctx, -60, -H - 220 + d * (H + 120), W + 120, H + 260, 130, C.ink);
}

// ---- 2. product reveal (8..16), using the vendor's own product art
const TILE = [210 * 3, 184 * 3, 184 * 3, 184 * 3], DASH = [555 * 3, 110 * 3, 550 * 3, 455 * 3];
function art(ctx, img, r, x, y, w, rad) { const h = w * r[3] / r[2]; ctx.save(); rrect(ctx, x, y, w, h, rad * w / (r[2] / 3)); ctx.clip(); ctx.fillStyle = C.navy; ctx.fillRect(x, y, w, h); ctx.drawImage(img, ...r, x, y, w, h); ctx.restore(); }
let PANEL = C.navy;
function reveal(ctx, u, IMG) {
  fill(ctx, C.ink);
  const g = springU(u, 8, { stiffness: 40, damping: 14 });
  ctx.fillStyle = C.deep; ctx.beginPath(); ctx.arc(CX, H * 0.45, g * H * 0.85, 0, 7); ctx.fill();
  shake(ctx, u, 8, 34);
  const m = springU(u, 9.75, SPRING.gentle);
  const big = pick(760, 680), sm = pick(250, 190);
  const w = lerp(big, sm, m) * (1 + 0.16 * wobble(u - 8, 1.6, 2.2));
  const cx = lerp(CX, pick(R0 - sm / 2, R0 - sm / 2), m), cy = lerp(H * pick(0.45, 0.5), pick(390, 175), m);
  art(ctx, IMG.product, TILE, cx - w / 2, cy - w / 2, w, 38);
  const nx = pick(R0, R0 - sm - 40), ns = pick(150, 108);
  if (SQ) { rise(ctx, 'GymMaster Pro ERP', nx, 180, fit(ctx, 'GymMaster Pro ERP', nx - L0, 96), C.paper, E.outQuint(prog(u, 10.35, 10.9))); rise(ctx, 'لتسيير القاعات الرياضية والنوادي', nx, 250, fit(ctx, 'لتسيير القاعات الرياضية والنوادي', nx - L0, 60, 700), C.lime, E.outQuint(prog(u, 10.9, 11.5)), { w: 700 }); }
  else {
    rise(ctx, 'GymMaster', nx, 690, ns, C.paper, E.outQuint(prog(u, 10.35, 10.9)));
    rise(ctx, 'Pro ERP', nx, 830, ns, C.lime, E.outQuint(prog(u, 10.5, 11.05)));
    rise(ctx, 'برنامج تسيير القاعات', R0, 950, 80, C.paper, E.outQuint(prog(u, 10.9, 11.5)), { w: 700 });
    rise(ctx, 'الرياضية والنوادي', R0, 1050, 80, C.paper, E.outQuint(prog(u, 11.1, 11.7)), { w: 700 });
  }
  const k = springU(u, 11.7, SPRING.gentle);
  if (k > 0) {
    const dw = pick(980, 860) * lerp(1, 1.05, prog(u, 12, 16)), y = lerp(H + 80, pick(1120, 330), k);
    ctx.save(); ctx.translate(CX, y); ctx.rotate((1 - k) * 0.16 - 0.02);
    box(ctx, -dw / 2 + 14, 22, dw, dw * 455 / 550, 44, C.ink); art(ctx, IMG.product, DASH, -dw / 2, 0, dw, 28);
    // the chart in the vendor's own art grows in
    const z = dw / 550; ctx.translate(-dw / 2, 0); ctx.scale(z, z); ctx.fillStyle = '#16322f'; ctx.fillStyle = PANEL; ctx.fillRect(56, 238, 440, 156);
    [[34, 38, 48], [92, 38, 80], [150, 38, 108], [208, 38, 134], [266, 38, 100], [324, 38, 122], [382, 38, 146], [440, 24, 88]].forEach(([x, w, h], i) => { const q = clamp(springU(u, 13 + i * 0.16, SPRING.bouncy), 0, 1.15); if (q > 0.01) ctx.drawImage(IMG.product, (583 + x) * 3, (500 - h) * 3, w * 3, h * 3, 28 + x, 390 - h * q, w, h * q); });
    ctx.restore();
  }
}

// ---- 3. four features (16..32). Icons are symbols, not screens.
const BY = pick(1370, 915);                       // bar height
const IX = pick(CX - 20, 290), IY = pick(480, 235), IS = pick(1, 0.68);
const ST = { c: 'round', w: 26 };
function bell(ctx, u, c, hi) {
  const a = 0.42 * ring(u - 16.4, 1.1, 0.7);
  ctx.save(); ctx.translate(0, -190); ctx.rotate(a);
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, 26, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-150, 290); ctx.bezierCurveTo(-100, 230, -125, 150, -115, 110); ctx.bezierCurveTo(-100, -5, 100, -5, 115, 110); ctx.bezierCurveTo(125, 150, 100, 230, 150, 290); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 30; ctx.strokeStyle = c; ctx.stroke(); ctx.fill();
  ctx.translate(0, 312); ctx.rotate(-a * 1.6); ctx.beginPath(); ctx.arc(0, 30, 44, 0, 7); ctx.fill(); ctx.restore();
  const k = springU(u, 17.9, SPRING.bouncy);
  if (k > 0) { ctx.save(); ctx.translate(110, -110); ctx.scale(k, k); box(ctx, 0, -130, 250, 150, 44, c === C.ink ? C.paper : C.ink); ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(-14, 52); ctx.lineTo(95, 10); ctx.fill(); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(70 + i * 55, -55 - 14 * Math.max(0, Math.sin((u - 18) * 5 - i * 0.9)), 17, 0, 7); ctx.fillStyle = C.em; ctx.fill(); } ctx.restore(); }
}
function bars(ctx, u) {
  const h = [48, 80, 108, 134, 122, 146];          // the vendor art's own bar motif
  h.forEach((v, i) => { const k = springU(u, 20.1 + i * 0.13, SPRING.bouncy); const bh = Math.max(0, v * 2.3 * k); box(ctx, -270 + i * 92, 180 - bh, 66, bh, 16, i % 2 ? C.lime : C.em); });
  const p = E.inOutCubic(prog(u, 21.3, 22));
  if (p > 0) {
    const pts = [[-260, 20], [-120, -60], [20, -130], [110, -100], [270, -235]];
    ctx.save(); ctx.strokeStyle = C.paper; ctx.lineWidth = 20; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.setLineDash([700 * p, 2000]); ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q))); ctx.stroke(); ctx.restore();
    const k = springU(u, 21.95, SPRING.bouncy); ctx.beginPath(); ctx.arc(270, -235, Math.max(0, 34 * k), 0, 7); ctx.fillStyle = C.lime; ctx.fill();
  }
}
function timer(ctx, u) {
  ctx.save(); ctx.translate(0, 10);
  box(ctx, -38, -262, 76, 60, 14, C.ink); ctx.save(); ctx.rotate(0.7); box(ctx, -24, -248, 48, 50, 12, C.ink); ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, 205, 0, 7); ctx.fillStyle = C.ink; ctx.fill();
  for (let i = 0; i < 4; i++) {
    const k = springU(u, 24.4 + i * 0.5, SPRING.bouncy), a = -Math.PI / 2 + i * Math.PI / 2;
    ctx.beginPath(); ctx.arc(0, 0, 135, a + 0.09, a + Math.PI / 2 - 0.09); ctx.lineWidth = 62; ctx.strokeStyle = mix(C.ink, C.deep, 0.9); ctx.stroke();
    if (k > 0) { ctx.beginPath(); ctx.arc(0, 0, 135, a + 0.09, a + 0.09 + (Math.PI / 2 - 0.18) * clamp(k)); ctx.lineWidth = 62 * k; ctx.strokeStyle = i % 2 ? C.lime : C.em; ctx.stroke(); }
  }
  const s = Math.floor((u - 24.4) * 2), f = clamp(u < 24.4 ? 0 : s + springU(u, 24.4 + s / 2, SPRING.snappy), 0, 7.4);
  ctx.rotate(f * Math.PI / 4); box(ctx, -11, -125, 22, 145, 11, C.paper); ctx.beginPath(); ctx.arc(0, 0, 28, 0, 7); ctx.fillStyle = C.paper; ctx.fill(); ctx.restore();
}
function shop(ctx, u, c) {
  const k1 = springU(u, 27.9, SPRING.bouncy), k2 = springU(u, 28.4, SPRING.bouncy);
  // supplement tub
  ctx.save(); ctx.translate(-165, 190); ctx.scale(k1, k1); box(ctx, -115, -330, 230, 330, 34, c); box(ctx, -128, -395, 256, 82, 22, C.em); box(ctx, -115, -235, 230, 130, 0, C.lime);
  box(ctx, -58, -178, 116, 16, 8, C.ink); [-66, 48].forEach((x) => box(ctx, x, -206, 18, 72, 7, C.ink)); [-90, 74].forEach((x) => box(ctx, x, -192, 16, 44, 6, C.ink)); ctx.restore();
  // jersey
  ctx.save(); ctx.translate(160, 190); ctx.scale(k2, k2); ctx.fillStyle = C.em; ctx.strokeStyle = C.em; ctx.lineWidth = 20; ctx.lineJoin = 'round'; ctx.beginPath();
  [[-100, 0], [-100, -210], [-165, -165], [-205, -260], [-85, -345], [-50, -345]].forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q))); ctx.quadraticCurveTo(0, -275, 50, -345);
  [[85, -345], [205, -260], [165, -165], [100, -210], [100, 0]].forEach((q) => ctx.lineTo(...q)); ctx.closePath(); ctx.fill(); ctx.stroke(); box(ctx, -100, -170, 200, 34, 0, C.ink); ctx.restore();
  // scanner line passes over each item
  [[29.1, -165], [30.1, 160]].forEach(([a, x]) => { const p = prog(u, a, a + 0.8); if (p > 0 && p < 1) { const y = lerp(-220, 200, E.inOutSine(p)); box(ctx, x - 175, y - 7, 350, 14, 7, c); } });
}
const FE = [
  { bg: C.lime, fg: C.ink, sub: C.ink, l: ['تنبيه انتهاء', 'الاشتراك'], s: 'تلقائيًا عبر الرسائل', i: (c, u) => bell(c, u, C.ink) },
  { bg: C.deep, fg: C.paper, sub: C.lime, l: ['تتبّع القياسات', 'وتطوّر الوزن'], s: 'لكل مشترك في قاعتك', i: bars },
  { bg: C.paper, fg: C.ink, sub: '#047857', l: ['المدرّبون', 'والحصص'], s: 'إدارة وتوزيع في مكان واحد', i: timer },
  { bg: C.ink, fg: C.paper, sub: C.lime, l: ['نقطة بيع', 'POS متكاملة'], s: 'للمكمّلات والملابس الرياضية', i: (c, u) => shop(c, u, C.paper) },
];
function feature(ctx, u, i) {
  const f = FE[i], b = 16 + i * 4;
  ctx.fillStyle = f.bg; ctx.fillRect(0, 0, W + 2, H);
  ctx.save(); const z = (1 + 0.04 * prog(u, b, b + 4)) * IS; ctx.translate(IX, IY); ctx.scale(z, z); f.i(ctx, u); ctx.restore();
  const size = Math.min(...f.l.map((s) => fit(ctx, s, R0 - L0, pick(150, 112)))), y = pick(850, 515), lh = 1.16;
  f.l.forEach((s, j) => rise(ctx, s, R0, y + j * size * lh, size, f.fg, E.outQuint(prog(u, b - 0.15 + j * 0.2, b + 0.5 + j * 0.2))));
  rise(ctx, f.s, pick(R0, R0), y + size * 1.16 + pick(112, 88), pick(64, 54), f.sub, E.outQuint(prog(u, b + 0.8, b + 1.3)), { w: 700 });
}
const whip = (u, b) => E.inOutCubic(prog(u, b - 0.45, b + 0.1));
function features(ctx, u) {
  let i = clamp(Math.floor((u - 15.5) / 4), 0, 3); const nb = 16 + i * 4, p = whip(u, nb);
  if (i > 0 && p < 1) { ctx.save(); ctx.translate(p * W, 0); feature(ctx, u, i - 1); ctx.restore(); }
  ctx.save(); ctx.translate(i === 0 ? 0 : (p - 1) * W, 0); feature(ctx, u, i); ctx.restore();
}
const barY = (u) => {
  let y = BY + (1 - springU(u, 15.6, SPRING.snappy)) * 700;
  y += 70 * E.inOutSine(prog(u, 31, 31.65));
  return lerp(y, -420, E.inCubic(prog(u, 31.65, 32.35)));
};
function barbell(ctx, u) {
  const y = barY(u); let bend = 0;
  for (let i = 0; i < 4; i++) bend += 16 * (i + 1) * 0.6 * ring(u - 16 - i * 4, 2, 2.2);
  bend += (u > 31 ? 46 * prog(u, 31, 31.65) : 0);
  const i = clamp(Math.floor((u - 15.8) / 4), 0, 3), light = i === 0 || i === 2;
  const sh = (x) => bend * ((x - CX) / 480) ** 2;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 30; ctx.strokeStyle = light ? '#475569' : C.steel;
  ctx.beginPath(); ctx.moveTo(-20, y + sh(-20)); ctx.quadraticCurveTo(CX, y - sh(-20), W + 20, y + sh(W + 20)); ctx.stroke();
  [-1, 1].forEach((d) => box(ctx, CX + d * 118 - 13, y - 42, 26, 84, 9, light ? '#475569' : C.steel));
  for (let j = 0; j < 4; j++) {
    const a = 16 + j * 4, p = E.inCubic(prog(u, a - 0.7, a)); if (p <= 0) continue;
    const kick = 14 * ring(u - a, 2.4, 4);
    const h = pick([330, 290, 250, 210], [220, 196, 172, 148])[j], off = lerp(760, 178 + j * 84, p) + kick;
    [-1, 1].forEach((d) => { const x = CX + d * off, yy = y + sh(x); box(ctx, x - 36, yy - h / 2, 72, h, 22, light ? C.ink : C.paper); box(ctx, x - 25, yy - h / 2 + 11, 50, h - 22, 14, j % 2 ? C.lime : C.em); });
  }
  ctx.restore();
}

// ---- 4. the guarantees, racked like a weight stack (32..38.5)
const ROWS = [['عدد مستخدمين غير محدود', C.lime, C.ink], ['نسخ احتياطي يومي تلقائي', C.paper, C.ink], ['متوافق مع SCF و G50', C.em, C.ink], ['دعم بالعربية والفرنسية 24/24', C.deep, C.paper]];
function stack(ctx, u) {
  fill(ctx, C.navy);
  const top = pick(330, 96), ts = pick(150, 118);
  rise(ctx, 'وفوق هذا', R0, top + ts * 0.8, ts, C.paper, E.outQuint(prog(u, 32, 32.6)));
  const rh = pick(210, 168), gap = 18, y0 = pick(570, 270);
  const size = Math.min(...ROWS.map((r) => fit(ctx, r[0], R0 - L0 - 90, pick(84, 80), 800)));
  ROWS.forEach(([s, bg, fg], i) => {
    const k = springU(u, 32.72 + i, SPRING.snappy); if (k <= 0) return;
    let q = 0; for (let j = i + 1; j < 4; j++) q += 9 * ring(u - 33 - j, 2.2, 4);
    const out = E.inBack(prog(u, 38.2 + i * 0.07, 38.75 + i * 0.07), 1.2);
    const d = i % 2 ? 1 : -1, x = (1 - k) * d * W * 1.1 + out * -d * W * 1.1, y = y0 + i * (rh + gap) + q;
    ctx.save(); ctx.translate(x, 0); box(ctx, L0, y, R0 - L0, rh, 40, bg); T(ctx, s, R0 - 45, y + rh / 2 + size * 0.3, size, fg, { w: 800 }); ctx.restore();
  });
}

// ---- 5. price (38.7..48)
function price(ctx, u) {
  const flip = springU(u, 41, { stiffness: 90, damping: 20 });
  fill(ctx, C.navy);
  if (u >= 41) { ctx.fillStyle = C.lime; ctx.beginPath(); ctx.arc(CX, H * 0.42, (pick(0.38, 0.72) + flip) * H, 0, 7); ctx.fill(); }
  shake(ctx, u, 41, 30);
  const cy = pick(760, 400);
  if (u < 41) {
    const k = springU(u, 38.75, SPRING.bouncy), s = pick(290, 300);
    rise(ctx, 'السعر', CX, cy - pick(330, 260), 100, C.em, E.outQuint(prog(u, 38.8, 39.3)), { a: 'center', w: 800 });
    const dr = E.inCubic(prog(u, 40.6, 41));
    ctx.save(); ctx.translate(CX, cy + dr * H); ctx.rotate(dr * 0.3); ctx.scale(k, k); T(ctx, '64,000', 0, s * 0.3, s, C.steel, { a: 'center' });
    const st = E.outQuint(prog(u, 40, 40.4)); ctx.rotate(-0.09); box(ctx, -470, -16, 940 * st, 32, 16, C.em); ctx.restore();
  } else {
    const s = pick(305, 305), k = 1 + 0.09 * wobble(u - 41, 1.5, 2.6);
    T(ctx, 'بدل 64,000', CX, cy - pick(250, 205), pick(84, 76), C.ink, { a: 'center', w: 700 });
    const w = tw(ctx, '64,000', pick(84, 76), 700), wb = tw(ctx, 'بدل 64,000', pick(84, 76), 700); box(ctx, CX - wb / 2 - 8, cy - pick(276, 229), w + 16, 9, 4, C.ink);
    ctx.save(); ctx.translate(CX, cy); ctx.scale(k, k); T(ctx, '54,000', 0, s * 0.3, s, C.ink, { a: 'center' }); ctx.restore();
    rise(ctx, 'دينار جزائري', CX, cy + pick(235, 205), pick(108, 92), C.ink, E.outQuint(prog(u, 41.4, 42)), { a: 'center', w: 800 });
    const chips = [['وفّر 10,000 د.ج', C.ink, C.lime], ['التثبيت والتهيئة وضمان سنة', C.paper, C.ink], ['جاهز خلال 3 أيام', C.paper, C.ink]];
    chips.forEach(([t, bg, fg], i) => {
      const kk = springU(u, 42.9 + i, SPRING.bouncy); if (kk <= 0) return;
      const sz = pick(64, 54), ww = tw(ctx, t, sz, 800) + 90, hh = pick(122, 96), y = cy + pick(385, 325) + i * (hh + 18);
      ctx.save(); ctx.translate(CX, y); ctx.scale(kk, kk); box(ctx, -ww / 2, -hh / 2, ww, hh, hh / 2, bg); T(ctx, t, 0, sz * 0.32, sz, fg, { a: 'center', w: 800 }); ctx.restore();
    });
  }
}

// ---- 6. end card (48..56)
function end(ctx, u, IMG) {
  fill(ctx, C.ink);
  shake(ctx, u, 48, 22);
  const k = 1 + 0.2 * wobble(u - 48, 1.6, 2.6), ts = pick(210, 170);
  const tx = R0 - ts / 2, ty = pick(385, 165);
  art(ctx, IMG.product, TILE, tx - ts * k / 2, ty - ts * k / 2, ts * k, 38);
  const nr = R0 - ts - 36;
  T(ctx, 'GymMaster', nr, ty + 2, fit(ctx, 'GymMaster', nr - L0, pick(118, 124)), C.paper); T(ctx, 'Pro ERP', nr, ty + pick(96, 88), pick(88, 84), C.lime);
  const h1 = 'سيّر قاعتك', h2 = 'باحتراف';
  const hs = pick(165, 108);
  if (SQ) rise(ctx, h1 + ' ' + h2, R0, 400, fit(ctx, h1 + ' ' + h2, R0 - L0, 140), C.paper, E.outQuint(prog(u, 47.95, 48.6)));
  else { rise(ctx, h1, R0, 690, hs, C.paper, E.outQuint(prog(u, 47.95, 48.6))); rise(ctx, h2, R0, 690 + hs * 1.02, hs, C.paper, E.outQuint(prog(u, 48.2, 48.85))); }
  const q = pick(380, 400), qk = springU(u, 48.9, SPRING.snappy), qx = L0, qy = pick(960, 480);
  const bx = qx + q + 36, bw = R0 - bx;
  if (qk > 0) { ctx.save(); ctx.translate(qx + q / 2, qy + q / 2); ctx.scale(qk, qk); box(ctx, -q / 2 - 8, -q / 2 - 8, q + 16, q + 16, 34, '#ffffff'); ctx.imageSmoothingEnabled = false; ctx.drawImage(IMG.qr, -q / 2, -q / 2, q, q); ctx.restore(); }
  const bk = springU(u, 49.9, SPRING.bouncy), tap = M.bump(u, 51.5, 0.25), bh = pick(170, 170);
  if (bk > 0) { ctx.save(); ctx.translate(bx + bw / 2, qy + bh / 2); const s = bk * (1 - 0.07 * tap + 0.02 * Math.max(0, Math.sin((u - 52) * Math.PI)) * (u > 52 ? 1 : 0)); ctx.scale(s, s); box(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2, C.lime); T(ctx, 'اطلب الآن', 0, 30, fit(ctx, 'اطلب الآن', bw - 80, 96), C.ink, { a: 'center' }); ctx.restore(); }
  rise(ctx, 'امسح الرمز', R0, qy + bh + 105, pick(66, 74), C.paper, E.outQuint(prog(u, 50.4, 51)), { w: 700 });
  rise(ctx, 'أو افتح الرابط', R0, qy + bh + pick(185, 195), pick(66, 74), C.paper, E.outQuint(prog(u, 50.6, 51.2)), { w: 700 });
  // vendor + link
  const lp = E.outQuint(prog(u, 51, 51.6)), url = 'strive-tech-pro.com/p/10?ref=AFF-81', uy = pick(1445, 985);
  if (lp > 0) { ctx.save(); ctx.translate((1 - lp) * -W, 0); const lg = 84; box(ctx, L0, uy - 60, lg, lg, 20, '#ffffff'); ctx.drawImage(IMG.logo, 200, 165, 480, 510, L0 + 10, uy - 52, 64, 68); ctx.direction = 'ltr'; ctx.textAlign = 'left'; const x = L0 + lg + 24; let s = 46; ctx.font = font(s, 700, F); s = Math.min(50, s * (R0 - x) / ctx.measureText(url).width); ctx.font = font(s, 700, F); ctx.fillStyle = C.lime; ctx.fillText(url, x, uy); ctx.restore(); }
}

M.film({
  fonts: [font(100, 900, F), font(40, 700, F)],
  images: { product: 'assets/product.png', logo: 'assets/logo.png', qr: 'assets/qr.png' },
  hits: HITS, samples: 10,
  async init(_, IMG) { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const c = cv.getContext('2d'); c.drawImage(IMG.product, 590 * 3, 340 * 3, 3, 3, 0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; PANEL = `rgb(${d[0]},${d[1]},${d[2]})`; for (const w of [700, 800, 900]) await document.fonts.load(font(60, w, F), 'قاعتك بالكرّاس؟'); },
  draw(ctx, u, t, IMG) {
    if (u < 8) notebook(ctx, u);
    else if (u < 15.55) reveal(ctx, u, IMG);
    else if (u < 32.5) {
      // the first feature whips in over the reveal; later the rising bar wipes to the next scene
      features(ctx, u);
      const p = whip(u, 16); if (p < 1) { ctx.save(); ctx.beginPath(); ctx.rect(p * W, 0, W, H); ctx.clip(); ctx.translate(p * W, 0); reveal(ctx, u, IMG); ctx.restore(); }
      if (u > 31.65) { const y = barY(u); ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, H * 2); ctx.clip(); stack(ctx, u); ctx.restore(); }
      barbell(ctx, u);
    } else if (u < 48) { if (u < 38.9) { stack(ctx, u); if (u > 38.75) price(ctx, u); } else price(ctx, u); }
    else end(ctx, u, IMG);
  },
});
