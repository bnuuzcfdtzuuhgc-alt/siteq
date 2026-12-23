// ПРЕЛОАДЕР: слова сменяются под бегунком, пока грузятся шрифт и работы, потом экран раскрывается от линии.
// Один раз за визит. Решение показать или нет принимает theme.js до отрисовки
import { KLine } from './playhead.js';
import { L } from './i18n.js';
const root = document.documentElement, box = document.getElementById('pre');
if (box && root.classList.contains('pre-on')) {
  const word = box.querySelector('b'), line = box.querySelector('i'), ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, cl = v => Math.min(1, Math.max(0, v)), t0 = performance.now(), END = .3;
  let k = null, t1 = 0, load = .12, p = 0, last = -1, back = 0, open = 0, last0 = t0, done = false; const words = [];
  const font = Promise.race([Promise.all(['A', 'Я'].map(x => document.fonts.load('800 100px "Science Gothic"', x))).then(() => true), new Promise(r => setTimeout(() => r(false), 2600))]), data = Promise.race([window.AIC_BOOT || Promise.resolve(null), new Promise(r => setTimeout(r, 2600))]);
  font.then(() => { load += .28; }); data.then(d => { load += .3; const s = d && d[2]; if (s && s.texts) L.patch(s.texts, s.lang); else if (s) L.patch(null, s.lang); });
  const hero = new Promise(r => { addEventListener('aic-hero', r, { once: true }); setTimeout(r, 3400); }); hero.then(() => { load = 1; });
  // слова начинаем, как только есть шрифт; данные ждём не дольше 0,45 с, чтобы взять слова из админки
  Promise.all([font, Promise.race([data, new Promise(r => setTimeout(r, 450))])]).then(([ok]) => { t1 = performance.now(); if (!ok) return; words.push(...L.t('pre').split(/[\s,]+/).filter(Boolean).slice(0, 8)); k = new KLine(word, words[0] || 'AI CRAFTS'); word.style.opacity = 1; });
  const finish = () => { if (done) return; done = true; root.classList.remove('pre-on'); box.remove(); k && k.destroy(); try { sessionStorage.setItem('aic-pre', '1'); } catch { /* не критично */ } };
  const go = now => {
    const dt = Math.min(60, now - last0); last0 = now;
    if (!back) { p = t1 ? Math.min(1, p + Math.max(0, Math.min(load, (now - t1) / 1050) - p) * (1 - Math.pow(.84, dt / 16)) + .00025 * dt) : .05 * (1 - Math.exp(-(now - t0) / 500)); if (p > .985) { p = 1; back = now; if (k) k.set('AI CRAFTS'); } else if (k) { const i = Math.min(words.length - 1, Math.floor(p * words.length)); if (i !== last && i >= 0) { last = i; k.set(words[i]); } } }
    let x = p; if (back) { x = 1 - (1 - END) * ease(cl((now - back) / 520)); if (now - back > 580 && !open) { open = now; box.classList.add('go'); root.classList.remove('pre-hold'); dispatchEvent(new Event('aic-open')); } }
    line.style.transform = `translate3d(${(x * innerWidth).toFixed(1)}px,0,0)`; if (k) { k.p = x; k.draw(); }
    if (open) { const e = ease(cl((now - open) / 800)), a = END * (1 - e) * 100, b = 100 - (1 - END) * (1 - e) * 100; box.style.clipPath = `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${a}% 0,${a}% 100%,${b}% 100%,${b}% 0,${a}% 0)`; if (e >= 1) return finish(); }
    requestAnimationFrame(go);
  };
  requestAnimationFrame(go); setTimeout(finish, 7000);
}
