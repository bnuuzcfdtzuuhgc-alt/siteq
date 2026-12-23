// Страница работы: открывается по адресу #w-…, закрывается кнопкой «Назад»
import { filmOf, stage, paintStrip, theme } from './film.js';
import { KLine } from './playhead.js';
import { L } from './i18n.js';
import { say, slug } from './data.js';
import { h, screen, ground, facts, lead, called, still } from './works.js';
const dlg = document.getElementById('project');
let line, nextLine, off = [];

export function show(work, all) {
  off.forEach(f => f()); off = []; [line, nextLine].forEach(k => k && k.destroy());
  const f = filmOf(work), i = all.indexOf(work), next = all[(i + 1) % all.length]; const paint = () => { const v = ground(f) + `;--r:${f.ratio.toFixed(4)}`; if (dlg._c !== v) { dlg._c = v; dlg.style.cssText = v; } }; dlg._c = ''; paint(); f.subs.add(paint); off.push(() => f.subs.delete(paint)); f.prepare();
  const named = !!say(work.title), k = h('h2', { class: named ? 'pr-k' : 'sr', id: 'pr-h' }), box = h('div', { class: 'pr-in' });
  const back = h('a', { class: 'btn', href: '#', 'data-close': true }, h('span', { 'data-t': 'back' }, L.t('back')));
  box.append(h('header', { class: 'pr-top' }, back), k);

  if (work.slides && work.slides.length > 1) box.append(h('ul', { class: 'pr-slides' }, work.slides.map((s, n) => h('li', {}, h('img', { src: s, alt: `${called(work)}, ${n + 1}`, loading: n ? 'lazy' : null })))));
  else {
    const scr = screen(work, { cls: 'pr-scr', sound: !!work.video, eager: true }), wrapS = h('div', { class: 'pr-player' }, scr); box.append(wrapS);
    if (work.video || work.scene) { // лента вместо полосы прокрутки
      const c = h('canvas'), seek = h('div', { class: 'pr-seek', role: 'slider', tabindex: 0, 'aria-label': L.t('seek'), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, c), play = h('button', { class: 'btn', type: 'button' }), v = scr.video; let p = 0;
      const st = stage(c, (x, W, H) => { paintStrip(x, W, H, [f], p, 0, { line: false }); x.fillStyle = '#111'; x.fillRect(p * W - 3, 0, 6, H); x.fillStyle = theme.acc; x.fillRect(p * W - 2, 0, 4, H); }); f.subs.add(st.paint); off.push(() => f.subs.delete(st.paint));
      const lab = () => { const on = v ? !v.paused : scr.playing; play.textContent = L.t(on ? 'pause' : 'play'); };
      const upd = t => { p = t; st.paint(); seek.setAttribute('aria-valuenow', Math.round(t * 100)); };
      const to = t => { t = Math.min(.999, Math.max(0, t)); if (v) { if (v.duration) v.currentTime = t * v.duration; } else { scr.t = t; scr.paint(); } upd(t); };
      const tog = () => { if (v) v.paused ? v.play().catch(() => {}) : v.pause(); else { scr.playing = !scr.playing; scr.playing && scr.kick(); } lab(); };
      play.addEventListener('click', tog); scr.addEventListener('click', tog);
      if (v) { ['play', 'pause'].forEach(e => v.addEventListener(e, lab)); let id = 0; const loop = () => { if (v.duration) upd(v.currentTime / v.duration); id = v.paused || !v.isConnected ? 0 : requestAnimationFrame(loop); }; v.addEventListener('play', () => { if (!id) loop(); }); v.addEventListener('timeupdate', () => v.duration && upd(v.currentTime / v.duration)); } else { scr.ontime = upd; upd(scr.t); }
      const px = e => { const r = seek.getBoundingClientRect(); to((e.clientX - r.left) / r.width); }; seek.addEventListener('pointerdown', e => { seek.setPointerCapture(e.pointerId); px(e); }); seek.addEventListener('pointermove', e => { if (e.buttons || seek.hasPointerCapture(e.pointerId)) px(e); });
      seek.addEventListener('keydown', e => { const d = { ArrowRight: .03, ArrowLeft: -.03 }[e.key]; if (d) { e.preventDefault(); to(p + d); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tog(); } });
      box.append(h('div', { class: 'pr-ctl' }, play, seek)); lab();
    }
  }
  const meta = h('dl', { class: 'facts meta' }, h('div', {}, h('dt', { 'data-t': 'format' }, L.t('format')), h('dd', {}, L.t('type.' + work.type))), work.tools ? h('div', {}, h('dt', { 'data-t': 'made' }, L.t('made')), h('dd', {}, work.tools)) : null);
  box.append(h('div', { class: 'pr-text' }, h('div', { class: 'pr-say' }, lead(work), facts(work)), meta));
  if (work.scene || work.strip) box.append(h('div', { class: 'pr-phases', 'aria-hidden': 'true' }, [.06, .2, .34, .48, .62, .76, .9].map(t => { const c = h('canvas'); const s = stage(c, (x, W, H) => f.frame(x, t, 0, 0, W, H)); f.subs.add(s.paint); off.push(() => f.subs.delete(s.paint)); return c; })));
  if (next && next !== work) {
    const nf = filmOf(next), c = h('canvas', { 'aria-hidden': 'true' }), nk = h('span', { class: 'pr-nk' }); nf.prepare();
    box.append(h('a', { class: 'pr-next', href: '#' + slug(next), 'data-w': slug(next), style: ground(nf) }, h('span', { class: 'pr-nl', 'data-t': 'next' }, L.t('next')), nk, c));
    const s = stage(c, (x, W, H) => paintStrip(x, W, H, [nf], .5, 0, { line: false })); nf.subs.add(s.paint); off.push(() => nf.subs.delete(s.paint)); dlg._n = () => { nextLine = new KLine(nk, called(next)); };
  } else dlg._n = null;

  dlg.replaceChildren(box); if (!dlg.open) dlg.showModal(); dlg.focus({ preventScroll: true }); dlg.scrollTop = 0; document.documentElement.classList.add('lock');
  if (named) line = new KLine(k, say(work.title)); else { line = null; k.textContent = called(work); } dlg._n && dlg._n(); if (!line) return;
  if (!still) { line.p = 0; line.draw(); const t0 = performance.now(), go = n => { const x = Math.min(1, (n - t0) / 900); line.p = .5 * (1 - Math.pow(1 - x, 3)); line.draw(); if (x < 1 && dlg.open) requestAnimationFrame(go); }; requestAnimationFrame(go); }
  k.addEventListener('pointermove', e => { const r = k.getBoundingClientRect(); line.p = (e.clientX - r.left) / r.width; line.draw(); });
}
export function hide() { if (dlg.open) dlg.close(); dlg.replaceChildren(); off.forEach(f => f()); off = []; document.documentElement.classList.remove('lock'); }
export const isOpen = () => dlg.open;
dlg.addEventListener('cancel', e => { e.preventDefault(); dlg.dispatchEvent(new CustomEvent('leave')); });
export { dlg };
