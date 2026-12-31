'use strict';
/* Історія Майорки — спільна оболонка (vanilla JS, без збірки). Контент і рядки UI беруться з data/. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  /* ---------- analytics (Umami, manual tracking: script has data-auto-track="false") ---------- */
  function trackEvent(name, data) {
    try { if (window.umami && typeof window.umami.track === 'function') window.umami.track(name, data || {}); } catch (e) { /* analytics must never break reading */ }
  }
  function trackPageview() {
    try {
      if (!(window.umami && typeof window.umami.track === 'function')) return;
      var hashPath = location.hash.replace(/^#\/?/, '');
      window.umami.track(function (props) { return Object.assign({}, props, { url: '/' + hashPath, title: document.title }); });
    } catch (e) { /* ignore */ }
  }
  function trackRouteView(view, p) {
    trackPageview();
    if (view === 'map' || view === 'timeline' || view === 'disputes' || view === 'search') trackEvent('explore_open', { section: view });
  }

  var S = { manifest: null, i18n: {}, lang: 'uk', books: {}, mio: null, timeline: null, disputes: null, places: null, routes: null, glossary: null, glossIdx: null, sources: null,
    book: 'adult', imgDims: null, theme: 'auto', font: 'md', reader: null, searchIdx: {}, tl: { period: '', q: '', kids: false, filtersOpen: false },
    mp: { era: '', chapter: 0, q: '', kids: false, selected: '', route: '', filtersOpen: false, inst: null, markers: {}, polyline: null, clusters: [], rows: [], sheetOpen: false, sheetPushed: false }, installEvt: null,
    tlOpen: null, tlAllOpen: false, localPhotos: null, localPhotoIdx: null };

  var DOWNLOADS = {
    express: {
      epub: { href: 'downloads/mallorca-history-express-uk.epub', size: '6.7 МБ' },
      pdf:  { href: 'downloads/mallorca-history-express-uk-print.pdf', size: '7.2 МБ' }
    },
    adult: {
      epub: { href: 'downloads/mallorca-history-adult-uk.epub', size: '13.9 МБ' },
      pdf:  { href: 'downloads/mallorca-history-adult-uk-print.pdf', size: '16.9 МБ' }
    },
    kids: {
      epub: { href: 'downloads/mallorca-history-kids-uk.epub', size: '12.5 МБ' },
      pdf:  { href: 'downloads/mallorca-history-kids-uk-print.pdf', size: '14.0 МБ' }
    },
    mio: {
      epub: { href: 'downloads/mallorca-kids-3-6-mio-uk.epub', size: '3.3 МБ' },
      pdf:  { href: 'downloads/mallorca-kids-3-6-mio-uk-print.pdf', size: '6.9 МБ' }
    }
  };

  var DOWNLOADS_EN = {
    express: {
      epub: { href: 'downloads/mallorca-history-express-en.epub', size: '6.7 MB' },
      pdf:  { href: 'downloads/mallorca-history-express-en-print.pdf', size: '7.1 MB' }
    },
    adult: {
      epub: { href: 'downloads/mallorca-history-adult-en.epub', size: '13.0 MB' },
      pdf:  { href: 'downloads/mallorca-history-adult-en-print.pdf', size: '16.3 MB' }
    },
    kids: {
      epub: { href: 'downloads/mallorca-history-kids-en.epub', size: '11.8 MB' },
      pdf:  { href: 'downloads/mallorca-history-kids-en-print.pdf', size: '13.9 MB' }
    },
    mio: {
      epub: { href: 'downloads/mallorca-kids-3-6-mio-en.epub', size: '3.3 MB' },
      pdf:  { href: 'downloads/mallorca-kids-3-6-mio-en-print.pdf', size: '6.8 MB' }
    }
  };

  var DOWNLOADS_ES = {
    express: {
      epub: { href: 'downloads/mallorca-history-express-es.epub', size: '6.7 MB' },
      pdf:  { href: 'downloads/mallorca-history-express-es-print.pdf', size: '7.2 MB' }
    },
    mio: {
      epub: { href: 'downloads/mallorca-kids-3-6-mio-es.epub', size: '3.3 MB' },
      pdf:  { href: 'downloads/mallorca-kids-3-6-mio-es-print.pdf', size: '6.9 MB' }
    },
    kids: {
      epub: { href: 'downloads/mallorca-history-kids-es.epub', size: '11.8 MB' },
      pdf:  { href: 'downloads/mallorca-history-kids-es-print.pdf', size: '13.9 MB' }
    }
  };

  function readMinutes(words) { return Math.max(1, Math.round((words || 0) / (S.lang === 'uk' ? 220 : 250))); }
  function readTimeLabel(words) { return t('reader.readtime', { n: readMinutes(words) }); }
  var ADULT_HEADING_MAP = {
    'Вступ': 'На порозі епохи',
    'Історичний контекст': 'Історичне тло',
    'Основний виклад': 'Хід історії',
    'Археологічні та документальні свідчення': 'Свідчення й знахідки',
    'Цікаві маловідомі факти': 'Маловідомі факти',
    'Що ми знаємо напевно, а що залишається загадкою': 'Факти й загадки',
    'Висновок': 'Підсумок',
    'Короткий словничок термінів': 'Словничок глави'
  };
  function formatSectionTitle(title, book) {
    var clean = String(title || '').replace(/^\d+\.\s*/, '').trim();
    if (book === 'adult' && ADULT_HEADING_MAP[clean]) return ADULT_HEADING_MAP[clean];
    return clean;
  }
  function downloadBtnsHtml(key, compact, noHint) {
    var dl = (S.lang === 'es' ? (DOWNLOADS_ES[key] || DOWNLOADS_EN[key]) : (S.lang === 'en' ? DOWNLOADS_EN[key] : DOWNLOADS[key]));
    if (!dl) return '';
    var mob = isMobileDevice();
    function btn(fmt) {
      var rec = (fmt === 'epub') === mob;
      return '<a class="btn btn-dl dl-' + fmt + (rec ? ' dl-rec' : '') + '" href="' + dl[fmt].href + '" download data-fmt="' + fmt + '"><span class="dl-ico" aria-hidden="true">↓</span> ' + esc(t('downloads.' + fmt)) +
        ' <span class="dl-sz">' + dl[fmt].size + '</span>' +
        (rec ? '<span class="dl-pill">' + esc(t(fmt === 'epub' ? 'downloads.rec.phone' : 'downloads.rec.print')) + '</span>' : '') + '</a>';
    }
    return '<div class="dl-block' + (compact ? ' dl-block-compact' : '') + '"><div class="dl-btns' + (compact ? ' dl-btns-compact' : '') + '">' +
      btn('epub') + btn('pdf') +
    '</div>' + (noHint ? '' : '<p class="dl-hint">' + esc(t('downloads.hint')) + '</p>') + '</div>';
  }
  /* phones & tablets: coarse pointer, mobile UA, or a narrow viewport */
  function isMobileDevice() {
    var coarse = false;
    try { coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { /* ignore */ }
    var ua = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return coarse || ua || window.innerWidth < 768;
  }
  function applyDlDevice() {
    var mob = isMobileDevice();
    document.body.classList.toggle('dl-mobile', mob);
    document.body.classList.toggle('dl-desktop', !mob);
    $$('.dl-btns').forEach(function (box) {
      $$('.btn-dl', box).forEach(function (a) {
        var fmt = a.getAttribute('data-fmt') || (/\.epub$/i.test(a.getAttribute('href') || '') ? 'epub' : 'pdf');
        var rec = (fmt === 'epub') === mob;
        a.classList.toggle('dl-rec', rec);
        var pill = $('.dl-pill', a);
        if (rec && !pill) { pill = document.createElement('span'); pill.className = 'dl-pill'; a.appendChild(pill); }
        if (rec) pill.textContent = t(fmt === 'epub' ? 'downloads.rec.phone' : 'downloads.rec.print');
        if (!rec && pill) pill.remove();
      });
    });
  }
  function dlFeedback(a) {
    if (!a.classList.contains('btn-dl') || a.classList.contains('is-downloading')) return;
    var ico = $('.dl-ico', a);
    a.classList.add('is-downloading');
    a.setAttribute('aria-busy', 'true');
    if (ico) ico.textContent = '⏳';
    var st = document.createElement('span');
    st.className = 'dl-status'; st.setAttribute('role', 'status'); st.textContent = t('downloads.loading');
    a.appendChild(st);
    setTimeout(function () {
      a.classList.remove('is-downloading'); a.removeAttribute('aria-busy');
      if (ico) ico.textContent = '↓';
      if (st.parentNode) st.remove();
    }, 2500);
  }
  var CARD_ICONS = {
    express: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>',
    adult: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M8 7h8M8 11h6"/></svg>',
    kids: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    mio: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    map: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>',
    timeline: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>',
    guide: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
    disputes: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M5 7h14"/><path d="M3 14l2-7 2 7a2 2 0 0 1-4 0z"/><path d="M17 14l2-7 2 7a2 2 0 0 1-4 0z"/><path d="M8 21h8"/></svg>'
  };

  function t(key, vars) {
    var s = S.i18n[key];
    if (s == null) s = key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }
  function fmt(n) { try { return new Intl.NumberFormat(S.lang).format(n); } catch (e) { return String(n); } }
  function fetchJSON(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
  }
  function stripPrefix(title) { return String(title).replace(/^(Глава|Chapter|Capítulo|Capítol|Kapitel)\s+\d+\.\s*/i, ''); }
  function badge(g) { return '<span class="grade g-' + g + '" title="' + esc(t('cat.' + g)) + '">' + g + '</span>'; }
  function badgify(text) { return esc(text).replace(/\{([A-E])\}\s*\/\s*\{([A-E])\}/g, function (m, a, b) { return esc(t('cat.' + a).toLowerCase() + ' / ' + t('cat.' + b).toLowerCase()); }).replace(/\{([A-E])\}/g, function (m, g) { return esc(t('cat.' + g).toLowerCase()); }); }
  var app = function () { return $('#app'); };

  /* ---------- theme ---------- */
  function effectiveTheme() {
    if (S.theme === 'light' || S.theme === 'dark') return S.theme;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function applyTheme() {
    document.documentElement.dataset.theme = S.theme;
    var eff = effectiveTheme();
    var m = $('meta[name=theme-color]');
    if (m) m.setAttribute('content', eff === 'dark' ? '#0f1a1e' : '#0e6a86');
    var b = $('#themeBtn');
    if (b) {
      b.textContent = eff === 'dark' ? '☀' : '☾';
      var label = t(eff === 'dark' ? 'theme.to.light' : 'theme.to.dark');
      b.setAttribute('aria-label', label); b.title = label;
    }
  }

  /* ---------- reader font size ---------- */
  var FONT_STEPS = ['0', '1', '2', '3']; /* 0.95 / 1.06 (default) / 1.18 / 1.30 rem */
  var FONT_SIZES = ['0.95rem', '1.06rem', '1.18rem', '1.30rem'];
  function loadFont() {
    var v = null;
    try { v = localStorage.getItem('mh_font_size'); } catch (e) { v = null; }
    if (v != null && FONT_STEPS.indexOf(v) >= 0) return v;
    var old = store.get('mh.font', 'md');
    return old === 'sm' ? '0' : old === 'lg' ? '2' : '1';
  }
  var FONT_PCTS = ['90%', '100%', '112%', '124%'];
  function applyFont() {
    if (FONT_STEPS.indexOf(S.font) < 0) S.font = '1';
    document.documentElement.dataset.font = S.font;
    var idx = FONT_STEPS.indexOf(S.font);
    var pct = $('#fontPct');
    if (pct) pct.textContent = FONT_PCTS[idx] || '100%';
    $$('.font-ctl [data-font-step], #fontPop [data-font-step]').forEach(function (b) {
      var dir = b.getAttribute('data-font-step');
      b.disabled = (dir === '-1' && idx <= 0) || (dir === '1' && idx >= FONT_STEPS.length - 1);
    });
  }
  function closeFontPop() {
    var pop = $('#fontPop'), btn = $('#fontBtn');
    if (pop) pop.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  function wireFontPop() {
    var btn = $('#fontBtn'), pop = $('#fontPop');
    if (!btn || !pop || btn.dataset.wired) return;
    btn.dataset.wired = '1';
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = pop.hidden;
      pop.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('[data-font-step]', pop).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        stepFont(parseInt(b.getAttribute('data-font-step'), 10));
      });
    });
    pop.addEventListener('click', function (e) { e.stopPropagation(); });
    document.addEventListener('click', function () { closeFontPop(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeFontPop(); });
    window.addEventListener('hashchange', closeFontPop);
    /* never let the Aa panel float over the lines while reading: any page scroll closes it */
    var fontScrollY = window.pageYOffset;
    window.addEventListener('scroll', function () {
      var y = window.pageYOffset;
      if (Math.abs(y - fontScrollY) < 2) return;
      fontScrollY = y;
      if (!pop.hidden) closeFontPop();
    }, { passive: true });
  }
  function stepFont(delta) {
    var idx = FONT_STEPS.indexOf(S.font);
    var next = Math.max(0, Math.min(FONT_STEPS.length - 1, (idx < 0 ? 1 : idx) + delta));
    if (FONT_STEPS[next] === S.font) return;
    S.font = FONT_STEPS[next];
    try { localStorage.setItem('mh_font_size', S.font); } catch (e) { /* private mode */ }
    applyFont();
    trackEvent('font_size', { size: FONT_SIZES[next], step: next });
  }
  function fontControlHtml() { return ''; }

  /* ---------- language ---------- */
  var LANG_KEY = 'mh_lang', LANG_HINT_KEY = 'mh_lang_hint_off', LANGS = ['uk', 'en', 'es'];
  var LANG_NAMES = { uk: 'Українська', en: 'English', es: 'Español' };
  var S_LANG_ALT = null;
  function browserLangMatches() {
    var raw = (navigator.languages && navigator.languages.length) ? navigator.languages : (navigator.language ? [navigator.language] : []);
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var code = String(raw[i] || '').toLowerCase().split('-')[0];
      if (LANGS.indexOf(code) >= 0 && out.indexOf(code) < 0) out.push(code);
    }
    return out;
  }
  function initialLang() {
    var q = null, saved = null, hintOff = null;
    try { q = new URLSearchParams(location.search).get('lang'); } catch (e) { /* ignore */ }
    try { saved = localStorage.getItem(LANG_KEY); hintOff = localStorage.getItem(LANG_HINT_KEY); } catch (e) { /* private mode */ }
    if (LANGS.indexOf(q) >= 0) { try { localStorage.setItem(LANG_KEY, q); } catch (e) { /* private mode */ } return q; }
    if (LANGS.indexOf(saved) >= 0) return saved;
    var matches = browserLangMatches();
    var picked = matches.length ? matches[0] : 'en';
    if (!hintOff && matches.length > 1) S_LANG_ALT = matches[1];
    return picked;
  }
  function renderLangHint() {
    var existing = $('#langHint');
    if (existing) existing.remove();
    if (!S_LANG_ALT || S_LANG_ALT === S.lang) return;
    var alt = S_LANG_ALT;
    var msg = alt === 'uk' ? 'Є українською' : (alt === 'es' ? 'Disponible en español' : 'Available in English');
    var cta = alt === 'uk' ? 'Перемкнути' : (alt === 'es' ? 'Cambiar' : 'Switch');
    var bar = document.createElement('div');
    bar.id = 'langHint';
    bar.className = 'lang-hint';
    bar.innerHTML = '<span>' + msg + '</span><button type="button" class="lang-hint-go">' + cta + '</button><button type="button" class="lang-hint-x" aria-label="' + esc(t('nav.close')) + '">×</button>';
    var shell = $('#shell');
    if (shell && shell.parentNode) shell.parentNode.insertBefore(bar, shell);
    bar.querySelector('.lang-hint-go').addEventListener('click', function () {
      S_LANG_ALT = null;
      try { localStorage.setItem(LANG_HINT_KEY, '1'); } catch (e) { /* ignore */ }
      bar.remove();
      setLang(alt);
    });
    bar.querySelector('.lang-hint-x').addEventListener('click', function () {
      S_LANG_ALT = null;
      try { localStorage.setItem(LANG_HINT_KEY, '1'); } catch (e) { /* ignore */ }
      bar.remove();
    });
  }
  /* a book is readable in the current language only if the manifest has data for it */
  function available(book) { var b = S.manifest.books[book]; return !!(b && b.data && b.data[S.lang]); }
  function mioAvailable() { return S.lang === 'uk' || S.lang === 'en' || S.lang === 'es'; }
  function contentLang(book) {
    if (book === 'mio') return mioAvailable() ? S.lang : 'en';
    return available(book) ? S.lang : (S.lang === 'es' && S.manifest.books[book] && S.manifest.books[book].data && S.manifest.books[book].data.en ? 'en' : S.lang);
  }
  function isEnFallback(book) { return S.lang === 'es' && contentLang(book) === 'en'; }
  function enFallbackNoticeHtml() {
    return '<div class="en-fallback-note" role="note"><span>' + esc(t('soon.en.banner')) + '</span> <a href="#/book/express">' + esc(t('soon.express')) + '</a></div>';
  }
  function bookInfo(book) { var b = S.manifest.books[book]; return Object.assign({}, b, (b.i18n || {})[contentLang(book)]); }
  function dataPath(file) {
    if (S.lang === 'uk') return file;
    if (S.lang === 'es' && /\/sources\.json$/.test(file)) return file.replace(/^data\//, 'data/en/');
    return file.replace(/^data\//, 'data/' + S.lang + '/');
  }
  function closeLangMenus() {
    $$('.lang-dd-menu').forEach(function (m) { m.hidden = true; });
    $$('[data-lang-dd]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
  }
  function langToggleHtml() {
    return '<div class="lang-dd">' +
      '<button type="button" class="lang-dd-btn" data-lang-dd aria-haspopup="listbox" aria-expanded="false" aria-label="' + esc(t('lang.label')) + '" title="' + esc(t('lang.label')) + '">' +
        '<span class="lang-dd-code">' + S.lang.toUpperCase() + '</span><span class="lang-dd-caret" aria-hidden="true">▾</span>' +
      '</button>' +
      '<div class="lang-dd-menu" role="listbox" aria-label="' + esc(t('lang.label')) + '" hidden>' +
        LANGS.map(function (l) {
          var on = l === S.lang;
          return '<button type="button" role="option" class="lang-dd-opt' + (on ? ' on' : '') + '" data-lang-pick="' + l + '" aria-selected="' + (on ? 'true' : 'false') + '">' +
            '<span class="lang-dd-opt-code">' + l.toUpperCase() + '</span><span class="lang-dd-opt-name">' + esc(LANG_NAMES[l] || l) + '</span></button>';
        }).join('') +
      '</div></div>';
  }
  function applyChromeStrings() {
    document.documentElement.lang = S.lang;
    document.title = t('app.name') + ' — ' + t('app.hook');
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-ph]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph'))); });
    $$('[data-i18n-aria]').forEach(function (el) { var v = t(el.getAttribute('data-i18n-aria')); el.setAttribute('aria-label', v); el.title = v; });
    var slot = $('#langSlot');
    if (slot) slot.innerHTML = langToggleHtml();
  }
  var langBusy = false;
  function setLang(lang) {
    if (lang === S.lang || LANGS.indexOf(lang) < 0 || langBusy) return;
    langBusy = true;
    fetchJSON(S.manifest.i18n[lang]).then(function (ui) {
      langBusy = false;
      endLastRead(); closeGlossaryPopover(); closeDrawer(); destroyMap();
      S.lang = lang; S.i18n = ui;
      try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* private mode */ }
      S.books = {}; S.mio = null; S.timeline = null; S.sources = null; S.disputes = null; S.places = null; S.routes = null;
      S.glossary = null; S.glossIdx = null; S.searchIdx = {}; glossFirstCh = {}; S.reader = null;
      S.tl.period = ''; S.tl.q = ''; S.mp.q = '';
      if (glossState.el) { glossState.el.remove(); glossState.el = null; }
      document.body.classList.remove('has-reader');
      $('#q').value = '';
      if (/^#\/search/.test(location.hash) && /[?&]q=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#/search/all');
      S.book = store.get('mh.book', 'adult');
      if (!available(S.book)) S.book = 'express';
      var url = new URL(location.href);
      url.searchParams.set('lang', lang);
      history.replaceState(null, '', url.pathname + url.search + url.hash);
      applyChromeStrings(); applyTheme();
      trackEvent('lang_switch', { lang: lang });
      route();
    }).catch(function (e) { langBusy = false; console.error(e); });
  }

  /* ---------- init ---------- */
  function init() {
    S.theme = store.get('mh.theme', 'auto');
    S.font = loadFont();
    applyFont();
    wireFontPop();
    S.book = store.get('mh.book', 'adult');
    fetchJSON('data/manifest.json').then(function (m) {
      S.manifest = m;
      S.lang = initialLang();
      if (!available(S.book)) S.book = 'express';
      fetchJSON('data/img-dims.json').then(function (d) { S.imgDims = d; enhanceImages(app()); }, function () { S.imgDims = {}; });
      loadLocalPhotos();
      return fetchJSON(m.i18n[S.lang]);
    }).then(function (ui) {
      S.i18n = ui;
      buildChrome();
      window.addEventListener('hashchange', route);
        renderLangHint();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      document.addEventListener('load', onImgLoad, true);
      document.addEventListener('error', function (e) {
        var el = e.target;
        if (el && el.tagName === 'IMG') { if (restoreRemoteImage(el)) return; var f = el.closest('figure'); if (f) f.classList.add('img-failed'); onImgLoad(e); }
      }, true);
      registerSW();
      applyDlDevice();
      window.addEventListener('resize', applyDlDevice, { passive: true });
      route();
    }).catch(function (e) { console.error(e); var a = app(); if (a) a.innerHTML = '<div class="state"><p>' + esc(S.i18n['err.load'] || 'Could not load the data.') + '</p></div>'; });
  }

  function buildChrome() {
    applyChromeStrings();
    document.addEventListener('click', function (e) {
      var pick = e.target && e.target.closest && e.target.closest('[data-lang-pick]');
      if (pick) {
        e.stopPropagation();
        closeLangMenus();
        setLang(pick.getAttribute('data-lang-pick'));
        return;
      }
      var ddBtn = e.target && e.target.closest && e.target.closest('[data-lang-dd]');
      if (ddBtn) {
        e.stopPropagation();
        var wrap = ddBtn.closest('.lang-dd');
        var menu = wrap && $('.lang-dd-menu', wrap);
        var willOpen = menu && menu.hidden;
        closeLangMenus();
        closeFontPop();
        if (menu && willOpen) {
          menu.hidden = false;
          ddBtn.setAttribute('aria-expanded', 'true');
        }
        return;
      }
      if (e.target && e.target.closest && e.target.closest('[data-lang-toggle]')) {
        setLang(S.lang === 'uk' ? 'en' : 'uk');
        return;
      }
      closeLangMenus();
    });
    document.addEventListener('keydown', function (e) {
      var wrap = document.activeElement && document.activeElement.closest && document.activeElement.closest('.lang-dd');
      if (!wrap) return;
      var menu = $('.lang-dd-menu', wrap), btn = $('[data-lang-dd]', wrap);
      if (!menu || !btn) return;
      if (e.key === 'Escape' && !menu.hidden) { e.preventDefault(); closeLangMenus(); btn.focus(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (menu.hidden) { closeLangMenus(); menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
        var opts = $$('.lang-dd-opt', menu);
        var idx = opts.indexOf(document.activeElement);
        var next = e.key === 'ArrowDown' ? (idx + 1) % opts.length : (idx <= 0 ? opts.length - 1 : idx - 1);
        if (opts[next]) opts[next].focus();
      }
    });
    window.addEventListener('hashchange', closeLangMenus);
    $('#themeBtn').addEventListener('click', function () { S.theme = effectiveTheme() === 'dark' ? 'light' : 'dark'; store.set('mh.theme', S.theme); applyTheme(); });
    $('#menuBtn').addEventListener('click', toggleDrawer);
    $('#scrim').addEventListener('click', closeDrawer);
    function closeSearchOverlay() {
      document.body.classList.remove('search-open');
      var st = $('#searchToggle');
      if (st) st.setAttribute('aria-expanded', 'false');
    }
    var stBtn = $('#searchToggle');
    if (stBtn) {
      stBtn.addEventListener('click', function () {
        var open = document.body.classList.toggle('search-open');
        stBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) { var qi = $('#q'); if (qi) { qi.focus(); qi.select(); } }
      });
    }
    var scBtn = $('#searchClose');
    if (scBtn) scBtn.addEventListener('click', closeSearchOverlay);
    $('#searchForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = $('#q').value.trim();
      closeSearchOverlay();
      location.hash = '#/search/all?q=' + encodeURIComponent(q);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeDrawer(); closeGlossaryPopover(); closeSearchOverlay(); closeLangMenus(); }
    });
    document.addEventListener('click', onGlossaryDocClick);
    window.addEventListener('resize', function () { if (glossState.open && glossState.btn) positionGlossaryPopover(glossState.btn); });
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.installEvt = e; var b = $('#installBtn'); if (b) b.hidden = false; });
    var ib = $('#installBtn');
    if (ib) ib.addEventListener('click', function () { if (S.installEvt) { S.installEvt.prompt(); S.installEvt = null; ib.hidden = true; } });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', applyTheme);
    }
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href*="downloads/"]') : null;
      if (!a) return;
      var file = (a.getAttribute('href') || '').split('/').pop().split('?')[0];
      var book = /express/.test(file) ? 'express' : /adult/.test(file) ? 'adult' : /mio/.test(file) ? 'mio' : /kids/.test(file) ? 'kids' : 'unknown';
      var format = /\.epub$/i.test(file) ? 'epub' : /\.pdf$/i.test(file) ? 'pdf' : 'other';
      trackEvent('download_book', { file: file, book: book, format: format });
      dlFeedback(a);
    }, true);
    window.addEventListener('pagehide', function () { if (lrTimer) { clearTimeout(lrTimer); saveLastRead(); } });
    applyTheme();
  }

  function registerSW() {
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      var hadCtrl = !!navigator.serviceWorker.controller;
      var reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (hadCtrl && !reloaded) { reloaded = true; location.reload(); }
      });
      navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('SW', e); });
    }
  }

  /* ---------- routing ---------- */
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, '');
    var i = h.indexOf('?');
    var path = i < 0 ? h : h.slice(0, i);
    var query = i < 0 ? '' : h.slice(i + 1);
    var parts = path.split('/').filter(Boolean).map(function (p) { try { return decodeURIComponent(p); } catch (e) { return p; } });
    return { parts: parts, params: new URLSearchParams(query) };
  }
  function loading() { app().innerHTML = '<div class="state"><div class="spinner"></div><p>' + esc(t('loading')) + '</p></div>'; }
  function route() {
    var p = parseHash(), view = p.parts[0] || 'home';
    if (contactCleanup) { var cleanupContact = contactCleanup; contactCleanup = null; cleanupContact(); }
    contactSeq++;
    document.body.dataset.route = view;
    if (view !== 'search') { var hq = $('#q'); if (hq && hq.value) hq.value = ''; }
    var navKey = (view === 'book' || view === 'read' || view === 'search') ? 'book:' + p.parts[1] : (view === 'sources' ? 'credits' : view);
    $$('#mainNav a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-route') === navKey); });
    closeDrawer();
    var job;
    if (view !== 'map') destroyMap();
    if (view === 'home') job = renderHome();
    else if (view === 'book') job = p.parts[2] ? renderReader(p.parts[1], p.parts[2], p.parts[3], p.params.get('q')) : renderBook(p.parts[1], p.params);
    else if (view === 'read') job = renderReader(p.parts[1], p.parts[2], p.parts[3], p.params.get('q'));
    else if (view === 'mio') job = renderMio(p.parts[1], p.params);
    else if (view === 'timeline') job = renderTimeline(p.parts[1]);
    else if (view === 'map') job = renderMap(p.parts[1], p.params);
    else if (view === 'disputes') job = renderDisputes(p.parts[1]);
    else if (view === 'search') job = renderSearch(p.parts[1], p.params.get('q') || '');
    else if (view === 'credits' || view === 'sources') job = renderCredits();
    else if (view === 'guide') job = renderGuide(p.parts[1]);
    else job = renderNotFound();
    return Promise.resolve(job).then(function (v) { enhanceImages(app()); applyDlDevice(); trackRouteView(view, p); applyLastReadRestore(); return v; }).catch(function (e) { console.error(e); app().innerHTML = '<div class="state"><p>' + esc(t('err.load')) + '</p><a class="btn" href="#/">' + esc(t('err.back')) + '</a></div>'; });
  }
  function leaveReader() { endLastRead(); closeGlossaryPopover(); S.reader = null; $('#progress').style.width = '0'; document.body.classList.remove('has-reader'); syncMainNavLinks(); renderDrawer(); }
  function syncMainNavLinks() {
    var eLink = $('#mainNav a[data-route="book:express"]');
    var aLink = $('#mainNav a[data-route="book:adult"]');
    var kLink = $('#mainNav a[data-route="book:kids"]');
    if (eLink) eLink.setAttribute('href', '#/book/express');
    if (aLink) aLink.setAttribute('href', S.reader ? switchHref('adult') : '#/book/adult');
    if (kLink) kLink.setAttribute('href', S.reader ? switchHref('kids') : '#/book/kids');
  }
  function renderNotFound() { document.title = t('err.notfound') + ' — ' + t('app.name'); leaveReader(); app().innerHTML = '<div class="state"><h1>404</h1><p>' + esc(t('err.notfound')) + '</p><a class="btn" href="#/">' + esc(t('err.back')) + '</a></div>'; toTop(); }

  /* ---------- data loaders ---------- */
  function loadBook(book) {
    if (S.books[book]) return Promise.resolve(S.books[book]);
    var cl = contentLang(book);
    return fetchJSON(S.manifest.books[book].data[cl]).then(function (d) { if (d.lang && d.lang !== cl) return d; S.books[book] = d; return d; });
  }
  function loadTimeline() {
    if (S.timeline) return Promise.resolve();
    return Promise.all([fetchJSON(dataPath(S.manifest.timeline.file)), fetchJSON(dataPath(S.manifest.sources.file))]).then(function (r) { S.timeline = r[0]; S.sources = r[1]; });
  }
  function loadDisputes() {
    if (S.disputes) return Promise.resolve();
    return Promise.all([fetchJSON(dataPath(S.manifest.disputes.file)), loadTimeline()]).then(function (r) { S.disputes = r[0]; });
  }
  function loadPlaces() {
    if (S.places) return Promise.resolve(S.places);
    return fetchJSON(dataPath((S.manifest.places && S.manifest.places.file) || 'data/places.json')).then(function (d) { S.places = d; return d; });
  }
  function loadRoutes() {
    if (S.routes) return Promise.resolve(S.routes);
    return fetchJSON(dataPath((S.manifest.routes && S.manifest.routes.file) || 'data/routes.json'))
      .then(function (d) { S.routes = d; return d; })
      .catch(function () { S.routes = { count: 0, routes: [] }; return S.routes; });
  }
  function loadMio() {
    if (!mioAvailable() && S.lang !== 'es') return Promise.resolve(null);
    if (S.mio) return Promise.resolve(S.mio);
    var cl = contentLang('mio');
    return fetchJSON('data/' + cl + '/mio.json').then(function (d) { S.mio = d; return d; });
  }
  function loadGlossary() {
    if (S.glossary) return Promise.resolve(S.glossary);
    var gfile = S.lang === 'es' ? 'data/es/glossary.json' : (S.lang === 'en' ? 'data/en/glossary.json' : ((S.manifest.glossary && S.manifest.glossary.file) || 'data/glossary.json'));
    return fetchJSON(gfile)
      .then(function (d) { S.glossary = d; S.glossIdx = buildGlossaryIndex(d); return d; })
      .catch(function () { S.glossary = { count: 0, terms: [] }; S.glossIdx = null; return S.glossary; });
  }

  /* ---------- interactive glossary popovers ---------- */
  var GLOSS_WORD_CH = /[\p{L}\p{N}_-]/u;
  var GLOSS_SKIP_TAGS = { H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, A: 1, BUTTON: 1, CODE: 1, PRE: 1, FIGCAPTION: 1, SCRIPT: 1, STYLE: 1, MARK: 1 };
  var GLOSS_ALLOW_PARENTS = { P: 1, LI: 1, BLOCKQUOTE: 1 };
  var glossState = { open: false, btn: null, id: '', book: 'adult', el: null };

  function buildGlossaryIndex(data) {
    if (!data || !data.terms || !data.terms.length) return null;
    var byId = {};
    var patToId = {};
    var pats = [];
    data.terms.forEach(function (term) {
      byId[term.id] = term;
      (term.patterns || []).forEach(function (p) {
        var key = norm(p).trim();
        if (!key) return;
        if (!patToId[key]) { patToId[key] = term.id; pats.push(key); }
      });
    });
    if (!pats.length) return null;
    pats.sort(function (a, b) { return b.length - a.length || (a < b ? -1 : a > b ? 1 : 0); });
    var reSrc = pats.map(function (p) {
      return reEsc(p).replace(/'/g, "['\u2019\u02bc]");
    }).join('|');
    return { byId: byId, patToId: patToId, re: new RegExp(reSrc, 'giu') };
  }

  function isGlossaryTextEligible(node, scope) {
    var allowed = false;
    var el = node.parentNode;
    while (el && el !== scope && el.nodeType === 1) {
      var tag = el.tagName;
      if (GLOSS_SKIP_TAGS[tag]) return false;
      if (GLOSS_ALLOW_PARENTS[tag]) allowed = true;
      el = el.parentNode;
    }
    return allowed;
  }

  function decorateGlossaryScope(scope, idx, seen, allow, dry) {
    seen = seen || new Set();
    var walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    var nodes = [];
    var n;
    while ((n = walker.nextNode())) {
      if (!n.nodeValue || !n.nodeValue.trim()) continue;
      if (isGlossaryTextEligible(n, scope)) nodes.push(n);
    }
    nodes.forEach(function (tn) {
      var text = tn.nodeValue;
      var matches = [];
      var re = idx.re;
      re.lastIndex = 0;
      var m;
      while ((m = re.exec(text)) !== null) {
        var start = m.index;
        var end = start + m[0].length;
        var prevCh = start > 0 ? text.charAt(start - 1) : '';
        var nextCh = end < text.length ? text.charAt(end) : '';
        if ((prevCh && GLOSS_WORD_CH.test(prevCh)) || (nextCh && GLOSS_WORD_CH.test(nextCh))) {
          re.lastIndex = start + 1;
          continue;
        }
        var termId = idx.patToId[norm(m[0])];
        if (!termId || seen.has(termId)) continue;
        if (allow && allow[termId] !== true) continue;
        seen.add(termId);
        matches.push([start, end, termId]);
      }
      if (!matches.length || dry) return;
      var frag = document.createDocumentFragment();
      var pos = 0;
      matches.forEach(function (hit) {
        if (hit[0] > pos) frag.appendChild(document.createTextNode(text.slice(pos, hit[0])));
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gloss-term';
        btn.setAttribute('data-gloss', hit[2]);
        btn.setAttribute('aria-expanded', 'false');
        btn.textContent = text.slice(hit[0], hit[1]);
        frag.appendChild(btn);
        pos = hit[1];
      });
      if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
      tn.parentNode.replaceChild(frag, tn);
    });
  }

  function glossaryScopes(containerEl, bookType) {
    var out = [];
    var intro = $('.intro', containerEl);
    if (intro) out.push(intro);
    $$('section.sec', containerEl).forEach(function (secEl) {
      var sid = secEl.getAttribute('data-sec') || '';
      if (sid === 's11' || (bookType === 'kids' && sid === 's09') ||
          secEl.classList.contains('sec-glossary') || secEl.classList.contains('sec-sources') || secEl.classList.contains('sec-parents')) {
        return;
      }
      out.push(secEl);
    });
    return out;
  }

  // Deterministic: each term belongs to the first chapter (book order) where it occurs.
  var glossFirstCh = {};
  function glossaryFirstChapters(bookType) {
    if (glossFirstCh[bookType]) return glossFirstCh[bookType];
    var data = S.books[bookType], map = {}, seen = new Set();
    if (!data || !S.glossIdx) return map;
    data.chapters.forEach(function (c) {
      var box = document.createElement('article');
      box.innerHTML = (c.intro_html ? '<div class="intro">' + c.intro_html + '</div>' : '') +
        c.sections.map(function (s) {
          return '<section class="sec sec-' + esc(s.kind) + '" data-sec="' + esc(s.id) + '">' + s.html + '</section>';
        }).join('');
      var before = new Set(seen);
      glossaryScopes(box, bookType).forEach(function (sc) { decorateGlossaryScope(sc, S.glossIdx, seen, null, true); });
      seen.forEach(function (id) { if (!before.has(id)) map[id] = c.id; });
    });
    glossFirstCh[bookType] = map;
    return map;
  }

  function decorateGlossary(containerEl, bookType, chId) {
    if (!containerEl || !S.glossIdx) return;
    var first = glossaryFirstChapters(bookType), allow = {};
    Object.keys(first).forEach(function (id) { if (first[id] === chId) allow[id] = true; });
    var seen = new Set(); // one highlight per term per book
    glossaryScopes(containerEl, bookType).forEach(function (sc) { decorateGlossaryScope(sc, S.glossIdx, seen, allow); });
  }

  function ensureGlossaryPopover() {
    if (glossState.el) return glossState.el;
    var el = document.createElement('aside');
    el.id = 'glossPopover';
    el.className = 'gloss-pop';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'false');
    el.setAttribute('aria-label', t('gloss.label'));
    el.hidden = true;
    document.body.appendChild(el);
    glossState.el = el;
    return el;
  }

  function closeGlossaryPopover() {
    if (glossState.btn) {
      glossState.btn.classList.remove('is-open');
      glossState.btn.setAttribute('aria-expanded', 'false');
    }
    if (glossState.el) glossState.el.hidden = true;
    glossState.open = false;
    glossState.btn = null;
    glossState.id = '';
  }

  function positionGlossaryPopover(btn) {
    var pop = glossState.el;
    if (!pop || !btn) return;
    if (window.innerWidth < 720) {
      pop.style.top = '';
      pop.style.left = '';
      pop.classList.add('is-sheet');
      return;
    }
    pop.classList.remove('is-sheet');
    var r = btn.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    var pw = pop.offsetWidth || 340, ph = pop.offsetHeight || 160;
    var tb = ($('#topbar') && $('#topbar').offsetHeight) || 56;
    var left = Math.max(12, Math.min(r.left + r.width / 2 - pw / 2, vw - pw - 12));
    var top = r.bottom + 8;
    if (top + ph > vh - 12) top = r.top - ph - 8;
    if (top < tb + 8) top = Math.max(tb + 8, vh - ph - 12);
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function openGlossaryPopover(btn, termId) {
    if (!S.glossIdx || !S.glossIdx.byId[termId]) return;
    if (glossState.open && glossState.btn === btn) { closeGlossaryPopover(); return; }
    closeGlossaryPopover();
    var term = S.glossIdx.byId[termId];
    var bookType = (S.reader && S.reader.book) || S.book || 'adult';
    var desc = (bookType === 'kids' && term.kids_uk) ? term.kids_uk : term.short_uk;
    var pop = ensureGlossaryPopover();
    pop.innerHTML = '<div class="gloss-pop-head">' +
      '<div class="gloss-pop-titles"><strong class="gloss-pop-term">' + esc(term.term_uk) + '</strong>' +
      (term.orig ? '<span class="gloss-pop-orig">' + esc(term.orig) + '</span>' : '') + '</div>' +
      '<button type="button" class="gloss-pop-close" aria-label="' + esc(t('nav.close')) + '">✕</button>' +
      '</div><p class="gloss-pop-body">' + esc(desc) + '</p>';
    pop.hidden = false;
    btn.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true');
    glossState.open = true;
    glossState.btn = btn;
    glossState.id = termId;
    glossState.book = bookType;
    positionGlossaryPopover(btn);
    var closeBtn = $('.gloss-pop-close', pop);
    if (closeBtn) closeBtn.addEventListener('click', closeGlossaryPopover);
  }

  function onGlossaryDocClick(e) {
    var target = e.target;
    if (!target || target.nodeType !== 1) return;
    var termBtn = target.closest('.gloss-term');
    if (termBtn) {
      e.preventDefault();
      e.stopPropagation();
      openGlossaryPopover(termBtn, termBtn.getAttribute('data-gloss'));
      return;
    }
    if (glossState.open && glossState.el && !glossState.el.contains(target)) {
      closeGlossaryPopover();
    }
  }

  /* ---------- shared widgets ---------- */
  function bookSwitch(active, hrefFn, includeFallback) {
    var books = includeFallback ? ['express', 'adult', 'kids'].filter(function (b) { return available(b) || isEnFallback(b); }) : ['express', 'adult', 'kids'].filter(available);
    if (books.length < 2) return '';
    return '<div class="book-switch" role="group" aria-label="' + esc(t('reader.switch')) + '">' + books.map(function (b) {
      var h = hrefFn(b);
      if (isEnFallback(b) && /^#\/book\/[^/]+$/.test(h)) h += '?en=1';
      return '<a class="seg seg-' + b + (b === active ? ' on' : '') + '" data-switch-book="' + b + '" href="' + h + '"' + (b === active ? ' aria-current="true"' : '') + '>' + esc(t('book.' + b)) + '</a>';
    }).join('') + '</div>';
  }
  function chapterLink(book, ch) { return book === 'express' ? '#/book/express/' + ch : '#/read/' + book + '/' + ch; }
  function bookChaptersMeta(book) {
    var m = S.manifest;
    if (!m || !m.books[book]) return [];
    var info = bookInfo(book);
    if (info.chapter_list) return info.chapter_list;
    return m.chapters.map(function (c) {
      var d = c[book] || {};
      return { id: c.id, num: c.num, title: d.title, subtitle: d.subtitle, timespan: d.timespan, words: d.words, images: d.images, thumb: d.thumb, thumb_alt: d.thumb_alt, sections: d.sections };
    });
  }
  var HERO_SVG = '<svg class="hero-art" viewBox="0 0 800 280" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">' +
    '<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8e3ba"/><stop offset="1" stop-color="#fbf1df"/></linearGradient>' +
    '<linearGradient id="se" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c8aa6"/><stop offset="1" stop-color="#0a4a62"/></linearGradient></defs>' +
    '<rect width="800" height="280" fill="url(#sk)"/>' +
    '<circle cx="695" cy="76" r="36" fill="#f4a64a" opacity=".82"/>' +
    '<path d="M0 176 C150 158 290 180 450 156 C580 136 690 152 800 138 L800 280 L0 280Z" fill="#e2cfa9"/>' +
    '<path d="M585 152 l14 -48 h50 l14 48z" fill="#c3a572"/><path d="M597 106 h54 v-10 h-54z" fill="#b39360"/><path d="M617 152 v-18 a7 7 0 0 1 14 0 v18z" fill="#7a6038"/>' +
    '<path d="M0 212 C120 198 220 224 360 210 C500 196 620 222 800 206 L800 280 L0 280Z" fill="url(#se)"/>' +
    '<path d="M0 236 C110 226 210 246 340 236 C470 224 610 244 800 232 L800 280 L0 280Z" fill="#0a4a62" opacity=".72"/></svg>';

  /* ---------- continue reading (mh_last_read) ---------- */
  var lrCurrent = null, lrTimer = 0, lrRestore = null;
  function lrKey() { return S.lang === 'uk' ? 'mh_last_read' : 'mh_last_read_' + S.lang; }
  function readPct() {
    /* progress through the chapter itself (reader block), not the whole document incl. footer */
    var art = S.reader ? $('.reader', app()) : null;
    if (art) {
      var tb = ($('#topbar') || {}).offsetHeight || 0;
      var rect = art.getBoundingClientRect();
      var top = rect.top + window.scrollY;
      var start = Math.max(0, top - tb);
      var end = top + rect.height - window.innerHeight;
      if (end <= start + 8) return window.scrollY >= top + rect.height - window.innerHeight - 8 && window.scrollY > start + 40 ? 100 : 0;
      return Math.round(Math.min(100, Math.max(0, ((window.scrollY - start) / (end - start)) * 100)));
    }
    var de = document.documentElement, h = de.scrollHeight - de.clientHeight;
    return h > 0 ? Math.round(Math.min(100, Math.max(0, (window.scrollY / h) * 100))) : 0;
  }
  var LR_MIN_PCT = 5;
  function lrSpread(v) { var m = /^#\/mio\/(\d+)/.exec(v.route || ''); return v.spread || (m ? parseInt(m[1], 10) : 0); }
  function lrMeaningful(v) {
    if (!v) return false;
    var pct = parseInt(v.pct, 10) || 0;
    if (v.mio || v.book === 'mio') return lrSpread(v) > 1;
    return pct >= LR_MIN_PCT;
  }
  function saveLastRead() {
    lrTimer = 0;
    if (!lrCurrent) return;
    var pct = lrCurrent.mio ? lrCurrent.pct : readPct();
    var entry = { route: lrCurrent.route, book: lrCurrent.book, bookLabel: lrCurrent.bookLabel, chapterTitle: lrCurrent.chapterTitle,
      num: lrCurrent.num, scrollY: Math.round(window.scrollY), pct: pct, updatedAt: Date.now() };
    if (lrCurrent.mio) { entry.mio = true; entry.spread = lrCurrent.spread || lrSpread(entry); }
    /* keep the previous meaningful entry until the reader has real progress in this one */
    if (!lrMeaningful(entry)) {
      var prev = store.get(lrKey(), null);
      if (!(validLastRead(prev) && prev.route === entry.route && lrMeaningful(prev))) return;
    }
    store.set(lrKey(), entry);
  }
  function scheduleLastRead() { if (lrCurrent && !lrTimer) lrTimer = setTimeout(saveLastRead, 400); }
  function beginLastRead(info) {
    if (lrTimer) { clearTimeout(lrTimer); saveLastRead(); }
    lrCurrent = info;
    saveLastRead();
  }
  function endLastRead() { if (lrTimer) { clearTimeout(lrTimer); saveLastRead(); } lrCurrent = null; }
  function validLastRead(v) {
    return v && typeof v === 'object' && typeof v.route === 'string' && /^#\/(book\/(adult|express|kids)\/|read\/(adult|kids)\/|mio(\/|$))/.test(v.route) && typeof v.chapterTitle === 'string';
  }
  function getLastRead() {
    var v = store.get(lrKey(), null);
    if (validLastRead(v)) return lrMeaningful(v) ? v : null;
    /* older mh.last entries (chapter only, no scroll position) carry no progress: not shown */
    return null;
  }
  function lastReadCardHtml() {
    var v = getLastRead();
    if (!v) return '';
    var pct = Math.max(0, Math.min(100, parseInt(v.pct, 10) || 0));
    var label = v.bookLabel || '';
    return '<section class="resume" id="resumeCard" aria-label="' + esc(t('home.continue')) + '">' +
      '<a class="resume-link" href="' + esc(v.route) + '" data-resume="1">' +
        '<span class="resume-top"><span class="resume-k">' + esc(t('home.continue')) + '</span>' + (label ? '<span class="resume-book resume-' + esc(v.book || '') + '">' + esc(label) + '</span>' : '') + '</span>' +
        '<span class="resume-title">' + (v.num ? esc(t(v.book === 'express' ? 'reader.turn' : 'reader.chapter', { n: v.num })) + ' · ' : '') + esc(v.chapterTitle) + '</span>' +
        '<span class="resume-prog"><span class="resume-bar" aria-hidden="true"><span style="width:' + pct + '%"></span></span><span class="resume-pct">' + (v.legacy ? '' : pct + '%') + '</span><span class="resume-go" aria-hidden="true">→</span></span>' +
      '</a>' +
      '<button type="button" class="resume-x" id="resumeClose" aria-label="' + esc(t('resume.close')) + '" title="' + esc(t('resume.close')) + '">×</button>' +
    '</section>';
  }
  function bindLastReadCard() {
    var link = $('#resumeCard [data-resume]'), x = $('#resumeClose');
    if (link) link.addEventListener('click', function () {
      var v = getLastRead();
      if (v && v.scrollY > 0) lrRestore = { route: v.route, y: v.scrollY, at: Date.now() };
    });
    if (x) x.addEventListener('click', function () {
      try { localStorage.removeItem(lrKey()); localStorage.removeItem('mh.last'); } catch (e) { /* ignore */ }
      var card = $('#resumeCard'); if (card) card.remove();
    });
  }
  function applyLastReadRestore() {
    var r = lrRestore; if (!r) return;
    lrRestore = null;
    if (Date.now() - r.at > 8000) return;
    var cur = location.hash || '#/';
    if (cur !== r.route && cur.indexOf(r.route + '/') !== 0) return;
    var tries = 0;
    var go = function () {
      window.scrollTo({ top: r.y, left: 0, behavior: 'instant' });
      tries++;
      if (tries < 6 && Math.abs(window.scrollY - r.y) > 4) setTimeout(go, 250);
    };
    setTimeout(go, 30);
  }

  /* ---------- home ---------- */
  function renderHome() {
    leaveReader();
    document.title = t('app.name') + ' — ' + t('app.hook');
    var m = S.manifest;
    endLastRead();
    var cont = lastReadCardHtml();
    app().innerHTML = '<section class="hero">' + HERO_SVG + '<div class="hero-scrim" aria-hidden="true"></div><div class="hero-in"><p class="eyebrow">' + esc(t('app.name')) + '</p>' +
      '<h1>' + esc(t('app.hook')) + '</h1><p class="hero-lead">' + esc(t('app.tagline')) + '</p>' +
      '<div class="hero-cta"><a class="btn btn-primary" href="#/book/express">' + esc(t('home.cta.express')) + '</a>' +
      (available('adult') ? '<a class="btn btn-hero-sec" href="#/book/adult">' + esc(t('home.cta.adult')) + '</a>' : '') +
      (available('kids') ? '<a class="btn btn-hero-sec" href="#/book/kids">' + esc(t('home.cta.kids')) + '</a>' : (mioAvailable() ? '<a class="btn btn-hero-sec" href="#/mio">' + esc(t('card.mio')) + '</a>' : '')) + '</div>' +
      '</div></section>' +
      cont +
      '<section class="home-section" aria-labelledby="homeBooksTitle">' +
        '<h2 class="home-sec-title" id="homeBooksTitle">' + esc(t('home.section.books')) + '</h2>' +
        '<div class="cards cards-books">' +
          bookCard('#/book/express', 'express card-featured', 'assets/illustrations/adult/ch01.jpg', t('card.express'), t('card.express.text'), t('card.express.badge')) +
          bookCard('#/book/adult', 'adult' + (available('adult') ? '' : ' card-soon'), 'assets/illustrations/adult/ch03.jpg', t('card.adult'), available('adult') ? t('card.adult.text') : t('soon.note'), available('adult') ? '' : t('soon.badge')) +
          bookCard('#/book/kids', 'kids' + (available('kids') ? '' : ' card-soon'), 'assets/illustrations/kids/ch01.jpg', t('card.kids'), available('kids') ? t('card.kids.text') : t('soon.note'), available('kids') ? '' : t('soon.badge')) +
          bookCard('#/mio', 'mio' + (mioAvailable() ? '' : ' card-soon'), 'assets/mio/cover.jpg', t('card.mio'), mioAvailable() ? t('card.mio.text') : t('soon.note'), mioAvailable() ? '' : t('soon.badge')) +
        '</div>' +
      '</section>' +
      '<section class="home-section" aria-labelledby="homeExploreTitle">' +
        '<h2 class="home-sec-title" id="homeExploreTitle">' + esc(t('home.section.explore')) + '</h2>' +
        '<div class="cards cards-explore">' +
          (m.places ? card('#/map', 'map', CARD_ICONS.map, t('card.map'), t('card.map.text')) : '') +
          card('#/timeline', 'timeline', CARD_ICONS.timeline, t('card.timeline'), t('card.timeline.text')) +
          card('#/disputes', 'disputes', CARD_ICONS.disputes, t('card.disputes'), t('card.disputes.text')) +
          card('#/guide', 'guide', CARD_ICONS.guide, t('card.guide'), t('card.guide.text')) +
        '</div>' +
      '</section>' +
      '<section class="downloads-strip" aria-label="' + esc(t('downloads.heading')) + '">' +
        '<div class="dl-head"><h2>' + esc(t('downloads.heading')) + '</h2><p class="muted">' + esc(t('downloads.lead')) + '</p><p class="dl-hint dl-hint-once">' + esc(t('downloads.hint')) + '</p>' +
        '<button type="button" class="install-link" id="installBtn" hidden>⤓ ' + esc(t('pwa.install')) + '</button></div>' +
        '<div class="dl-grid">' +
          '<div class="dl-row dl-row-featured"><span class="dl-book-name">' + esc(t('downloads.express')) + '</span>' + downloadBtnsHtml('express', true, true) + '</div>' +
          (available('adult') ? '<div class="dl-row"><span class="dl-book-name">' + esc(t('downloads.adult')) + '</span>' + downloadBtnsHtml('adult', true, true) + '</div>' : '') +
          (available('kids') ? '<div class="dl-row"><span class="dl-book-name">' + esc(t('downloads.kids')) + '</span>' + downloadBtnsHtml('kids', true, true) + '</div>' : '') +
          (mioAvailable() ? '<div class="dl-row"><span class="dl-book-name">' + esc(t('downloads.mio')) + '</span>' + downloadBtnsHtml('mio', true, true) + '</div>' : '') +
        '</div>' +
      '</section>' +
      '<p class="muted center">' + esc(t('pwa.offline')) + '</p>';
    if (S.installEvt) { var ib = $('#installBtn'); ib.hidden = false; ib.addEventListener('click', function () { S.installEvt.prompt(); S.installEvt = null; ib.hidden = true; }); }
    bindLastReadCard();
    toTop();
  }
  var COVER_DIMS = { 'assets/illustrations/adult/ch01.jpg': [1200, 675], 'assets/illustrations/adult/ch03.jpg': [1200, 675], 'assets/illustrations/kids/ch01.jpg': [1200, 675], 'assets/mio/cover.jpg': [1152, 864] };
  function bookCard(href, cls, src, title, text, badgeText) {
    var dm = (S.imgDims && S.imgDims[src]) || COVER_DIMS[src] || [1200, 675];
    var toEn = S.lang === 'es' && /(^|\s)card-soon(\s|$)/.test(' ' + cls);
    var cardHref = toEn ? (href + '?en=1') : href;
    return '<a class="card card-book card-' + cls + '" href="' + cardHref + '"' + (toEn ? ' data-open-en="' + href + '"' : '') + '>' +
      '<span class="card-cover"><img class="card-cover-img" src="' + src + '" width="' + dm[0] + '" height="' + dm[1] + '" alt="" decoding="async" loading="eager">' +
      (badgeText ? '<span class="card-badge card-cover-badge">' + esc(badgeText) + '</span>' : '') + '</span>' +
      '<span class="card-book-body"><span class="card-book-title">' + esc(title) + '</span><span class="card-book-text">' + esc(text) + '</span>' + (toEn ? '<span class="card-book-en">' + esc(t('soon.read')) + ' →</span>' : '') + '</span></a>';
  }
  function card(href, cls, icon, title, text, badgeText) {
    return '<a class="card card-' + cls + '" href="' + href + '"><div class="card-top"><span class="card-ico" aria-hidden="true">' + icon + '</span>' +
      (badgeText ? '<span class="card-badge">' + esc(badgeText) + '</span>' : '') + '</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></a>';
  }

  /* ---------- practical island guide (#/guide) ---------- */
  function loadGuide() {
    var key = S.lang;
    if (S.guide && S.guideLang === key) return Promise.resolve(S.guide);
    return fetchJSON(dataPath('data/guide.json')).then(function (d) { S.guide = d; S.guideLang = key; return d; });
  }
  function renderGuide(focus) {
    leaveReader();
    if (!(S.guide && S.guideLang === S.lang)) loading();
    return loadGuide().then(function (g) {
      document.title = g.title + ' — ' + t('app.name');
      var toc = '<nav class="guide-toc" aria-label="' + esc(g.toc) + '"><span class="guide-toc-title">' + esc(g.toc) + '</span><ol>' +
        g.sections.map(function (s) { return '<li><a href="#/guide/' + esc(s.id) + '">' + esc(s.title) + '</a></li>'; }).join('') + '</ol></nav>';
      var body = g.sections.map(function (s) {
        return '<section class="guide-sec" id="guide-' + esc(s.id) + '"><h2>' + esc(s.title) + '</h2>' + s.html + '</section>';
      }).join('');
      var links = '<p class="guide-links">' + (g.links || []).map(function (l) { return '<a class="btn" href="' + esc(l.href) + '">' + esc(l.text) + '</a>'; }).join(' ') + '</p>';
      app().innerHTML = '<article class="guide-page"><header class="guide-head"><p class="eyebrow">' + esc(g.eyebrow) + '</p><h1>' + esc(g.title) + '</h1>' +
        '<p class="guide-verified"><span aria-hidden="true">✓</span> ' + esc(g.verified) + '</p><p class="lead">' + esc(g.lead) + '</p></header>' +
        toc + body + links + '</article>';
      if (focus) {
        var el = document.getElementById('guide-' + focus);
        if (el) { var off = (($('#topbar') || {}).offsetHeight || 0) + 16; window.scrollTo(0, el.getBoundingClientRect().top + window.pageYOffset - off); return; }
      }
      toTop();
    });
  }

  /* ---------- not yet translated ---------- */
  function renderSoon(book) {
    leaveReader();
    var title = t('card.' + book);
    document.title = title + ' — ' + t('app.name');
    var enHref = book === 'mio' ? '#/mio?en=1' : ('#/book/' + book + '?en=1');
    var primaryAction = S.lang === 'es'
      ? '<a class="btn btn-primary" data-soon-en="' + enHref + '" href="' + enHref + '">' + esc(t('soon.read')) + '</a>'
      : '<button type="button" class="btn btn-primary" data-lang-pick="uk">' + esc(t('soon.read')) + '</button>';
    app().innerHTML = '<div class="state soon-state"><p class="card-badge">' + esc(t('soon.badge')) + '</p><h1>' + esc(title) + '</h1><p>' + esc(t('soon.note')) + '</p>' +
      '<p class="soon-actions">' + primaryAction + ' <a class="btn" href="#/book/express">' + esc(t('soon.express')) + '</a></p></div>';
    renderDrawer();
    toTop();
  }

  /* ---------- book overview ---------- */
  function renderBook(book, params) {
    leaveReader();
    if (!S.manifest.books[book]) return renderNotFound();
    if (!available(book) && !(isEnFallback(book) && params && params.get('en') === '1')) return renderSoon(book);
    if (!S.books[book]) loading();
    return loadBook(book).then(function (data) { return renderBookLoaded(book, data); });
  }
  function renderBookLoaded(book, data) {
    if (document.body.dataset.route !== 'book') return;
    S.book = book; store.set('mh.book', book);
    var wordsById = {};
    ((data && data.chapters) || []).forEach(function (c) { if (typeof c.words === 'number') wordsById[c.id] = c.words; });
    var info = bookInfo(book);
    document.title = info.title + ' — ' + t('app.name');
    var totalMins = readMinutes(info.words);
    var durationStr = totalMins < 90 ? t('book.duration.min', { n: totalMins }) : t('book.duration.hour', { n: fmt(Math.round(totalMins / 60 * 10) / 10) });
    var chList = bookChaptersMeta(book);
    var fb = isEnFallback(book);
    app().innerHTML = '<div class="book-overview book-' + book + '"' + (fb ? ' lang="en"' : '') + '>' + bookSwitch(book, function (b) { return '#/book/' + b; }, fb) +
      (fb ? enFallbackNoticeHtml() : '') +
      '<h1>' + esc(info.title) + '</h1><p class="lead">' + esc(info.subtitle) + '</p>' +
      '<div class="book-meta-row"><p class="muted">' + esc(t('book.chapters.count', { n: info.chapters })) + ' · ' + esc(durationStr) + '</p>' + downloadBtnsHtml(book, true) + '</div>' +
      '<ol class="chapter-grid">' + chList.map(function (d) {
        var thumb = d.thumb ? '<span class="ch-thumb"><img src="' + esc(d.thumb) + '" alt="' + esc(d.thumb_alt || '') + '" loading="lazy" decoding="async" width="1200" height="675"></span>' : '';
        return '<li><a class="chapter-card" href="' + chapterLink(book, d.id) + '"><span class="ch-no">' + d.num + '</span><span class="ch-body"><strong>' + esc(stripPrefix(d.title)) + '</strong>' +
          (d.timespan ? '<em>' + esc(d.timespan) + '</em>' : '') + (d.subtitle ? '<span class="ch-sub">' + esc(d.subtitle) + '</span>' : '') +
          '<span class="ch-meta">' + esc(readTimeLabel(wordsById[d.id] != null ? wordsById[d.id] : d.words)) + '</span></span>' + thumb + '</a></li>';
      }).join('') + '</ol></div>';
    renderDrawer();
    toTop();
  }


  /* ---------- offline photos: local compressed copies of the chapter Wikimedia images ---------- */
  function commonsFileKey(u) {
    u = String(u || '').replace(/&amp;/g, '&').replace(/&#0*39;|&#x0*27;/gi, "'").replace(/&quot;/g, '"');
    var m = u.match(/(?:commons\.wikimedia\.org\/wiki\/Special:FilePath\/|upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/)([^?#]+)/i);
    if (!m) return '';
    var n = m[1];
    try { n = decodeURIComponent(n); } catch (e) { /* keep raw */ }
    return n.replace(/ /g, '_').toLowerCase();
  }
  function loadLocalPhotos() {
    return fetchJSON('data/local-photos.json').then(function (map) {
      var idx = {};
      Object.keys(map || {}).forEach(function (k) { var f = commonsFileKey(k); if (f && !idx[f]) idx[f] = map[k]; });
      S.localPhotos = map || {}; S.localPhotoIdx = idx;
      localizeImages(app());
    }, function () { S.localPhotos = {}; S.localPhotoIdx = {}; });
  }
  function localizeImages(root) {
    if (!root || !S.localPhotoIdx) return;
    $$('img', root).forEach(function (img) {
      if (img.dataset.mhLocal) return;
      var src = img.getAttribute('src') || '';
      if (src.indexOf('wikimedia.org') < 0) return;
      var key = commonsFileKey(src);
      var local = (key && S.localPhotoIdx[key]) || S.localPhotos[src];
      img.dataset.mhLocal = '1';
      if (!local) return;
      img.dataset.remoteSrc = src;
      img.setAttribute('src', local);
    });
  }
  function restoreRemoteImage(img) {
    if (!img || !img.dataset || !img.dataset.remoteSrc || img.dataset.mhLocalFallback) return false;
    img.dataset.mhLocalFallback = '1';
    img.setAttribute('src', img.dataset.remoteSrc);
    return true;
  }

  /* ---------- illustrations: reserved size, warm placeholder, fade-in, ahead-of-viewport loading ---------- */
  function imgDimsFor(src) {
    var d = S.imgDims; if (!d || !src) return null;
    src = String(src);
    var m = src.match(/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?#]+)/);
    if (m) { var n; try { n = decodeURIComponent(m[1]); } catch (e) { n = m[1]; } return d['commons:' + n.replace(/ /g, '_')] || null; }
    var i = src.indexOf('assets/');
    return i >= 0 ? (d[src.slice(i).split('?')[0]] || null) : null;
  }
  function imgLoaded(img) {
    img.classList.add('is-loaded');
    var w = img.closest('figure, .ch-thumb, .hero-illus-frame');
    if (w) w.classList.add('is-loaded');
  }
  var imgObserver = null;
  function observeAhead(img) {
    if (!('IntersectionObserver' in window)) { img.loading = 'eager'; return; }
    if (!imgObserver) {
      imgObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var im = en.target;
          imgObserver.unobserve(im);
          if (!im.complete) im.loading = 'eager';
        });
      }, { rootMargin: '900px 0px', threshold: 0 });
    }
    imgObserver.observe(img);
  }
  function enhanceImages(root) {
    if (!root) return;
    localizeImages(root);
    $$('img', root).forEach(function (img) {
      if (img.dataset.mhImg === '2' || (img.dataset.mhImg === '1' && !S.imgDims)) { if (img.complete && img.naturalWidth > 0) imgLoaded(img); return; }
      var src = img.getAttribute('src') || '';
      var hero = !!img.closest('.chapter-hero-illustration');
      var fig = !!img.closest('figure.fig');
      var mio = !!img.closest('.mio-art-wrap');
      var thumb = !!img.closest('.ch-thumb');
      if (!(hero || fig || mio || thumb)) return;
      var first = !img.dataset.mhImg;
      img.dataset.mhImg = S.imgDims ? '2' : '1';
      var dm = imgDimsFor(src);
      if (dm && dm[0] > 0 && dm[1] > 0) {
        img.setAttribute('width', dm[0]); img.setAttribute('height', dm[1]);
        if (fig || hero) {
          /* keep each picture's own proportions (clamped for very tall/wide files) */
          var r = Math.max(0.66, Math.min(2.4, dm[0] / dm[1]));
          var ars = dm[0] + ' / ' + dm[1];
          if (Math.abs(r - dm[0] / dm[1]) > 0.0001) ars = String(Math.round(r * 10000) / 10000);
          img.style.aspectRatio = ars;
          var bx = img.closest(fig ? '.fig-img' : '.hero-illus-frame');
          if (bx) bx.style.aspectRatio = ars;
          if (dm[0] / dm[1] < 1) img.classList.add('is-portrait');
        } else if (mio) {
          var wrap = img.closest('.mio-art-wrap');
          if (wrap) wrap.style.aspectRatio = dm[0] + ' / ' + dm[1];
        }
      } else if (!img.getAttribute('width') && fig) {
        img.setAttribute('width', 960); img.setAttribute('height', 640);
      }
      if (fig && !img.style.aspectRatio) {
        var fw = +img.getAttribute('width') || 3, fh = +img.getAttribute('height') || 2;
        img.style.aspectRatio = fw + ' / ' + fh;
        var fb = img.closest('.fig-img'); if (fb) fb.style.aspectRatio = fw + ' / ' + fh;
      }
      img.classList.add('mh-img');
      if (!first) { if (img.complete && img.naturalWidth > 0) imgLoaded(img); return; }
      if (hero || mio) { img.loading = 'eager'; img.setAttribute('fetchpriority', 'high'); }
      else if (fig) { img.loading = 'lazy'; observeAhead(img); }
      if (img.complete && img.naturalWidth > 0) imgLoaded(img);
      else {
        img.addEventListener('load', function () { imgLoaded(img); }, { once: true });
        img.addEventListener('error', function () { imgLoaded(img); }, { once: true });
        if (img.decode) img.decode().then(function () { imgLoaded(img); }, function () { /* load/error events handle it */ });
      }
    });
  }
  function preloadMioNeighbours(data, step) {
    var list = [];
    var spreads = data.spreads || [];
    [step + 1, step - 1, step + 2].forEach(function (k) {
      if (k === 0 && data.cover) list.push(data.cover.image);
      else if (k >= 1 && k <= spreads.length) list.push(spreads[k - 1].image);
    });
    list.forEach(function (u) { if (!u) return; var im = new Image(); im.decoding = 'async'; im.src = u; });
  }

  /* ---------- reader ---------- */
  function hashFor(r) { return chapterLink(r.book, r.ch) + (r.sec ? '/' + r.sec : ''); }
  function switchHref(b) {
    if (S.reader && S.reader.book !== 'express' && b !== 'express') return '#/read/' + b + '/' + S.reader.ch + (S.reader.sec ? '/' + S.reader.sec : '');
    return '#/book/' + b;
  }
  function updateSwitchLinks() {
    $$('a[data-switch-book]').forEach(function (a) { a.setAttribute('href', switchHref(a.getAttribute('data-switch-book'))); });
    syncMainNavLinks();
  }
  function saveLast() { var r = S.reader; if (r) store.set('mh.last', { book: r.book, ch: r.ch, sec: r.sec || '' }); }

  function renderReader(book, chId, sec, q) {
    if (!S.manifest.books[book]) return renderNotFound();
    if (!available(book) && !isEnFallback(book)) return renderSoon(book);
    var already = S.reader && S.reader.book === book && S.reader.ch === chId && !q;
    if (already) { if (sec) scrollToSection(sec, true); else toTop(); return; }
    if (!S.books[book]) loading();
    closeGlossaryPopover();
    return Promise.all([loadBook(book), loadGlossary()]).then(function (res) {
      var data = res[0];
      var idx = data.chapters.findIndex(function (c) { return c.id === chId; });
      if (idx < 0) return renderNotFound();
      var c = data.chapters[idx], prev = data.chapters[idx - 1], next = data.chapters[idx + 1];
      S.book = book; store.set('mh.book', book);
      S.reader = { book: book, ch: chId, sec: '', sectionEls: [] };
      document.body.classList.add('has-reader');
      var mapHref = book === 'express' ? '#/map' : ('#/map?ch=' + c.num + (book === 'kids' ? '&kids=1' : ''));
      var mapBtn = '<p class="ch-map-cta"><a class="btn btn-map" href="' + mapHref + '">🗺 ' + esc(t('map.chapter.cta')) + '</a></p>';
      var sections = c.sections.map(function (s) {
        var displayTitle = formatSectionTitle(s.title, book);
        var addMap = (book === 'kids' && s.id === 's08') || (book === 'adult' && (/Поїдь і подивись/i.test(s.title) || /Що побачити на острові/i.test(s.title) || /<h3[^>]*>\s*Що побачити на острові/i.test(s.html || '')));
        var extraCls = s.kind === 'visit' ? ' visit-box' : '';
        return '<section class="sec sec-' + esc(s.kind) + extraCls + '" id="' + esc(c.id + '-' + s.id) + '" data-sec="' + esc(s.id) + '"><h2>' + esc(displayTitle) + '</h2>' + s.html + (addMap ? mapBtn : '') + '</section>';
      }).join('');
      var chTocHtml = '<details class="ch-toc-details"><summary>' + esc(t('reader.toc.toggle')) + '</summary><ol class="ch-toc-list">' +
        c.sections.map(function (s) {
          return '<li><button type="button" class="ch-toc-btn" data-sec="' + esc(s.id) + '">' + esc(formatSectionTitle(s.title, book)) + '</button></li>';
        }).join('') + '</ol></details>';
      var fb = isEnFallback(book);
      app().innerHTML = '<div class="reader book-' + book + '">' +
        '<header class="reader-top"><div class="reader-controls">' + bookSwitch(book, switchHref, fb) + fontControlHtml() + '</div>' +
        (fb ? enFallbackNoticeHtml() : '') +
        '<p class="kicker">' + esc(t(book === 'express' ? 'reader.turn' : 'reader.chapter', { n: c.num })) + (c.timespan ? ' · ' + esc(c.timespan) : '') + '</p>' +
        '<h1' + (fb ? ' lang="en"' : '') + '>' + esc(stripPrefix(c.title)) + '</h1>' + (c.subtitle ? '<p class="lead"' + (fb ? ' lang="en"' : '') + '>' + esc(c.subtitle) + '</p>' : '') +
        '<p class="muted small">' + esc(readTimeLabel(c.words)) + ' · <a class="reader-map-link" href="' + mapHref + '">' + esc(t('map.chapter.cta')) + '</a></p>' +
        chTocHtml + '</header>' +
        (c.illustration ? '<figure class="chapter-hero-illustration"><div class="hero-illus-frame"><img src="' + esc(c.illustration.path) + '" alt="' + esc(c.illustration.alt_uk || '') + '" loading="eager" fetchpriority="high" decoding="async" width="1200" height="675"></div><figcaption><span class="illustration-badge">' + esc(c.illustration.note_uk || t('illus.note')) + '</span> ' + esc(c.illustration.caption_uk || '') + '</figcaption></figure>' : '') +
        '<article class="prose" lang="' + esc(contentLang(book)) + '">' + (c.intro_html ? '<div class="intro">' + c.intro_html + '</div>' : '') + sections + '</article>' +
        '<nav class="pager">' +
        (prev ? '<a class="pager-prev" href="' + chapterLink(book, prev.id) + '"><small>← ' + esc(t('reader.prev')) + '</small><span>' + esc(stripPrefix(prev.title)) + '</span></a>' : '<span></span>') +
        (next ? '<a class="pager-next" href="' + chapterLink(book, next.id) + '"><small>' + esc(t('reader.next')) + ' →</small><span>' + esc(stripPrefix(next.title)) + '</span></a>' : '<span class="pager-end">' + esc(t('reader.end')) + '</span>') +
        '</nav></div>';
      stripGradeBadges($('.reader', app()));
      S.reader.sectionEls = $$('.sec', app());
      syncMainNavLinks();
      $$('.ch-toc-btn', app()).forEach(function (b) {
        b.addEventListener('click', function () {
          var det = b.closest('details');
          if (det) det.open = false;
          scrollToSection(b.getAttribute('data-sec'));
        });
      });
      $$('.font-ctl [data-font-step]', app()).forEach(function (b) { b.addEventListener('click', function () { stepFont(parseInt(b.getAttribute('data-font-step'), 10)); }); });
      applyFont();
      var firstMark = null;
      if (q) { firstMark = highlight(sec ? $('.sec[data-sec="' + sec + '"]', app()) || app() : app(), q) || (sec ? highlight(app(), q) : null); }
      if (!fb) decorateGlossary($('.prose', app()), book, chId);
      renderDrawer();
      document.title = stripPrefix(c.title) + ' — ' + t('app.name');
      saveLast();
      trackEvent('chapter_open', { book: book, chapter: c.num });
      beginLastRead({ route: chapterLink(book, chId), book: book, bookLabel: t('book.' + book + '.long'), chapterTitle: stripPrefix(c.title), num: c.num });
      if (firstMark) firstMark.scrollIntoView({ behavior: 'instant', block: 'center' });
      else if (sec) scrollToSection(sec, true);
      else toTop();
      setTimeout(onScroll, 50);
    });
  }
  function stripGradeBadges(root) {
    if (!root) return;
    $$('.grade', root).forEach(function (b) {
      var prev = b.previousSibling;
      b.remove();
      if (prev && prev.nodeType === 3) prev.nodeValue = prev.nodeValue.replace(/[  ]+$/, '');
    });
  }
  function toTop() { window.scrollTo(0, 0); requestAnimationFrame(function () { window.scrollTo(0, 0); }); }
  function stick(sec) {
    /* lazy images above the target change the layout while they load: keep the section pinned for a moment unless the reader scrolls */
    var r = S.reader; if (!r) return;
    r.stick = sec;
    var stop = function () { if (S.reader === r) r.stick = null; };
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, stop, { once: true, passive: true }); });
    setTimeout(stop, 3500);
  }
  function onImgLoad(e) {
    var r = S.reader;
    if (!r || !r.stick || !e.target || e.target.tagName !== 'IMG') return;
    var el = $('.sec[data-sec="' + r.stick + '"]', app());
    if (el && e.target.getBoundingClientRect().top < el.getBoundingClientRect().top) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  function scrollToSection(sec, instant) {
    var el = $('.sec[data-sec="' + sec + '"]', app());
    if (!el) { toTop(); return; }
    el.scrollIntoView({ behavior: instant ? 'instant' : 'smooth', block: 'start' });
    if (instant) stick(sec);
    if (S.reader) { S.reader.sec = sec; markActive(sec); saveLast(); history.replaceState(null, '', hashFor(S.reader)); updateSwitchLinks(); }
  }
  function markActive(sec) {
    $$('.pill', app()).forEach(function (p) {
      var on = p.getAttribute('data-sec') === sec;
      p.classList.toggle('on', on);
      if (on && p.scrollIntoView) { var box = p.parentNode; box.scrollTo({ left: p.offsetLeft - box.clientWidth / 2 + p.clientWidth / 2, behavior: 'smooth' }); }
    });
    $$('#drawer .toc ul a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-sec') === sec); });
    revealActiveToc();
  }
  function revealActiveToc() {
    var d = $('#drawer'); if (!d) return;
    var desktop = window.matchMedia('(min-width:1100px)').matches && document.body.classList.contains('has-reader') && !document.body.classList.contains('drawer-collapsed');
    if (!desktop && !document.body.classList.contains('drawer-open')) return;
    var a = $('#drawer .toc ul a.on', d) || $('#drawer .toc > li.on > a', d);
    if (!a || d.scrollHeight <= d.clientHeight) return;
    var dr = d.getBoundingClientRect(), ar = a.getBoundingClientRect();
    if (ar.top < dr.top + 8 || ar.bottom > dr.bottom - 8) d.scrollTop += (ar.top - dr.top) - (d.clientHeight - ar.height) / 2;
  }
  function onScroll() {
    if (S.raf) return;
    S.raf = requestAnimationFrame(function () {
      S.raf = 0;
      var bar = $('#progress'), r = S.reader;
      if (!r) { bar.style.width = '0'; return; }
      bar.style.width = readPct() + '%';
      var off = ($('#topbar').offsetHeight + (($('.pills', app()) || {}).offsetHeight || 0)) + 24, cur = '';
      for (var i = 0; i < r.sectionEls.length; i++) {
        if (r.sectionEls[i].getBoundingClientRect().top <= off) cur = r.sectionEls[i].getAttribute('data-sec'); else break;
      }
      if (cur !== r.sec) { r.sec = cur; markActive(cur); saveLast(); history.replaceState(null, '', hashFor(r)); updateSwitchLinks(); }
      scheduleLastRead();
    });
  }

  /* ---------- drawer ---------- */
  function fitTocTitles(d) {
    $$('.toc > li > a > span:last-child', d).forEach(function (el) {
      el.style.fontSize = '';
      if (!el.getBoundingClientRect().width) return;
      var base = parseFloat(getComputedStyle(el).fontSize);
      for (var size = base; size >= base * 0.85; size -= 0.25) {
        var lh = parseFloat(getComputedStyle(el).lineHeight);
        if (el.getBoundingClientRect().height <= lh * 2 + 2) break;
        el.style.fontSize = (size - 0.25) + 'px';
      }
      // Never hide a title: if it still needs more room, show the complete title.
    });
  }
  var tocFitPending = false;
  function scheduleTocFit() {
    if (tocFitPending) return;
    tocFitPending = true;
    requestAnimationFrame(function () { tocFitPending = false; var d = $('#drawer'); if (d) fitTocTitles(d); });
  }
  window.addEventListener('resize', scheduleTocFit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleTocFit);
  function renderDrawer() {
    var d = $('#drawer'), m = S.manifest, r = S.reader, book = r ? r.book : S.book;
    var cur = r && r.ch, curData = r && S.books[r.book] && S.books[r.book].chapters.find(function (c) { return c.id === cur; });
    var routeView = document.body.dataset.route || 'home';
    var navItems = [['#/', 'home', 'nav.home'], ['#/timeline', 'timeline', 'nav.timeline'], ['#/map', 'map', 'nav.map'], ['#/disputes', 'disputes', 'nav.disputes'], ['#/guide', 'guide', 'nav.guide'], ['#/credits', 'credits', 'footer.credits']];
    var navHtml = '<nav class="drawer-nav" aria-label="' + esc(t('nav.main')) + '"><span class="drawer-nav-title" aria-hidden="true">' + esc(t('nav.sections')) + '</span>' +
      navItems.map(function (it) { return '<a href="' + it[0] + '"' + (routeView === it[1] ? ' class="on" aria-current="page"' : '') + '>' + esc(t(it[2])) + '</a>'; }).join('') + '</nav>';
    d.innerHTML = '<div class="drawer-head"><strong>' + esc(t('nav.contents')) + '</strong><button type="button" class="icon-btn" id="drawerClose" aria-label="' + esc(t('nav.close')) + '">✕</button></div>' +
      navHtml + bookSwitch(book, switchHref, true) + '<ol class="toc">' + bookChaptersMeta(book).map(function (c) {
        var on = c.id === cur;
        return '<li class="' + (on ? 'on' : '') + '"><a href="' + chapterLink(book, c.id) + '"><span class="no">' + c.num + '</span><span>' + esc(stripPrefix(c.title)) + '</span></a>' +
          (on && curData ? '<ul>' + curData.sections.map(function (s, si) { var label = formatSectionTitle(s.title, book); return '<li><a data-sec="' + esc(s.id) + '" href="' + chapterLink(book, c.id) + '/' + esc(s.id) + '" title="' + esc(label) + '"><span class="toc-sub-no">' + esc(c.num + '.' + (si + 1)) + '</span><span class="toc-sub-t">' + esc(label) + '</span></a></li>'; }).join('') + '</ul>' : '') + '</li>';
      }).join('') + '</ol>' +
      '<div class="drawer-lang">' + langToggleHtml() + '</div>' +
      '<div class="drawer-extra"><a href="' + (isEnFallback('mio') ? '#/mio?en=1' : '#/mio') + '">' + esc(t('card.mio')) + '</a></div>';
    $('#drawerClose').addEventListener('click', closeDrawerFromButton);
    fitTocTitles(d);
    if (r && r.sec) markActive(r.sec);
  }
  function toggleDrawer() {
    if (window.matchMedia('(min-width:1100px)').matches && document.body.classList.contains('has-reader')) { document.body.classList.toggle('drawer-collapsed'); store.set('mh.collapsed', document.body.classList.contains('drawer-collapsed')); return; }
    renderDrawer();
    document.body.classList.toggle('drawer-open');
    revealActiveToc();
  }
  function desktopReaderDrawer() { return window.matchMedia('(min-width:1100px)').matches && document.body.classList.contains('has-reader'); }
  function closeDrawer() { document.body.classList.remove('drawer-open'); }
  /* the × inside the panel: on desktop in the reader it collapses the sticky contents column */
  function closeDrawerFromButton() {
    if (desktopReaderDrawer()) { document.body.classList.add('drawer-collapsed'); store.set('mh.collapsed', true); }
    closeDrawer();
  }

  /* ---------- search ---------- */
  function norm(s) { return String(s).toLowerCase().replace(/[\u2019\u02bc\u2018`]/g, "'"); }
  function tokens(q) { return norm(q).split(/\s+/).filter(function (x) { return x.length >= 2; }); }
  function reEsc(s) { return s.replace(/[.*+?^$${}()|[\]\\]/g, '\\$&'); }
  function tokRe(toks) { return new RegExp('(' + toks.map(function (x) { return reEsc(x).replace(/'/g, "['\u2019\u02bc]"); }).join('|') + ')', 'gi'); }
  function markHtml(text, toks) {
    var re = tokRe(toks);
    return text.split(re).map(function (p, i) { return i % 2 ? '<mark>' + esc(p) + '</mark>' : esc(p); }).join('');
  }
  function highlight(root, q) {
    var toks = tokens(q);
    if (!toks.length || !root) return null;
    var re = tokRe(toks), first = null, nodes = [];
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.parentElement && n.parentElement.closest('script,style,mark,button') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(function (n) {
      re.lastIndex = 0;
      if (!re.test(n.nodeValue)) return;
      re.lastIndex = 0;
      var frag = document.createDocumentFragment();
      n.nodeValue.split(re).forEach(function (part, i) {
        if (i % 2) { var mk = document.createElement('mark'); mk.textContent = part; frag.appendChild(mk); if (!first) first = mk; }
        else if (part) frag.appendChild(document.createTextNode(part));
      });
      n.parentNode.replaceChild(frag, n);
    });
    return first;
  }
  function buildIndex(book, data) {
    if (S.searchIdx[book]) return S.searchIdx[book];
    var idx = [];
    data.chapters.forEach(function (c) {
      c.sections.forEach(function (s) { idx.push({ ch: c, s: s, n: norm(s.title + ' \u2014 ' + s.text), nt: norm(s.title) }); });
    });
    S.searchIdx[book] = idx;
    return idx;
  }
  function searchBooks() { return ['express', 'adult', 'kids'].filter(available); }
  function searchBookLabel(b) { return b === 'mio' ? t('search.mio') : b === 'guide' ? t('card.guide') : t('book.' + b); }
  function htmlToText(html) {
    var d = document.createElement('div');
    d.innerHTML = String(html || '').replace(/<\/(td|th)>/gi, ' $& ').replace(/<\/(p|li|h[1-6]|tr|div|blockquote|figcaption|dt|dd)>/gi, ' $& ').replace(/<br\s*\/?>/gi, ' ');
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function guideIndex(g) {
    if (S.searchIdx.guide) return S.searchIdx.guide;
    var idx = [];
    (g.sections || []).forEach(function (sec) {
      var text = htmlToText(sec.html);
      idx.push({ href: '#/guide/' + sec.id, title: sec.title || '', text: text, n: norm((sec.title || '') + ' — ' + text), nt: norm(sec.title || '') });
    });
    S.searchIdx.guide = idx;
    return idx;
  }
  function scoreEntry(e, toks) {
    var score = 0;
    for (var i = 0; i < toks.length; i++) {
      var cnt = e.n.split(toks[i]).length - 1;
      if (!cnt) return 0;
      score += cnt + (e.nt.indexOf(toks[i]) >= 0 ? 6 : 0);
    }
    return score;
  }
  function mioIndex(data) {
    if (S.searchIdx.mio) return S.searchIdx.mio;
    var idx = [];
    function add(href, label, title, text) { idx.push({ href: href, label: label, title: title, text: text, n: norm(title + ' \u2014 ' + text), nt: norm(title) }); }
    if (data.cover) add('#/mio', t('search.mio.cover'), data.title || '', [data.subtitle, data.cover.alt, t('mio.lead')].filter(Boolean).join(' '));
    (data.spreads || []).forEach(function (sp) {
      add('#/mio/' + sp.num, t('search.mio.spread', { n: sp.num }), sp.title || '', [sp.text, sp.prompt].filter(Boolean).join(' '));
    });
    var pn = data.parents_note;
    if (pn) add('#/mio/parents', t('search.mio.parents'), pn.title || '', [pn.intro].concat((pn.items || []).map(function (it) { return (it.title || '') + ' ' + (it.text || ''); })).filter(Boolean).join(' '));
    S.searchIdx.mio = idx;
    return idx;
  }
  function snippetFor(plain, n, toks) {
    var i = n.indexOf(toks[0]), at = Math.max(0, i - 70);
    var j = plain.indexOf(' ', at); if (at > 0 && j > 0 && j < at + 20) at = j + 1;
    return (at > 0 ? '… ' : '') + plain.slice(at, at + 190) + (at + 190 < plain.length ? ' …' : '');
  }
  function renderSearch(book, q) {
    document.title = t('search.title') + (q ? ': ' + q : '') + ' — ' + t('app.name');
    leaveReader();
    var books = searchBooks();
    var filter = (book === 'mio' || book === 'guide' || books.indexOf(book) >= 0) ? book : 'all';
    $('#q').value = q;
    if (books.some(function (b) { return !S.books[b]; }) || !S.mio) loading();
    return Promise.all(books.map(loadBook).concat([loadMio().catch(function () { return null; }), loadGuide().catch(function () { return null; })])).then(function (loaded) {
      var mioData = loaded[loaded.length - 2];
      var guideData = loaded[loaded.length - 1];
      var toks = tokens(q);
      var groups = [];
      books.forEach(function (b, bi) {
        var res = [];
        buildIndex(b, loaded[bi]).forEach(function (e) { var sc = scoreEntry(e, toks); if (sc) res.push({ e: e, score: sc, book: b }); });
        res.sort(function (x, y) { return y.score - x.score; });
        groups.push({ book: b, res: res });
      });
      if (mioAvailable()) {
        var mioRes = [];
        if (mioData) mioIndex(mioData).forEach(function (e) { var sc = scoreEntry(e, toks); if (sc) mioRes.push({ e: e, score: sc, book: 'mio' }); });
        mioRes.sort(function (x, y) { return y.score - x.score; });
        groups.push({ book: 'mio', res: mioRes });
      }
      var guideRes = [];
      if (guideData) guideIndex(guideData).forEach(function (e) { var sc = scoreEntry(e, toks); if (sc) guideRes.push({ e: e, score: sc, book: 'guide' }); });
      guideRes.sort(function (x, y) { return y.score - x.score; });
      groups.push({ book: 'guide', res: guideRes });
      var total = groups.reduce(function (n, g) { return n + g.res.length; }, 0);
      function tabHref(b) { return '#/search/' + b + (q ? '?q=' + encodeURIComponent(q) : ''); }
      function tab(b, label, n) {
        var on = filter === b;
        return '<a class="seg search-tab' + (on ? ' on' : '') + (n === 0 && toks.length ? ' is-empty' : '') + '" data-search-tab="' + b + '" href="' + tabHref(b) + '"' + (on ? ' aria-current="page"' : '') + '>' +
          esc(label) + ' <span class="search-count">(' + n + ')</span></a>';
      }
      var head = '<h1>' + esc(t('search.title')) + (q ? ': «' + esc(q) + '»' : '') + '</h1>' +
        '<form class="search-page-form" id="searchPageForm" role="search">' +
          '<input type="search" id="searchPageQ" autocomplete="off" enterkeyhint="search" value="' + esc(q) + '" placeholder="' + esc(t('search.placeholder')) + '" aria-label="' + esc(t('search.input')) + '">' +
          '<button type="submit" class="btn btn-primary search-page-submit"><span aria-hidden="true">🔍</span> ' + esc(t('search.submit')) + '</button>' +
        '</form>' +
        '<div class="search-popular"><span class="search-popular-k">' + esc(t('search.popular')) + '</span>' +
          [1, 2, 3].map(function (k) { var pq = t('search.popular.' + k); return '<a class="search-chip" href="#/search/all?q=' + encodeURIComponent(pq) + '">' + esc(pq) + '</a>'; }).join('') +
        '</div>';
      var out = '';
      if (toks.length) {
        head += '<nav class="search-tabs" aria-label="' + esc(t('search.tabs')) + '">' + tab('all', t('search.all'), total) +
          groups.map(function (g) { return tab(g.book, searchBookLabel(g.book), g.res.length); }).join('') + '</nav>';
      }
      if (!toks.length) out = '<p>' + esc(t('search.short')) + '</p>';
      else {
        var shownGroups = filter === 'all' ? groups : groups.filter(function (g) { return g.book === filter; });
        var count = shownGroups.reduce(function (n, g) { return n + g.res.length; }, 0);
        if (!count) {
          if (filter !== 'all' && total > 0) {
            out = '<div class="search-cross" role="status"><p><strong>' + esc(t('search.nonebook')) + '</strong> ' + esc(t('search.others')) + '</p><p class="search-cross-links">' +
              groups.filter(function (g) { return g.res.length; }).map(function (g) {
                return '<a class="btn search-cross-btn" href="' + tabHref(g.book) + '">' + esc(searchBookLabel(g.book)) + ' (' + g.res.length + ')</a>';
              }).join(' ') + ' <a class="btn search-cross-btn" href="' + tabHref('all') + '">' + esc(t('search.all')) + ' (' + total + ')</a></p></div>';
          } else out = '<p>' + esc(t('search.none', { q: q })) + '</p>';
        } else {
          out = '<p class="search-summary"><strong>' + esc(filter === 'all' ? t('search.total', { n: count }) : t('search.inbook', { book: searchBookLabel(filter), n: count })) + '</strong></p>';
          var cap = filter === 'all' ? 40 : 80;
          shownGroups.forEach(function (g) {
            if (!g.res.length) return;
            if (filter === 'all') out += '<h2 class="search-group-title">' + esc(searchBookLabel(g.book)) + ' <span class="search-count">(' + g.res.length + ')</span></h2>';
            out += '<ul class="results" data-book="' + g.book + '">' + g.res.slice(0, cap).map(function (r) {
              var e = r.e;
              if (g.book === 'mio' || g.book === 'guide') {
                var gLabel = g.book === 'guide' ? t('card.guide') : t('search.mio') + ' · ' + e.label;
                return '<li><a href="' + e.href + '"><span class="res-k">' + esc(gLabel) + '</span><span class="res-t">' + markHtml(e.title, toks) + '</span><span class="res-s">' + markHtml(snippetFor(e.text, e.n, toks), toks) + '</span></a></li>';
              }
              return '<li><a href="' + chapterLink(g.book, e.ch.id) + '/' + e.s.id + '?q=' + encodeURIComponent(q) + '"><span class="res-k">' +
                (filter === 'all' ? esc(searchBookLabel(g.book)) + ' · ' : '') + esc(t('reader.chapter', { n: e.ch.num })) + ' · ' + esc(e.s.title) + '</span><span class="res-t">' + esc(stripPrefix(e.ch.title)) + '</span><span class="res-s">' + markHtml(snippetFor(e.s.text, e.n, toks), toks) + '</span></a></li>';
            }).join('') + '</ul>';
            if (g.res.length > cap) out += '<p class="muted">' + esc(t('search.capped', { n: cap })) + '</p>';
          });
        }
      }
      app().innerHTML = '<div class="search-page search-scope-' + filter + '">' + head + out + '</div>';
      var pf = $('#searchPageForm');
      if (pf) pf.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = $('#searchPageQ').value.trim();
        $('#q').value = v;
        var target = '#/search/' + filter + '?q=' + encodeURIComponent(v);
        if (location.hash === target) renderSearch(filter, v); else location.hash = target;
      });
      renderDrawer();
      toTop();
    });
  }

  /* ---------- Mio 3–6 picture book ---------- */
  function renderMio(stepParam, params) {
    leaveReader();
    var fb = isEnFallback('mio');
    if (!mioAvailable() && !(fb && ((params && params.get('en') === '1') || stepParam))) return renderSoon('mio');
    if (!S.mio) loading();
    return loadMio().then(function (data) {
      var spreads = data.spreads || [];
      var totalSpreads = spreads.length;
      var step = 0;
      if (stepParam === 'parents') step = totalSpreads + 1;
      else if (stepParam && /^\d+$/.test(stepParam)) {
        var n = parseInt(stepParam, 10);
        if (n >= 1 && n <= totalSpreads) step = n;
      }
      document.title = data.title + ' — ' + t('app.name');
      if (step >= 1) trackEvent('chapter_open', { book: 'mio', chapter: step > totalSpreads ? 'parents' : step });

      function stepHash(idx) {
        if (idx <= 0) return fb ? '#/mio?en=1' : '#/mio';
        if (idx > totalSpreads) return '#/mio/parents';
        return '#/mio/' + idx;
      }

      var bodyHtml = '';
      if (step === 0) {
        bodyHtml = (fb ? enFallbackNoticeHtml() : '') + '<article class="mio-stage mio-cover-stage"' + (fb ? ' lang="en"' : '') + '>' +
          '<figure class="mio-art-wrap"><img src="' + esc(data.cover.image) + '" alt="' + esc(data.cover.alt || data.title) + '" loading="eager" decoding="async"></figure>' +
          '<div class="mio-copy">' +
            '<p class="kicker">' + esc(data.subtitle) + '</p>' +
            '<h1>' + esc(data.title) + '</h1>' +
            '<p class="mio-lead">' + esc(t('mio.lead')) + '</p>' +
            '<div class="mio-cover-actions">' +
              '<a class="btn btn-kids mio-start-btn" href="#/mio/1">' + esc(t('mio.start')) + '</a>' +
              downloadBtnsHtml('mio', true) +
            '</div>' +
          '</div>' +
        '</article>';
      } else if (step <= totalSpreads) {
        var sp = spreads[step - 1];
        bodyHtml = (fb ? enFallbackNoticeHtml() : '') + '<article class="mio-stage mio-spread-stage" id="mioSwipeArea"' + (fb ? ' lang="en"' : '') + '>' +
          '<div class="mio-top-bar">' +
            '<a class="mio-back-cover" href="' + stepHash(0) + '">← ' + esc(t('mio.cover')) + '</a>' +
            '<span class="mio-counter">' + sp.num + ' / ' + totalSpreads + '</span>' +
          '</div>' +
          '<figure class="mio-art-wrap"><img src="' + esc(sp.image) + '" alt="' + esc(sp.alt || sp.title) + '" loading="eager" decoding="async"></figure>' +
          '<div class="mio-copy">' +
            '<h2 class="mio-sp-title">' + esc(sp.title) + '</h2>' +
            '<p class="mio-text">' + esc(sp.text) + '</p>' +
            (sp.prompt ? '<div class="mio-prompt"><span class="mio-prompt-k">' + esc(t('mio.prompt.label')) + '</span><p>' + esc(sp.prompt) + '</p></div>' : '') +
          '</div>' +
          '<nav class="mio-nav" aria-label="' + esc(t('mio.nav')) + '">' +
            '<a class="btn mio-nav-btn" href="' + stepHash(step - 1) + '">← ' + esc(step === 1 ? t('mio.cover') : t('mio.prev')) + '</a>' +
            '<div class="mio-dots" aria-hidden="true">' + spreads.map(function (x) {
              return '<span class="mio-dot' + (x.num === step ? ' on' : '') + '"></span>';
            }).join('') + '</div>' +
            '<a class="btn btn-kids mio-nav-btn" href="' + stepHash(step + 1) + '">' + esc(step === totalSpreads ? t('mio.parents') : t('mio.next')) + ' →</a>' +
          '</nav>' +
        '</article>';
      } else {
        var pn = data.parents_note || { title: '', intro: '', items: [] };
        bodyHtml = '<article class="mio-stage mio-parents-stage">' +
          '<div class="mio-top-bar">' +
            '<a class="mio-back-cover" href="#/mio/' + totalSpreads + '">← ' + esc(t('mio.prev')) + '</a>' +
            '<span class="mio-counter">' + esc(t('mio.parents')) + '</span>' +
          '</div>' +
          '<div class="mio-copy">' +
            '<h1>' + esc(pn.title) + '</h1>' +
            (pn.intro ? '<p class="mio-lead">' + esc(pn.intro) + '</p>' : '') +
            '<ul class="mio-parents-list">' + (pn.items || []).map(function (it) {
              return '<li><strong>' + esc(it.title) + '</strong> ' + esc(it.text) + '</li>';
            }).join('') + '</ul>' +
            '<div class="mio-cover-actions">' +
              '<a class="btn btn-kids" href="#/mio/1">' + esc(t('mio.restart')) + '</a>' +
              downloadBtnsHtml('mio', true) +
            '</div>' +
            '<p class="muted small mio-copy-note">' + esc(data.copyright) + '</p>' +
          '</div>' +
        '</article>';
      }

      app().innerHTML = '<div class="mio-view">' + bodyHtml + '</div>';
      if (step >= 1 && step <= totalSpreads) {
        beginLastRead({ route: '#/mio/' + step, book: 'mio', bookLabel: t('card.mio'), chapterTitle: spreads[step - 1].title, num: 0, mio: true, spread: step, pct: Math.round(step / totalSpreads * 100) });
      } else endLastRead();

      var area = $('#mioSwipeArea');
      if (area) {
        var sx = 0, sy = 0;
        area.addEventListener('touchstart', function (e) {
          if (e.touches && e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
        }, { passive: true });
        area.addEventListener('touchend', function (e) {
          if (!e.changedTouches || !e.changedTouches.length) return;
          var dx = e.changedTouches[0].clientX - sx;
          var dy = e.changedTouches[0].clientY - sy;
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            if (dx < 0 && step <= totalSpreads) location.hash = stepHash(step + 1);
            else if (dx > 0 && step > 0) location.hash = stepHash(step - 1);
          }
        }, { passive: true });
      }
      enhanceImages(app());
      preloadMioNeighbours(data, step);
      toTop();
    });
  }

  /* ---------- timeline ---------- */
  function tlEraOf(e) { return e.period; }
  function tlShortDate(d) {
    d = String(d || '').replace(/\s*\((?:орієнтовно|approximate)\)/g, '').trim();
    var en = S.lang === 'en';
    if (/^\d{3,4}\s*[–-]\s*\d{3,4}$/.test(d)) return d;
    var parts = d.split(/\s+[–-]\s+/);
    if (parts.length < 2) return d;
    var a = parts[0].replace(/^(?:~|c\.\s*)/, '').replace(/\s*р\.\s*тому/, en ? ' years ago' : ' р. тому').replace(/\s*млн/, en ? ' million' : ' млн');
    var b = parts[1].replace(/^(?:~|c\.\s*|бл\.\s*)/, '');
    return a + ' – ' + b;
  }
  function tlEraOptionLabel(p) {
    var short = t('tl.era.short.' + p.id);
    if (!short || short === 'tl.era.short.' + p.id) short = p.title;
    var dates = tlShortDate(p.dates);
    return p.n + '. ' + short + (dates ? ' (' + dates + ')' : '');
  }
  function timelineUrl(id) { return location.origin + location.pathname + location.search + '#/timeline/' + encodeURIComponent(id); }
  function renderTimeline(focus) {
    document.title = t('nav.timeline') + ' — ' + t('app.name');
    leaveReader();
    if (!S.timeline) loading();
    return loadTimeline().then(function () {
      var tl = S.timeline, f = S.tl;
      var periods = tl.periods || [];
      var firstEra = periods.length ? periods[0].id : '';
      function tlActiveCount() {
        var n = 0;
        if (f.period) n++;
        if (f.q && f.q.trim()) n++;
        if (f.kids) n++;
        return n;
      }
      function isFiltered() { return tlActiveCount() > 0; }
      function updateTlFilterUi() {
        var cnt = tlActiveCount();
        var btn = $('#tlFiltersBtn');
        if (btn) {
          btn.textContent = t('filters.toggle') + (cnt ? ' (' + cnt + ')' : '');
          btn.classList.toggle('has-active', cnt > 0);
          btn.setAttribute('aria-expanded', f.filtersOpen ? 'true' : 'false');
        }
        var box = $('#tlFiltersBox');
        if (box) box.classList.toggle('is-open', !!f.filtersOpen);
        var rst = $('#tlReset');
        var anyResettable = Boolean(f.period || (f.q && f.q.trim()));
        if (rst) rst.hidden = !anyResettable;
      }
      var focusEv = focus ? tl.events.find(function (e) { return e.id === focus; }) : null;
      if (!S.tlOpen) { S.tlOpen = {}; if (firstEra) S.tlOpen[firstEra] = true; }
      if (focusEv) S.tlOpen[tlEraOf(focusEv)] = true;
      app().innerHTML = '<div class="timeline-page"><h1>' + esc(t('tl.title')) + '</h1><p class="lead">' + esc(t('tl.intro', { n: tl.count })) + '</p>' +
        '<div class="mobile-filter-bar"><button type="button" id="tlFiltersBtn" class="filter-toggle-btn" aria-expanded="false">' + esc(t('filters.toggle')) + '</button><span class="muted small" id="tlCount" role="status"></span></div>' +
        '<div id="tlFiltersBox" class="filters collapsible-filters' + (f.filtersOpen ? ' is-open' : '') + '"><label>' + esc(t('tl.period')) + '<select id="tlPeriod"><option value="">' + esc(t('tl.all')) + '</option>' +
        periods.map(function (p) { return '<option value="' + p.id + '"' + (f.period === p.id ? ' selected' : '') + '>' + esc(p.id + ' · ' + p.title) + '</option>'; }).join('') + '</select></label>' +
        '<label>' + esc(t('tl.find')) + '<input type="search" id="tlQ" value="' + esc(f.q) + '" placeholder="' + esc(t('tl.find')) + '"></label>' +
                '<div class="filter-foot"><label class="switch"><input type="checkbox" id="tlKids"' + (f.kids ? ' checked' : '') + '> <span>' + esc(t('tl.kids')) + '</span></label>' +
        '<button type="button" class="btn btn-ghost small" id="tlReset" hidden>' + esc(t('tl.reset')) + '</button></div></div>' +
        '<nav class="tl-era-bar" id="tlEraBar" aria-label="' + esc(t('tl.eras')) + '">' +
        '<label class="tl-era-jump"><span class="tl-era-jump-k">' + esc(t('tl.eras')) + '</span><select id="tlEraSelect"><option value="">' + esc(t('tl.era.choose')) + '</option>' +
        periods.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(tlEraOptionLabel(p)) + '</option>'; }).join('') + '</select></label>' +
        '<div class="tl-era-pills" id="tlEraPills"></div>' +
        '<button type="button" class="tl-expand-all" id="tlExpandAll" aria-pressed="false"></button></nav>' +
        '<div class="tl-eras" id="events"></div></div>';
      $('#tlFiltersBtn').addEventListener('click', function () { f.filtersOpen = !f.filtersOpen; updateTlFilterUi(); });
      $('#tlPeriod').addEventListener('change', function (e) { f.period = e.target.value; updateTlFilterUi(); drawEvents(); });
      $('#tlQ').addEventListener('input', function (e) { f.q = e.target.value; updateTlFilterUi(); drawEvents(); });
      $('#tlKids').addEventListener('change', function (e) { f.kids = e.target.checked; updateTlFilterUi(); drawEvents(); });
      $('#tlReset').addEventListener('click', function () { S.tl = { period: '', q: '', kids: f.kids, filtersOpen: f.filtersOpen }; renderTimeline(); });
      $('#tlEraSelect').addEventListener('change', function (e) {
        var id = e.target.value; if (!id) return;
        var det = document.getElementById('era-' + id);
        if (!det) return;
        det.open = true; S.tlOpen[id] = true;
        updateExpandAll();
        scrollToTlEl(det, 'start');
      });
      $('#tlExpandAll').addEventListener('click', function () {
        var groups = $$('.tl-era', app());
        var allOpen = groups.length && groups.every(function (d) { return d.open; });
        S.tlAllOpen = !allOpen;
        groups.forEach(function (d) { d.open = !allOpen; S.tlOpen[d.getAttribute('data-era')] = !allOpen; });
        updateExpandAll();
      });
      updateTlFilterUi();
      drawEvents();
      if (focus) {
        var el = document.getElementById('ev-' + focus);
        if (el) {
          var det = el.closest('.tl-era'); if (det) det.open = true;
          el.classList.add('flash');
          requestAnimationFrame(function () { scrollToTlEl(el, 'center'); });
          setTimeout(function () { if (document.body.contains(el)) scrollToTlEl(el, 'center'); }, 350);
        } else toTop();
      } else toTop();
    });
  }
  function scrollToTlEl(el, block) {
    var bar = $('#tlEraBar');
    var tb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tb')) * 16 || 56;
    var sticky = bar && getComputedStyle(bar).position === 'sticky';
    var off = tb + (sticky ? bar.offsetHeight : 0) + 12;
    var r = el.getBoundingClientRect();
    var y = window.scrollY + r.top - off;
    if (block === 'center') y -= Math.max(0, (window.innerHeight - off - r.height) / 3);
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  }
  function updateExpandAll() {
    var btn = $('#tlExpandAll'); if (!btn) return;
    var groups = $$('.tl-era', app());
    var allOpen = groups.length > 0 && groups.every(function (d) { return d.open; });
    btn.textContent = allOpen ? t('tl.collapse.all') : t('tl.expand.all');
    btn.setAttribute('aria-pressed', allOpen ? 'true' : 'false');
  }
  function srcChips(ids) {
    var S2 = S.sources || {};
    return ids.map(function (id) {
      var s = S2[id];
      if (!s) return '<li>' + esc(id) + '</li>';
      return '<li>' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.short) + '</a>' : esc(s.short)) + ' <span class="muted">' + esc(id) + '</span></li>';
    }).join('');
  }
  function drawEvents() {
    var tl = S.timeline, f = S.tl;
    var toks = tokens(f.q);
    var filtered = Boolean(f.period || (f.q && f.q.trim()) || f.kids);
    var list = tl.events.filter(function (e) {
      if (f.period && e.period !== f.period) return false;
      if (toks.length) { var hay = norm(e.title_uk + ' ' + e.summary_uk + ' ' + e.date_display_uk + ' ' + (e.kids_hook_uk || '')); return toks.every(function (x) { return hay.indexOf(x) >= 0; }); }
      return true;
    });
    if (!S.tlOpen) S.tlOpen = {};
    $('#tlCount').textContent = t('tl.shown', { n: list.length, total: tl.count });
    var periods = tl.periods || [];
    var byEra = {};
    list.forEach(function (e) { (byEra[e.period] = byEra[e.period] || []).push(e); });
    function evHtml(e) {
      var places = (e.places || []).map(function (p) { return tl.places[p] ? '<span class="chip">' + esc(tl.places[p]) + '</span>' : ''; }).join('');
      return '<li class="ev" id="ev-' + esc(e.id) + '"><div class="ev-date"><a class="ev-anchor" href="#/timeline/' + esc(e.id) + '" aria-label="' + esc(t('tl.event.link', { title: e.title_uk })) + '">' + esc(e.date_display_uk) + '</a></div><div class="ev-card">' +
        '<h3>' + esc(e.title_uk) + '</h3>' +
        (f.kids ? '<p class="ev-kids"><span aria-hidden="true">🧭</span> ' + esc(e.kids_hook_uk || e.summary_uk) + '</p>' : '<p>' + esc(e.summary_uk) + '</p>') +
        (places ? '<div class="chips">' + places + '</div>' : '') +
        '<div class="ev-links"><span class="muted">' + esc(t('tl.read')) + '</span> <a href="' + chapterLink('adult', e.chapter) + '">' + esc(t('book.adult') + (isEnFallback('adult') ? ' ' + t('soon.en.tag') : '')) + '</a> <a href="' + chapterLink('kids', e.chapter) + '">' + esc(t('book.kids') + (isEnFallback('kids') ? ' ' + t('soon.en.tag') : '')) + '</a>' +
        '<button type="button" class="ev-copy" data-ev-link="' + esc(e.id) + '" aria-label="' + esc(t('tl.event.copy') + ': ' + e.title_uk) + '">🔗 ' + esc(t('tl.event.copy')) + '</button><span class="ev-copied" aria-live="polite"></span></div>' +
        (e.sources && e.sources.length ? '<details><summary>' + esc(t('tl.sources', { n: e.sources.length })) + '</summary><ul class="srcs">' + srcChips(e.sources) + '</ul></details>' : '') +
        '</div></li>';
    }
    var shownPeriods = periods.filter(function (p) { return (byEra[p.id] || []).length; });
    var firstShown = shownPeriods.length ? shownPeriods[0].id : '';
    $('#events').innerHTML = list.length ? shownPeriods.map(function (p) {
      var evs = byEra[p.id];
      var open = filtered ? true : (S.tlOpen[p.id] != null ? !!S.tlOpen[p.id] : p.id === firstShown);
      return '<details class="tl-era" id="era-' + esc(p.id) + '" data-era="' + esc(p.id) + '"' + (open ? ' open' : '') + '>' +
        '<summary class="tl-era-head"><span class="tl-era-n" aria-hidden="true">' + esc(String(p.n || '')) + '</span><span class="tl-era-txt"><span class="tl-era-title">' + esc(p.title) + '</span><span class="tl-era-dates">' + esc(p.dates || '') + '</span></span>' +
        '<span class="tl-era-count">' + esc(t('tl.era.count', { n: evs.length })) + '</span><span class="tl-era-chev" aria-hidden="true"></span></summary>' +
        '<ol class="events">' + evs.map(evHtml).join('') + '</ol></details>';
    }).join('') : '<p class="empty">' + esc(t('tl.empty')) + '</p>';
    var pills = $('#tlEraPills');
    if (pills) {
      pills.innerHTML = periods.map(function (p) {
        var n = (byEra[p.id] || []).length;
        return '<button type="button" class="tl-era-pill' + (n ? '' : ' is-empty') + '" data-era="' + esc(p.id) + '"' + (n ? '' : ' disabled') + ' title="' + esc(p.title) + '" aria-label="' + esc(tlEraOptionLabel(p) + ' — ' + t('tl.era.count', { n: n })) + '">' +
          '<span class="tl-era-pill-n">' + esc(String(p.n)) + '</span><span class="tl-era-pill-t">' + esc(tlEraOptionLabel(p).replace(/^\d+\.\s*/, '')) + '</span><span class="tl-era-pill-c">' + n + '</span></button>';
      }).join('');
      $$('.tl-era-pill', pills).forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-era');
          var det = document.getElementById('era-' + id);
          if (!det) return;
          det.open = true; S.tlOpen[id] = true;
          $$('.tl-era-pill', pills).forEach(function (x) { x.classList.toggle('on', x === b); });
          updateExpandAll();
          scrollToTlEl(det, 'start');
        });
      });
    }
    $$('.tl-era', app()).forEach(function (det) {
      det.addEventListener('toggle', function () {
        if (!document.body.contains(det) || document.body.dataset.route !== 'timeline') return;
        var filteredNow = Boolean(S.tl.period || (S.tl.q && S.tl.q.trim()) || S.tl.kids);
        if (!filteredNow) S.tlOpen[det.getAttribute('data-era')] = det.open;
        updateExpandAll();
      });
    });
    $$('.ev-anchor', app()).forEach(function (a) {
      a.addEventListener('click', function () {
        var li = a.closest('.ev'); if (li) { $$('.ev.flash', app()).forEach(function (x) { x.classList.remove('flash'); }); li.classList.add('flash'); }
      });
    });
    $$('[data-ev-link]', app()).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-ev-link'), url = timelineUrl(id);
        history.replaceState(null, '', '#/timeline/' + encodeURIComponent(id));
        var note = b.parentNode.querySelector('.ev-copied');
        var done = function () { if (note) { note.textContent = t('dp.copied'); setTimeout(function () { note.textContent = ''; }, 2500); } };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, done); else done();
      });
    });
    updateExpandAll();
  }


  /* ---------- compact credits & licenses ---------- */
  function renderCredits() {
    document.title = t('credits.title') + ' — ' + t('app.name');
    leaveReader();
    loading();
    /* image credits come from the full history, which exists in Ukrainian only for now */
    var adultData = available('adult') ? loadBook('adult') : fetchJSON(S.manifest.books.adult.data.uk);
    return Promise.all([adultData, loadTimeline()]).then(function (res) {
      var currentView = document.body.dataset.route;
      if (currentView !== 'credits' && currentView !== 'sources') return;
      var book = available('adult') ? S.books.adult : res[0];
      var chapters = (book && book.chapters) || [];
      var chLines = chapters.map(function (ch) {
        var imgs = ch.images || [];
        if (!imgs.length) return '';
        var groups = [], seen = {};
        imgs.forEach(function (rec) {
          var author = rec.author || 'Wikimedia Commons';
          var lic = rec.license || 'CC';
          if (S.lang !== 'uk') { author = author.replace('Николай Максимович', 'Nikolai Maksimovich'); lic = lic.replace('Суспільне надбання (PD)', S.lang === 'es' ? 'Dominio público' : 'Public domain'); }
          var figNo = (rec.fig || '').replace(/^Рис\.\s*/, '');
          var key = author + '||' + lic;
          if (!seen[key]) {
            seen[key] = { figs: [], author: author, lic: lic, url: rec.source_url || '' };
            groups.push(seen[key]);
          }
          if (figNo) seen[key].figs.push(figNo);
        });
        var items = groups.map(function (g) {
          var label = t('fig.short') + ' ' + g.figs.join(', ') + ' — ' + g.author + ' (' + g.lic + ')';
          return g.url ? '<a href="' + esc(g.url) + '" target="_blank" rel="noopener">' + esc(label) + '</a>' : esc(label);
        });
        return '<p class="credits-line"><strong>' + esc(t('credits.ch')) + ' ' + ch.num + ':</strong> ' + items.join('; ') + '.</p>';
      }).join('');

      var srcObj = S.sources || {};
      var srcKeys = Object.keys(srcObj).sort();
      var srcItems = srcKeys.map(function (k) {
        var r = srcObj[k];
        if (!r) return '';
        var text = (r.short ? r.short + ' — ' : '') + (r.title || '');
        return '<li>' + (r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(text) + '</a>' : esc(text)) + '</li>';
      }).join('');

      app().innerHTML = '<article class="credits-page">' +
        '<h1>' + esc(t('credits.title')) + '</h1>' +
        '<section class="credits-block method-block" aria-labelledby="methodTitle"><h2 id="methodTitle">' + esc(t('method.title')) + '</h2>' +
        '<p>' + esc(t('method.p1')) + '</p><p>' + esc(t('method.p2')) + '</p><p>' + esc(t('method.p3')) + '</p>' +
        '<p>' + esc(t('method.p4')) + ' <a href="#/disputes">' + esc(t('nav.disputes')) + '</a>.</p>' +
        '<p>' + esc(t('method.p5')) + '</p></section>' +
        contactFormHtml() +
        '<section class="credits-block"><h2>' + esc(t('credits.sources')) + '</h2>' +
        '<p>' + t('credits.sources.text') + '</p>' +
        (srcKeys.length ? '<details class="credits-details"><summary>' + esc(t('credits.biblio')) + ' (' + srcKeys.length + ')</summary><ul class="credits-src-list">' + srcItems + '</ul></details>' : '') +
        '</section>' +
        '<section class="credits-block"><h2>' + esc(t('credits.images')) + '</h2>' +
        '<p>' + esc(t('credits.images.text')) + '</p>' +
        '<div class="credits-lines">' + chLines + '</div>' +
        '</section>' +
        '</article>';
      initContactForm();
      toTop();
    });
  }

  /* ---------- contact form «Написати автору» (Cloudflare Worker + Turnstile; no address is shown anywhere) ---------- */
  var CONTACT_ENDPOINT = 'https://contact.mallorcastory.com';
  var TURNSTILE_SITEKEY = '0x4AAAAAAHHvJ7ZcwqnL0U-c';
  var contactSeq = 0;
  function contactFormHtml() {
    return '<section class="credits-block contact-block" id="write-author" aria-labelledby="contactTitle"><h2 id="contactTitle">' + esc(t('contact.title')) + '</h2>' +
      '<p class="contact-lead">' + esc(t('contact.lead')) + '</p>' +
      '<form class="contact-form" id="contactForm" novalidate>' +
      '<div class="contact-grid">' +
      '<label class="contact-field"><span>' + esc(t('contact.name')) + ' <small>' + esc(t('contact.optional')) + '</small></span><input type="text" name="name" maxlength="100" autocomplete="name"></label>' +
      '<label class="contact-field"><span>' + esc(t('contact.email')) + ' <small>' + esc(t('contact.optional')) + '</small></span><input type="email" name="email" maxlength="254" autocomplete="email" inputmode="email"></label>' +
      '</div>' +
      '<label class="contact-field"><span>' + esc(t('contact.message')) + '</span><textarea name="message" rows="6" maxlength="5000" required aria-describedby="contactHint"></textarea></label>' +
      '<p class="contact-hint" id="contactHint">' + esc(t('contact.hint')) + '</p>' +
      '<div class="contact-hp" aria-hidden="true"><label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<div class="contact-ts" id="contactTurnstile"></div>' +
      '<div class="contact-actions"><button type="submit" class="btn btn-primary contact-submit" id="contactSubmit">' + esc(t('contact.send')) + '</button>' +
      '<p class="contact-status" id="contactStatus" role="status" aria-live="polite"></p></div>' +
      '</form></section>';
  }
  var contactCleanup = null;
  var turnstileLoader = null;
  function loadTurnstile() {
    if (window.turnstile && window.turnstile.render) return Promise.resolve(window.turnstile);
    if (turnstileLoader) return turnstileLoader;
    turnstileLoader = new Promise(function (resolve, reject) {
      window.mhTurnstileReady = function () { resolve(window.turnstile); };
      var sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=mhTurnstileReady';
      sc.async = true; sc.defer = true;
      sc.onerror = function () { turnstileLoader = null; sc.remove(); reject(new Error('turnstile')); };
      document.head.appendChild(sc);
    });
    return turnstileLoader;
  }
  function initContactForm() {
    var form = $('#contactForm');
    if (!form) return;
    var seq = ++contactSeq;
    var state = { t: '', widgetId: null, sending: false };
    var status = $('#contactStatus'), btn = $('#contactSubmit');
    function setStatus(msg, kind) { status.textContent = msg || ''; status.className = 'contact-status' + (kind ? ' is-' + kind : ''); }
    function getChallenge() {
      return fetch(CONTACT_ENDPOINT + '/challenge', { method: 'GET', cache: 'no-store', credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.ok) throw new Error('challenge');
        state.t = d.t;
        return d;
      });
    }
    function renderWidget(sitekey) {
      return loadTurnstile().then(function (ts) {
        if (seq !== contactSeq || !$('#contactTurnstile')) return;
        var dark = effectiveTheme() === 'dark';
        state.widgetId = ts.render('#contactTurnstile', {
          sitekey: sitekey, theme: dark ? 'dark' : 'light', language: S.lang, size: 'flexible',
          'error-callback': function () {
            if (seq === contactSeq && state.widgetId != null && document.contains(form) && !state.sending) setStatus(t('contact.err.check'), 'error');
            return true;
          },
          callback: function () {
            if (seq === contactSeq && status.textContent === t('contact.err.check')) setStatus('', '');
          }
        });
        contactCleanup = function () { try { ts.remove(state.widgetId); } catch (err) { /* ignore */ } };
        state.theme = dark;
      });
    }
    if (!navigator.onLine) setStatus(t('contact.offline'), 'error');
    var challenge = getChallenge().catch(function () {
      if (seq === contactSeq && navigator.onLine) setStatus(t('contact.unavailable'), 'error');
      else if (seq === contactSeq) setStatus(t('contact.offline'), 'error');
      return null;
    });
    // The anti-spam widget is independent of the timestamp request.
    var script = loadTurnstile();
    Promise.all([script, challenge]).then(function (res) {
      return renderWidget((res[1] && res[1].sitekey) || TURNSTILE_SITEKEY);
    }).catch(function () {
      if (seq === contactSeq && navigator.onLine) setStatus(t('contact.unavailable'), 'error');
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (state.sending) return;
      var msg = form.elements.message.value.trim();
      var email = form.elements.email.value.trim();
      if (msg.length < 10) { setStatus(t('contact.err.short'), 'error'); form.elements.message.focus(); return; }
      if (msg.length > 5000) { setStatus(t('contact.err.long'), 'error'); return; }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setStatus(t('contact.err.email'), 'error'); form.elements.email.focus(); return; }
      if (!navigator.onLine) { setStatus(t('contact.offline'), 'error'); return; }
      var token = '';
      try { token = (window.turnstile && state.widgetId != null) ? (window.turnstile.getResponse(state.widgetId) || '') : ''; } catch (err) { token = ''; }
      if (!token) { setStatus(t('contact.err.check'), 'error'); return; }
      state.sending = true;
      btn.disabled = true; btn.textContent = t('contact.sending');
      setStatus(t('contact.sending'), 'pending');
      var ready = state.t ? Promise.resolve() : getChallenge().then(function () {});
      ready.then(function () {
        return fetch(CONTACT_ENDPOINT + '/send', {
          method: 'POST', cache: 'no-store', credentials: 'omit',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: form.elements.name.value.trim(), email: email, message: msg, website: form.elements.website.value, t: state.t, 'cf-turnstile-response': token, lang: S.lang, page: location.href })
        });
      }).then(function (r) { return r.json().catch(function () { return { ok: false, error: 'bad' }; }); }).then(function (d) {
        state.sending = false; btn.disabled = false; btn.textContent = t('contact.send');
        if (d && d.ok) {
          form.reset();
          setStatus(t('contact.success'), 'success');
          trackEvent('contact_sent', { lang: S.lang });
        } else {
          var code = d && d.error;
          setStatus(t(code === 'rate' ? 'contact.err.rate' : code === 'links' ? 'contact.err.links' : code === 'length' ? 'contact.err.short' : code === 'email' ? 'contact.err.email' : 'contact.err.failed'), 'error');
        }
        state.t = '';
        try { if (window.turnstile && state.widgetId != null) window.turnstile.reset(state.widgetId); } catch (err) { /* ignore */ }
        getChallenge().catch(function () {});
      }).catch(function () {
        state.sending = false; btn.disabled = false; btn.textContent = t('contact.send');
        setStatus(t(navigator.onLine ? 'contact.err.failed' : 'contact.offline'), 'error');
        try { if (window.turnstile && state.widgetId != null) window.turnstile.reset(state.widgetId); } catch (err) { /* ignore */ }
      });
    });
  }

  /* ---------- disputes ---------- */
  function disputeGist(x) {
    var ps = (x.positions || []).map(function (p) { return String(p.summary_uk || '').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var first = ps.map(function (s) { return s.replace(/[.;]$/, ''); });
    var out = first.length > 1 ? first[0] + ' — ' + first[1].charAt(0).toLowerCase() + first[1].slice(1) : (first[0] || '');
    if (out.length > 150) out = out.slice(0, 147).replace(/\s+\S*$/, '') + '…';
    return out;
  }
  function disputeUrl(id) { return location.origin + location.pathname + location.search + '#/disputes/' + encodeURIComponent(id); }
  function renderDisputes(focus) {
    document.title = t('nav.disputes') + ' — ' + t('app.name');
    leaveReader();
    if (!S.disputes) loading();
    return loadDisputes().then(function () {
      var d = S.disputes;
      app().innerHTML = '<div class="disputes-page"><h1>' + esc(t('dp.title')) + '</h1><p class="lead">' + esc(t('dp.intro', { n: d.count })) + '</p><div class="dp-list">' +
        d.disputes.map(function (x) {
          var gist = disputeGist(x);
          return '<details class="dp" id="dp-' + esc(x.id) + '"' + (focus === x.id ? ' open' : '') + '><summary><span class="dp-id">' + esc(x.id) + '</span><span class="dp-main"><span class="dp-topic">' + esc(x.topic_uk) + '</span>' +
            (gist ? '<span class="dp-gist">' + esc(gist) + '</span>' : '') + '</span></summary><div class="dp-body">' +
            '<h3>' + esc(t('dp.positions')) + '</h3><ol class="positions">' + (x.positions || []).map(function (p) {
              return '<li><strong>' + esc(p.label_uk) + '.</strong> ' + esc(p.summary_uk) + '<ul class="srcs">' + srcChips(p.sources || []) + '</ul></li>';
            }).join('') + '</ol>' +
            '<div class="framing"><div class="fr-adult"><h4>' + esc(t('dp.adult')) + '</h4><p>' + badgify(x.adult_framing_uk || '') + '</p></div>' +
            '<div class="fr-kids"><h4>' + esc(t('dp.kids')) + '</h4><p>' + badgify(x.kids_framing_uk || '') + '</p></div></div>' +
            (x.events && x.events.length ? '<h4>' + esc(t('dp.events')) + '</h4><ul class="dp-events">' + x.events.map(function (e) { return '<li><a href="#/timeline/' + esc(e.id) + '">' + esc(e.date) + ' — ' + esc(e.title) + '</a></li>'; }).join('') + '</ul>' : '') +
            (x.chapter ? '<p class="ev-links"><span class="muted">' + esc(t('dp.chapter')) + ':</span> <a href="' + chapterLink('adult', x.chapter) + '">' + esc(t('book.adult') + (isEnFallback('adult') ? ' ' + t('soon.en.tag') : '')) + '</a> <a href="' + chapterLink('kids', x.chapter) + '">' + esc(t('book.kids') + (isEnFallback('kids') ? ' ' + t('soon.en.tag') : '')) + '</a></p>' : '') +
            '<p class="dp-share"><button type="button" class="dp-link" data-dp-link="' + esc(x.id) + '">🔗 ' + esc(t('dp.link')) + '</button><span class="dp-copied" aria-live="polite"></span></p>' +
            '</div></details>';
        }).join('') + '</div></div>';
      $$('.dp', app()).forEach(function (det) {
        det.addEventListener('toggle', function () {
          if (!det.open || document.body.dataset.route !== 'disputes') return;
          var id = det.id.replace(/^dp-/, '');
          history.replaceState(null, '', '#/disputes/' + encodeURIComponent(id));
        });
      });
      $$('[data-dp-link]', app()).forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-dp-link'), url = disputeUrl(id);
          history.replaceState(null, '', '#/disputes/' + encodeURIComponent(id));
          var note = b.parentNode.querySelector('.dp-copied');
          var done = function () { if (note) { note.textContent = t('dp.copied'); setTimeout(function () { note.textContent = ''; }, 2500); } };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, done); else done();
        });
      });
      if (focus) {
        var el = document.getElementById('dp-' + focus);
        if (el) { el.open = true; el.classList.add('dp-focus'); el.scrollIntoView({ behavior: 'instant', block: 'start' }); }
        else toTop();
      } else toTop();
    });
  }


  /* ---------- interactive route map ---------- */
  function closeMapSheet(fromPop) {
    var det = document.getElementById('mapDetail'), bd = document.getElementById('mapSheetBackdrop');
    if (det) det.classList.remove('is-sheet-open');
    if (bd) bd.hidden = true;
    document.body.classList.remove('map-sheet-open');
    if (S.mp.sheetOpen && S.mp.sheetPushed && !fromPop) { S.mp.sheetPushed = false; S.mp.sheetOpen = false; history.back(); return; }
    S.mp.sheetOpen = false; S.mp.sheetPushed = false;
  }
  function openMapSheet() {
    if (window.innerWidth > 768) return;
    var det = document.getElementById('mapDetail'), bd = document.getElementById('mapSheetBackdrop');
    if (!det) return;
    det.classList.add('is-sheet-open');
    if (bd) bd.hidden = false;
    document.body.classList.add('map-sheet-open');
    det.scrollTop = 0;
    if (!S.mp.sheetOpen) {
      S.mp.sheetOpen = true;
      try { history.pushState({ mhSheet: 1 }, ''); S.mp.sheetPushed = true; } catch (e) { S.mp.sheetPushed = false; }
    }
    var x = det.querySelector('.md-close'); if (x) x.focus({ preventScroll: true });
  }
  window.addEventListener('popstate', function () { if (S.mp.sheetOpen) { S.mp.sheetPushed = false; closeMapSheet(true); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.mp.sheetOpen) closeMapSheet(false); });
  function destroyMap() {
    closeMapSheet(true);
    if (S.mp.inst) {
      try { S.mp.inst.remove(); } catch (e) { /* ignore */ }
      S.mp.inst = null;
      S.mp.markers = {};
      S.mp.polyline = null;
    }
  }
  function eraLabel(eras, id) {
    var e = (eras || []).find(function (x) { return x.id === id; });
    return e ? e.label_uk : id;
  }
  function padCh(n) { return 'ch' + (n < 10 ? '0' + n : String(n)); }

  function renderMap(focusId, params) {
    leaveReader();
    destroyMap();
    if (params) {
      var rtParam = params.get('route');
      if (rtParam) { S.mp.route = rtParam; S.mp.chapter = 0; S.mp.era = ''; S.mp.q = ''; }
      else { S.mp.route = ''; }
      var chParam = parseInt(params.get('ch'), 10);
      if (chParam >= 1 && chParam <= 12) { S.mp.chapter = chParam; S.mp.era = ''; S.mp.route = ''; }
      else if (params.has('ch')) { S.mp.chapter = 0; }
      if (params.get('kids') === '1') S.mp.kids = true;
      else if (params.get('kids') === '0') S.mp.kids = false;
    }
    if (focusId) { S.mp.selected = focusId; S.mp.chapter = 0; S.mp.era = ''; S.mp.route = ''; }
    if (!S.places) loading();
    return Promise.all([loadPlaces(), loadRoutes()]).then(function (res) {
      var data = res[0], routesData = res[1] || { routes: [] };
      var all = data.places || [], eras = data.eras || [], routes = routesData.routes || [];
      var placeById = {};
      all.forEach(function (pl) { placeById[pl.id] = pl; });
      if (S.mp.route && !routes.some(function (r) { return r.id === S.mp.route; })) S.mp.route = '';

      document.title = t('map.title') + ' — ' + t('app.name');
      app().innerHTML = '<div class="map-view">' +
        '<header class="map-head"><h1>' + esc(t('map.title')) + '</h1><p class="lead">' + esc(t('map.lead')) + '</p></header>' +
        (routes.length ? (
          '<section class="route-strip" aria-label="' + esc(t('map.routes.heading')) + '">' +
            '<div class="route-strip-head"><span class="route-strip-title">🗺 ' + esc(t('map.routes.heading')) + '</span></div>' +
            '<div class="route-pills" role="group" aria-label="' + esc(t('map.routes.heading')) + '">' +
              '<button type="button" class="rpill' + (!S.mp.route ? ' on' : '') + '" data-route="">' + esc(t('map.routes.all', { n: all.length })) + '</button>' +
              routes.map(function (rt) {
                return '<button type="button" class="rpill' + (rt.audience === 'kids' ? ' rpill-kids' : '') + (S.mp.route === rt.id ? ' on' : '') + '" data-route="' + esc(rt.id) + '">' +
                  (rt.audience === 'kids' ? '🧭 ' : '') + esc(rt.title_uk) +
                  ' <span class="rpill-meta">· ' + esc(t('map.routes.stops', { n: (rt.stops || []).length })) + '</span>' +
                '</button>';
              }).join('') +
            '</div>' +
          '</section>'
        ) : '') +
        '<div class="mobile-filter-bar map-filter-bar">' +
          '<button type="button" id="mapFiltersBtn" class="filter-toggle-btn" aria-expanded="false">' + esc(t('filters.toggle')) + '</button>' +
          '<span class="muted small" id="mapCountTop"></span>' +
        '</div>' +
        '<div id="mapControlsBox" class="map-controls collapsible-filters' + (S.mp.filtersOpen ? ' is-open' : '') + '">' +
          '<div class="era-pills" role="group" aria-label="' + esc(t('map.eras')) + '">' +
            '<button type="button" class="epill' + (!S.mp.era && !S.mp.chapter && !S.mp.route ? ' on' : '') + '" data-era="">' + esc(t('map.all', { n: all.length })) + '</button>' +
            eras.map(function (er) {
              return '<button type="button" class="epill epill-' + esc(er.id) + (S.mp.era === er.id && !S.mp.chapter && !S.mp.route ? ' on' : '') + '" data-era="' + esc(er.id) + '">' + esc(er.label_uk) + '</button>';
            }).join('') +
          '</div>' +
          '<div class="map-bar">' +
            '<input id="mapQ" type="search" value="' + esc(S.mp.q) + '" placeholder="' + esc(t('map.search')) + '" aria-label="' + esc(t('map.search')) + '">' +
            '<label class="switch map-kids-switch"><input type="checkbox" id="mapKids"' + (S.mp.kids ? ' checked' : '') + '> <span>🧭 ' + esc(t('map.kids.toggle')) + '</span></label>' +
          '</div>' +
          '<div id="mapChBar" class="map-ch-bar" hidden></div>' +
        '</div>' +
        '<div class="map-stage">' +
          '<div class="map-wrap"><div id="mallorcaMap" role="region" aria-label="' + esc(t('map.title')) + '"></div></div>' +
          '<div id="mapSheetBackdrop" class="map-sheet-backdrop" hidden></div>' +
          '<aside id="mapDetail" class="map-detail" aria-live="polite"></aside>' +
        '</div>' +
        '<section id="mapRoutePanel" class="route-panel" aria-live="polite" hidden></section>' +
        '<p class="muted small" id="mapCount"></p>' +
        '<ul id="mapList" class="map-list"></ul>' +
      '</div>';

      var mapEl = document.getElementById('mallorcaMap');
      var Lmap = null;
      if (window.L && mapEl) {
        Lmap = window.L.map(mapEl, {
          center: [39.62, 2.96],
          zoom: 9,
          minZoom: 8,
          maxZoom: 17,
          scrollWheelZoom: true,
          maxBounds: [[39.05, 2.05], [40.20, 3.75]]
        });
        window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
          maxZoom: 19
        }).addTo(Lmap);
        S.mp.inst = Lmap;
        S.mp.clusters = [];
        Lmap.on('zoomend moveend', function () { if (S.mp.inst === Lmap && !activeRoute()) drawPlaceMarkers(); });
        setTimeout(function () { if (S.mp.inst === Lmap) Lmap.invalidateSize(); }, 120);
      }

      function activeRoute() {
        if (!S.mp.route) return null;
        return routes.find(function (r) { return r.id === S.mp.route; }) || null;
      }

      function mapActiveFilterCount() {
        var n = 0;
        if (S.mp.era) n++;
        if (S.mp.chapter) n++;
        if (S.mp.q && S.mp.q.trim()) n++;
        if (S.mp.kids) n++;
        return n;
      }
      function updateMapFilterUi() {
        var cnt = mapActiveFilterCount();
        var btn = $('#mapFiltersBtn');
        if (btn) {
          btn.textContent = t('filters.toggle') + (cnt ? ' (' + cnt + ')' : '');
          btn.classList.toggle('has-active', cnt > 0);
          btn.setAttribute('aria-expanded', S.mp.filtersOpen ? 'true' : 'false');
        }
        var box = $('#mapControlsBox');
        if (box) box.classList.toggle('is-open', !!S.mp.filtersOpen);
      }
      function syncPillStates() {
        $$('.rpill').forEach(function (b) { b.classList.toggle('on', (b.getAttribute('data-route') || '') === S.mp.route); });
        $$('.epill').forEach(function (b) {
          var era = b.getAttribute('data-era') || '';
          b.classList.toggle('on', !S.mp.route && !S.mp.chapter && era === S.mp.era);
        });
        updateMapFilterUi();
      }

      function filtered() {
        var toks = tokens(S.mp.q);
        return all.filter(function (pl) {
          if (S.mp.chapter && pl.chapters.indexOf(S.mp.chapter) < 0) return false;
          if (!S.mp.chapter && S.mp.era && pl.era_group !== S.mp.era) return false;
          if (toks.length) {
            var hay = norm(pl.name_uk + ' ' + pl.name_orig + ' ' + pl.region_uk + ' ' + pl.summary_uk + ' ' + pl.adult_tip_uk + ' ' + pl.kids_mission_uk);
            if (!toks.every(function (tk) { return hay.indexOf(tk) >= 0; })) return false;
          }
          return true;
        });
      }

      function gmLink(pl) {
        return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(pl.maps_query || (pl.name_orig + ', Mallorca'));
      }

      function renderDetail(pl) {
        var box = $('#mapDetail');
        if (!pl) {
          box.innerHTML = '<div class="md-empty"><p>' + esc(t('map.pick')) + '</p></div>';
          return;
        }
        var rt = activeRoute();
        var useKids = S.mp.kids || (rt && rt.audience === 'kids');
        var targetBook = useKids ? 'kids' : 'adult';
        var gmUrl = gmLink(pl);
        var tipHtml = useKids
          ? '<div class="md-tip md-tip-kids"><h3>🧭 ' + esc(t('map.tip.kids')) + '</h3><p>' + esc(pl.kids_mission_uk) + '</p></div>' +
            '<details class="md-alt"><summary>' + esc(t('map.tip.adult')) + '</summary><p>' + esc(pl.adult_tip_uk) + '</p></details>'
          : '<div class="md-tip md-tip-adult"><h3>📍 ' + esc(t('map.tip.adult')) + '</h3><p>' + esc(pl.adult_tip_uk) + '</p></div>' +
            '<details class="md-alt"><summary>🧭 ' + esc(t('map.tip.kids')) + '</summary><p>' + esc(pl.kids_mission_uk) + '</p></details>';
        box.innerHTML = '<button type="button" class="md-close" aria-label="' + esc(t('map.sheet.close')) + '" title="' + esc(t('map.sheet.close')) + '">×</button>' +
          '<div class="md-sheet-grip" aria-hidden="true"></div>' +
          '<article class="md-card md-era-' + esc(pl.era_group) + '">' +
          '<div class="md-meta"><span class="md-region">' + esc(pl.region_uk) + '</span><span class="md-era">' + esc(eraLabel(eras, pl.era_group)) + '</span></div>' +
          '<h2>' + esc(pl.name_uk) + '</h2>' +
          '<p class="md-orig">' + esc(pl.name_orig) + '</p>' +
          '<p class="md-sum">' + esc(pl.summary_uk) + '</p>' +
          tipHtml +
          '<div class="md-actions">' +
            pl.chapters.map(function (ch) {
              return '<a class="btn ' + (useKids ? 'btn-kids' : 'btn-primary') + '" href="' + chapterLink(targetBook, padCh(ch)) + '">' + esc(t('map.read.chapter', { n: ch }) + (isEnFallback(targetBook) ? ' ' + t('soon.en.tag') : '')) + '</a>';
            }).join('') +
            '<a class="btn btn-gmaps" href="' + gmUrl + '" target="_blank" rel="noopener">↗ ' + esc(t('map.gmaps')) + '</a>' +
          '</div>' +
        '</article>';
        var xb = box.querySelector('.md-close');
        if (xb) xb.addEventListener('click', function () { closeMapSheet(false); });
      }

      function selectPlace(id, pan, openPopup, userTap) {
        S.mp.selected = id;
        var pl = placeById[id];
        renderDetail(pl);
        $$('#mapList .ml-item').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-id') === id); });
        $$('#mapRoutePanel .rs-item').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-id') === id); });
        Object.keys(S.mp.markers).forEach(function (k) {
          var el = S.mp.markers[k].getElement && S.mp.markers[k].getElement();
          if (el) el.classList.toggle('is-selected', k === id);
        });
        if (userTap) openMapSheet();
        if (pl && Lmap) {
          if (pan) Lmap.panTo([pl.lat, pl.lng], { animate: true, duration: 0.35 });
          if (openPopup && S.mp.markers[id] && S.mp.markers[id].openPopup) S.mp.markers[id].openPopup();
        }
      }

      function renderRoutePanel(rt, stopPairs) {
        var panel = $('#mapRoutePanel');
        if (!rt) {
          panel.hidden = true;
          panel.innerHTML = '';
          return;
        }
        var isKids = rt.audience === 'kids' || S.mp.kids;
        var targetBook = isKids ? 'kids' : 'adult';
        var kidsBadge = rt.audience === 'kids'
          ? '<span class="rb-badge rb-kids">🧭 ' + esc(t('map.routes.kids.badge')) + '</span>'
          : (rt.kids_ok ? '<span class="rb-badge rb-kids-ok">🧭 ' + esc(t('map.routes.kids.ok')) + '</span>' : '');
        panel.hidden = false;
        panel.innerHTML = '<article class="route-card' + (isKids ? ' route-card-kids' : '') + '">' +
          '<div class="rc-head">' +
            '<div class="rc-title-wrap">' +
              '<div class="rc-badges">' +
                '<span class="rb-badge rb-dur">⏱ ' + esc(rt.duration_uk) + '</span>' +
                '<span class="rb-badge rb-tr">' + esc(rt.transport_uk) + '</span>' +
                kidsBadge +
              '</div>' +
              '<h2>' + esc(rt.title_uk) + '</h2>' +
              '<p class="rc-sub">' + esc(rt.subtitle_uk) + '</p>' +
            '</div>' +
            '<button type="button" class="btn btn-gmaps rc-reset" id="mapRouteReset">✕ ' + esc(t('map.routes.reset')) + '</button>' +
          '</div>' +
          '<p class="rc-summary">' + esc(rt.summary_uk) + '</p>' +
          '<p class="rc-best"><strong>' + esc(t('map.routes.best.time')) + '</strong> ' + esc(rt.best_time_uk) + '</p>' +
          '<ol class="route-stops">' +
            stopPairs.map(function (pair, idx) {
              var st = pair.stop, pl = pair.place, num = idx + 1;
              var ch = pl.chapters[0];
              return '<li class="rs-item' + (pl.id === S.mp.selected ? ' on' : '') + '" data-id="' + esc(pl.id) + '">' +
                '<div class="rs-top">' +
                  '<button type="button" class="rs-head-btn" data-id="' + esc(pl.id) + '">' +
                    '<span class="rs-num">' + num + '</span>' +
                    '<span class="rs-name-wrap"><strong>' + esc(pl.name_uk) + '</strong><span class="rs-stay">' + esc(st.stay_uk) + ' · ' + esc(pl.region_uk) + '</span></span>' +
                  '</button>' +
                '</div>' +
                '<p class="rs-tip">' + esc(st.tip_uk) + '</p>' +
                (isKids && pl.kids_mission_uk ? (
                  '<div class="rs-mission"><strong>🧭 ' + esc(t('map.tip.kids')) + ':</strong> ' + esc(pl.kids_mission_uk) + '</div>'
                ) : '') +
                '<div class="rs-actions">' +
                  '<a class="btn btn-gmaps" href="' + gmLink(pl) + '" target="_blank" rel="noopener">↗ ' + esc(t('map.routes.gmaps')) + '</a>' +
                  '<a class="btn ' + (isKids ? 'btn-kids' : 'btn-primary') + '" href="' + chapterLink(targetBook, padCh(ch)) + '">' + esc(t('map.read.chapter', { n: ch }) + (isEnFallback(targetBook) ? ' ' + t('soon.en.tag') : '')) + '</a>' +
                  '<button type="button" class="btn btn-gmaps rs-focus-btn" data-id="' + esc(pl.id) + '">📍 ' + esc(t('map.routes.focus')) + '</button>' +
                '</div>' +
              '</li>';
            }).join('') +
          '</ol>' +
        '</article>';

        $('#mapRouteReset').addEventListener('click', function () {
          S.mp.route = '';
          history.replaceState(null, '', '#/map');
          syncPillStates();
          paint(true);
        });
        function focusStop(pid) {
          selectPlace(pid, true, true, true);
          var mapWrap = $('.map-wrap');
          if (mapWrap && window.innerWidth < 960) mapWrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        $$('#mapRoutePanel .rs-head-btn, #mapRoutePanel .rs-focus-btn').forEach(function (btn) {
          btn.addEventListener('click', function () { focusStop(btn.getAttribute('data-id')); });
        });
      }

      function clearPlaceLayers() {
        if (!Lmap) return;
        Object.keys(S.mp.markers).forEach(function (k) { Lmap.removeLayer(S.mp.markers[k]); });
        S.mp.markers = {};
        (S.mp.clusters || []).forEach(function (c) { Lmap.removeLayer(c); });
        S.mp.clusters = [];
      }
      function shouldCluster() {
        if (!Lmap || activeRoute()) return false;
        var z = Lmap.getZoom();
        if (z >= 15) return false;
        return window.innerWidth <= 768 || z <= 10;
      }
      function addPlaceMarker(pl, chNum) {
        var icon = window.L.divIcon({
          className: 'mh-pin mh-pin-' + pl.era_group + (pl.id === S.mp.selected ? ' is-selected' : ''),
          html: '<span>' + chNum + '</span>',
          iconSize: [30, 30],
          iconAnchor: [15, 15]
        });
        var mk = window.L.marker([pl.lat, pl.lng], { icon: icon, title: pl.name_uk }).addTo(Lmap);
        mk.on('click', function () { selectPlace(pl.id, false, false, true); });
        S.mp.markers[pl.id] = mk;
      }
      function drawPlaceMarkers() {
        if (!Lmap || activeRoute()) return;
        clearPlaceLayers();
        var rows = S.mp.rows || [];
        var nums = {};
        rows.forEach(function (pl) { nums[pl.id] = S.mp.chapter && pl.chapters.indexOf(S.mp.chapter) >= 0 ? S.mp.chapter : pl.chapters[0]; });
        if (!shouldCluster()) { rows.forEach(function (pl) { addPlaceMarker(pl, nums[pl.id]); }); return; }
        var R = window.innerWidth <= 768 ? 44 : 38;
        var pts = rows.map(function (pl) { return { pl: pl, pt: Lmap.latLngToContainerPoint([pl.lat, pl.lng]) }; });
        var used = [];
        var groups = [];
        for (var i = 0; i < pts.length; i++) {
          if (used[i]) continue;
          used[i] = true;
          var g = [pts[i]];
          for (var k = 0; k < g.length; k++) {
            for (var j = 0; j < pts.length; j++) {
              if (used[j]) continue;
              if (g[k].pt.distanceTo(pts[j].pt) <= R) { used[j] = true; g.push(pts[j]); }
            }
          }
          groups.push(g);
        }
        groups.forEach(function (g) {
          if (g.length === 1) { addPlaceMarker(g[0].pl, nums[g[0].pl.id]); return; }
          var lat = 0, lng = 0, sel = false;
          g.forEach(function (x) { lat += x.pl.lat; lng += x.pl.lng; if (x.pl.id === S.mp.selected) sel = true; });
          var size = g.length >= 10 ? 46 : 40;
          var icon = window.L.divIcon({
            className: 'mh-cluster' + (sel ? ' is-selected' : '') + (g.length >= 10 ? ' mh-cluster-lg' : ''),
            html: '<span>' + g.length + '</span>',
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2]
          });
          var cm = window.L.marker([lat / g.length, lng / g.length], { icon: icon, title: t('map.cluster', { n: g.length }), keyboard: true, alt: t('map.cluster', { n: g.length }) }).addTo(Lmap);
          var members = g.map(function (x) { return x.pl; });
          cm.on('click', function () {
            var bounds = window.L.latLngBounds(members.map(function (pl) { return [pl.lat, pl.lng]; }));
            var z = Lmap.getZoom();
            var target = Lmap.getBoundsZoom(bounds, false, window.L.point(60, 60));
            if (target <= z || !isFinite(target)) {
              if (z >= Lmap.getMaxZoom() - 1 || members.every(function (pl) { return pl.lat === members[0].lat && pl.lng === members[0].lng; })) {
                /* identical spots at max zoom: open the first member */
                selectPlace(members[0].id, false, false, true);
                return;
              }
              Lmap.setView(bounds.getCenter(), Math.min(z + 2, Lmap.getMaxZoom()), { animate: true });
            } else {
              Lmap.fitBounds(bounds, { padding: [48, 48], maxZoom: Math.min(target, 16), animate: true });
            }
          });
          S.mp.clusters.push(cm);
        });
      }

      function paint(fit) {
        var rt = activeRoute();
        var chBar = $('#mapChBar');
        var countEl = $('#mapCount');
        var listEl = $('#mapList');

        // Clear existing markers & polyline
        if (Lmap) {
          Object.keys(S.mp.markers).forEach(function (k) { Lmap.removeLayer(S.mp.markers[k]); });
          S.mp.markers = {};
          (S.mp.clusters || []).forEach(function (c) { Lmap.removeLayer(c); });
          S.mp.clusters = [];
          if (S.mp.polyline) { Lmap.removeLayer(S.mp.polyline); S.mp.polyline = null; }
        }

        if (rt) {
          chBar.hidden = true;
          chBar.innerHTML = '';
          countEl.hidden = true;
          listEl.hidden = true;
          listEl.innerHTML = '';

          var stopPairs = (rt.stops || []).map(function (st) {
            return { stop: st, place: placeById[st.place_id] };
          }).filter(function (x) { return !!x.place; });
          var isKids = rt.audience === 'kids' || S.mp.kids;

          if (Lmap) {
            var latlngs = [];
            stopPairs.forEach(function (pair, idx) {
              var pl = pair.place, st = pair.stop, num = idx + 1;
              var icon = window.L.divIcon({
                className: 'mh-pin mh-pin-route' + (isKids ? ' mh-pin-route-kids' : '') + (pl.id === S.mp.selected ? ' is-selected' : ''),
                html: '<span>' + num + '</span>',
                iconSize: [32, 32],
                iconAnchor: [16, 16]
              });
              var mk = window.L.marker([pl.lat, pl.lng], { icon: icon, title: num + '. ' + pl.name_uk }).addTo(Lmap);
              mk.bindPopup(
                '<div class="mp-pop"><strong>' + num + '. ' + esc(pl.name_uk) + '</strong>' +
                '<div class="mp-pop-sub">' + esc(st.stay_uk) + '</div>' +
                '<a href="' + gmLink(pl) + '" target="_blank" rel="noopener">↗ ' + esc(t('map.routes.gmaps')) + '</a></div>'
              );
              mk.on('click', function () { selectPlace(pl.id, false, false, true); });
              S.mp.markers[pl.id] = mk;
              latlngs.push([pl.lat, pl.lng]);
            });
            if (latlngs.length > 1) {
              var eff = effectiveTheme();
              var lineColor = isKids ? (eff === 'dark' ? '#e29566' : '#a14e22') : (eff === 'dark' ? '#5cc2dc' : '#0e6a86');
              S.mp.polyline = window.L.polyline(latlngs, {
                color: lineColor,
                weight: 4,
                opacity: 0.88,
                dashArray: '8, 8'
              }).addTo(Lmap);
            }
            if (fit && latlngs.length > 1) {
              Lmap.fitBounds(latlngs, { padding: [44, 44], maxZoom: 15 });
            } else if (fit && latlngs.length === 1) {
              Lmap.setView(latlngs[0], 13);
            }
          }

          renderRoutePanel(rt, stopPairs);
          var curStop = stopPairs.find(function (x) { return x.place.id === S.mp.selected; }) || stopPairs[0];
          if (curStop) selectPlace(curStop.place.id, false, false);
          return;
        }

        // Standard all-places / era / chapter / search view
        renderRoutePanel(null, []);
        countEl.hidden = false;
        listEl.hidden = false;

        var rows = filtered();
        if (S.mp.chapter) {
          chBar.hidden = false;
          chBar.innerHTML = '<span><strong>' + esc(t('map.chapter.filter', { n: S.mp.chapter })) + '</strong></span>' +
            '<button type="button" class="btn-link" id="mapClearCh">✕ ' + esc(t('map.clear.filter')) + '</button>';
          $('#mapClearCh').addEventListener('click', function () {
            S.mp.chapter = 0;
            history.replaceState(null, '', '#/map');
            syncPillStates();
            paint(true);
          });
        } else {
          chBar.hidden = true;
          chBar.innerHTML = '';
        }

        countEl.textContent = t('map.count', { n: rows.length, total: all.length });

        S.mp.rows = rows;
        if (Lmap) {
          drawPlaceMarkers();
          var latlngsAll = rows.map(function (pl) { return [pl.lat, pl.lng]; });
          if (fit && latlngsAll.length > 1) {
            Lmap.fitBounds(latlngsAll, { padding: [36, 36], maxZoom: 12 });
          } else if (fit && latlngsAll.length === 1) {
            Lmap.setView(latlngsAll[0], 13);
          }
          drawPlaceMarkers();
        }

        if (!rows.length) {
          listEl.innerHTML = '<li class="empty">' + esc(t('map.empty')) + '</li>';
          renderDetail(null);
          return;
        }
        listEl.innerHTML = rows.map(function (pl) {
          return '<li><button type="button" class="ml-item ml-era-' + esc(pl.era_group) + (pl.id === S.mp.selected ? ' on' : '') + '" data-id="' + esc(pl.id) + '">' +
            '<span class="ml-badge">' + pl.chapters.map(function (c) { return t('map.ch.short') + c; }).join(' · ') + '</span>' +
            '<strong>' + esc(pl.name_uk) + '</strong>' +
            '<span class="ml-sub">' + esc(pl.region_uk) + ' · ' + esc(pl.name_orig) + '</span>' +
            '<span class="ml-preview">' + esc(S.mp.kids ? pl.kids_mission_uk : pl.summary_uk) + '</span>' +
          '</button></li>';
        }).join('');
        $$('#mapList .ml-item').forEach(function (btn) {
          btn.addEventListener('click', function () {
            selectPlace(btn.getAttribute('data-id'), true, false, true);
            var det = $('#mapDetail');
            if (det && window.innerWidth > 768 && window.innerWidth < 960) det.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
        });

        var cur = rows.find(function (x) { return x.id === S.mp.selected; }) || rows[0];
        selectPlace(cur.id, false, false);
      }

      var mfBtn = $('#mapFiltersBtn');
      if (mfBtn) mfBtn.addEventListener('click', function () { S.mp.filtersOpen = !S.mp.filtersOpen; updateMapFilterUi(); });
      $$('.rpill').forEach(function (b) {
        b.addEventListener('click', function () {
          S.mp.route = b.getAttribute('data-route') || '';
          S.mp.chapter = 0;
          S.mp.era = '';
          S.mp.q = '';
          if (S.mp.route) S.mp.filtersOpen = false;
          var qEl = $('#mapQ');
          if (qEl) qEl.value = '';
          history.replaceState(null, '', S.mp.route ? '#/map?route=' + encodeURIComponent(S.mp.route) : '#/map');
          syncPillStates();
          paint(true);
        });
      });
      $$('.epill').forEach(function (b) {
        b.addEventListener('click', function () {
          if (S.mp.route) { S.mp.route = ''; history.replaceState(null, '', '#/map'); }
          S.mp.chapter = 0;
          S.mp.era = b.getAttribute('data-era');
          syncPillStates();
          paint(true);
        });
      });
      $('#mapQ').addEventListener('input', function (e) {
        if (S.mp.route) { S.mp.route = ''; history.replaceState(null, '', '#/map'); }
        S.mp.q = e.target.value;
        syncPillStates();
        paint(false);
      });
      $('#mapKids').addEventListener('change', function (e) { S.mp.kids = e.target.checked; updateMapFilterUi(); paint(false); });

      var bdEl = $('#mapSheetBackdrop');
      if (bdEl) bdEl.addEventListener('click', function () { closeMapSheet(false); });
      updateMapFilterUi();
      paint(true);
      toTop();
    });
  }

  if (store.get('mh.collapsed', false)) document.body.classList.add('drawer-collapsed');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
