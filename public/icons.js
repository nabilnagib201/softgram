/* ============================================================
   SoftWeb — مجموعة أيقونات خاصة بالموقع (icons.js)
   خطوط ناعمة، زوايا مدوّرة، وشكل "خيط" في كل حاجة بتوصل.
   ============================================================ */
(function () {
  const SG = (window.SG = window.SG || {});

  const P = {
    /* العلامة: خيط بيمر في إطار */
    mark: '<path d="M12 2.8v18.4"/><path d="M12 5.2C8.1 6.7 5.8 9.1 5.8 12s2.3 5.3 6.2 6.8"/><path d="M12 5.2c3.9 1.5 6.2 3.9 6.2 6.8s-2.3 5.3-6.2 6.8"/>',

    home: '<path d="M4 10.6 12 4l8 6.6v8.2a1.2 1.2 0 0 1-1.2 1.2H5.2A1.2 1.2 0 0 1 4 18.8z"/><path d="M9.6 20v-6.2h4.8V20"/>',
    'home-fill': '<path d="M4 10.6 12 4l8 6.6v8.2a1.2 1.2 0 0 1-1.2 1.2H5.2A1.2 1.2 0 0 1 4 18.8z" fill="currentColor" stroke="none"/><path d="M9.6 20v-6.2h4.8V20" stroke="var(--card)" stroke-width="1.8"/>',

    search: '<circle cx="10.9" cy="10.9" r="6.6"/><path d="M15.8 15.8 20.6 20.6"/>',

    /* الغرفة: فقاعتين */
    reels: '<path d="M3.4 8.4a3 3 0 0 1 3-3h6.2a3 3 0 0 1 3 3v3.4a3 3 0 0 1-3 3H6.4a3 3 0 0 1-3-3z"/><path d="M8.4 18.6h6.2a3 3 0 0 0 3-3v-3.4"/><path d="M18.6 3.4a3 3 0 0 1 3 3v3.2a3 3 0 0 1-3 3"/>',

    bag: '<path d="M5.6 7.6h12.8l1 13.4H4.6z"/><path d="M9 7.6V6a3 3 0 0 1 6 0v1.6"/>',

    heart: '<path d="M12 20.4C10.9 20.4 3.6 15.9 3.6 10.6A4.7 4.7 0 0 1 12 7.4a4.7 4.7 0 0 1 8.4 3.2c0 5.3-7.3 9.8-8.4 9.8z"/>',
    'heart-fill': '<path d="M12 20.4C10.9 20.4 3.6 15.9 3.6 10.6A4.7 4.7 0 0 1 12 7.4a4.7 4.7 0 0 1 8.4 3.2c0 5.3-7.3 9.8-8.4 9.8z" fill="currentColor" stroke="none"/>',

    comment: '<path d="M20.4 12.4c0 4.1-3.8 7.4-8.4 7.4-1 0-2-.2-2.9-.5L4 20.8l1.4-3.6A7 7 0 0 1 3.6 12.4C3.6 8.3 7.4 5 12 5s8.4 3.3 8.4 7.4z"/>',

    /* المشاركة: عُقد وخيط */
    share: '<circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="6.4" r="2.6"/><circle cx="18" cy="17.6" r="2.6"/><path d="M8.4 10.9 15.6 7.5M8.4 13.1l7.2 3.4"/>',

    bookmark: '<path d="M7 3.6h10a1 1 0 0 1 1 1v15.8L12 16.6l-6 3.8V4.6a1 1 0 0 1 1-1z"/>',
    'bookmark-fill': '<path d="M7 3.6h10a1 1 0 0 1 1 1v15.8L12 16.6l-6 3.8V4.6a1 1 0 0 1 1-1z" fill="currentColor" stroke="none"/>',

    more: '<circle cx="5.4" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="18.6" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
    plus: '<path d="M12 5.2v13.6M5.2 12h13.6"/>',
    'plus-square': '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5.2"/><path d="M12 8.2v7.6M8.2 12h7.6"/>',

    camera: '<path d="M4.8 8.8h2.6l1.5-2.4h6.2l1.5 2.4h2.6a1.4 1.4 0 0 1 1.4 1.4v7.8a1.4 1.4 0 0 1-1.4 1.4H4.8a1.4 1.4 0 0 1-1.4-1.4v-7.8a1.4 1.4 0 0 1 1.4-1.4z"/><circle cx="12" cy="13.6" r="3.2"/>',
    image: '<rect x="3.4" y="4" width="17.2" height="16" rx="4"/><circle cx="8.8" cy="9.4" r="1.6"/><path d="M4.2 17 9.4 12.2l3.4 3.2 2.6-2.3 4.6 4.2"/>',
    frame: '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5.2"/><path d="M3.6 15.4 9 10.6l4 3.6 2.4-2 5 4.2"/><circle cx="9" cy="8.4" r="1.4"/>',
    back: '<path d="M9.6 5.6 16 12l-6.4 6.4"/>',

    moon: '<path d="M20.2 14.8A8.4 8.4 0 0 1 9.2 3.8a8.6 8.6 0 1 0 11 11z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7"/>',
    type: '<path d="M4.4 6.4h9.2M9 6.4v13.2"/><path d="M13.4 12.4h6.2M16.5 12.4v7.2"/>',

    download: '<path d="M12 3.8v11.4M7.8 11.2 12 15.4l4.2-4.2M4.6 20.2h14.8"/>',
    trash: '<path d="M4.8 7h14.4M9.6 7V4.6h4.8V7M6.8 7l1 13h8.4l1-13"/>',
    lock: '<rect x="4.8" y="10.4" width="14.4" height="9.8" rx="2.6"/><path d="M8.6 10.4V7.8a3.4 3.4 0 0 1 6.8 0v2.6"/>',
    eye: '<path d="M2.8 12S6.2 6 12 6s9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6z"/><circle cx="12" cy="12" r="2.8"/>',
    'eye-off': '<path d="M4 4l16 16"/><path d="M9.5 5.4A9.7 9.7 0 0 1 12 5c5.8 0 9.2 7 9.2 7a17 17 0 0 1-2.6 3.4M6.4 7.6A17 17 0 0 0 2.8 12S6.2 19 12 19a9 9 0 0 0 3.2-.6"/>',
    send: '<path d="M20.6 3.4 10.2 13.8"/><path d="M20.6 3.4 14 20.6l-3.8-6.8-6.8-3.8z"/>',
    grid: '<rect x="3.8" y="3.8" width="6.6" height="6.6" rx="2"/><rect x="13.6" y="3.8" width="6.6" height="6.6" rx="2"/><rect x="3.8" y="13.6" width="6.6" height="6.6" rx="2"/><rect x="13.6" y="13.6" width="6.6" height="6.6" rx="2"/>',
    bell: '<path d="M6.6 9.6a5.4 5.4 0 0 1 10.8 0c0 4.2 1.6 5.6 1.6 5.6H5s1.6-1.4 1.6-5.6z"/><path d="M10.2 18.4a1.9 1.9 0 0 0 3.6 0"/>',
    user: '<circle cx="12" cy="8.2" r="3.6"/><path d="M5 20.2c.7-3.5 3.5-5.4 7-5.4s6.3 1.9 7 5.4"/>',
    'user-plus': '<circle cx="10" cy="8.2" r="3.4"/><path d="M3.6 20.2c.6-3.4 3.3-5.2 6.4-5.2 1.1 0 2.2.2 3.1.6"/><path d="M18 13.4v5.8M15.1 16.3h5.8"/>',
    close: '<path d="M6.4 6.4 17.6 17.6M17.6 6.4 6.4 17.6"/>',
    flash: '<path d="M13.4 2.8 5.2 13.6h5.2l-.8 7.6 8.2-11h-5.2z"/>',
    logout: '<path d="M14.4 4.8H6.6a1.8 1.8 0 0 0-1.8 1.8v10.8a1.8 1.8 0 0 0 1.8 1.8h7.8"/><path d="M17.2 8.6 20.6 12l-3.4 3.4M20.6 12H11"/>',
    shield: '<path d="M12 3 5 5.6v6c0 4.4 2.9 7.7 7 9 4.1-1.3 7-4.6 7-9v-6z"/>',
    check: '<path d="M5 12.6 9.8 17.4 19 8.2"/>',
    spark: '<path d="M12 3.2l1.9 5.4 5.4 1.9-5.4 1.9L12 17.8l-1.9-5.4L4.7 10.5l5.4-1.9z"/>',
    link: '<path d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l2.6-2.6a3.6 3.6 0 0 0-5.1-5.1l-1.2 1.2"/><path d="M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-2.6 2.6a3.6 3.6 0 0 0 5.1 5.1l1.2-1.2"/>',

    /* موثّق: سداسي (مش شكل إنستجرام) */
    verified: '<path d="M12 2.6 20.4 7.3v9.4L12 21.4 3.6 16.7V7.3z" fill="currentColor" stroke="none"/><path d="M8.2 12.1l2.5 2.5 4.9-5.1" stroke="var(--card)" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    crown: '<path d="M3.8 18.2h16.4l1-9.4-5.2 3.1L12 5.4 7 11.9 1.8 8.8z" fill="currentColor" stroke="none"/>'
  };

  SG.icon = function (name, extraClass) {
    const body = P[name] || P.user;
    const cls = 'ico-svg' + (extraClass ? ' ' + extraClass : '');
    return '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      body + '</svg>';
  };

  SG.markSvg = function (size) {
    const px = size || 22;
    return '<svg viewBox="0 0 24 24" width="' + px + '" height="' + px + '" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false">' + P.mark + '</svg>';
  };

  /* يحوّل أي عنصر فيه data-icon لأيقونة SVG */
  function hydrateOne(el) {
    if (!el || el.dataset.iconDone === '1') return;
    const name = el.dataset.icon;
    const size = el.dataset.iconSize;
    el.insertAdjacentHTML('afterbegin', SG.icon(name));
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
