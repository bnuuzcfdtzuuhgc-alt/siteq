// запрос работ, сайтов и настроек уходит сразу, не дожидаясь остальных скриптов
(() => {
  const C = window.SITE_CONFIG || {}, B = (C.SUPABASE_URL || '').replace(/\/$/, ''), K = C.SUPABASE_ANON_KEY; if (!B || !K) return;
  const get = q => fetch(`${B}/rest/v1/${q}`, { headers: { apikey: K } }).then(r => r.ok ? r.json() : []).catch(() => []), list = t => /[?&]demo\b/.test(location.search) ? [] : get(`${t}?select=*&published=eq.true&order=sort.asc,created_at.desc`);
  window.AIC_BOOT = Promise.all([list('works'), list('sites'), get('site_settings?select=data&id=eq.1').then(r => r[0] ? r[0].data : null)]);
})();
