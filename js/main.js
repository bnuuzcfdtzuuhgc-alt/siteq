import { L } from './i18n.js';
import { KLine } from './playhead.js';
import { hero } from './hero.js';
import { load, SECTIONS, slug, DEMO, TG, http } from './data.js';
import { sites as sitesOf } from './sites.js';
import { theme as paintTheme0, filmOf } from './film.js';
import { drum } from './drum.js';
import { cut, tone, stroll } from './cut.js';
import { bars, wall, cases, row, onFrame, through, still, ask } from './works.js';
import { show, hide, isOpen, dlg } from './project.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;
if (DEMO) $('.demo').hidden = false;

// тема и язык
const theme = $('.theme'), paintTheme = () => { const light = root.dataset.theme === 'light'; theme.setAttribute('aria-pressed', String(light)); $('meta[name=theme-color]').content = light ? '#ffffff' : '#161616'; };
theme.addEventListener('click', () => { root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'; try { localStorage.setItem('aic-theme', root.dataset.theme); } catch { /* не критично */ } paintTheme(); }); paintTheme();
$$('[data-lang]').forEach(b => b.addEventListener('click', () => L.set(b.dataset.lang)));

// меню на телефоне
const menu = $('#menu'), mb = $('.burger'), closeMenu = () => { if (menu.open) menu.close(); };
mb.addEventListener('click', () => { menu.showModal(); menu.focus(); }); menu.addEventListener('click', e => { if (e.target.closest('a,.menu-x')) closeMenu(); });

const fontReady = Promise.race([Promise.all(['A', 'Я'].map(x => document.fonts.load('800 100px "Science Gothic"', x))), new Promise(r => setTimeout(r, 2500))]);
const [{ works, sites, set }] = await Promise.all([load(), fontReady]);

// настройки из админки: тексты, контакты, цвет, порядок разделов
const S = set && typeof set === 'object' ? set : {}, acc = /^#[0-9a-f]{6}$/i.test(S.acc || '') ? S.acc : '#ffd400', n3 = [1, 3, 5].map(i => parseInt(acc.slice(i, i + 2), 16)), on = (n3[0] * 299 + n3[1] * 587 + n3[2] * 114) / 1000 > 140 ? '#111' : '#fff';
paintTheme0.acc = acc; root.style.setProperty('--acc', acc); root.style.setProperty('--on-acc', on);
let seen = null; try { seen = localStorage.getItem('aic-theme'); localStorage.setItem('aic-set', JSON.stringify({ acc, on, theme: S.theme })); } catch { /* не критично */ }
if (!seen && (S.theme === 'light' || S.theme === 'dark')) { root.dataset.theme = S.theme; paintTheme(); }
L.patch(S.texts, S.lang); L.apply();
const tg = http(S.telegram) || TG, handle = u => u.replace(/\/$/, '').split('/').pop();
$$('[data-tg]').forEach(a => { a.href = tg; }); $('#handle').textContent = '@' + handle(tg);
const extra = $('#extra'); if (http(S.instagram)) { const a = document.createElement('a'); a.href = http(S.instagram); a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Instagram'; extra.append(a); } if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(S.email || '')) { const a = document.createElement('a'); a.href = 'mailto:' + S.email; a.textContent = S.email; extra.append(a); }
const PARTS = ['selected', 'video', 'motion', 'commercial', 'sites', 'experimental', 'about'], order = [...new Set([...(Array.isArray(S.order) ? S.order : []).filter(x => PARTS.includes(x)), ...PARTS])], off = new Set(Array.isArray(S.off) ? S.off : []);
order.forEach(id => { $('main').insertBefore($('#' + id), $('#contact')); $$('.nav,.menu nav').forEach(nv => { const a = nv.querySelector(`[href="#${id}"]`), c = nv.querySelector('[href="#contact"]'); if (a) nv.insertBefore(a, c); }); });
if (off.has('about')) { $('#about').hidden = true; $$('[href="#about"]').forEach(a => { a.hidden = true; }); }
const bySlug = new Map(works.map(w => [slug(w), w]));
const sorted = [...works.filter(w => w.featured), ...works.filter(w => !w.featured)];

// адрес: #w-… открывает работу, остальное — обычные якоря
let from = 0;
const go = id => { location.hash = id; };
function route() {
  const w = bySlug.get(location.hash.slice(1)), act = () => { if (w) show(w, sorted); else if (isOpen()) { hide(); scrollTo({ top: from, behavior: 'instant' }); } };
  if (w && !isOpen()) from = scrollY; if (!w && !isOpen()) return;
  if (document.startViewTransition && !still) document.startViewTransition(act); else act();
}
const leave = () => { try { history.replaceState(null, '', location.pathname + location.search); } catch { location.hash = ''; } route(); };
dlg.addEventListener('leave', leave); dlg.addEventListener('click', e => { if (e.target.closest('[data-close]')) { e.preventDefault(); leave(); } });
addEventListener('hashchange', route);

hero(works, go);

// разделы: появляются, только если в них есть работы
const make = { video: bars, motion: wall, commercial: cases, experimental: row };
const heads = [], build = () => {
  const feat = sorted.filter(w => w.featured), pick = (feat.length > 2 ? feat : sorted).slice(0, 8); // отмечено меньше трёх — на барабане все
  const part = (id, list, fn) => { if (off.has(id)) list = []; const s = $('#' + id), b = $('.body', s); b.replaceChildren(); s.hidden = !list.length; $$(`[data-nav="${id}"]`).forEach(a => { a.hidden = !list.length; }); if (!list.length) return; fn(b, list); if (id !== 'sites') { const f = filmOf(list[0]), paint = () => /^#[0-9a-f]{6}$/i.test(f.bg) && tone(s, f.bg); paint(); f.subs.add(paint); } }; // раздел берёт цвет у своей первой работы
  part('selected', pick, drum); SECTIONS.forEach(id => part(id, works.filter(w => w.section === id), make[id])); part('sites', sites, sitesOf);
  stroll($('#about')); [...SECTIONS, 'selected', 'sites', 'about'].forEach(id => cut($('#' + id)));
}; build(); if ($('#selected').hidden) $('.skip').href = '#contact';
$$('.sec-k,.contact-k').forEach(e => { const k = new KLine(e, L.t(e.dataset.k)); heads.push([k, e.dataset.k]); let v = null; onFrame(() => { const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return false; const q = through(e); if (v != null && Math.abs(q - v) < .002) return false; v = q; k.p = q; k.draw(); return false; }); if (!still) e.addEventListener('pointermove', ev => { const r = e.getBoundingClientRect(); k.p = (ev.clientX - r.left) / r.width; k.draw(); }); });
L.on(() => { heads.forEach(([k, id]) => k.set(L.t(id))); if (isOpen()) show(bySlug.get(location.hash.slice(1)), sorted); });

// шапка: бегунок показывает место на странице
const tick = $('.hdr i'), hdr = $('.hdr'); let ly = 0;
onFrame(() => { const m = root.scrollHeight - innerHeight; tick.style.transform = `translateX(${m > 0 ? (scrollY / m * (innerWidth - 28)).toFixed(1) : 0}px)`; hdr.classList.toggle('off', scrollY > ly + 4 && scrollY > innerHeight * .7 ? true : scrollY < ly - 4 || scrollY < innerHeight * .7 ? false : hdr.classList.contains('off')); ly = scrollY; return false; });

// финал: линия бегунка раскрывается на весь экран
const con = $('#contact'), pan = $('.contact-in');
if (!still) onFrame(() => { const r = con.getBoundingClientRect(); if (r.top > innerHeight) return false; const k = Math.min(1, Math.max(0, (innerHeight * .55 - r.top) / (r.height - innerHeight * .75))), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; pan.style.clipPath = `inset(0 ${(100 - 30.2) * (1 - e)}% 0 ${30 * (1 - e)}%)`; return false; });
root.classList.add('ready'); ask(); if (location.hash) { bySlug.has(location.hash.slice(1)) ? route() : $(location.hash)?.scrollIntoView(); }
