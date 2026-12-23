// Герой сайта и его мир. Один и тот же человечек живёт в прелоадере и в разделе «Обо мне»
const TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const INK = '#17171c', RED = '#ef4a2f', SKY = '#a9d2f3', TOWN = '#7fb7e3', ROAD = '#1c3f94', PEN = '#4a78e0';

export function painter(c) {
  // ---------- герой: S — рост кадра, земля в y=0. level: 0 карандаш, 1 линия, 2 красное тело, 3 весь цвет ----------
  function man(S, ph, level, { look = 0, hat = true, lean = 0, hop = 0 } = {}) {
    const w = S * .5625, h = S, hipY = -h * .3 - Math.abs(Math.sin(ph)) * h * .014 - hop, len = h * .162, thin = Math.max(1.6, S * .0055), pencil = level === 0; c.lineCap = c.lineJoin = 'round';
    const leg = (o, col, dx) => {
      const p = ph + o, s = Math.sin(p), fx = dx + Math.cos(p) * w * .24, fy = -Math.max(0, s) * h * .085 - hop, ex = fx - dx, ey = fy - hipY, D = Math.min(Math.hypot(ex, ey), len * 1.995), a = Math.atan2(ey, ex), b = Math.acos(cl(D / (2 * len), -1, 1)), kx = dx + Math.cos(a - b) * len, ky = hipY + Math.sin(a - b) * len;
      const path = () => { c.beginPath(); c.moveTo(dx, hipY); c.lineTo(kx, ky); c.lineTo(fx, fy - h * .012); c.stroke(); };
      if (pencil) { c.strokeStyle = PEN; c.lineWidth = thin; path(); [[dx, hipY], [kx, ky], [fx, fy]].forEach(q => { c.beginPath(); c.arc(q[0], q[1], w * .032, 0, TAU); c.stroke(); }); return; }
      if (level < 3) { c.strokeStyle = INK; c.lineWidth = w * .062 + thin * 2; path(); c.strokeStyle = '#fff'; c.lineWidth = w * .062; path(); } else { c.strokeStyle = col; c.lineWidth = w * .062; path(); }
      c.save(); c.translate(fx, fy); c.rotate(-Math.max(0, s) * .35 + Math.max(0, -Math.cos(p)) * Math.max(0, s) * .8); c.beginPath(); c.moveTo(-w * .045, 0); c.lineTo(-w * .045, -h * .034); c.lineTo(w * .035, -h * .034); c.quadraticCurveTo(w * .13, -h * .02, w * .13, 0); c.closePath(); c.fillStyle = level < 3 ? '#fff' : INK; c.fill(); if (level < 3) { c.strokeStyle = INK; c.lineWidth = thin; c.stroke(); } c.restore();
    };
    c.save(); c.rotate(lean); leg(Math.PI, '#b3261a', -w * .02); c.save(); c.translate(-w * .04, hipY - h * .1); c.rotate(Math.sin(ph) * .05);
    if (pencil) { c.strokeStyle = PEN; c.lineWidth = thin; [[0, 0, 0], [.012, -.006, .12], [-.01, .008, -.1]].forEach(([x, y, r]) => { c.beginPath(); c.ellipse(x * w, y * h, w * .25, h * .135, r, 0, TAU); c.stroke(); }); c.beginPath(); c.moveTo(-w * .3, -h * .03); c.lineTo(w * .32, -h * .045); c.moveTo(w * .1, -h * .17); c.lineTo(w * .13, h * .16); c.stroke(); }
    else { c.beginPath(); c.ellipse(0, 0, w * .25, h * .135, 0, 0, TAU); c.fillStyle = level < 2 ? '#fff' : RED; c.fill(); if (level < 3) { c.strokeStyle = INK; c.lineWidth = thin; c.stroke(); }
      const L = look * w * .085; c.fillStyle = '#fff'; [[.1 * w - L, w * .058, h * (.036 + look * .008)], [.2 * w - L * 1.6, w * .045 + look * w * .01, h * (.033 + look * .008)]].forEach(([x, rx, ry]) => { c.beginPath(); c.ellipse(x, -h * .035, rx, ry, 0, 0, TAU); c.fill(); if (level < 3) c.stroke(); });
      c.fillStyle = INK; [.125 * w - L * 1.7, .215 * w - L * 2.4].forEach(x => { c.beginPath(); c.arc(x, -h * .032, w * .021, 0, TAU); c.fill(); });
      c.strokeStyle = INK; c.lineWidth = w * .014; c.beginPath(); if (look > .4) c.ellipse(w * .1, h * .045, w * .034, h * .022, 0, 0, TAU); else c.arc(w * .14, h * .012, w * .06, .15, 1.9); c.stroke(); }
    if (hat) top(S, level); c.restore(); leg(0, RED, w * .02); c.restore();
  }
  function top(S, level) { // шляпа, центр в середине тела
    const w = S * .5625, h = S, thin = Math.max(1.6, S * .0055); c.beginPath(); c.ellipse(-w * .01, -h * .125, w * .2, h * .013, -.08, 0, TAU); c.rect(-w * .11, -h * .2, w * .2, h * .076);
    if (level === 0) { c.strokeStyle = PEN; c.lineWidth = thin; c.stroke(); } else if (level < 3) { c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = thin; c.stroke(); } else { c.fillStyle = INK; c.fill(); }
  }
  // мир вокруг: небо, дома, дорога. Рисуется в поле w×h от левого верхнего угла
  function world(w, h, S, gy, dist, sky, land, sun = true) {
    c.fillStyle = sky ? SKY : '#fff'; c.fillRect(0, 0, w, h); if (sky && sun) { c.fillStyle = '#fff'; c.beginPath(); c.arc(w * .5 + S * .3, gy - S * .66, S * .058, 0, TAU); c.fill(); }
    const u = S * .5625; if (land) {
      c.fillStyle = TOWN; const st = u * .36, off = ((dist * .33 * u) % (st * 5) + st * 5) % (st * 5); for (let x = -off - st, i = 0; x < w; x += st, i++) { const b = [.2, .31, .16, .26, .22][i % 5] * S; c.fillRect(x, gy - b, u * .27, b + 1); }
      c.fillStyle = ROAD; c.fillRect(0, gy, w, h - gy); c.fillStyle = '#fff'; const d = u * .34, o = ((dist * u) % d + d) % d; for (let x = -o; x < w; x += d) c.fillRect(x, gy + Math.min((h - gy) * .42, S * .075), u * .19, S * .012);
    } else { c.strokeStyle = sky ? INK : PEN; c.lineWidth = Math.max(1.5, S * .004); c.beginPath(); c.moveTo(w * .06, gy); c.lineTo(w * .94, gy); c.stroke(); }
  }
  return { man, top, world };
}
