// Админка: работы, сайты, тексты и настройки. Всё хранится в Supabase
import { DICT } from './i18n.js';
import { fileName } from './data.js';
const C = window.SITE_CONFIG || {}, BASE = (C.SUPABASE_URL || '').replace(/\/$/, ''), KEY = C.SUPABASE_ANON_KEY || '', BUCKET = 'portfolio', MAX = 50 * 1024 * 1024;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SEC = { video: 'ИИ-видео', motion: '3D/2D моушн', commercial: 'Реклама', experimental: 'Эксперименты' };
const TYPE = { video: 'Видео', photo: 'Картинка', carousel: 'Карусель', flyer: 'Флаер' };
const rows = { works: [], sites: [] }; let settings = {}, session = null;

let toastT = 0;
const toast = (text, kind = '') => { const t = $('#toast'); t.textContent = text; t.className = 'on ' + kind; clearTimeout(toastT); if (kind) toastT = setTimeout(() => { t.className = ''; }, kind === 'bad' ? 9000 : 3500); };
const ok = t => toast(t, 'ok'), bad = e => toast(e && e.message ? e.message : String(e), 'bad'), busy = t => toast(t);
let ready = true; // false, пока в базе не выполнен portfolio.sql
const guard = (el, fn) => async ev => { ev.preventDefault(); if (!ready) { bad(new Error('Сначала выполните portfolio.sql в Supabase: подсказка вверху страницы.')); $('#need-sql').scrollIntoView({ block: 'center' }); return; } const b = $$('button[type=submit]', el); b.forEach(x => { x.disabled = true; }); try { await fn(ev); } catch (e) { bad(e); } finally { b.forEach(x => { x.disabled = false; }); } };

// ---------- вход и запросы ----------
const LS = 'aic-admin-session';
try { session = JSON.parse(sessionStorage.getItem(LS) || 'null'); } catch { session = null; }
const keep = s => { session = s; try { s ? sessionStorage.setItem(LS, JSON.stringify(s)) : sessionStorage.removeItem(LS); } catch { /* не критично */ } };
async function auth(grant, body) {
  const r = await fetch(`${BASE}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 400 ? 'Email или пароль не подошли.' : d.error_description || d.msg || 'Не удалось войти.');
  return { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000 - 30000 };
}
async function token() { if (!session) throw new Error('Войдите заново.'); if (Date.now() > session.exp) keep(await auth('refresh_token', { refresh_token: session.refresh })); return session.access; }
async function api(path, opts = {}) {
  const t = await token(), r = await fetch(BASE + path, { ...opts, headers: { apikey: KEY, Authorization: 'Bearer ' + t, ...(opts.headers || {}) } }), body = await r.text(); let j = null; try { j = body ? JSON.parse(body) : null; } catch { /* не json */ }
  if (!r.ok) { let m = (j && (j.message || j.error)) || 'Ошибка ' + r.status; if (r.status === 401 || r.status === 403) m += '. Проверьте, что ваш email есть в таблице admins.'; throw new Error(m); }
  return j;
}
const J = { 'Content-Type': 'application/json', Prefer: 'return=minimal' };
const patch = (t, id, body) => api(`/rest/v1/${t}?id=eq.${id}`, { method: 'PATCH', headers: J, body: JSON.stringify(body) }), insert = (t, body) => api(`/rest/v1/${t}`, { method: 'POST', headers: J, body: JSON.stringify(body) });
const pub = p => `${BASE}/storage/v1/object/public/${BUCKET}/${p}`, pathOf = u => String(u || '').split(`/public/${BUCKET}/`)[1] || '';
const upload = (p, blob) => api(`/storage/v1/object/${BUCKET}/${p}`, { method: 'POST', headers: { 'Content-Type': blob.type || 'application/octet-stream', 'cache-control': 'max-age=31536000' }, body: blob });
const removeFiles = async p => { if (p.length) try { await api(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: p }) }); } catch { /* файлы можно убрать вручную */ } };

// ---------- подготовка файлов ----------
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7), extOf = f => /webm/i.test(f.type) ? 'webm' : 'mp4', toBlob = (c, q) => new Promise(r => c.toBlob(r, 'image/webp', q));
const draw = (src, sw, sh, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, sw, sh, 0, 0, w, h); return c; };
function videoInfo(file) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video'), u = URL.createObjectURL(file);
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
    const done = (val, err) => { URL.revokeObjectURL(u); err ? reject(err) : resolve(val); };
    v.onerror = () => done(null, new Error('Не удалось прочитать видео ' + file.name));
    v.onloadedmetadata = () => { v.currentTime = Math.min(0.2, (v.duration || 1) / 2); };
    v.onseeked = () => {
      const w = v.videoWidth, h = v.videoHeight; let frame = null;
      try { const c = document.createElement('canvas'); c.width = Math.min(w, 1600); c.height = Math.round(c.width * h / w); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); c.toBlob(b => done({ w, h, frame: b }), 'image/webp', 0.84); }
      catch { done({ w, h, frame }); }
    };
  });
}
const hx = v => '#' + v.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
const lum = v => { const c = v.map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function colors(src, w, h) { // фон — самый частый цвет по краям кадра, краска — самый яркий читаемый на нём
  const c = document.createElement('canvas'), W = 60, H = Math.max(20, Math.round(60 * h / w)); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data;
  const all = new Map(), edge = new Map(), put = (m, p) => { const k = p.map(v => v >> 5).join(); const o = m.get(k) || [0, 0, 0, 0]; o[0] += p[0]; o[1] += p[1]; o[2] += p[2]; o[3]++; m.set(k, o); };
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const q = (y * W + i) * 4, p = [d[q], d[q + 1], d[q + 2]]; put(all, p); if (i < 5 || i > W - 6 || y < 5) put(edge, p); }
  const avg = o => [o[0] / o[3], o[1] / o[3], o[2] / o[3]], bg = avg([...edge.values()].sort((a, b) => b[3] - a[3])[0]); let ink = null, best = 0;
  all.forEach(o => { if (o[3] < W * H * .006) return; const p = avg(o); if (con(p, bg) < 4.5) return; const s = (Math.max(...p) - Math.min(...p) + 40) * Math.pow(o[3], .3); if (s > best) { best = s; ink = p; } });
  return { bg: hx(bg), ink: ink ? hx(ink) : '' };
}
async function buildStrip(file, say) {
  const n = 30, cols = 6, rows = 5, v = document.createElement('video'), u = URL.createObjectURL(file); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('Видео не читается')); });
    const w = v.videoWidth, h = v.videoHeight, D = v.duration; if (!isFinite(D) || !D) throw new Error('Не удалось узнать длину видео');
    const mk = k => { const c = document.createElement('canvas'), fw = Math.round(w * k), fh = Math.round(h * k); c.width = fw * cols; c.height = fh * rows; return { c, x: c.getContext('2d'), fw, fh }; }, S = mk(224 / Math.max(w, h)), B = mk(Math.min(1, 576 / Math.max(w, h))); let col = null;
    for (let i = 0; i < n; i++) {
      say(`Собираем ленту: ${i + 1} из ${n}…`);
      await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('Видео не перематывается')), 8000); v.onseeked = () => { clearTimeout(t); ok(); }; v.currentTime = Math.min(D - .04, (i + .5) / n * D); });
      [S, B].forEach(o => o.x.drawImage(v, i % cols * o.fw, Math.floor(i / cols) * o.fh, o.fw, o.fh)); if (i === 11) col = colors(v, w, h);
    }
    return { strip: await toBlob(S.c, .7), sheet: await toBlob(B.c, .74), meta: { n, cols, ...col } };
  } finally { URL.revokeObjectURL(u); }
}
async function prepImage(file) { const b = await createImageBitmap(file), k = Math.min(1, 2200 / Math.max(b.width, b.height)), w = Math.round(b.width * k), h = Math.round(b.height * k), c = draw(b, b.width, b.height, w, h); return { blob: await toBlob(c, .86), w, h, col: colors(c, w, h) }; }
// скриншот сайта: крупная страница и лёгкая копия для сжатых колонок
async function prepPage(file) {
  const b = await createImageBitmap(file), w = Math.min(1600, b.width), sh = Math.min(b.height, Math.floor(b.width * 10000 / w)), h = Math.round(sh * w / b.width), big = draw(b, b.width, sh, w, h), tw = Math.min(320, w), th = Math.round(h * tw / w), small = draw(big, w, h, tw, th);
  return { big: await toBlob(big, .82), small: await toBlob(small, .74), col: colors(small, tw, Math.min(th, tw)), long: h / w > 1.6 };
}
// загружает файлы работы и возвращает поля для базы
async function media(type, files, cover, paths) {
  const dir = `${type}/${rid()}`, out = {}, put = async (name, blob) => { const p = `${dir}/${name}`; await upload(p, blob); paths.push(p); return pub(p); };
  if (type === 'video') {
    const f = files[0]; if (f.size > MAX) throw new Error(`«${f.name}» больше 50 МБ. Сожмите видео.`);
    busy('Читаем видео…'); const i = await videoInfo(f); busy('Загружаем видео…'); out.file_url = await put('video.' + extOf(f), f); out.ratio_w = i.w || 9; out.ratio_h = i.h || 16;
    const c = cover ? (await prepImage(cover)).blob : i.frame; if (c) out.poster_url = await put('poster.webp', c);
    try { const s = await buildStrip(f, busy); busy('Загружаем ленту…'); out.strip = { ...s.meta, strip: await put('strip.webp', s.strip), sheet: await put('sheet.webp', s.sheet) }; } catch { out.strip = null; }
  } else if (type === 'carousel') {
    out.slides = []; let one = null; for (let i = 0; i < files.length; i++) { busy(`Загружаем слайд ${i + 1} из ${files.length}…`); const m = await prepImage(files[i]); one ||= m; out.slides.push(await put(`s${String(i + 1).padStart(2, '0')}.webp`, m.blob)); }
    out.ratio_w = one.w; out.ratio_h = one.h; out.strip = one.col;
  } else { busy('Загружаем картинку…'); const m = await prepImage(files[0]); out.file_url = await put('image.webp', m.blob); out.ratio_w = m.w; out.ratio_h = m.h; out.strip = m.col; }
  return out;
}
async function page(file, paths) { busy('Готовим скриншот…'); const p = await prepPage(file), dir = `sites/${rid()}`, a = `${dir}/page.webp`, b = `${dir}/thumb.webp`; busy('Загружаем скриншот…'); await upload(a, p.big); paths.push(a); await upload(b, p.small); paths.push(b); return { shot_url: pub(a), strip: { ...p.col, thumb: pub(b), long: p.long } }; }

// ---------- кирпичики форм ----------
const inp = (label, name, val = '', o = {}) => `<label>${label}${o.area ? `<textarea name="${name}" rows="${o.area}" maxlength="${o.max || 600}" ${o.ph ? `placeholder="${esc(o.ph)}"` : ''}>${esc(val)}</textarea>` : `<input name="${name}" type="${o.type || 'text'}" maxlength="${o.max || 120}" value="${esc(val)}" ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${o.req ? 'required' : ''}>`}</label>`;
const pair = (label, name, r, o = {}) => `<div class="two">${inp(label, name, r[name], o)}${inp(label + ' (EN)', name + '_en', r[name + '_en'], { ...o, req: false })}</div>`;
const sel = (label, name, list, v) => `<label>${label}<select name="${name}">${Object.entries(list).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
const check = (label, name, on) => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}> ${label}</label>`;
const file = (label, name, accept, multi) => `<label class="file"><span>${label}</span><input type="file" name="${name}" accept="${accept}" ${multi ? 'multiple' : ''}><em></em></label>`;
const IMG = 'image/jpeg,image/png,image/webp', VID = 'video/mp4,video/webm';
const val = f => { const o = {}; new FormData(f).forEach((v, k) => { if (typeof v === 'string') o[k] = v.trim(); }); return o; }, pick = (f, n) => { const i = f.elements[n]; return i && i.files ? [...i.files] : []; };
// имена выбранных файлов и перетаскивание прямо на поле
document.addEventListener('change', e => { if (e.target.type === 'file') { const l = e.target.closest('.file'), n = [...e.target.files].map(f => f.name); if (l) { l.classList.toggle('has', !!n.length); $('em', l).textContent = n.length > 3 ? `Файлов: ${n.length}` : n.join(', '); } } });
['dragover', 'dragleave', 'drop'].forEach(t => document.addEventListener(t, e => { const l = e.target.closest && e.target.closest('.file'); if (!l || !e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); l.classList.toggle('over', t === 'dragover'); if (t === 'drop') { const i = $('input', l); i.files = e.dataTransfer.files; i.dispatchEvent(new Event('change', { bubbles: true })); } }));

// ---------- списки ----------
async function load(t) { rows[t] = await api(`/rest/v1/${t}?select=*&order=sort.asc,created_at.desc`) || []; paint(t); }
const thumb = (t, r) => { const u = t === 'sites' ? (r.strip && r.strip.thumb) || r.shot_url : r.type === 'video' ? r.poster_url : r.type === 'carousel' ? (r.slides || [])[0] : r.file_url; return u ? `<img src="${esc(u)}" alt="">` : 'нет кадра'; };
const note = (t, r) => (t === 'sites' ? [r.url || 'без ссылки', !r.shot_url ? 'без скриншота на сайте не видно' : r.strip && r.strip.long ? 'вся страница' : 'только первый экран'] : [SEC[r.section] || 'раздел не выбран', TYPE[r.type], r.type === 'video' && !(r.strip && r.strip.strip) ? 'лента не собрана' : '', r.task ? '' : 'нет описания']).concat(r.published ? '' : 'скрыто').filter(Boolean).join(', ');
function paint(t) {
  const el = $(`#${t}-list`), R = rows[t]; if (!R.length) { el.innerHTML = `<li class="empty">${t === 'sites' ? 'Сайтов пока нет. Добавьте первый выше.' : 'Работ пока нет. Загрузите первую выше.'}</li>`; return; }
  el.innerHTML = R.map((r, i) => `<li class="item ${r.published ? '' : 'off'}" data-id="${esc(r.id)}"><button class="grab" type="button" aria-label="Перетащить" tabindex="-1"><i></i><i></i><i></i></button><div class="th">${thumb(t, r)}</div>
    <div class="meta">${!r.title || (t === 'works' && fileName(r.title)) ? '<b class="no">Без названия</b>' : `<b>${esc(r.title)}</b>`}<span>${esc(note(t, r))}</span></div>
    <div class="acts"><button class="btn sm" type="button" data-a="edit" aria-expanded="false">Изменить</button>
    ${t === 'works' ? `<button class="btn ghost sm" type="button" data-a="feat" aria-pressed="${!!r.featured}">${r.featured ? 'В избранном' : 'В избранное'}</button>` : ''}
    <button class="btn ghost sm" type="button" data-a="show">${r.published ? 'Скрыть' : 'Показать'}</button>
    <button class="btn ghost sm" type="button" data-a="up" aria-label="Выше" ${i ? '' : 'disabled'}>↑</button><button class="btn ghost sm" type="button" data-a="down" aria-label="Ниже" ${i < R.length - 1 ? '' : 'disabled'}>↓</button>
    <button class="btn danger sm" type="button" data-a="del">Удалить</button></div></li>`).join('');
}
async function order(t, ids) { const m = new Map(rows[t].map(r => [String(r.id), r])); rows[t] = ids.map(i => m.get(i)).filter(Boolean); paint(t); for (let k = 0; k < rows[t].length; k++) { const r = rows[t][k]; if (r.sort !== k) { await patch(t, r.id, { sort: k }); r.sort = k; } } ok('Порядок сохранён.'); }
const topSort = t => rows[t].length ? Math.min(...rows[t].map(r => r.sort)) - 1 : 0;

const colorBox = r => { const s = r.strip || {}; return `<fieldset><legend>Цвета</legend>${check('Брать из картинки', 'autocol', !s.auto)}<div class="two">${inp('Фон', 'bg', s.bg || '#222222', { type: 'color' })}${r.type ? inp('Буквы', 'ink', s.ink || '#ffffff', { type: 'color' }) : ''}</div></fieldset>`; };
const applyColor = (s, v, f) => { s = { ...(s || {}) }; if (f.elements.autocol.checked) { if (s.auto) { Object.assign(s, s.auto); delete s.auto; } } else { s.auto ||= { bg: s.bg || '', ink: s.ink || '' }; s.bg = v.bg; if (v.ink) s.ink = v.ink; } return s; };
const ABOUT = 'Коротко о проекте', ABOUT_O = { area: 2, max: 200, ph: 'Одна фраза: что это и для кого' };
const FORM = {
  works: r => `${pair('Название, одно-три слова', 'title', { title: fileName(r.title) ? '' : r.title, title_en: fileName(r.title_en) ? '' : r.title_en }, { max: 60 })}${pair(ABOUT, 'task', r, ABOUT_O)}<div class="two">${sel('Раздел', 'section', SEC, r.section)}${inp('Инструменты', 'tools', r.tools)}</div>
    ${pair('Идея, если хочется рассказать', 'solution', r, { area: 3 })}${pair('Результат, если известен', 'result', r, { area: 2 })}
    <div class="two">${file(r.type === 'video' ? 'Заменить видео' : r.type === 'carousel' ? 'Заменить слайды' : 'Заменить картинку', 'media', r.type === 'video' ? VID : IMG, r.type === 'carousel')}${r.type === 'video' ? file('Заменить обложку', 'cover', IMG) : ''}</div>${colorBox(r)}`,
  sites: r => `${pair('Название, одно-три слова', 'title', r, { max: 60, req: true })}${inp('Ссылка', 'url', r.url, { type: 'url', max: 300, ph: 'https://' })}${pair('Описание, одна-две фразы', 'description', r, { area: 3 })}${file('Заменить скриншот', 'shot', IMG)}${colorBox(r)}`
};
async function save(t, r, f) {
  const v = val(f), bg = { bg: v.bg, ink: v.ink }, body = {}; ['title', 'title_en', 'section', 'tools', 'task', 'task_en', 'solution', 'solution_en', 'result', 'result_en', 'url', 'description', 'description_en'].forEach(k => { if (k in v) body[k] = v[k]; });
  if (t === 'sites' && body.url && !/^https?:\/\//.test(body.url)) throw new Error('Ссылка должна начинаться с https://');
  const add = [], old = []; let strip = r.strip;
  try {
    if (t === 'sites') { const s = pick(f, 'shot')[0]; if (s) { const m = await page(s, add); old.push(r.shot_url, r.strip && r.strip.thumb); Object.assign(body, m); strip = r.strip && r.strip.auto ? { ...m.strip, auto: { bg: m.strip.bg, ink: m.strip.ink } } : m.strip; } }
    else {
      const m = pick(f, 'media'), c = pick(f, 'cover')[0];
      if (m.length) { const x = await media(r.type, m, c, add); old.push(r.file_url, ...(r.slides || []), r.strip && r.strip.strip, r.strip && r.strip.sheet); if (x.poster_url) old.push(r.poster_url); Object.assign(body, x); strip = x.strip && r.strip && r.strip.auto ? { ...x.strip, auto: { bg: x.strip.bg, ink: x.strip.ink } } : x.strip; }
      else if (c) { busy('Загружаем обложку…'); const i = await prepImage(c), p = `video/${rid()}/poster.webp`; await upload(p, i.blob); add.push(p); old.push(r.poster_url); body.poster_url = pub(p); }
    }
    body.strip = applyColor(strip, bg, f); const gone = old.map(pathOf).filter(Boolean); if (add.length) body.paths = [...(r.paths || []).filter(p => !gone.includes(p)), ...add];
    busy('Сохраняем…'); await patch(t, r.id, body); if (add.length) await removeFiles(gone);
  } catch (e) { await removeFiles(add); throw e; }
  await load(t); ok('Сохранено. На сайте уже новое.');
}
['works', 'sites'].forEach(t => {
  const el = $(`#${t}-list`);
  el.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-a]'); if (!b) return; const li = b.closest('.item'), id = li.dataset.id, i = rows[t].findIndex(r => String(r.id) === id), r = rows[t][i], a = b.dataset.a;
    try {
      if (a === 'edit') { const x = $('.edit', li); b.setAttribute('aria-expanded', String(!x)); if (x) return x.remove(); const f = document.createElement('form'); f.className = 'edit'; f.innerHTML = FORM[t](r) + '<div class="end"><button class="btn" type="submit">Сохранить</button></div>'; li.append(f); f.addEventListener('submit', guard(f, () => save(t, r, f))); $$('input[type=color]', f).forEach(c => c.addEventListener('input', () => { f.elements.autocol.checked = false; })); $('input', f).focus(); }
      else if (a === 'up' || a === 'down') { const ids = rows[t].map(x => String(x.id)), j = i + (a === 'up' ? -1 : 1);[ids[i], ids[j]] = [ids[j], ids[i]]; await order(t, ids); }
      else if (a === 'feat') { await patch(t, id, { featured: !r.featured }); await load(t); ok(r.featured ? 'Убрано из избранного.' : 'Теперь в избранном.'); }
      else if (a === 'show') { await patch(t, id, { published: !r.published }); await load(t); ok(r.published ? 'Скрыто с сайта.' : 'Снова на сайте.'); }
      else if (a === 'del') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Точно удалить?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Удалить'; } }, 4000); return; } b.disabled = true; await api(`/rest/v1/${t}?id=eq.${id}`, { method: 'DELETE' }); await removeFiles(r.paths || []); await load(t); ok('Удалено.'); }
    } catch (e) { bad(e); }
  });
  // перетаскивание порядка
  let d = null; el.addEventListener('pointerdown', e => { const g = e.target.closest('.grab'); if (g) g.closest('.item').draggable = true; }); el.addEventListener('dragstart', e => { d = e.target.closest('.item'); if (!d) return; d.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', d.dataset.id); });
  el.addEventListener('dragover', e => { if (!d) return; e.preventDefault(); const o = e.target.closest('.item'); if (!o || o === d) return; const q = o.getBoundingClientRect(); el.insertBefore(d, e.clientY < q.top + q.height / 2 ? o : o.nextSibling); });
  el.addEventListener('dragend', () => { if (!d) return; d.draggable = false; d.classList.remove('drag'); d = null; const ids = $$('.item', el).map(x => x.dataset.id); if (ids.join() !== rows[t].map(r => String(r.id)).join()) order(t, ids).catch(bad); });
});

// ---------- новая работа ----------
const wf = $('#w-new'), home = t => t === 'video' ? 'video' : 'commercial'; let was = 'video';
function newWork(type = 'video', keepSec) {
  was = type;
  wf.innerHTML = `<h2>Новая работа</h2><div class="two">${sel('Что загружаем', 'type', TYPE, type)}${sel('Куда поставить', 'section', SEC, keepSec || home(type))}</div>
    ${file(type === 'video' ? 'Перетащите видео сюда или нажмите: mp4, до 50 МБ' : type === 'carousel' ? 'Перетащите слайды сюда или нажмите' : 'Перетащите картинки сюда или нажмите', 'media', type === 'video' ? VID : IMG, true)}
    <p class="hint">${type === 'carousel' ? 'Слайды встанут по имени файла: 1, 2, 3.' : 'Можно выбрать сразу несколько: каждый файл станет отдельной работой. Название и описание тогда впишите им потом, в списке ниже.'}</p>
    ${pair('Название, одно-три слова', 'title', {}, { max: 60 })}${pair(ABOUT, 'task', {}, ABOUT_O)}${type === 'video' ? file('Своя обложка (если не выбрать, возьмём первый кадр)', 'cover', IMG) : ''}${check('Показать на барабане после первого экрана, до восьми работ. Пока отмечено меньше трёх, там видны все', 'featured')}
    <div class="end"><button class="btn" type="submit">Загрузить</button></div>`;
}
wf.addEventListener('change', e => { if (e.target.name === 'type') { const s = wf.elements.section.value; newWork(e.target.value, s === home(was) ? null : s); } });
wf.addEventListener('submit', guard(wf, async () => {
  const v = val(wf), files = pick(wf, 'media').sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true })), feat = wf.elements.featured.checked; if (!files.length) throw new Error('Выберите файл.');
  const packs = v.type === 'carousel' ? [files] : files.map(f => [f]), one = packs.length === 1;
  for (let i = 0; i < packs.length; i++) { const paths = []; try { const m = await media(v.type, packs[i], packs.length === 1 ? pick(wf, 'cover')[0] : null, paths); busy('Сохраняем…'); await insert('works', { type: v.type, section: v.section, featured: feat, title: one ? v.title : '', title_en: one ? v.title_en : '', task: one ? v.task : '', task_en: one ? v.task_en : '', description: '', published: true, sort: topSort('works'), paths, ...m }); await load('works'); } catch (e) { await removeFiles(paths); throw e; } }
  newWork(v.type, v.section); ok(packs.length > 1 ? `Готово. Новых работ на сайте: ${packs.length}. Впишите им названия в списке ниже.` : v.title ? 'Готово: работа уже на сайте.' : 'Работа уже на сайте. Название пустое: его можно вписать в списке ниже.');
}));

// ---------- новый сайт ----------
const sf = $('#s-new');
function newSite() {
  sf.innerHTML = `<h2>Новый сайт</h2>${file('Перетащите скриншот всей страницы сюда или нажмите', 'shot', IMG)}
    <details><summary>Как снять страницу целиком</summary><ol><li>Откройте сайт в Chrome на компьютере и один раз прокрутите до конца, чтобы всё загрузилось.</li><li>Нажмите F12, потом Ctrl + Shift + P (на Mac: Cmd + Shift + P).</li><li>Напишите screenshot и выберите Capture full size screenshot. Файл скачается сам.</li></ol></details>
    ${pair('Название, одно-три слова', 'title', {}, { max: 60, req: true })}${inp('Ссылка', 'url', '', { type: 'url', max: 300, ph: 'https://' })}${pair('Описание, одна-две фразы', 'description', {}, { area: 2 })}<div class="end"><button class="btn" type="submit">Добавить сайт</button></div>`;
}
sf.addEventListener('submit', guard(sf, async () => { const v = val(sf), f = pick(sf, 'shot')[0]; if (!f) throw new Error('Выберите скриншот.'); const paths = []; try { const m = await page(f, paths); busy('Сохраняем…'); await insert('sites', { title: v.title, title_en: v.title_en, url: v.url, description: v.description, description_en: v.description_en, published: true, sort: topSort('sites'), paths, ...m }); } catch (e) { await removeFiles(paths); throw e; } newSite(); await load('sites'); ok('Готово: сайт уже в показе.'); }));

// ---------- тексты ----------
const T = [['Первый экран', { 'h1.a': 'Заголовок, первая строка', 'h1.b': 'Заголовок, вторая строка', 'hero.lead': 'Подпись под заголовком', 'tg': 'Жёлтая кнопка', 'see': 'Вторая кнопка', 'hero.hint': 'Подсказка у ленты', 'hero.hintm': 'Подсказка на телефоне' }],
  ['Названия разделов', { 'sec.video': 'ИИ-видео', 'sub.video': 'ИИ-видео: подпись', 'sec.motion': 'Моушн', 'sub.motion': 'Моушн: подпись', 'sec.commercial': 'Реклама', 'sub.commercial': 'Реклама: подпись', 'sec.sites': 'Сайты', 'sub.sites': 'Сайты: подпись', 'sec.experimental': 'Эксперименты', 'sub.experimental': 'Эксперименты: подпись' }],
  ['Меню', { 'nav.selected': 'Избранное', 'nav.video': 'ИИ-видео', 'nav.motion': 'Моушн', 'nav.commercial': 'Реклама', 'nav.sites': 'Сайты', 'nav.experimental': 'Эксперименты', 'nav.about': 'Обо мне', 'nav.contact': 'Контакт' }],
  ['Обо мне', { 'about.big': 'Крупный текст', 'about.p': 'Обычный текст', 'about.l1': 'Пункт 1', 'about.d1': 'Пункт 1: пояснение', 'about.l2': 'Пункт 2', 'about.d2': 'Пункт 2: пояснение', 'about.l3': 'Пункт 3', 'about.d3': 'Пункт 3: пояснение', 'about.l4': 'Пункт 4', 'about.d4': 'Пункт 4: пояснение' }],
  ['Контакт', { 'contact.k': 'Крупная надпись', 'contact.p': 'Текст рядом с кнопкой', 'contact.b': 'Кнопка' }],
  ['Страница работы', { 'open': 'Кнопка «Открыть»', 'site': 'Кнопка у сайта', 'idea': 'Идея', 'result': 'Результат', 'format': 'Формат', 'made': 'Инструменты', 'next': 'Дальше', 'back': 'Все работы' }],
  ['Загрузка и вкладка', { 'pre': 'Слова при загрузке, через пробел', 'title': 'Заголовок вкладки', 'desc': 'Описание страницы' }]];
const tf = $('#p-texts');
function paintTexts() {
  const o = settings.texts || {}; tf.innerHTML = `<p class="hint">Меняйте прямо здесь. Если стереть поле, вернётся исходный текст.</p>` + T.map(([g, m], i) => `<details class="card" ${i ? '' : 'open'}><summary>${g}</summary>${Object.entries(m).map(([k, n]) => { const big = (DICT.ru[k] || '').length > 42; return `<div class="two">${['ru', 'en'].map(l => inp(l === 'ru' ? n : 'По-английски', `${l}|${k}`, (o[l] || {})[k] || DICT[l][k], big ? { area: 3 } : { max: 200 })).join('')}</div>`; }).join('')}</details>`).join('') + '<div class="end stick"><button class="btn" type="submit">Сохранить тексты</button></div>';
}
tf.addEventListener('submit', guard(tf, async () => { const t = { ru: {}, en: {} }; Object.entries(val(tf)).forEach(([k, v]) => { const [l, id] = k.split('|'); if (v && v !== DICT[l][id]) t[l][id] = v; }); await saveSet({ texts: t }); paintTexts(); ok('Тексты сохранены.'); }));

// ---------- настройки ----------
const PARTS = { selected: 'Избранное', video: 'ИИ-видео', motion: '3D/2D моушн', commercial: 'Реклама', sites: 'Сайты', experimental: 'Эксперименты', about: 'Обо мне' }, gf = $('#p-set');
async function saveSet(p) { settings = { ...settings, ...p }; busy('Сохраняем…'); await api('/rest/v1/site_settings', { method: 'POST', headers: { ...J, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ id: 1, data: settings }) }); }
function paintSet() {
  const s = settings, ids = [...new Set([...(s.order || []).filter(k => PARTS[k]), ...Object.keys(PARTS)])], off = new Set(s.off || []);
  gf.innerHTML = `<div class="card"><h2>Контакты</h2>${inp('Telegram: сюда ведут все кнопки', 'telegram', s.telegram || C.TELEGRAM, { type: 'url', max: 300, req: true })}<div class="two">${inp('Instagram, ссылка', 'instagram', s.instagram, { type: 'url', max: 300, ph: 'https://instagram.com/…' })}${inp('Email', 'email', s.email, { type: 'email' })}</div><p class="hint">Instagram и email появятся внизу сайта. Пустые поля не показываются.</p></div>
    <div class="card"><h2>Вид</h2><div class="two">${inp('Цвет бегунка и кнопок', 'acc', s.acc || '#ffd400', { type: 'color' })}<div></div>${sel('Язык при первом входе', 'lang', { en: 'Английский', ru: 'Русский' }, s.lang || 'en')}${sel('Тема при первом входе', 'theme', { dark: 'Тёмная', light: 'Светлая' }, s.theme || 'dark')}</div></div>
    <div class="card"><h2>Порядок разделов</h2><ul class="parts">${ids.map(k => `<li data-k="${k}"><label class="check"><input type="checkbox" ${off.has(k) ? '' : 'checked'}> ${PARTS[k]}</label><button class="btn ghost sm" type="button" data-m="-1" aria-label="Выше: ${PARTS[k]}">↑</button><button class="btn ghost sm" type="button" data-m="1" aria-label="Ниже: ${PARTS[k]}">↓</button></li>`).join('')}</ul><p class="hint">Снимите галочку, чтобы спрятать раздел. Раздел без работ прячется сам.</p></div>
    <div class="end stick"><button class="btn" type="submit">Сохранить настройки</button></div>`;
}
gf.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; const li = b.closest('li'), u = b.dataset.m < 0, o = u ? li.previousElementSibling : li.nextElementSibling; if (o) { u ? o.before(li) : o.after(li); b.focus(); } });
gf.addEventListener('submit', guard(gf, async () => { const v = val(gf), L = $$('.parts li', gf); if (!/^https?:\/\//.test(v.telegram)) throw new Error('Ссылка на Telegram должна начинаться с https://'); await saveSet({ telegram: v.telegram, instagram: v.instagram, email: v.email, acc: v.acc, lang: v.lang, theme: v.theme, order: L.map(l => l.dataset.k), off: L.filter(l => !$('input', l).checked).map(l => l.dataset.k) }); ok('Настройки сохранены.'); }));

// ---------- старт ----------
const tab = n => { $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === n))); $$('.pane').forEach(p => { p.hidden = p.id !== 'p-' + n; }); };
$$('[data-tab]').forEach(b => b.addEventListener('click', () => tab(b.dataset.tab)));
const show = on => { $('#login').hidden = on; $('#panel').hidden = $('#logout').hidden = !on; };
async function enter() {
  show(true); newWork(); newSite(); let fresh = true;
  try { await Promise.all([api('/rest/v1/works?select=section,featured,strip&limit=1'), api('/rest/v1/sites?select=title_en,strip&limit=1')]); const s = await api('/rest/v1/site_settings?select=data&id=eq.1'); settings = (s && s[0] && s[0].data) || {}; } catch { fresh = false; }
  ready = fresh; $('#need-sql').hidden = fresh; paintTexts(); paintSet(); await Promise.all([load('works'), load('sites')]);
}
$('#login-form').addEventListener('submit', async ev => { ev.preventDefault(); const b = $('#l-btn'); b.disabled = true; $('#l-err').textContent = ''; try { keep(await auth('password', { email: $('#l-email').value.trim(), password: $('#l-pass').value })); $('#l-pass').value = ''; await enter(); } catch (e) { $('#l-err').textContent = e.message; } finally { b.disabled = false; } });
$('#logout').addEventListener('click', () => { keep(null); show(false); });
tab('works'); if (session) enter().catch(() => { keep(null); show(false); }); else show(false);
