// Film — единый способ показать работу как время.
// slice() рисует сжатый кадр (полоску ленты), frame() — нормальный кадр в момент t.
import { SCENES } from './scenes.js';

export const N = 36; // полосок на одну работу
export const theme = { acc: '#ffd400' }; // цвет бегунка, меняется в админке
const queue = [];
let busy = false;
const pump = () => { const end = performance.now() + 9; while (queue.length && performance.now() < end) queue.shift()(); if (queue.length) setTimeout(pump, 4); else busy = false; }; // порциями, чтобы не держать кадр
const later = job => { queue.push(job); if (!busy) { busy = true; setTimeout(pump, 4); } };

const cover = (ctx, img, sx, sy, sw, sh, x, y, w, h) => {
  const k = Math.max(w / sw, h / sh), cw = w / k, ch = h / k;
  ctx.drawImage(img, sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch, x, y, w, h);
};
export const loadImg = (src, anon) => new Promise((ok, no) => { const i = new Image(); if (anon) i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => ok(i); i.onerror = no; i.src = src; });

class Film {
  constructor(work) { this.work = work; this.ratio = work.ratio[0] / work.ratio[1]; this.bg = work.bg || '#2a2a2a'; this.ink = work.ink || '#f3f3ef'; this.ready = false; this.subs = new Set(); }
  changed() { this.subs.forEach(f => f()); }
  prepare() { return Promise.resolve(this); }
  slice(ctx, i, x, y, w, h) { ctx.fillStyle = this.bg; ctx.fillRect(x, y, w, h); }
  frame(ctx, t, x, y, w, h) { ctx.fillStyle = this.bg; ctx.fillRect(x, y, w, h); }
}

// рисованная сцена
class SceneFilm extends Film {
  constructor(work) { const s = SCENES[work.scene]; super({ ...work, ratio: s.ratio, bg: s.bg, ink: s.ink }); this.work = work; this.scene = s; }
  prepare() {
    return this.p ||= new Promise(ok => {
      const fh = 200, fw = Math.round(fh * Math.min(1, this.ratio)), a = document.createElement('canvas');
      a.width = fw * N; a.height = fh; const c = a.getContext('2d'); this.atlas = a; this.fw = fw; this.fh = fh; this.have = 0;
      const step = from => later(() => {
        for (let i = from; i < Math.min(N, from + 6); i++) { c.save(); c.beginPath(); c.rect(i * fw, 0, fw, fh); c.clip(); c.translate(i * fw, 0); this.scene.draw(c, fw, fh, (i + .5) / N); c.restore(); this.have = i + 1; }
        this.changed(); from + 6 < N ? step(from + 6) : (this.ready = true, ok(this));
      });
      step(0);
    });
  }
  slice(ctx, i, x, y, w, h) { if (i < (this.have || 0)) ctx.drawImage(this.atlas, i * this.fw, 0, this.fw, this.fh, x, y, w, h); else super.slice(ctx, i, x, y, w, h); }
  frame(ctx, t, x, y, w, h) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const r = this.ratio, W = Math.max(w, h * r), H = W / r; ctx.translate(x + (w - W) / 2, y + (h - H) / 2); this.scene.draw(ctx, W, H, Math.min(.9999, Math.max(0, t))); ctx.restore();
  }
}

// видео из админки: лента кадров (strip) и крупные кадры (sheet) собираются при загрузке работы
class SpriteFilm extends Film {
  prepare() {
    return this.p ||= loadImg(this.work.strip.strip).then(i => { this.img = i; this.m = this.work.strip; this.ready = true; this.changed(); return this; }).catch(() => this);
  }
  sharp() { if (this.hp || !this.work.strip.sheet) return; this.hp = loadImg(this.work.strip.sheet).then(i => { this.big = i; this.changed(); }).catch(() => {}); }
  cell(img, t) { const m = this.m, i = Math.min(m.n - 1, Math.max(0, Math.floor(t * m.n))), rows = Math.ceil(m.n / m.cols), w = img.naturalWidth / m.cols, h = img.naturalHeight / rows; return [i % m.cols * w, Math.floor(i / m.cols) * h, w, h]; }
  slice(ctx, i, x, y, w, h) { if (!this.img) return super.slice(ctx, i, x, y, w, h); ctx.drawImage(this.img, ...this.cell(this.img, (i + .5) / N), x, y, w, h); }
  frame(ctx, t, x, y, w, h) { this.sharp(); const im = this.big || this.img; if (!im) return super.frame(ctx, t, x, y, w, h); cover(ctx, im, ...this.cell(im, t), x, y, w, h); }
}

// самый частый цвет по краям картинки
export function edge(img) {
  try {
    const W = 48, H = 30, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, m = new Map();
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { if (i > 3 && i < W - 4 && y > 2) continue; const q = (y * W + i) * 4, k = [d[q] >> 4, d[q + 1] >> 4, d[q + 2] >> 4].join(), o = m.get(k) || [0, 0, 0, 0]; o[0] += d[q]; o[1] += d[q + 1]; o[2] += d[q + 2]; o[3]++; m.set(k, o); }
    const o = [...m.values()].sort((a, b) => b[3] - a[3])[0]; return '#' + [0, 1, 2].map(i => Math.round(o[i] / o[3]).toString(16).padStart(2, '0')).join('');
  } catch { return ''; }
}

// картинка, карусель, видео без ленты: время идёт по слайдам или по ширине кадра
class StillFilm extends Film {
  prepare() {
    const tint = !this.work.bg; // цвета в базе нет (сайты, старые работы): берём с краёв картинки
    return this.p ||= Promise.all(this.work.stills.slice(0, 8).map(s => loadImg(s, tint).catch(() => loadImg(s)).catch(() => null))).then(a => {
      this.im = a.filter(Boolean); this.ready = true; const i = this.im[0];
      if (i && tint) { const c = edge(i); if (c) { this.bg = c; this.ink = ''; } }
      this.changed(); return this;
    });
  }
  at(t) { return this.im && this.im.length ? this.im[Math.min(this.im.length - 1, Math.floor(t * this.im.length))] : null; }
  slice(ctx, i, x, y, w, h) {
    const t = (i + .5) / N, im = this.at(t); if (!im) return super.slice(ctx, i, x, y, w, h);
    const f = (t * this.im.length) % 1, sw = im.naturalWidth / N * this.im.length; ctx.drawImage(im, Math.min(im.naturalWidth - sw, f * im.naturalWidth), 0, sw, im.naturalHeight, x, y, w, h);
  }
  frame(ctx, t, x, y, w, h) { const im = this.at(t); if (!im) return super.frame(ctx, t, x, y, w, h); cover(ctx, im, 0, 0, im.naturalWidth, im.naturalHeight, x, y, w, h); }
}

const cache = new Map();
export function filmOf(work) {
  if (!cache.has(work.id)) cache.set(work.id, work.scene ? new SceneFilm(work) : work.strip && work.strip.strip ? new SpriteFilm(work) : new StillFilm(work));
  return cache.get(work.id);
}

// ---------- холст, который сам знает свой размер и видимость ----------
export function stage(canvas, draw, { max = 2 } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const s = { w: 0, h: 0, on: false, ctx, dirty: true, dpr: 1 };
  const size = () => { const r = canvas.getBoundingClientRect(); if (!r.width) return; s.dpr = Math.min(max, devicePixelRatio || 1); s.w = canvas.clientWidth; s.h = canvas.clientHeight; const W = Math.round(s.w * s.dpr), H = Math.round(s.h * s.dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } s.paint(); };
  s.limit = m => { if (m < max) { max = m; size(); } };
  s.paint = () => { if (!s.w) return; ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); ctx.imageSmoothingQuality = 'high'; draw(ctx, s.w, s.h); };
  s.ro = new ResizeObserver(() => requestAnimationFrame(size)); s.ro.observe(canvas);
  s.io = new IntersectionObserver(e => { s.on = e[e.length - 1].isIntersecting; if (s.on) s.paint(); s.toggle && s.toggle(s.on); }, { rootMargin: '80px' }); s.io.observe(canvas);
  return s;
}

// ---------- лента: полосы сжаты, под бегунком открыт кадр ----------
// films идут встык; p — положение бегунка 0…1; open — насколько раскрыто окно 0…1
export function paintStrip(ctx, w, h, films, p, open = 1, { line = true, maxShare = .62, x0 = 0, y0 = 0 } = {}) {
  const K = films.length; if (!K) return null;
  const u0 = Math.min(.99999, Math.max(0, p)), k = Math.min(K - 1, Math.floor(u0 * K)), film = films[k], t = u0 * K - k;
  const ww = Math.min(h * film.ratio, w * maxShare) * open, xl = u0 * (w - ww), xr = xl + ww, T = K * N, pow = 1 + .75 * open;
  // границы полос: рядом с окном они шире, к краям сжимаются
  const left = u => xl * (1 - Math.pow(1 - u / u0, 1 / pow)), right = u => xr + (w - xr) * Math.pow((u - u0) / (1 - u0), 1 / pow);
  ctx.imageSmoothingQuality = 'low'; // полосы сжаты в разы, мягкость не нужна
  const put = (j, xa, xb) => films[Math.floor(j / N)].slice(ctx, j % N, x0 + xa, y0, xb - xa + .6, h);
  let from = null; // самые узкие полосы у краёв склеиваем: глазу всё равно, а рисовать вдвое меньше
  for (let j = 0; j < T; j++) {
    const a = j / T, b = (j + 1) / T;
    if (a < u0 && b > u0) { put(j, from ?? left(a), xl); from = null; put(j, xr, right(b)); continue; }
    const f = b <= u0 ? left : right, xa = from ?? f(a), xb = f(b);
    if (xb - xa < 1.6 && (j + 1) % N && !((j + 1) / T > u0 && a < u0)) { from = xa; continue; }
    from = null; put(j, xa, xb);
  }
  ctx.imageSmoothingQuality = 'high';
  if (ww > 1) film.frame(ctx, t, x0 + xl, y0, ww, h);
  const px = u0 * w;
  if (line) { ctx.fillStyle = theme.acc; ctx.fillRect(x0 + px - 1, y0, 2, h); }
  return { film, k, t, xl, xr, px };
}
