// ПРЕЛОАДЕР: рисунок оживает. Листы с набросками ложатся в стопку: карандаш, линия, цвет, мир.
// Чем быстрее листы, тем больше кадров в секунду; на 24 герой уже идёт сам. Потом бегунок сгоняет его с экрана и открывает сайт.
// Один раз за визит, решение принимает theme.js до отрисовки
import { painter } from './man.js';
const root = document.documentElement, box = document.getElementById('pre');
if (box && root.classList.contains('pre-on')) {
  const cv = box.querySelector('canvas'), c = cv.getContext('2d'), num = box.querySelector('b'), TAU = Math.PI * 2;
  const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, x) => a + (b - a) * x, io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, out = x => 1 - Math.pow(1 - x, 3);
  let W = 0, H = 0; const size = () => { const d = Math.min(1.75, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }; size(); addEventListener('resize', size);
  const paper = getComputedStyle(root).getPropertyValue('--bg').trim() || '#161616', acc = getComputedStyle(root).getPropertyValue('--acc').trim() || '#ffd400';

  const { man, top, world } = painter(c);
  // ---------- листы: сколько лежит (мс), насколько прорисован, сдвиг в стопке ----------
  const SH = [[430, 0, 0, 0, -.035, -.02, .01], [310, 1, 0, 0, .028, .02, -.012], [230, 2, 0, 0, -.018, -.012, -.01], [175, 3, 0, 0, .022, .014, .012], [130, 3, 1, 0, -.012, -.01, .004], [110, 3, 1, 1, .008, .006, -.004]].map(([ms, lv, sky, land, rot, dx, dy], i) => ({ ms, lv, sky, land, rot, dx, dy, ph: i * TAU / 7 + .5 }));
  let at = 0; SH.forEach(s => { s.t = at; at += s.ms; }); const GROW = 520, T1 = at;
  const field = k => { const r = cl(W / H, .78, 1.42), ch = Math.min(H * .58, W * .8 / r), cw = ch * r; return { w: mix(cw, W, k), h: mix(ch, H, k), x: mix((W - cw) / 2, 0, k), y: mix((H - ch) / 2 - H * .02, 0, k) }; };
  function sheet(s, f, ph, dist, land = 1, o = {}, mx = 0) {
    const S = f.h * (W < H && land > 1 ? .8 : 1), gy = f.h * (W < H && land > 1 ? .74 : .82), full = land > 1; c.save(); c.translate(f.x + f.w / 2 + (s.dx || 0) * f.w, f.y + f.h / 2 + (s.dy || 0) * f.h); c.rotate(s.rot || 0); const z = 1 + .05 * (1 - out(cl(s.age / 90))); c.scale(z, z); c.translate(-f.w / 2, -f.h / 2);
    if (!full) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(f.h * .012, f.h * .018, f.w, f.h); } c.beginPath(); c.rect(0, 0, f.w, f.h); c.clip(); world(f.w, f.h, S, gy, dist, s.sky, s.land);
    c.save(); c.translate(f.w / 2 + mx, gy); man(S, ph, s.lv, o); c.restore();
    if (!full && !s.land) { c.fillStyle = 'rgba(23,23,28,.16)'; const y = f.h * .95, q = f.h * .011; c.beginPath(); c.arc(f.w / 2, y, q, 0, TAU); c.rect(f.w * .34 - q * 2, y - q * .6, q * 4, q * 1.2); c.rect(f.w * .66 - q * 2, y - q * .6, q * 4, q * 1.2); c.fill(); } // отверстия под штифты, как на бумаге аниматора
    c.restore(); return { S, gy };
  }

  // ---------- ход ----------
  let ready = false, ex = 0, done = false, ph = SH[5].ph, dist = 0, last = 0, acc0 = 0, hat = null, fps = -1; const t0 = performance.now();
  addEventListener('aic-hero', () => { ready = true; }, { once: true }); setTimeout(() => { ready = true; }, 3600);
  document.fonts.load('800 100px "Science Gothic"', '24').then(() => { num.style.opacity = 1; });
  const say = n => { if (n === fps) return; fps = n; num.firstChild.data = n; num.style.fontVariationSettings = `"wdth" ${Math.round(mix(60, 170, cl((n - 2) / 22)))}`; };
  const finish = () => { if (done) return; done = true; root.classList.remove('pre-on', 'pre-hold'); box.remove(); removeEventListener('resize', size); try { sessionStorage.setItem('aic-pre', '1'); } catch { /* не критично */ } };
  function go(now) {
    if (done) return; const t = now - t0, dt = last ? Math.min(50, now - last) : 16; last = now; c.fillStyle = paper; c.fillRect(0, 0, W, H);
    if (t < T1) { const n = SH.filter(s => s.t <= t), f = field(0); n.forEach(s => { s.age = t - s.t; sheet(s, f, s.ph, .3); }); say(Math.round(1000 / n[n.length - 1].ms)); requestAnimationFrame(go); return; }
    // лист разрастается до размеров экрана, герой идёт сам
    const g = cl((t - T1) / GROW), k = io(g), rate = t < T1 + 170 ? 12 : t < T1 + 330 ? 16 : 24; say(rate); acc0 += dt; const step = 1000 / rate, s = { ...SH[5], rot: SH[5].rot * (1 - k), dx: SH[5].dx * (1 - k), dy: SH[5].dy * (1 - k), age: 999 };
    if (k < 1) { const f = field(0); SH.slice(0, 5).forEach(q => { q.age = 999; sheet(q, f, q.ph, .3); }); } else if (ready && !ex) ex = now + 120;
    let line = -9, mx = 0, o = {}; const E = ex ? cl((now - ex) / 900) : 0, run = E > 0 ? 2.1 : 1;
    while (acc0 >= step || E > 0) { const q = E > 0 ? dt : step; ph += q / 1000 * TAU * 1.45 * run; dist += q / 1000 * 1.39 * (E > 0 ? .6 : 1); acc0 = E > 0 ? 0 : acc0 - step; if (E > 0) break; }
    const f = field(k); if (k > .7 && !box.classList.contains('full')) box.classList.add('full');
    if (ex && now >= ex) {
      if (!box.classList.contains('go')) { box.classList.add('go'); root.classList.remove('pre-hold'); }
      const S = H * (W < H ? .8 : 1); line = (W + 40) * (E < .16 ? 0 : Math.pow((E - .16) / .84, 1.9)) - 4; mx = Math.max(0, line + S * .2 - W / 2); const hit = cl((line + S * .42 - W / 2) / (S * .22)); o = { look: cl(E / .12), lean: hit * .24, hat: !hat, hop: Math.sin(cl(E / .16) * Math.PI) * S * .05 };
      if (!hat && hit > .75) hat = { x: W / 2 + mx + S * .06, y: H * (W < H ? .74 : .82) - S * .4, vx: .12, vy: -1.15, r: 0 }; 
    }
    const R = sheet(s, f, ph, dist, k > .02 ? 2 : 1, o, mx);
    if (hat) { hat.x += hat.vx * dt * R.S / 900; hat.y += hat.vy * dt * R.S / 900; hat.vy += .0042 * dt; hat.r -= .006 * dt; c.save(); c.translate(hat.x, hat.y); c.translate(0, -R.S * .16); c.rotate(hat.r); c.translate(0, R.S * .16); top(R.S, 3); c.restore(); }
    if (line > -4) { c.fillStyle = acc; c.fillRect(line, 0, 4, H); box.style.clipPath = `inset(0 0 0 ${Math.max(0, line).toFixed(1)}px)`; num.style.opacity = line > 0 ? 1 : num.style.opacity; }
    if (E >= 1) return finish(); requestAnimationFrame(go);
  }
  requestAnimationFrame(go); setTimeout(finish, 7000);
}
