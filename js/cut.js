// ПЕРЕХОДЫ: следующий раздел поднимается полосами, как лента под бегунком: у линии полосы широкие и идут первыми, к краям сжимаются
import { onFrame, still, small } from './works.js';
import { painter, SKY } from './man.js';
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };

export function cut(sec, P = .3) {
  if (still || sec.querySelector(':scope > .cut')) return; const box = document.createElement('div'); box.className = 'cut'; box.setAttribute('aria-hidden', 'true');
  const n = small() ? 13 : 27, edge = u => u < P ? P * (1 - Math.pow(1 - u / P, .56)) : P + (1 - P) * Math.pow((u - P) / (1 - P), 1.7), bars = [];
  for (let i = 0; i < n; i++) { const a = edge(i / n), b = edge((i + 1) / n), e = document.createElement('i'), m = (a + b) / 2, d = m < P ? (P - m) / P * .72 : (m - P) / (1 - P); e.style.cssText = `left:${(a * 100).toFixed(3)}%;width:calc(${((b - a) * 100).toFixed(3)}% + 1px)`; box.append(e); bars.push({ e, d, v: -1 }); }
  sec.prepend(box);
  onFrame(() => { const t = sec.getBoundingClientRect().top; if (t > innerHeight * 1.02 || t < -innerHeight * .4) return false; const p = cl((innerHeight - t) / (innerHeight * .8)); bars.forEach(b => { const v = sm(p * 1.9 - b.d * .9); if (Math.abs(v - b.v) > .002) { b.v = v; b.e.style.transform = `scaleY(${v.toFixed(4)})`; } }); return false; });
}

// цвет раздела: фон, текст и второстепенный текст меняются вместе
const lum = c => { const v = [1, 3, 5].map(i => { const x = parseInt(c.slice(i, i + 2), 16) / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
export const tone = (sec, bg) => { const l = lum(bg), ink = (l + .05) / .056 > 1.05 / (l + .05) ? '#17171c' : '#ffffff'; sec.classList.add('tone'); sec.style.setProperty('--bg', bg); sec.style.setProperty('--ink', ink); sec.style.setProperty('--mut', ink); };

// ГЕРОЙ В «ОБО МНЕ»: идёт по дороге ровно настолько, насколько прокрутили. Назад — плёнка крутится обратно
export function stroll(sec) {
  tone(sec, SKY); const cv = document.createElement('canvas'); cv.className = 'stroll'; cv.setAttribute('aria-hidden', 'true'); sec.append(cv);
  const c = cv.getContext('2d'), { man, world } = painter(c); let W = 0, H = 0, x = null, px = -1;
  const draw = () => { const S = H / .74, u = S * .5625, gy = H * .84, pos = x * (W + u * 1.4) - u * .7; world(W, H, S, gy, 0, 1, 1, false); c.save(); c.translate(pos, gy); man(S, pos / (.96 * u) * Math.PI * 2, 3); c.restore(); };
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; if (!W) return; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); if (x == null) x = .5; draw(); }; new ResizeObserver(size).observe(cv);
  if (!still) onFrame(() => { const r = cv.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0 || !W) return false; const q = cl((innerHeight - r.top) / (innerHeight + r.height * .6)), d = q - (x ?? q); x = px < 0 ? q : x + d * .14; px = 1; draw(); return Math.abs(d) > .0006; });
}
