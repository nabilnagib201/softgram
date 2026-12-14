/* ============================================================
   SoftGram — أيقونات SVG على طريقة إنستجرام (icons.js)
   ============================================================ */
(function () {
  const SG = (window.SG = window.SG || {});

  const P = {
    home: '<path d="M12 3.1 3.9 9.9v9.3a.9.9 0 0 0 .9.9h4.9v-6.3h4.6v6.3h4.9a.9.9 0 0 0 .9-.9V9.9z"/>',
    'home-fill': '<path d="M12 3.1 3.9 9.9v9.3a.9.9 0 0 0 .9.9h4.9v-6.3h4.6v6.3h4.9a.9.9 0 0 0 .9-.9V9.9z" fill="currentColor" stroke="none"/>',
    search: '<circle cx="10.8" cy="10.8" r="7"/><path d="M15.9 15.9 21 21"/>',
    reels: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M3.4 8.6h17.2M8.3 3.3l2.9 5.3M15 3.3l2.9 5.3"/><path d="M10.6 12.2l5 3.1-5 3.1z" fill="currentColor" stroke="none"/>',
    bag: '<path d="M5.6 7.6h12.8l1 13.4H4.6z"/><path d="M9 7.6V6a3 3 0 0 1 6 0v1.6"/>',
    heart: '<path d="M12 20.8c-.9 0-8.4-4.9-8.4-10.4A4.8 4.8 0 0 1 12 7.2a4.8 4.8 0 0 1 8.4 3.2c0 5.5-7.5 10.4-8.4 10.4z"/>',
    'heart-fill': '<path d="M12 20.8c-.9 0-8.4-4.9-8.4-10.4A4.8 4.8 0 0 1 12 7.2a4.8 4.8 0 0 1 8.4 3.2c0 5.5-7.5 10.4-8.4 10.4z" fill="currentColor" stroke="none"/>',
    comment: '<path d="M12 2.8a9.2 9.2 0 0 0-7.9 13.9L2.8 21.2l4.7-1.3A9.2 9.2 0 1 0 12 2.8z"/>',
    share: '<path d="M21.6 2.4 10.6 13.4"/><path d="M21.6 2.4 14.8 21.6l-4.2-8.2-8.2-4.2z"/>',
    bookmark: '<path d="M6.6 2.8h10.8a.8.8 0 0 1 .8.8v17.6L12 17.1l-6.2 4.1V3.6a.8.8 0 0 1 .8-.8z"/>',
    more: '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    'plus-square': '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>',
    camera: '<path d="M4.6 8.4h2.9l1.6-2.6h5.8l1.6 2.6h2.9a1.2 1.2 0 0 1 1.2 1.2v8.8a1.2 1.2 0 0 1-1.2 1.2H4.6a1.2 1.2 0 0 1-1.2-1.2V9.6a1.2 1.2 0 0 1 1.2-1.2z"/><circle cx="12" cy="13.6" r="3.4"/>',
    image: '<rect x="3" y="3.5" width="18" height="17" rx="3"/><circle cx="8.6" cy="9.2" r="1.7"/><path d="M3.6 17.2 9 12.2l3.6 3.4 2.8-2.4 5 4.6"/>',
    back: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
    moon: '<path d="M20.4 14.6A8.6 8.6 0 0 1 9.4 3.6a8.6 8.6 0 1 0 11 11z"/>',
    sun: '<circle cx="12" cy="12" r="4.1"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6"/>',
    download: '<path d="M12 3.5v11.8M7.6 11l4.4 4.4 4.4-4.4M4.5 20.4h15"/>',
    trash: '<path d="M4.6 7h14.8M9.4 7V4.4h5.2V7M6.6 7l1 13.2h8.8L17.4 7"/>',
    lock: '<rect x="4.6" y="10.4" width="14.8" height="10.2" rx="2.4"/><path d="M8.4 10.4V7.6a3.6 3.6 0 0 1 7.2 0v2.8"/>',
    eye: '<path d="M2.6 12S6 5.8 12 5.8 21.4 12 21.4 12 18 18.2 12 18.2 2.6 12 2.6 12z"/><circle cx="12" cy="12" r="3"/>',
    send: '<path d="M21.6 2.4 10.6 13.4"/><path d="M21.6 2.4 14.8 21.6l-4.2-8.2-8.2-4.2z"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
    bell: '<path d="M6.4 9.4a5.6 5.6 0 0 1 11.2 0c0 4.2 1.6 5.6 1.6 5.6H4.8s1.6-1.4 1.6-5.6z"/><path d="M10 18.6a2 2 0 0 0 4 0"/>',
    user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.8 20.4c.6-3.6 3.6-5.6 7.2-5.6s6.6 2 7.2 5.6"/>',
    'user-plus': '<circle cx="10" cy="8" r="3.6"/><path d="M3.4 20.4c.6-3.5 3.4-5.4 6.6-5.4 1.2 0 2.3.2 3.3.7"/><path d="M18 13v6M15 16h6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    flash: '<path d="M13.4 2.6 5 13.8h5.4l-.8 7.6 8.4-11.2h-5.4z"/>',
    logout: '<path d="M14.6 4.6H6.4a1.8 1.8 0 0 0-1.8 1.8v11.2a1.8 1.8 0 0 0 1.8 1.8h8.2"/><path d="M17.4 8.6 20.8 12l-3.4 3.4M20.8 12h-9.6"/>',
    shield: '<path d="M12 2.8 4.8 5.6v6.2c0 4.6 3 8 7.2 9.4 4.2-1.4 7.2-4.8 7.2-9.4V5.6z"/>',
    verified: '<path d="M12 2.4l2.3 1.5 2.7-.2 1.1 2.5 2.5 1.1-.2 2.7L22 12l-1.6 2-.2 2.7-2.5 1.1-1.1 2.5-2.7-.2L12 21.6l-2.3-1.5-2.7.2-1.1-2.5-2.5-1.1.2-2.7L2 12l1.6-2 .2-2.7 2.5-1.1 1.1-2.5 2.7.2z" fill="currentColor" stroke="none"/><path d="M8.4 12.2l2.5 2.5 4.7-4.9" stroke="#fff" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    crown: '<path d="M3.6 18.4h16.8l1.1-9.6-5.3 3.2L12 5.4 7.8 12 2.5 8.8z" fill="currentColor" stroke="none"/>'
  };

  SG.icon = function (name, extraClass) {
    const body = P[name] || P.user;
    const cls = 'ico-svg' + (extraClass ? ' ' + extraClass : '');
    return '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      body + '</svg>';
  };

  /* يحوّل أي عنصر فيه data-icon لأيقونة SVG */
  function hydrateOne(el) {
    if (!el || el.dataset.iconDone === '1') return;
    const size = el.dataset.iconSize;
    el.insertAdjacentHTML('afterbegin', SG.icon(el.dataset.icon));
    if (size) {
      const svg = el.querySelector('svg');
      if (svg) { svg.style.width = size + 'px'; svg.style.height = size + 'px'; }
    }
    el.dataset.iconDone = '1';
  }

  SG.hydrateIcons = function (root) {
    const scope = root || document;
    if (scope.nodeType === 1 && scope.hasAttribute('data-icon')) hydrateOne(scope);
    SG.qsa('[data-icon]', scope).forEach(hydrateOne);
  };
})();
