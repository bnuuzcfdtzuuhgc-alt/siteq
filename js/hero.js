import { filmOf, stage, paintStrip } from './film.js';
import { KLine } from './playhead.js';
import { L } from './i18n.js';
import { filler, say, slug } from './data.js';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = x => 1 - Math.pow(1 - x, 4);

export function hero(works, go) {
  const root = document.querySelector('.hero'), cv = root.querySelector('canvas'), wrap = root.querySelector('.strip'), line = root.querySelector('.hero-line'), tag = root.querySelector('.hero-tag');
  const ka = new KLine(root.querySelector('[data-k="h1.a"]'), L.t('h1.a')), kb = new KLine(root.querySelector('[data-k="h1.b"]'), L.t('h1.b'));
  L.on(() => { ka.set(L.t('h1.a')); kb.set(L.t('h1.b')); st.paint(); });
  let films = [];
  const held = () => document.documentElement.classList.contains('pre-hold'), after = held(); // прелоадер ещё на экране
  let p = still || after ? .3 : .06, q = .3, open = still ? 1 : 0, t0 = 0, mode = 'intro', dir = 1, idleAt = 0, raf = 0, last = 0, info = null, name = null, slow = 16, lag = 0, drawn = false;
  const st = stage(cv, (c, w, h) => {
    info = paintStrip(c, w, h, films, p, open, { maxShare: w < 700 ? .72 : .6 }); if (!info) return;
    const x = (info.px).toFixed(1); line.style.transform = `translate3d(${x}px,0,0)`;
    const w2 = info.film.work, label = w2.art ? '' : say(w2.title); if (label !== name) { name = label; tag.textContent = label; wrap.setAttribute('aria-valuetext', label || ' '); }
    const tw = tag.offsetWidth; tag.style.transform = `translate3d(${Math.max(0, Math.min(w - tw, info.xl)).toFixed(1)}px,0,0)`;
    wrap.setAttribute('aria-valuenow', Math.round(p * 100));
    ka.p = kb.p = p; ka.draw(); kb.draw();
  }, { max: 1.75 });
  const set = list => { films = (list.length >= 3 ? [...list.filter(w => w.featured), ...list.filter(w => !w.featured)].slice(0, 10) : [...list, ...filler().slice(0, 9 - list.length)]).map(filmOf); films.forEach(f => { f.subs.add(() => { if (!raf) st.paint(); }); f.prepare(); }); st.paint(); };
  set(works); Promise.race([Promise.all(films.slice(0, 5).map(f => f.prepare())), new Promise(r => setTimeout(r, 1800))]).then(() => { drawn = false; dispatchEvent(new Event('aic-hero')); });

  function tick(now) {
    raf = 0; if (!st.on) return; const dt = Math.min(50, now - last || 16); last = now;
    slow = slow * .95 + dt * .05; if (slow > 26 && ++lag === 40) st.limit(1); // слабая машина: рисуем вдвое меньше точек
    if (mode === 'intro') { t0 ||= now; if (held()) { t0 = 0; last = 0; raf = requestAnimationFrame(tick); if (!drawn) { drawn = true; st.paint(); } return; } const k = Math.min(1, (now - t0) / 1500); open = ease(k); if (!after) p = .06 + .24 * ease(k); if (k === 1) { mode = 'drift'; } }
    else if (mode === 'drift') { p += dir * dt / 95000; if (p > .97) dir = -1; if (p < .03) dir = 1; }
    else { p += (q - p) * (1 - Math.pow(.86, dt / 16)); if (idleAt && now > idleAt && Math.abs(q - p) < .002) { idleAt = 0; if (!still) mode = 'drift'; } }
    st.paint(); if (mode !== 'hand' || idleAt || Math.abs(q - p) > .0004) raf = requestAnimationFrame(tick);
  }
  const run = () => { if (!raf && st.on) { last = 0; raf = requestAnimationFrame(tick); } };
  st.toggle = on => on && (!still || mode === 'hand') && run();

  const at = e => { const r = wrap.getBoundingClientRect(); return Math.min(.999, Math.max(0, (e.clientX - r.left) / r.width)); };
  const take = v => { q = v; mode = 'hand'; open = 1; idleAt = 0; root.classList.add('touched'); if (still) { p = q; st.paint(); } else run(); };
  let down = null;
  root.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') take(at(e)); else if (down) take(at(e)); });
  root.addEventListener('pointerleave', () => { if (mode === 'hand') { idleAt = performance.now() + 900; run(); } });
  wrap.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; if (e.pointerType !== 'mouse') take(at(e)); });
  addEventListener('pointerup', () => { if (down && mode === 'hand' && !matchMedia('(hover:hover)').matches) { idleAt = performance.now() + 1500; run(); } setTimeout(() => { down = null; }); });
  addEventListener('pointercancel', () => { down = null; });
  const enter = () => { const w = info && info.film.work; if (w && !w.art) go(slug(w), cv); };
  wrap.addEventListener('click', e => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return; enter(); });
  wrap.addEventListener('keydown', e => { const d = { ArrowRight: .02, ArrowLeft: -.02, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); take(Math.min(.999, Math.max(0, (mode === 'hand' ? q : p) + d))); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enter(); } });
}
