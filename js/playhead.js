// Растягивающийся набор. Строка всегда занимает всю ширину блока; буква под бегунком раскрывается, остальные сжимаются.
const WD = [50, 75, 100, 150, 200], adv = new Map();
let probe;
const cl = (v, a, b) => Math.min(b, Math.max(a, v));
function measure(ch) {
  if (adv.has(ch)) return adv.get(ch);
  if (!probe) { probe = document.createElement('span'); probe.className = 'k-probe'; probe.setAttribute('aria-hidden', 'true'); document.body.append(probe); }
  const a = WD.map(w => { probe.style.fontVariationSettings = `"wdth" ${w}`; probe.textContent = (ch === ' ' ? '\u00a0' : ch).repeat(10); return probe.getBoundingClientRect().width / 1000; });
  adv.set(ch, a); return a;
}
const at = (a, w) => { let i = 0; while (i < 3 && w > WD[i + 1]) i++; const f = (w - WD[i]) / (WD[i + 1] - WD[i]); return a[i] + (a[i + 1] - a[i]) * f; };

const lines = new Set();
export class KLine {
  constructor(el, text) { this.el = el; el.classList.add('k'); this.p = .5; this.q = .5; this.amp = 1; this.set(text ?? el.textContent.trim()); lines.add(this); this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(el); }
  set(text) {
    if (text === this.text) return; this.text = text; this.el.textContent = '';
    const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = text + ' '; this.box = document.createElement('span'); this.box.className = 'k-in'; this.box.setAttribute('aria-hidden', 'true'); this.el.append(sr, this.box);
    this.L = [...text].map(ch => { const s = document.createElement('span'); s.textContent = ch === ' ' ? '\u00a0' : ch; this.box.append(s); return { s, a: measure(ch), w: 0 }; }); this.C = 0; this.fit();
  }
  fit() {
    const C = this.el.clientWidth; if (!C || !this.L.length) return; const sum = w => this.L.reduce((n, l) => n + at(l.a, w), 0);
    this.el.style.fontSize = ''; const target = parseFloat(getComputedStyle(this.el).fontSize);
    this.fs = cl(target, C / sum(165), C / sum(62)); this.el.style.fontSize = this.fs + 'px'; this.C = C; this.draw(true);
  }
  draw(force) {
    if (!this.C) return; const { L, C, fs } = this, p = this.p * C; let x = 0;
    const cen = L.map(l => { const w = l.px || C / L.length, c = x + w / 2; x += w; return c; }), s = C * .15;
    const f = cen.map(c => 1 + 1.5 * this.amp * Math.exp(-((c - p) ** 2) / (2 * s * s)));
    const tot = b => L.reduce((n, l, i) => n + at(l.a, cl(b * f[i], 50, 200)) * fs, 0);
    let lo = 15, hi = 220; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; tot(m) > C ? hi = m : lo = m; }
    L.forEach((l, i) => { const w = cl(lo * f[i], 50, 200); l.px = at(l.a, w) * fs; if (force || Math.abs(w - l.w) > .3) { l.w = w; l.s.style.fontVariationSettings = `"wdth" ${w.toFixed(1)}`; } });
  }
  to(p) { this.q = p; }
  step() { const d = this.q - this.p; if (Math.abs(d) < .0006) return false; this.p += d * .14; this.draw(); return true; }
  destroy() { this.ro.disconnect(); lines.delete(this); }
}
