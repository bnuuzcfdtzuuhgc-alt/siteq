import { filmOf, stage, paintStrip } from './film.js';
import { KLine } from './playhead.js';
import { L } from './i18n.js';
import { say, slug } from './data.js';
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hover = matchMedia('(hover:hover) and (pointer:fine)').matches;
export const small = () => innerWidth < 760;
export const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; k === 'class' ? e.className = v : k === 'style' ? e.style.cssText = v : k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter(x => x != null && x !== '')); return e; };

// тексты работ на двух языках: при смене языка обновляются на месте
const binds = new Set();
export const tx = (el, fn) => { el.textContent = fn(); binds.add([el, fn]); return el; };
export const kx = (line, fn) => { binds.add([line, fn]); return line; };
L.on(() => binds.forEach(b => { const [o, fn] = b, el = o.el || o; if (!el.isConnected) { binds.delete(b); return; } o.el ? o.set(fn()) : o.textContent = fn(); }));

// цвет текста на фоне работы: берём её краску, если читается, иначе чёрный или белый
const lum = c => { const v = [1, 3, 5].map(i => { const x = parseInt(c.slice(i, i + 2), 16) / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
const con = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
export const ground = f => { const bg = f.bg; let ink = f.ink; if (!/^#/.test(ink || '') || con(bg, ink) < 4.5) ink = con(bg, '#111111') > con(bg, '#ffffff') ? '#111111' : '#ffffff'; return `--g:${bg};--gi:${ink}`; };

// ---------- обновление по прокрутке ----------
const live = new Set(); let raf = 0;
const flush = () => { raf = 0; let more = false; live.forEach(f => { if (f()) more = true; }); if (more) ask(); };
export const ask = () => { if (!raf) raf = requestAnimationFrame(flush); };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
export const onFrame = f => { live.add(f); ask(); return () => live.delete(f); };
export const through = el => { const r = el.getBoundingClientRect(); return Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height))); };
const inView = el => { const r = el.getBoundingClientRect(); return r.bottom > -60 && r.top < innerHeight + 60; };

// ---------- экран: играет сам, пока виден ----------
export function screen(work, { cls = '', sound = false, eager = false } = {}) {
  const f = filmOf(work), r = f.ratio, box = h('div', { class: 'scr ' + cls, style: `--r:${r.toFixed(4)}` });
  if (work.video) {
    const v = h('video', { playsinline: true, muted: !sound, loop: !sound, preload: eager ? 'metadata' : 'none', poster: work.poster || null, src: work.video, 'aria-label': work.alt || called(work) }); v.muted = !sound; box.append(v); box.video = v;
    v.addEventListener('error', () => { if (work.poster) v.replaceWith(h('img', { src: work.poster, alt: work.alt || called(work) })); }, { once: true });
    if (!still) { const o = new IntersectionObserver(e => e.forEach(x => x.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: .35 }); o.observe(v); }
  } else if (!work.scene && work.stills.length === 1) { const i = h('img', { src: work.stills[0], alt: work.alt || called(work), loading: eager ? null : 'lazy', decoding: 'async' }), fit = () => i.naturalWidth && box.style.setProperty('--r', (i.naturalWidth / i.naturalHeight).toFixed(4)); i.addEventListener('load', fit); fit(); box.append(i); }
  else {
    const c = h('canvas', { role: 'img', 'aria-label': work.alt || called(work) }), len = work.scene ? 7000 : Math.max(1, work.stills.length) * 1300; box.append(c); box.t = .35; box.playing = !still;
    let id = 0, last = 0; const s = stage(c, (x, w, hh) => f.frame(x, box.t, 0, 0, w, hh)); f.subs.add(s.paint); f.prepare().then(s.paint);
    const loop = n => { id = 0; if (!s.on || !box.playing) { last = 0; return; } box.t = (box.t + (last ? Math.min(60, n - last) : 0) / len) % 1; last = n; s.paint(); box.ontime && box.ontime(box.t); id = requestAnimationFrame(loop); };
    box.kick = () => { if (!id) id = requestAnimationFrame(loop); }; s.toggle = on => on && box.playing && box.kick(); box.paint = s.paint;
  }
  return box;
}
const link = (w, cls, ...kids) => h('a', { class: cls, 'aria-label': say(w.title) ? null : called(w), href: '#' + slug(w), 'data-w': slug(w) }, ...kids);
export const called = w => say(w.title) || L.t('type.' + w.type); // для читалок экрана, если названия нет
const name = w => say(w.title) ? tx(h('span'), () => say(w.title)) : null;
const short = w => say(w.task) ? tx(h('small'), () => say(w.task)) : null;
const cap = w => say(w.title) || say(w.task) ? h('span', { class: 'tile-n' }, name(w), short(w)) : null;
const more = w => link(w, 'btn', h('span', { 'data-t': 'open' }, L.t('open')), tx(h('span', { class: 'sr' }), () => ' ' + called(w)));
const blurb = w => say(w.task) || say(w.idea);

function scrub(el, cb) { // время ведёт мышь, без мыши — прокрутка
  let over = null; if (hover) { el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); over = Math.min(.999, Math.max(0, (e.clientX - r.left) / r.width)); ask(); }); el.addEventListener('pointerleave', () => { over = null; ask(); }); }
  let v = null; onFrame(() => { if (!inView(el)) return false; const q = over ?? through(el), d = v == null ? 0 : q - v; if (v != null && Math.abs(d) < .0008) return false; v = v == null || still ? q : v + d * .16; cb(v); return Math.abs(q - v) > .0008; });
}

// ---------- ИЗБРАННОЕ: каждая работа — разворот в своём цвете, три композиции по очереди ----------
export function selected(root, works) {
  works.forEach((w, i) => {
    const f = filmOf(w), kind = ['stand', 'phases', 'half'][i % 3], named = !!say(w.title), k = named ? h('h3', { class: 'sp-k' }) : null, canv = [], cell = (cls, off) => { const c = h('canvas', { 'aria-hidden': 'true' }); canv.push({ c, off }); return link(w, 'sp-f ' + cls, c); };
    f.prepare(); const text = h('div', { class: 'sp-t' }, blurb(w) ? tx(h('p'), () => blurb(w)) : null, more(w)); let art, band = null;
    if (kind === 'stand') art = h('article', { class: 'sp stand' + (named ? '' : ' bare') }, k, h('div', { class: 'sp-side' }, cell('s1', .3), cell('s2', .62)), cell('main', 0), text);
    else if (kind === 'phases') art = h('article', { class: 'sp phases' }, h('div', { class: 'sp-row' }, [0, 1, 2, 3, 4, 5, 6].map(n => cell('ph', n * .105))), k, text);
    else { const c = h('canvas', { 'aria-hidden': 'true' }); band = { c, p: 0 }; art = h('article', { class: 'sp half' }, cell('main', 0), h('div', { class: 'sp-r' }, k, h('div', { class: 'sp-band' }, c), text)); }
    art.style.cssText = ground(f) + `;--r:${f.ratio.toFixed(4)}`; root.append(art);
    canv.forEach(o => { o.t = .4 + o.off; o.s = stage(o.c, (x, W, H) => f.frame(x, o.t % 1, 0, 0, W, H)); f.subs.add(() => o.s.on && o.s.paint()); o.s.toggle = on => on && o.s.paint(); });
    if (band) { band.s = stage(band.c, (x, W, H) => paintStrip(x, W, H, [f], band.p, 0)); f.subs.add(() => band.s.on && band.s.paint()); }
    const line = k && kx(new KLine(k, say(w.title)), () => say(w.title));
    scrub(art, v => { canv.forEach(o => { o.t = Math.min(.999, Math.max(0, v)) * (kind === 'phases' ? .5 : 1) + o.off; if (o.s.on) o.s.paint(); }); if (band) { band.p = v; if (band.s.on) band.s.paint(); } if (line) { line.p = v; line.draw(); } });
  });
}

// ---------- ИИ-ВИДЕО: строки-ленты, под рукой строка раскрывается ----------
export function bars(root, works) {
  const items = works.map(w => {
    const f = filmOf(w), c = h('canvas', { 'aria-hidden': 'true' }), text = say(w.title) || say(w.task), a = link(w, 'bar' + (text ? '' : ' bare'), text ? h('span', { class: 'bar-n' }, name(w), short(w)) : null, h('span', { class: 'bar-c' }, c)), li = h('li', {}, a); root.append(li); f.prepare();
    const o = { li, a, f, open: 0, to: 0, p: .3, q: .3 }; o.s = stage(c, (x, W, H) => paintStrip(x, W, H, [f], o.p, o.open, { maxShare: .82, line: o.open > .05 })); f.subs.add(() => o.s.on && o.s.paint()); o.s.toggle = on => on && ask(); return o;
  });
  root.style.setProperty('--n', items.length);
  const pick = o => { items.forEach(x => { x.to = x === o ? 1 : 0; x.li.classList.toggle('on', x === o); }); ask(); };
  items.forEach(o => {
    if (hover) { o.a.addEventListener('pointerenter', () => pick(o)); o.a.addEventListener('pointermove', e => { const r = o.s.ctx.canvas.getBoundingClientRect(); o.q = Math.min(.999, Math.max(0, (e.clientX - r.left) / r.width)); ask(); }); }
    o.a.addEventListener('focus', () => { if (o.a.matches(':focus-visible')) pick(o); });
    onFrame(() => { if (!o.s.on) return false; if (!hover || small()) { o.to = 1; o.q = Math.min(.95, Math.max(.05, through(o.li) * 1.3 - .15)); } const e = still ? 1 : .15; o.open += (o.to - o.open) * e; o.p += (o.q - o.p) * e; o.s.paint(); return Math.abs(o.to - o.open) > .002 || Math.abs(o.q - o.p) > .001; });
  });
  if (items[0]) pick(items[0]);
}

// ---------- МОУШН: стена кадров разного масштаба ----------
export function wall(root, works) { // три колонки разной ширины, работа идёт в самую короткую
  const W = [5, 4, 3], cols = W.map(() => h('ul')), H = [0, .9, .35];
  works.forEach((w, i) => { const r = filmOf(w).ratio, k = i < 3 ? i : H.indexOf(Math.min(...H)); H[k] += W[k] / r + .8; cols[k].append(h('li', { style: `--r:${r.toFixed(4)};order:${i}` }, link(w, 'tile', screen(w), cap(w)))); });
  root.append(...cols.filter(c => c.children.length));
}

// ---------- РЕКЛАМА: кадр и разбор рядом ----------
export const lead = w => say(w.task) ? tx(h('p', { class: 'lead' }), () => say(w.task)) : null; // коротко о проекте
export const facts = (w, keys = ['idea', 'result']) => { const d = keys.filter(k => say(w[k])).map(k => h('div', {}, h('dt', { 'data-t': k }, L.t(k)), tx(h('dd'), () => say(w[k])))); return d.length ? h('dl', { class: 'facts' }, d) : null; };
export function cases(root, works) {
  works.forEach(w => { const f = filmOf(w), css = () => ground(f) + `;--r:${f.ratio.toFixed(4)}`, text = say(w.title) || say(w.task) || say(w.idea), li = h('li', { class: text ? null : 'bare', style: css() }, link(w, 'case-f', screen(w)), h('div', { class: 'case-t' }, say(w.title) ? tx(h('h3'), () => say(w.title)) : null, lead(w), facts(w), more(w))); f.subs.add(() => { const v = css(); if (li._c !== v) { li._c = v; li.style.cssText = v; } }); f.prepare(); root.append(li); });
}

// ---------- ЭКСПЕРИМЕНТЫ: ряд, который листается вбок ----------
export function row(root, works) {
  const list = h('ul', { class: 'row', tabindex: 0, 'aria-label': L.t('sec.experimental') }, works.map(w => h('li', { style: `--r:${filmOf(w).ratio.toFixed(4)}` }, link(w, 'tile', screen(w), cap(w))))); root.append(list);
  if (hover) { let d = null, moved = 0; list.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { d = { x: e.clientX, s: list.scrollLeft }; moved = 0; } }); addEventListener('pointermove', e => { if (!d) return; moved = Math.abs(e.clientX - d.x); if (moved > 5) { list.classList.add('drag'); list.scrollLeft = d.s - (e.clientX - d.x); } }); addEventListener('pointerup', () => { d = null; list.classList.remove('drag'); }); list.addEventListener('click', e => { if (moved > 5) { e.preventDefault(); e.stopPropagation(); } }, true); list.addEventListener('dragstart', e => e.preventDefault()); }
}
