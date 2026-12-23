// САЙТЫ. Та же лента, только время идёт сверху вниз: сайты стоят сжатыми колонками,
// под рукой колонка раскрывается, а страница прокатывается под горизонтальным бегунком.
import { stage, theme, loadImg, edge } from './film.js';
import { L } from './i18n.js';
import { h, tx, ground, still, through, small } from './works.js';
import { say } from './data.js';
import { drawPage } from './scenes.js';
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), hover = matchMedia('(hover:hover) and (pointer:fine)').matches;
const SLICES = 34, PER = 6;

class Page {
  constructor(s) { this.s = s; this.bg = s.bg || '#2a2a2a'; this.ink = s.ink || ''; this.subs = new Set(); this.a = 0; }
  done() { this.subs.forEach(f => f()); }
  load() { // сначала лёгкая копия для сжатых колонок
    if (this.s.draw) { this.im = this.big = drawPage(this.s.draw); this.bg = edge(this.im); this.done(); return; }
    loadImg(this.s.thumb, true).catch(() => loadImg(this.s.thumb)).then(i => { this.im = i; if (!this.s.bg) this.bg = edge(i) || this.bg; this.done(); }).catch(() => {});
  }
  sharp() { if (this.big || this.w8 || this.s.page === this.s.thumb) return; this.w8 = true; loadImg(this.s.page).then(i => { this.big = i; this.done(); }).catch(() => {}); }
  // колонка x…x+w: в середине кусок страницы в натуральную величину, выше и ниже — складки
  paint(c, x, w, H, v, line) {
    c.fillStyle = this.bg; c.fillRect(x, 0, w, H); const im = (this.a > .3 && this.big) || this.im; if (!im) return;
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, Hn = w * ih / iw, k = ih / Hn; // k: точек картинки на точку экрана
    if (Hn <= H) { const top = (H - Hn) / 2 * this.a, hh = Hn + (H - Hn) * (1 - this.a); c.drawImage(im, 0, 0, iw, ih, x, top, w, hh); return; } // короткий скриншот показываем целиком
    const Hw = H * .7 * this.a, D = H - Hw, S = Hn - Hw, q = S / D, yt = v * D, ua = v * S;
    c.drawImage(im, 0, ua * k, iw, Math.max(1, Hw * k), x, yt, w, Hw);
    // у края окна масштаб ровно 1, дальше страница сжимается всё сильнее: шва не видно
    const cc = 1 + (q - 1) * (1 - this.a), f = z => cc * z + (q - cc) * z * z * z, fold = (y0, len, dir, s0) => {
      if (len < .5) return; const Z = q, F = z => f(z) / Z; // доля страницы на доле складки
      for (let i = 0; i < SLICES; i++) { const z0 = i / SLICES, z1 = (i + 1) / SLICES, a0 = F(z0) * s0, a1 = F(z1) * s0, y = dir > 0 ? y0 + z0 * len : y0 - z1 * len, sy = dir > 0 ? (ua + Hw + a0) * k : (ua - a1) * k; c.drawImage(im, 0, cl(sy, 0, ih - 1), iw, Math.max(.5, (a1 - a0) * k), x, y, w, len / SLICES + .7); }
    };
    fold(yt, yt, -1, ua); fold(yt + Hw, D - yt, 1, S - ua);
  }
}

export function sites(root, list) { for (let i = 0; i < list.length; i += PER) one(root, list.slice(i, i + PER)); }

function one(root, list) {
  const P = list.map(s => new Page(s)), n = P.length, cv = h('canvas', { 'aria-hidden': 'true' }), go = h('a', { class: 'st-go', target: '_blank', rel: 'noopener noreferrer' }, cv), desc = h('p', { class: 'st-d' }), open = h('a', { class: 'btn solid', target: '_blank', rel: 'noopener noreferrer' }, h('span', { 'data-t': 'site' }, L.t('site')));
  const names = list.map((s, i) => h('button', { type: 'button', class: 'st-n', 'aria-pressed': 'false', onclick: () => { pick(i); mode = 'auto'; clock = 0; run(); } }, tx(h('span'), () => say(s.title))));
  const box = h('div', { class: 'st' }, go, h('div', { class: 'st-row', role: 'group', 'aria-label': L.t('sec.sites') }, names), h('div', { class: 'st-cap' }, desc, open)); root.append(box);
  let act = -1, v = 0, vt = 0, mode = still ? 'hand' : 'auto', clock = 0, raf = 0, last = 0, xs = [], back = 0;

  const text = () => { const s = list[act]; desc.textContent = say(s.desc); go.setAttribute('aria-label', `${L.t('site')}: ${say(s.title)}`); };
  function pick(i) { if (i === act) return; act = i; const s = list[i]; [go, open].forEach(a => s.url ? a.setAttribute('href', s.url) : a.removeAttribute('href')); open.hidden = !s.url; names.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); text(); if (still) P.forEach((p, k) => { p.a = k === i ? 1 : 0; }); if (!hover || mode === 'auto') v = vt = 0; st.paint(); run(); }
  L.on(() => box.isConnected && text());

  const st = stage(cv, (c, W, H) => {
    const base = n === 1 ? 0 : cl(W * .3 / (n - 1), Math.min(26, W * .07), W * .17), wide = W - base * (n - 1); let x = 0, sum = P.reduce((t, p) => t + p.a, 0) || 1; xs = [];
    P.forEach((p, i) => { const k = p.a / sum, w = base + (wide - base) * k; xs.push([x, w]); p.paint(c, x, w + .6, H, p.v ?? 0); x += w; });
    c.fillStyle = theme.acc; c.fillRect(0, cl(v * H, 1, H - 1) - 1, W, 2);
  }, { max: 1.75 });
  P.forEach(p => { p.subs.add(() => st.on && !raf && st.paint()); });
  const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); P.forEach(p => p.load()); } }, { rootMargin: '900px' }); io.observe(box);

  function tick(now) {
    raf = 0; if (!st.on) return; const dt = Math.min(50, last ? now - last : 16); last = now; const e = 1 - Math.pow(.88, dt / 16); let busy = false;
    if (mode === 'auto') {
      if (!hover) vt = cl((through(go) - .3) / .5); // на телефоне страницу крутит обычная прокрутка
      else { clock += dt; const T = 9000, z = clock / T; vt = cl((z - .08) / .8); if (z > 1) { clock = 0; if (n > 1) pick((act + 1) % n); else { clock = 0; vt = 0; } } busy = true; }
    }
    v += (vt - v) * e; if (Math.abs(vt - v) > .0006) busy = true;
    P.forEach((p, i) => { const t = i === act ? 1 : 0; if (Math.abs(t - p.a) > .002) { p.a += (t - p.a) * e; busy = true; } else p.a = t; if (i === act) { p.v = v; p.sharp(); } else p.v = (p.v ?? 0) * (1 - e); });
    st.paint(); if (busy) raf = requestAnimationFrame(tick); else last = 0;
  }
  const run = () => { if (!raf && st.on) raf = requestAnimationFrame(tick); };
  st.toggle = on => on && run(); if (!hover) addEventListener('scroll', run, { passive: true });

  if (hover) {
    go.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, i = xs.findIndex(([a, w]) => x >= a && x < a + w); mode = 'hand'; clearTimeout(back); if (i >= 0) pick(i); vt = cl(((e.clientY - r.top) / r.height - .06) / .88); run(); });
    go.addEventListener('pointerleave', () => { if (!still) back = setTimeout(() => { mode = 'auto'; clock = cl(v * .8 + .08) * 9000; run(); }, 900); });
  } else go.addEventListener('click', e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, i = xs.findIndex(([a, w]) => x >= a && x < a + w); if (i >= 0 && i !== act) { e.preventDefault(); pick(i); } });
  go.addEventListener('keydown', e => { const d = { ArrowDown: .08, ArrowUp: -.08 }[e.key], s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); mode = 'hand'; vt = cl(vt + d); run(); } else if (s && n > 1) { e.preventDefault(); mode = 'hand'; pick((act + s + n) % n); } });
  pick(0); P[0].a = 1; st.paint();
}
