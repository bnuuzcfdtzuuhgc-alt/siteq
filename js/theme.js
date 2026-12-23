// до отрисовки: тёмная тема по умолчанию. Выбор посетителя важнее настройки из админки
(() => {
  const root = document.documentElement; let t = 'dark', set = null;
  try { set = JSON.parse(localStorage.getItem('aic-set') || 'null'); const s = localStorage.getItem('aic-theme') || (set && set.theme); if (s === 'light' || s === 'dark') t = s; } catch { /* хранилище закрыто */ }
  root.dataset.theme = t; if (set && /^#[0-9a-f]{6}$/i.test(set.acc)) { root.style.setProperty('--acc', set.acc); root.style.setProperty('--on-acc', set.on === '#fff' ? '#fff' : '#111'); }
  // прелоадер: один раз за визит, не показываем при ссылке на работу и если просят меньше движения
  try { if (document.currentScript.dataset.pre !== undefined && !sessionStorage.getItem('aic-pre') && location.hash.length < 2 && !matchMedia('(prefers-reduced-motion: reduce)').matches) root.classList.add('pre-on', 'pre-hold'); } catch { /* без прелоадера */ }
})();
