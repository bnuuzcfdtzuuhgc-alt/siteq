// Рисованные сцены. Работают в двух местах: на первом экране, пока в базе нет работ,
// и в режиме примеров (?demo). Каждая сцена — функция времени t от 0 до 1, рисует в поле w×h.
const TAU = Math.PI * 2;
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => cl((t - a) / (b - a));
const io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const out = x => 1 - Math.pow(1 - x, 3);
const lerp = (a, b, x) => a + (b - a) * x;
const rnd = s => { let a = s | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const mix = (a, b, x) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], x))).join()})`; };
const fill = (c, col, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); };
const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };

// закат: круг уходит под воду, отражение рвётся на полосы
function sunset(c, w, h, t) {
  const hz = h * .56, k = io(t), y = lerp(h * .24, h * .74, k), R = w * .34;
  fill(c, mix('#ff6b3d', '#7a1f4b', k), w, h);
  disc(c, w / 2, y, R, mix('#ffe2b0', '#ffb36b', k));
  c.fillStyle = mix('#0b7a75', '#0d2a4a', k); c.fillRect(0, hz, w, h - hz);
  const n = 13;
  for (let i = 0; i < n; i++) {
    const f = i / n, yy = hz + (h - hz) * Math.pow(f, 1.25) + h * .006, hh = h * (.006 + .016 * f);
    const ww = R * 2 * (1 - f * .5) * (.55 + .45 * Math.sin(i * 1.9 + t * TAU * 2)) * (1 - k * .35);
    c.fillStyle = i % 3 === 1 ? mix('#ffe2b0', '#ffb36b', k) : mix('#ff8a5c', '#c2456b', k);
    c.fillRect(w / 2 - ww / 2 + Math.sin(i * 2.3 + t * TAU) * w * .05, yy, ww, hh);
  }
  c.fillStyle = '#1b1430'; // лодка
  const bx = lerp(-w * .15, w * 1.15, t), by = hz + h * .075;
  c.beginPath(); c.moveTo(bx - w * .1, by); c.quadraticCurveTo(bx, by + h * .035, bx + w * .1, by); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(bx - w * .005, by - h * .005); c.lineTo(bx - w * .005, by - h * .1); c.lineTo(bx + w * .075, by - h * .012); c.closePath(); c.fill();
}

// башня: кубики падают и складываются
function cubes(c, w, h, t) {
  fill(c, '#ff9ec4', w, h);
  const s = w * .235, N = 9, cam = io(seg(t, .25, .95)) * s * 1.15 * (N - 4.2);
  c.save(); c.translate(w / 2, h * .8 + cam);
  c.fillStyle = '#f27fab'; c.beginPath(); c.ellipse(0, s * .1, s * 2, s, 0, 0, TAU); c.fill();
  const cube = (x, y, a, p) => {
    const q = Math.PI / 6, cx = Math.cos(q) * a, cy = Math.sin(q) * a;
    c.fillStyle = p[0]; c.beginPath(); c.moveTo(x, y - a); c.lineTo(x + cx, y - a - cy); c.lineTo(x, y - a - cy * 2); c.lineTo(x - cx, y - a - cy); c.closePath(); c.fill();
    c.fillStyle = p[1]; c.beginPath(); c.moveTo(x, y); c.lineTo(x - cx, y - cy); c.lineTo(x - cx, y - a - cy); c.lineTo(x, y - a); c.closePath(); c.fill();
    c.fillStyle = p[2]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + cx, y - cy); c.lineTo(x + cx, y - a - cy); c.lineTo(x, y - a); c.closePath(); c.fill();
  };
  const P = [['#5f7dff', '#2743e0', '#1a2a96'], ['#ff7a45', '#e8461a', '#a92c0b'], ['#fff3dc', '#f0d8b0', '#c9a877']];
  for (let i = 0; i < N; i++) {
    const a = i * .085, p = seg(t, a, a + .14); if (p <= 0) continue;
    const y0 = -i * s * 1.02, fall = p < .7 ? (1 - Math.pow(p / .7, 2)) * h * 1.1 : 0, sq = p > .7 ? Math.sin((p - .7) / .3 * Math.PI) * .13 : 0;
    const off = [0, .28, -.22, .1, -.3, .2, -.05, .26, 0][i] * s;
    c.save(); c.translate(off, y0 - fall); c.scale(1 + sq, 1 - sq); cube(0, 0, s, P[[0, 0, 1, 0, 2, 0, 1, 0, 2][i]]); c.restore();
  }
  c.restore();
}

// глаз: открывается, оглядывается, моргает
function eye(c, w, h, t) {
  fill(c, '#e4202c', w, h);
  const blink = Math.max(seg(t, .52, .56) * (1 - seg(t, .56, .6)), seg(t, .93, 1)), op = io(seg(t, 0, .16)) * (1 - blink), cy = h * .5, R = w * .44, o = R * .92 * op;
  const look = Math.sin(seg(t, .16, .52) * TAU) * .3 + io(seg(t, .6, .7)) * .22 - io(seg(t, .78, .88)) * .22;
  c.save(); c.translate(w / 2, cy);
  c.strokeStyle = '#160a0a'; c.lineCap = 'round'; c.lineWidth = w * .022;
  for (let i = 0; i < 9; i++) { const f = (i - 4) / 4, a = -Math.PI / 2 + f * .82, x = f * R * .86, y = -o * (1 - f * f * .78) * .98, L = w * (.13 + .05 * (1 - Math.abs(f))); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L * lerp(-.5, 1, op)); c.stroke(); }
  const lid = () => { c.beginPath(); c.moveTo(-R, 0); c.quadraticCurveTo(0, -o * 2, R, 0); c.quadraticCurveTo(0, o * 2, -R, 0); c.closePath(); };
  lid(); c.fillStyle = '#fff6ea'; c.fill(); c.save(); lid(); c.clip();
  const ix = look * R * 1.5; disc(c, ix, 0, R * .56, '#0a8f86'); disc(c, ix, 0, R * .43, '#0cb8a8');
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; c.strokeStyle = '#0a6f6a'; c.lineWidth = w * .007; c.beginPath(); c.moveTo(ix + Math.cos(a) * R * .27, Math.sin(a) * R * .27); c.lineTo(ix + Math.cos(a) * R * .5, Math.sin(a) * R * .5); c.stroke(); }
  disc(c, ix, 0, R * (.24 + .05 * Math.sin(t * TAU * 3)), '#160a0a'); disc(c, ix + R * .17, -R * .19, R * .09, '#fff');
  c.restore(); lid(); c.lineWidth = w * .03; c.lineJoin = 'round'; c.stroke(); c.restore();
}

// две системы колец проходят друг через друга
function rings(c, w, h, t) {
  fill(c, '#ffffff', w, h);
  const M = Math.max(w, h), st = M * .034, a = t * TAU; c.lineWidth = st * .5;
  const draw = (x, y, col) => { c.strokeStyle = col; for (let r = st * .5; r < M * 1.5; r += st) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); } };
  c.save(); c.globalCompositeOperation = 'multiply';
  draw(w * (.5 + .27 * Math.cos(a)), h * (.5 + .2 * Math.sin(a)), '#111111');
  draw(w * (.5 - .27 * Math.cos(a)), h * (.5 - .2 * Math.sin(a * 2)), '#1746ff'); c.restore();
}

// предмет: бутылка вращается, этикетка едет
function bottle(c, w, h, t) {
  fill(c, '#ff7a1a', w, h); disc(c, w * .5, h * .44, w * (.36 + .05 * Math.sin(t * TAU)), '#ffb25c');
  const bw = w * .3, x = w / 2 - bw / 2, top = h * .17, bot = h * .8, r = bw * .16;
  c.fillStyle = 'rgba(120,35,0,.35)'; c.beginPath(); c.ellipse(w / 2, bot + h * .004, bw * .78, h * .018, 0, 0, TAU); c.fill();
  c.save(); c.translate(w / 2, bot); c.rotate(Math.sin(t * TAU) * .05); c.translate(-w / 2, -bot);
  const path = () => { const n = bw * .19, cx = w / 2, sh = top + h * .2; c.beginPath(); c.moveTo(cx - n, top); c.lineTo(cx + n, top); c.lineTo(cx + n, top + h * .09); c.bezierCurveTo(cx + n, sh - h * .03, x + bw, sh - h * .02, x + bw, sh + h * .05); c.lineTo(x + bw, bot - r); c.quadraticCurveTo(x + bw, bot, x + bw - r, bot); c.lineTo(x + r, bot); c.quadraticCurveTo(x, bot, x, bot - r); c.lineTo(x, sh + h * .05); c.bezierCurveTo(x, sh - h * .02, cx - n, sh - h * .03, cx - n, top + h * .09); c.closePath(); };
  path(); c.fillStyle = '#0e4d3a'; c.fill(); c.save(); path(); c.clip();
  c.fillStyle = '#0a3a2c'; c.fillRect(x + bw * .72, 0, bw * .3, h);
  const ly = h * .47, lh = h * .2; c.fillStyle = '#fff1d6'; c.fillRect(x, ly, bw, lh);
  for (let i = -1; i < 7; i++) { const u = ((i / 6 + t * 2) % 1 + 1) % 1, a = (u - .5) * Math.PI, xx = w / 2 + Math.sin(a) * bw / 2, ww = Math.cos(a) * bw * .15; c.fillStyle = i % 2 ? '#e4202c' : '#1746ff'; c.beginPath(); c.ellipse(xx, ly + lh / 2, Math.max(.1, ww), lh * .3, 0, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x + bw * .72, ly, bw * .3, lh);
  c.fillStyle = 'rgba(255,255,255,.38)'; c.fillRect(x + bw * .1, 0, bw * .07, h); c.restore();
  c.fillStyle = '#e4202c'; const n = bw * .24; c.fillRect(w / 2 - n, top - h * .035, n * 2, h * .05); c.restore();
}

// походка: круглый герой на длинных ногах
function walker(c, w, h, t) {
  fill(c, '#a9d2f3', w, h);
  const gy = h * .82, ph = t * 4 * TAU; disc(c, w * .8, h * .17, w * .1, '#fff');
  c.fillStyle = '#7fb7e3'; for (let i = 0; i < 5; i++) { const x = ((i * .36 - t * .9) % 1.8 + 1.8) % 1.8 - .4; const bh = [.2, .31, .16, .26, .22][i] * h; c.fillRect(x * w, gy - bh, w * .27, bh); }
  c.fillStyle = '#1c3f94'; c.fillRect(0, gy, w, h - gy);
  c.fillStyle = '#ffffff'; for (let i = 0; i < 6; i++) { const x = ((i * .34 - t * 2.72) % 2.04 + 2.04) % 2.04 - .4; c.fillRect(x * w, gy + (h - gy) * .42, w * .19, h * .012); }
  const hipY = h * .52 + Math.abs(Math.sin(ph)) * -h * .014, L = h * .162, cx = w * .46;
  const leg = (o, col, dx) => {
    const p = ph + o, s = Math.sin(p), fx = cx + dx + Math.cos(p) * w * .24, fy = gy - Math.max(0, s) * h * .085, hx = cx + dx;
    const ex = fx - hx, ey = fy - hipY, D = Math.min(Math.hypot(ex, ey), L * 1.995), a = Math.atan2(ey, ex), b = Math.acos(cl(D / (2 * L), -1, 1)), kx = hx + Math.cos(a - b) * L, ky = hipY + Math.sin(a - b) * L;
    c.strokeStyle = col; c.lineWidth = w * .062; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(hx, hipY); c.lineTo(kx, ky); c.lineTo(fx, fy - h * .012); c.stroke();
    c.save(); c.translate(fx, fy); c.rotate(-Math.max(0, s) * .35 + Math.max(0, -Math.cos(p)) * Math.max(0, s) * .8); c.fillStyle = '#17171c'; c.beginPath(); c.moveTo(-w * .045, 0); c.lineTo(-w * .045, -h * .034); c.lineTo(w * .035, -h * .034); c.quadraticCurveTo(w * .13, -h * .02, w * .13, 0); c.closePath(); c.fill(); c.restore();
  };
  leg(Math.PI, '#b3261a', -w * .02);
  const by = hipY - h * .1; c.save(); c.translate(cx, by); c.rotate(Math.sin(ph) * .05);
  c.fillStyle = '#ef4a2f'; c.beginPath(); c.ellipse(0, 0, w * .25, h * .135, 0, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(w * .1, -h * .035, w * .058, h * .036, 0, 0, TAU); c.ellipse(w * .2, -h * .035, w * .045, h * .033, 0, 0, TAU); c.fill();
  disc(c, w * .125, -h * .032, w * .022, '#17171c'); disc(c, w * .215, -h * .032, w * .02, '#17171c');
  c.strokeStyle = '#17171c'; c.lineWidth = w * .014; c.beginPath(); c.arc(w * .14, h * .012, w * .06, .15, 1.9); c.stroke();
  c.fillStyle = '#17171c'; c.beginPath(); c.ellipse(-w * .01, -h * .125, w * .2, h * .013, -.08, 0, TAU); c.fill(); c.fillRect(-w * .11, -h * .2, w * .2, h * .076); c.restore();
  leg(0, '#ef4a2f', w * .02);
}

// бумажные горы: день уходит в ночь
const PK = (() => { const r = rnd(7); return [0, 1, 2, 3].map(l => { const p = []; let x = -.1; while (x < 2.4) { p.push([x, .1 + r() * .24 * (1 - l * .08)]); x += .09 + r() * .13; } return p; }); })();
function peaks(c, w, h, t) {
  const k = io(t); fill(c, mix('#ffc39a', '#20195a', k), w, h);
  disc(c, w * lerp(.22, .3, k), h * lerp(.3, 1.1, k), h * .13, '#fff0d0'); disc(c, w * .74, h * lerp(1.1, .24, k), h * .1, '#f4f0ff');
  const r = rnd(3); for (let i = 0; i < 40; i++) { const x = r(), y = r() * .5; c.globalAlpha = k * (.4 + .6 * r()); c.fillStyle = '#fff'; c.fillRect(x * w, y * h, h * .005, h * .005); } c.globalAlpha = 1;
  const A = ['#f58f7c', '#d95d67', '#8e3b6b', '#3d1f4e'], B = ['#4a3f9e', '#362d80', '#241d60', '#120d38'];
  PK.forEach((p, l) => { const base = .52 + l * .13, off = t * (.12 + l * .16); c.fillStyle = mix(A[l], B[l], k); c.beginPath(); c.moveTo(-w * .2, h); p.forEach(([x, y], i) => c.lineTo((x - off) * w * 1.15, (base - (i % 2 ? y : y * .2) + .08) * h)); c.lineTo(w * 2.4, h); c.closePath(); c.fill(); });
}

// растр: две краски не совпадают
function halftone(c, w, h, t) {
  fill(c, '#f1efe8', w, h); const nx = 13, d = w / nx, ny = Math.ceil(h / d) + 1; c.save(); c.globalCompositeOperation = 'multiply';
  const layer = (col, ox, oy, ph, cx, cy) => { c.fillStyle = col; c.beginPath(); for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) { const x = (i + (j & 1 ? .5 : 0)) * d + ox, y = j * d + oy, D = Math.hypot(x - cx * w, y - cy * h) / w, r = d * .62 * cl(.5 + .5 * Math.sin(D * 7 - t * TAU * 2 + ph)); if (r > .4) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } } c.fill(); };
  layer('#ff2f7e', 0, 0, 0, .5 + .2 * Math.cos(t * TAU), .38); layer('#1f3bff', d * .22, d * .12, 1.9, .5 - .2 * Math.cos(t * TAU), .66); c.restore();
}

// лента: полосатая труба проходит через кадр
function ribbon(c, w, h, t) {
  fill(c, '#0c4a42', w, h); const C = ['#fff1d6', '#ffa62b', '#f0492e', '#ff9ec4', '#fff1d6'], lw = w * .36, y0 = h * 1.15, pts = [];
  for (let i = 0; i <= 90; i++) { const u = i / 90; pts.push([w * (.5 + .3 * Math.sin(u * TAU * 1.35 + t * TAU)), y0 - u * h * 1.35]); }
  c.lineCap = 'butt'; c.lineJoin = 'round';
  C.forEach((col, k) => { const ww = lw * (1 - k / C.length); c.strokeStyle = col; c.lineWidth = ww; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); });
  for (let i = 0; i < 3; i++) { const u = (t * 1.0 + i / 3) % 1, p = pts[Math.round(u * 90)]; disc(c, p[0], p[1], w * .1, '#0c4a42'); disc(c, p[0], p[1], w * .065, '#fff1d6'); }
}

export const SCENES = {
  walker: { draw: walker, ratio: [9, 16], bg: '#a9d2f3', ink: '#17171c' },
  sunset: { draw: sunset, ratio: [9, 16], bg: '#ff6b3d', ink: '#1b1430' },
  rings: { draw: rings, ratio: [16, 9], bg: '#ffffff', ink: '#111111' },
  cubes: { draw: cubes, ratio: [9, 16], bg: '#ff9ec4', ink: '#1a2a96' },
  peaks: { draw: peaks, ratio: [16, 9], bg: '#20195a', ink: '#fff0d0' },
  bottle: { draw: bottle, ratio: [4, 5], bg: '#ff7a1a', ink: '#2b0f00' },
  ribbon: { draw: ribbon, ratio: [9, 16], bg: '#0c4a42', ink: '#fff1d6' },
  eye: { draw: eye, ratio: [9, 16], bg: '#e4202c', ink: '#fff6ea' },
  halftone: { draw: halftone, ratio: [4, 5], bg: '#f1efe8', ink: '#1f3bff' }
};

// ---------- длинные страницы для режима примеров ----------
const F = (c, t, x, y, s, col, al = 'left') => { c.fillStyle = col; c.font = `800 ${s}px "Science Gothic",Arial,sans-serif`; c.textAlign = al; c.textBaseline = 'alphabetic'; const m = c.measureText(t).width, room = 960 - 40 - x; if (al === 'left' && m > room) c.font = `800 ${Math.floor(s * room / m)}px "Science Gothic",Arial,sans-serif`; c.fillText(t, x, y); };
const box = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const lines = (c, col, x, y, w, n, g = 26) => { for (let i = 0; i < n; i++) box(c, col, x, y + i * g, w * [1, .92, .97, .6][i % 4], 9); };
const PG = {
  bakery(c, W) { // булочная
    box(c, '#f4c9b0', 0, 0, W, 1000); F(c, 'Loaf', 40, 330, 330, '#7a1f12'); F(c, 'Menu', W - 260, 60, 26, '#7a1f12'); F(c, 'Visit', W - 130, 60, 26, '#7a1f12');
    const loaf = (x, y, s, a) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#c56a2b'; c.beginPath(); c.ellipse(0, 0, s, s * .46, 0, 0, TAU); c.fill(); c.strokeStyle = '#f7ddb0'; c.lineWidth = s * .07; c.lineCap = 'round'; for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(i * s * .3 - s * .1, -s * .24); c.lineTo(i * s * .3 + s * .1, s * .2); c.stroke(); } c.restore(); };
    loaf(W * .6, 690, 330, -.18); box(c, '#7a1f12', 0, 1000, W, 900); F(c, 'Baked at five', 40, 1180, 118, '#f4c9b0'); lines(c, '#c98674', 40, 1250, 420, 4); for (let i = 0; i < 3; i++) { box(c, ['#f4c9b0', '#e9a13b', '#fff1d6'][i], 40 + i * 310, 1430, 290, 400); loaf(185 + i * 310, 1630, 105, i * .5 - .4); }
    box(c, '#fff1d6', 0, 1900, W, 1100); F(c, 'Prices', 40, 2090, 150, '#7a1f12'); ['Rye', 'Wheat', 'Seeds', 'Olive', 'Sweet'].forEach((t, i) => { const y = 2220 + i * 140; F(c, t, 40, y, 70, '#7a1f12'); F(c, ['4', '3', '5', '5', '6'][i], W - 40, y, 70, '#7a1f12', 'right'); box(c, '#e3c7a0', 40, y + 38, W - 80, 4); });
    box(c, '#e9a13b', 0, 3000, W, 1000); loaf(W / 2, 3480, 400, .1); F(c, 'Come early', 40, 3170, 140, '#7a1f12'); box(c, '#2b0b06', 0, 4000, W, 600); F(c, 'Loaf', 40, 4240, 200, '#f4c9b0'); lines(c, '#7a5a50', 40, 4330, 300, 4); box(c, '#f4c9b0', W - 340, 4130, 300, 90); F(c, 'Order', W - 190, 4188, 34, '#2b0b06', 'center');
  },
  cycle(c, W) { // велосипеды
    box(c, '#dfe7ff', 0, 0, W, 1100); F(c, 'Velo', 40, 300, 310, '#0c1f8f'); const bike = (x, y, s, a, b) => { c.lineWidth = s * .07; c.strokeStyle = a; [-1, 1].forEach(d => { c.beginPath(); c.arc(x + d * s * .8, y, s * .52, 0, TAU); c.stroke(); }); c.strokeStyle = b; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - s * .8, y); c.lineTo(x - s * .28, y - s * .72); c.lineTo(x + s * .5, y - s * .72); c.lineTo(x, y); c.lineTo(x - s * .8, y); c.moveTo(x, y); c.lineTo(x - s * .34, y - s * .9); c.moveTo(x + s * .8, y); c.lineTo(x + s * .44, y - s * .98); c.lineTo(x + s * .7, y - s * 1.02); c.stroke(); };
    bike(W / 2, 860, 330, '#111', '#ff4a2e'); box(c, '#1a37e0', 0, 1100, W, 1000); F(c, 'City. Road.', 40, 1290, 140, '#fff'); F(c, 'Cargo.', 40, 1430, 140, '#fff'); for (let i = 0; i < 2; i++) { box(c, ['#ff4a2e', '#dfe7ff'][i], 40 + i * 470, 1540, 440, 460); bike(260 + i * 470, 1840, 120, i ? '#111' : '#fff', i ? '#1a37e0' : '#111'); }
    box(c, '#fff', 0, 2100, W, 1000); F(c, 'Test ride', 40, 2290, 170, '#111'); lines(c, '#b9bfd6', 40, 2360, 480, 6); for (let i = 0; i < 5; i++) disc(c, 140 + i * 175, 2760, 74, ['#ff4a2e', '#1a37e0', '#111', '#8fd6b0', '#ffb7a3'][i]); box(c, '#111', 40, 2920, 360, 100); F(c, 'Book', 220, 2985, 40, '#fff', 'center');
    box(c, '#ff4a2e', 0, 3100, W, 900); bike(W / 2, 3700, 420, '#fff', '#111'); box(c, '#0a0f33', 0, 4000, W, 500); F(c, 'Velo', 40, 4240, 210, '#dfe7ff'); lines(c, '#56608f', W - 340, 4130, 300, 5);
  },
  choir(c, W) { // концерты
    box(c, '#161018', 0, 0, W, 1200); for (let i = 9; i > 0; i--) disc(c, W / 2, 760, i * 62, i % 2 ? '#ff5fa2' : '#161018'); F(c, 'Choir', 40, 290, 290, '#ffd9e8'); box(c, '#ff5fa2', 0, 1200, W, 1300); F(c, 'Season', 40, 1400, 180, '#161018'); ['12', '19', '26', '03', '10'].forEach((d, i) => { const y = 1590 + i * 170; F(c, d, 40, y, 130, '#161018'); lines(c, '#8e2f5c', 300, y - 74, 380, 3); box(c, '#161018', W - 200, y - 90, 160, 80); F(c, 'Go', W - 120, y - 36, 34, '#ff5fa2', 'center'); });
    box(c, '#ffd9e8', 0, 2500, W, 1000); for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { disc(c, 90 + i * 100 + (r % 2) * 40, 2900 + r * 130, 44, ['#161018', '#ff5fa2', '#5a2fd0'][(r + i) % 3]); disc(c, 90 + i * 100 + (r % 2) * 40, 2908 + r * 130, 16, '#ffd9e8'); } F(c, 'Forty voices', 40, 2700, 140, '#161018');
    box(c, '#5a2fd0', 0, 3500, W, 900); F(c, 'Listen', 40, 3710, 190, '#ffd9e8'); for (let i = 0; i < 46; i++) { const hh = 60 + 220 * Math.abs(Math.sin(i * .7) * Math.cos(i * .23)); box(c, '#ff5fa2', 40 + i * 20, 4060 - hh, 11, hh * 2); } box(c, '#161018', 0, 4400, W, 400); F(c, 'Choir', 40, 4620, 170, '#ff5fa2');
  }
};
const LEN = { bakery: 4600, cycle: 4500, choir: 4800 };
export function drawPage(k) { const c = document.createElement('canvas'); c.width = 960; c.height = LEN[k]; PG[k](c.getContext('2d'), 960); return c; }
