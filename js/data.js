// Работы приходят из Supabase (админка). Пустая база = пустые разделы: заглушек на сайте нет.
// Примеры раскладки видны только по адресу /?demo
import { L } from './i18n.js';
const C = window.SITE_CONFIG || {};
export const DEMO = /[?&]demo\b/.test(location.search) || document.documentElement.hasAttribute('data-demo');
export const SECTIONS = ['video', 'motion', 'commercial', 'experimental'];
const http = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const guess = r => r.type === 'video' ? 'video' : 'commercial'; // старые записи без раздела
// имя файла вместо названия (hf 20261218 77645c59…): посетителю его не показываем
export const fileName = t => /\d{6,}/.test(t || '') || /\b(?=[a-f]*\d)(?=\d*[a-f])[a-f\d]{8,}\b/i.test(t || '');
const nm = t => fileName(t) ? '' : (t || '').trim();
const hex = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '';

function fromRow(r) {
  const slides = (Array.isArray(r.slides) ? r.slides : []).map(http).filter(Boolean), file = http(r.file_url), poster = http(r.poster_url), s = r.strip && typeof r.strip === 'object' ? r.strip : null;
  const strip = s && http(s.strip) && s.n > 0 && s.cols > 0 ? { strip: http(s.strip), sheet: http(s.sheet), n: +s.n, cols: +s.cols } : null;
  const stills = r.type === 'video' ? [poster].filter(Boolean) : slides.length ? slides : [file].filter(Boolean);
  if (!stills.length && !strip) return null; // без картинки показывать нечего
  return { id: String(r.id), type: r.type, section: SECTIONS.includes(r.section) ? r.section : guess(r), featured: !!r.featured, title: { ru: nm(r.title) || nm(r.title_en), en: nm(r.title_en) || nm(r.title) }, task: { ru: r.task || r.task_en || '', en: r.task_en || r.task || '' }, idea: { ru: r.solution || '', en: r.solution_en || r.solution || '' }, result: { ru: r.result || '', en: r.result_en || r.result || '' }, tools: r.tools || '', alt: r.description || '', ratio: [r.ratio_w || 9, r.ratio_h || 16], video: r.type === 'video' ? file : '', poster, slides, stills, strip, bg: hex(s && s.bg), ink: hex(s && s.ink) };
}
const fromSite = r => { const shot = http(r.shot_url), url = http(r.url), s = r.strip && typeof r.strip === 'object' ? r.strip : {}; return shot ? { id: String(r.id), title: { ru: r.title || '', en: r.title_en || r.title || '' }, desc: { ru: r.description || '', en: r.description_en || r.description || '' }, url, page: shot, thumb: http(s.thumb) || shot, bg: hex(s.bg) } : null; };
const demoSites = () => [['bakery', 'Пекарня', 'Loaf'], ['cycle', 'Велосипеды', 'Velo'], ['choir', 'Хор', 'Choir']].map(([draw, ru, en]) => ({ id: draw, draw, title: { ru, en }, desc: { ru: 'Здесь одна фраза: что за сайт и чем он хорош.', en: 'One sentence: what the site is and what makes it good.' }, url: '' }));

const demo = () => [
  ['walker', 'motion', 1, 'Походка', 'The walk'], ['sunset', 'video', 1, 'Закат', 'Sunset'], ['bottle', 'commercial', 1, 'Лимонад', 'Lemonade'], ['cubes', 'motion', 1, 'Башня', 'The tower'],
  ['peaks', 'video', 0, 'Перевал', 'The pass'], ['eye', 'video', 0, 'Взгляд', 'The look'], ['halftone', 'commercial', 0, 'Две краски', 'Two inks'], ['ribbon', 'motion', 0, 'Лента', 'Ribbon'], ['rings', 'experimental', 0, 'Круги', 'Rings'],
  ['sunset', 'experimental', 0, 'Закат, дубль', 'Sunset, take two'], ['eye', 'experimental', 0, 'Взгляд, дубль', 'The look, take two']
].map(([scene, section, f, ru, en], i) => ({ id: `demo-${scene}${i > 8 ? '-2' : ''}`, scene, type: 'scene', section, featured: !!f, title: { ru, en }, tools: '', ratio: [9, 16], video: '',
  task: { ru: 'Здесь одна фраза: что это и для кого.', en: 'One sentence: what it is and who it is for.' }, idea: { ru: 'Здесь ход: чем кадр цепляет и почему он именно такой.', en: 'The move: what makes the frame catch and why it looks this way.' }, result: { ru: '', en: '' } }));

export async function load() {
  const [w, s, set] = await (window.AIC_BOOT || [[], [], null]);
  return DEMO ? { works: demo(), sites: demoSites(), set } : { works: w.map(fromRow).filter(Boolean), sites: s.map(fromSite).filter(Boolean), set };
}
// лента первого экрана, пока работ меньше трёх
export const filler = () => ['walker', 'sunset', 'cubes', 'rings', 'eye', 'bottle', 'peaks', 'ribbon', 'halftone'].map(scene => ({ id: 'art-' + scene, scene, type: 'scene', art: true, title: { ru: '', en: '' }, ratio: [9, 16] }));
export const say = o => (o && (o[L.lang] || o.en || o.ru)) || '';
export const slug = w => 'w-' + w.id.toLowerCase().replace(/[^a-z0-9-]/g, '');
export const TG = http(C.TELEGRAM) || 'https://t.me/';
export { http };
