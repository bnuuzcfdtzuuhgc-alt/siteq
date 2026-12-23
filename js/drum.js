// ЗООТРОП: кадры работ стоят на вращающемся барабане. Прокрутка крутит барабан,
// под бегунком кадр отрывается от него, выпрямляется и играет крупно.
import { filmOf, theme } from './film.js';
import { KLine } from './playhead.js';
import { L } from './i18n.js';
import { say, slug } from './data.js';
import { h, tx, kx, lead, called, ground, small, still, selected } from './works.js';

const VS = `#version 300 es
in vec2 a; uniform float ang,arc,R,D,tilt,open,f,asp,offy; uniform vec4 uv,box; uniform float zo; out vec2 t; out float s;
void main(){ float th=ang+(a.x-.5)*arc; vec3 q=vec3(R*sin(th),a.y,R*cos(th)); float c=cos(tilt),n=sin(tilt);
  vec3 r=vec3(q.x, q.y*c-q.z*n+R*n, q.y*n+q.z*c-(D+R*c)); vec3 o=vec3(box.x+(a.x-.5)*box.z, box.y+a.y*box.w, -zo);
  vec3 p=mix(r,o,open); s=mix(cos(th),1.,open); t=vec2(uv.x+a.x*uv.z, uv.y+(.5-a.y)*uv.w); gl_Position=vec4(p.x*f/asp, p.y*f-offy*p.z*(1.-open), -p.z*1.002-.1, -p.z); }`;
const FS = `#version 300 es
precision highp float; in vec2 t; in float s; uniform sampler2D tx; uniform vec3 g; uniform float dim,open; out vec4 o;
void main(){ vec3 c=texture(tx,t).rgb; float l=gl_FrontFacing?mix(.16,1.,smoothstep(-.05,.92,s)):.2+.16*smoothstep(0.,-1.,s); l=mix(l*dim,1.,open); o=vec4(mix(g,c,l),1.); }`;
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

// картинка для видеокарты: без разрешения сервера (CORS) её не отдать, поэтому вторая попытка мимо кэша
const clean = src => new Promise(ok => { const go = (u, last) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => last ? ok(null) : go(u + (u.includes('?') ? '&' : '?') + 'gl=1', true); i.src = u; }; go(src); });

export function drum(root, works) {
  const cv = h('canvas', { 'aria-hidden': 'true' }), gl = !still && works.length && cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return selected(root, works.slice(0, 6));
  const pin = h('div', { class: 'dr-pin' }), line = h('i', { class: 'dr-line', 'aria-hidden': 'true' }), hit = h('a', { class: 'dr-hit', tabindex: -1, 'aria-hidden': 'true', draggable: 'false' }), wrap = h('div', { class: 'dr', style: `--n:${works.length}` }, pin);
  const jump = h('ul', { class: 'dr-jump' }, works.map((w, i) => h('li', {}, tx(h('a', { href: '#' + slug(w), 'data-w': slug(w), onfocus: () => at(i) }), () => called(w)))));
  pin.append(cv, line, hit); root.append(jump, wrap);

  // ---------- программа ----------
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, P = gl.createProgram();
  gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { root.replaceChildren(); return selected(root, works.slice(0, 6)); }
  gl.useProgram(P); const U = {}; ['ang', 'arc', 'R', 'D', 'tilt', 'open', 'f', 'asp', 'offy', 'uv', 'box', 'zo', 'g', 'dim'].forEach(k => { U[k] = gl.getUniformLocation(P, k); });
  const SEG = 14, vb = []; for (let i = 0; i <= SEG; i++) vb.push(i / SEG, .5, i / SEG, -.5);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vb), gl.STATIC_DRAW); const al = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.DEPTH_TEST);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const mk = (src, mip) => { const t = gl.createTexture(); put(t, src, mip); return t; };
  const put = (t, src, mip) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (mip && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); };
  const flat = document.createElement('canvas'); flat.width = flat.height = 2;

  // ---------- работы ----------
  const phone = small(), CH = phone ? 300 : 420;
  const items = works.map((w, i) => {
    const f = filmOf(w), o = { w, f, i, r: cl(f.ratio, .56, 1.78), tex: null, n: 0, cols: 1, hi: new Map(), video: null, moving: !!(w.scene || (w.strip && w.strip.strip)) };
    const named = !!say(w.title), k = named ? h('h3', { class: 'dr-k' }) : null, d = lead(w);
    o.el = h('article', { class: 'dr-w', style: ground(f) }, k, h('div', { class: 'dr-row' }, d || h('span'), h('a', { class: 'btn', href: '#' + slug(w), 'data-w': slug(w) }, h('span', { 'data-t': 'open' }, L.t('open')), tx(h('span', { class: 'sr' }), () => ' ' + called(w))))); pin.append(o.el);
    if (k) o.k = kx(new KLine(k, say(w.title)), () => say(w.title));
    f.subs.add(() => { o.el.style.cssText = ground(f) + ';opacity:' + (o.op ?? 0) + ';visibility:' + (o.op > .02 ? 'visible' : 'hidden'); });
    f.prepare().then(() => load(o)); return o;
  });
  // кадры одной работы складываем в общую текстуру
  async function load(o) {
    const { f, w } = o; let im = [];
    if (w.scene) o.n = 12;
    else if (w.strip && w.strip.strip) { const s = await clean(w.strip.sheet || w.strip.strip); if (s) { o.sheet = s; o.n = 12; } }
    if (!o.n) { im = (await Promise.all(w.stills.slice(0, 6).map(clean))).filter(Boolean); if (!im.length) return; o.im = im; o.n = im.length; o.r = cl(im[0].naturalWidth / im[0].naturalHeight, .56, 1.78); o.moving = false; }
    const H = o.n === 1 ? CH * 2 : CH, W = Math.round(H * o.r); o.cols = Math.ceil(Math.sqrt(o.n)); o.rows = Math.ceil(o.n / o.cols);
    const c = document.createElement('canvas'), x = c.getContext('2d', { alpha: false }); c.width = W * o.cols; c.height = H * o.rows; x.imageSmoothingQuality = 'high';
    for (let i = 0; i < o.n; i++) {
      const X = i % o.cols * W, Y = Math.floor(i / o.cols) * H, t = (i + .5) / o.n; x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip();
      if (w.scene) f.frame(x, t, X, Y, W, H); else { let s = o.sheet || im[i], r = [0, 0, s.naturalWidth, s.naturalHeight]; if (o.sheet) { const m = w.strip, q = Math.min(m.n - 1, Math.floor(t * m.n)), cw = s.naturalWidth / m.cols, ch = s.naturalHeight / Math.ceil(m.n / m.cols); r = [q % m.cols * cw, Math.floor(q / m.cols) * ch, cw, ch]; } const k = Math.max(W / r[2], H / r[3]), a = W / k, b = H / k; x.drawImage(s, r[0] + (r[2] - a) / 2, r[1] + (r[3] - b) / 2, a, b, X, Y, W, H); }
      x.restore(); if (i % 4 === 3) await new Promise(r => setTimeout(r));
    }
    try { o.tex = mk(c, true); } catch { o.tex = null; } o.sheet = null; ring();
  }

  // ---------- барабан: что и в каком порядке на нём стоит ----------
  let panels = [], R = 2, st = [];
  function ring() {
    const G = .055, base = o => Math.max(3, Math.round(3.4 / o.r)); let m = 1; const len = q => items.reduce((n, o) => n + base(o) * q * (o.r + G), 0); while (len(m) < (phone ? 11 : 17) && m < 9) m++;
    const C = len(m); R = C / (2 * Math.PI); panels = []; st = []; let x = 0;
    items.forEach(o => { const n = base(o) * m, mid = Math.floor(n / 2); for (let j = 0; j < n; j++) { const c = (x + o.r / 2) / R; panels.push({ o, j: j - mid, ang: c, arc: o.r / R, main: j === mid }); if (j === mid) st.push(c); x += o.r + G; } });
  }
  ring();
  // какая часть текстуры видна на панели; у одиночной картинки соседние панели показывают её крупно
  const cell = (o, j, time) => {
    if (o.n === 1) { const z = j ? .52 : 1, a = Math.abs(j) % 2; return j ? [j < 0 ? .04 : .44, a ? .06 : .42, z, z] : [0, 0, 1, 1]; }
    const q = (((j + (o.moving ? Math.floor(time / 110) : 0)) % o.n) + o.n) % o.n, e = .0015; return [q % o.cols / o.cols + e, Math.floor(q / o.cols) / o.rows + e, 1 / o.cols - 2 * e, 1 / o.rows - 2 * e];
  };
  // крупный кадр: само видео, картинка целиком или рисованная сцена
  let vid = null;
  function big(o, time) {
    if (o.w.video) {
      if (!vid || vid.o !== o) { if (vid) { vid.v.pause(); vid.v.removeAttribute('src'); vid.v.load(); } const v = document.createElement('video'); v.crossOrigin = 'anonymous'; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = o.w.video; v.play().catch(() => {}); vid = { o, v, t: o.vt ||= gl.createTexture(), ok: false, last: -1 }; }
      const v = vid.v; if (v.readyState >= 2 && v.currentTime !== vid.last) { try { put(vid.t, v, false); vid.ok = true; vid.last = v.currentTime; } catch { /* видео без CORS: останутся кадры ленты */ } } if (v.paused && v.readyState >= 2) v.play().catch(() => {});
      return vid.ok ? vid.t : null;
    }
    if (o.w.scene) { const c = o.sc ||= Object.assign(document.createElement('canvas'), { height: 760, width: Math.round(760 * o.r) }), x = o.sx ||= c.getContext('2d', { alpha: false }); o.f.frame(x, (time / 7000) % 1, 0, 0, c.width, c.height); o.st ||= gl.createTexture(); put(o.st, c, false); return o.st; }
    if (!o.im) return null; const q = Math.floor((o.since || 0) / 1500) % o.im.length;
    if (!o.hi.has(q)) { const s = o.im[q], H = Math.min(1400, s.naturalHeight), W = Math.round(H * o.r), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { alpha: false }), k = Math.max(W / s.naturalWidth, H / s.naturalHeight), a = W / k, b = H / k; x.imageSmoothingQuality = 'high'; x.drawImage(s, (s.naturalWidth - a) / 2, (s.naturalHeight - b) / 2, a, b, 0, 0, W, H); o.hi.set(q, mk(c, true)); }
    return o.hi.get(q);
  }
  const drop = i => items.forEach(o => { if (Math.abs(o.i - i) > 1 && o.hi.size) { o.hi.forEach(t => gl.deleteTexture(t)); o.hi.clear(); } });

  // ---------- размеры ----------
  let W = 0, H = 0, dpr = 1, max = phone ? 1.75 : 1.6, slow = 16, lag = 0;
  const size = () => { W = pin.clientWidth; H = pin.clientHeight; dpr = Math.min(max, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height); items.forEach(o => { o.top = o.el.offsetTop; }); };
  new ResizeObserver(size).observe(pin); items.forEach(o => new ResizeObserver(() => { o.top = o.el.offsetTop; }).observe(o.el));

  // ---------- кадр ----------
  const n = works.length, F = 3.078; let rot = null, u = 0, mx = 0, my = 0, tx0 = 0, ty0 = 0, raf = 0, on = false, last = 0, cur = -1, col = null;
  const goal = () => { const b = wrap.getBoundingClientRect(), k = -b.top / (b.height - H); return { q: cl(k) * n - .5, in: cl(b.top / H, 0, 1.1), out: cl(-(b.bottom - H) / H, 0, 1.1) }; };
  function frame(now) {
    raf = 0; if (!on || document.documentElement.classList.contains('lock')) { if (on) raf = requestAnimationFrame(frame); last = 0; return; }
    const dt = last ? Math.min(60, now - last) : 16; last = now; slow = slow * .95 + dt * .05; if (slow > 27 && ++lag === 50 && max > 1) { max = 1; size(); }
    const g = goal(), ease = 1 - Math.pow(.88, dt / 16); u += (g.q - u) * (Math.abs(g.q - u) > 1.6 ? 1 : ease);
    const i = cl(Math.floor(u), 0, n - 1), j = cl(i + 1, 0, n - 1), t = cl(u - i), s = sm((t - .27) / .46), near = cl(Math.round(u), 0, n - 1);
    const to = st[i] + (st[j] - st[i]) * s - g.in * 1.5 + g.out * .7; rot = rot == null ? to : rot + (to - rot) * (Math.abs(to - rot) > 4 ? 1 : 1 - Math.pow(.82, dt / 16));
    const op = sm((.4 - Math.abs(cl(u, 0, n - 1) - near)) / .15) * sm(1 - g.in * 2.4) * sm(1 - g.out * 2.4), A = items[near];
    if (near !== cur) { cur = near; drop(near); A.since = 0; hit.href = '#' + slug(A.w); hit.dataset.w = slug(A.w); } if (op > .6) A.since += dt;
    tx0 += (mx - tx0) * .06; ty0 += (my - ty0) * .06;
    // фон переливается из цвета одной работы в цвет другой
    const a = rgb(items[i].f.bg), b = rgb(items[j].f.bg), m = a.map((v, k) => Math.round(v + (b[k] - v) * s)), css = `rgb(${m})`; if (css !== col) { col = css; pin.style.backgroundColor = css; }
    items.forEach(o => { const v = o === A ? cl((op - .45) / .55) : 0; if (Math.abs(v - (o.op ?? -1)) > .004) { o.op = v; o.el.style.opacity = v.toFixed(3); o.el.style.visibility = v > .02 ? 'visible' : 'hidden'; } if (o === A && o.k && v > 0) { o.k.p = cl(.5 + (u - near) * 1.5); o.k.draw(); } });
    line.style.opacity = (1 - op).toFixed(3); line.style.background = theme.acc;

    // место под крупный кадр: от шапки до подписи
    const asp = W / H, ph = W < 760, pt = ph ? 76 : Math.min(84, H * .11), pb = Math.max(pt + 90, (A.top || H * .7) - (ph ? 22 : 30)), px = ph ? 16 : W * .06, k = Math.min((W - px * 2) / A.r, pb - pt), zo = 2.5, w1 = 2 * zo / F / H, bh = k * w1, bw = bh * A.r, by = (H / 2 - (pt + pb) / 2) * w1;
    const D = F / (2 * (ph ? .34 : .5)) + op * (ph ? 1.1 : .7), cy = (H / 2 - (pt + pb) / 2) / (H / 2);
    hit.style.transform = `translate(${((W - k * A.r) / 2).toFixed(1)}px,${((pt + pb) / 2 - k / 2).toFixed(1)}px)`; hit.style.width = (k * A.r).toFixed(1) + 'px'; hit.style.height = k.toFixed(1) + 'px'; hit.style.visibility = op > .8 ? 'visible' : 'hidden';

    gl.clearColor(m[0] / 255, m[1] / 255, m[2] / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(U.R, R); gl.uniform1f(U.D, D); gl.uniform1f(U.tilt, (ph ? .2 : .17) + ty0 * .07); gl.uniform1f(U.f, F); gl.uniform1f(U.asp, asp); gl.uniform1f(U.offy, cy); gl.uniform1f(U.zo, zo); gl.uniform3f(U.g, m[0] / 255, m[1] / 255, m[2] / 255); gl.uniform1f(U.dim, 1 - op * .26); gl.uniform4f(U.box, 0, by, bw, bh);
    const hi = op > .02 || Math.abs(u - near) < .5 ? big(A, now) : null;
    panels.forEach(p => {
      const main = p.main && p.o === A, e = main ? op : 0; if (!p.o.tex && !(main && hi && e > .02)) return; const th = p.ang - rot - tx0 * .05;
      const useHi = main && hi && e > .02; gl.bindTexture(gl.TEXTURE_2D, useHi ? hi : p.o.tex); const c = useHi ? [0, 0, 1, 1] : cell(p.o, p.j, now);
      gl.uniform1f(U.ang, th); gl.uniform1f(U.arc, p.arc); gl.uniform1f(U.open, e); gl.uniform4f(U.uv, c[0], c[1], c[2], c[3]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, vb.length / 2);
    });
    raf = requestAnimationFrame(frame);
  }
  const io = new IntersectionObserver(e => { on = e[e.length - 1].isIntersecting; if (on) { if (!W) size(); if (!raf) raf = requestAnimationFrame(frame); } else { last = 0; vid && vid.v.pause(); } }, { rootMargin: '120px' }); io.observe(wrap);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); on = false; io.disconnect(); root.replaceChildren(); selected(root, works.slice(0, 6)); }, { once: true });

  // ---------- рука: барабан можно крутить мышью, это та же прокрутка ----------
  const at = i => { const b = wrap.getBoundingClientRect(); scrollTo({ top: scrollY + b.top + (b.height - H) * (i + .5) / n, behavior: 'instant' }); };
  let d = null, far = 0;
  pin.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mx = e.clientX / W * 2 - 1; my = e.clientY / H * 2 - 1; if (d != null) { const v = d - e.clientX; d = e.clientX; far += Math.abs(v); if (far > 5) { pin.classList.add('drag'); scrollBy({ top: v * 1.5, behavior: 'instant' }); } } });
  pin.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.button) { d = e.clientX; far = 0; } }); addEventListener('pointerup', () => { d = null; pin.classList.remove('drag'); });
  pin.addEventListener('dragstart', e => e.preventDefault()); hit.addEventListener('click', e => { if (far > 5) e.preventDefault(); }); pin.addEventListener('pointerleave', () => { mx = my = 0; });
}
