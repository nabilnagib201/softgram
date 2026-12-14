/* ============================================================
   SoftWeb — الطبقة المشتركة بين كل الصفحات (ui.js)
   ============================================================ */
(function () {
  const SG = (window.SG = window.SG || {});

  /* ---------- helpers ---------- */
  SG.qs = (sel, root) => (root || document).querySelector(sel);
  SG.qsa = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  SG.esc = (value) =>
    String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

  SG.initial = (name) => {
    const clean = String(name || '').trim();
    return clean ? clean.charAt(0).toUpperCase() : '؟';
  };

  /* ---------- صور رمزية: تدرّج لونه ثابت من الاسم (مفيش صور محفوظة) ---------- */
  SG.avatarGradient = (name) => {
    const text = String(name == null ? '' : name).trim() || '؟';
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
      hash = (hash * 31 + text.charCodeAt(i)) % 360;
    }
    const second = (hash + 46) % 360;
    return 'linear-gradient(135deg, hsl(' + hash + ' 64% 54%), hsl(' + second + ' 70% 36%))';
  };

  SG.paintAvatars = (root) => {
    SG.qsa('.avatar', root || document).forEach((el) => {
      const name = el.dataset.avatar || el.textContent || '؟';
      if (el.dataset.gradName === name) return;
      el.style.background = SG.avatarGradient(name);
      el.style.color = '#fff';
      el.dataset.gradName = name;
    });
  };

  SG.currentPage = () => {
    const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    return file === '' ? 'index.html' : file;
  };

  /* ---------- session ---------- */
  SG.user = {
    get: () => localStorage.getItem('currentUser') || '',
    set: (name) => {
      if (name) localStorage.setItem('currentUser', name);
      else localStorage.removeItem('currentUser');
    }
  };
  SG.token = {
    get: () => localStorage.getItem('authToken') || '',
    set: (t) => (t ? localStorage.setItem('authToken', t) : localStorage.removeItem('authToken'))
  };
  SG.isLoggedIn = () => !!SG.token.get() && !!SG.user.get();

  SG.logout = () => {
    SG.token.set('');
    SG.user.set('');
    localStorage.removeItem('authToken');
    location.replace('login.html');
  };

  SG.requireAuth = () => {
    if (SG.isLoggedIn()) return true;
    const next = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    location.replace('login.html?next=' + next);
    return false;
  };

  /* ---------- api ---------- */
  SG.api = async (path, options) => {
    const opts = Object.assign({}, options || {});
    opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    // كل طلب بياخد توكن الجلسة، والسيرفر هو اللي بيحدد مين صاحب الطلب
    const token = SG.token.get();
    if (token) opts.headers.Authorization = 'Bearer ' + token;
    if (opts.body && typeof opts.body !== 'string') opts.body = JSON.stringify(opts.body);
    const res = await fetch(path, opts);
    let data = null;
    try { data = await res.json(); } catch (e) { /* body may be empty */ }
    if (res.status === 401) {
      // التوكن انتهى أو مش صالح: نمسح الجلسة ونرجع لتسجيل الدخول
      SG.token.set('');
      SG.user.set('');
      if (!/login\.html/i.test(location.pathname)) {
        const next = encodeURIComponent(location.pathname.split('/').pop() + location.search);
        location.replace('login.html?next=' + next);
      }
    }
    if (!res.ok) {
      const msg = (data && (data.error || data.message)) || 'حدث خطأ، جرّب تاني';
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  };

  /* ---------- toast ---------- */
  let toastTimer = null;
  SG.toast = (message, type) => {
    let host = SG.qs('.toast');
    if (!host) {
      host = document.createElement('div');
      host.className = 'toast';
      host.innerHTML = '<div class="msg" role="status" aria-live="polite"></div>';
      document.body.appendChild(host);
    }
    host.classList.toggle('error', type === 'error');
    host.querySelector('.msg').textContent = message;
    host.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => host.classList.remove('show'), 2600);
  };

  /* ---------- time ---------- */
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  SG.parseTime = (value) => {
    if (value == null || value === '') return null;
    if (typeof value === 'number') return value;
    const text = String(value).trim();
    if (text === 'الآن' || text === 'now') return Date.now();
    // تواريخ ISO بتوقيت UTC أو بتوقيت صريح: نحترمها بدل ما نحسبها محلي
    if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(text)) {
      const absolute = Date.parse(text);
      if (!isNaN(absolute)) return absolute;
    }
    const m = text.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
      return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
    }
    const parsed = Date.parse(text);
    return isNaN(parsed) ? null : parsed;
  };

  SG.timeAgo = (value) => {
    const ts = SG.parseTime(value);
    if (!ts) return '';
    const diff = Math.max(0, Date.now() - ts);
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'الآن';
    if (min < 60) return 'قبل ' + min + ' دقيقة';
    const hours = Math.floor(min / 60);
    if (hours < 24) return 'قبل ' + hours + ' ساعة';
    const days = Math.floor(hours / 24);
    if (days < 7) return 'قبل ' + days + ' يوم';
    const date = new Date(ts);
    return date.getDate() + ' ' + MONTHS[date.getMonth()] + ' ' + date.getFullYear();
  };

  SG.now = () => new Date().toISOString();

  /* جمع عربي مبسّط: 1 / 2 / 3-10 / 11+ */
  SG.countLabel = (n, one, two, few, many) => {
    const num = Number(n) || 0;
    if (num === 0) return many.replace('%n', '0');
    if (num === 1) return one;
    if (num === 2) return two;
    if (num >= 3 && num <= 10) return few.replace('%n', num);
    return many.replace('%n', num);
  };
  SG.likesLabel = (n) => SG.countLabel(n, 'إعجاب واحد', 'إعجابان', '%n إعجابات', '%n إعجاب');

  /* ---------- theme ---------- */
  SG.theme = {
    get: () => localStorage.getItem('sg_theme') || 'light',
    apply: (mode) => {
      document.documentElement.dataset.theme = mode;
      SG.qsa('[data-theme-toggle]').forEach((btn) => {
        btn.dataset.icon = mode === 'light' ? 'moon' : 'sun';
        const old = btn.querySelector('svg');
        if (old) old.remove();
        btn.dataset.iconDone = '0';
        if (SG.hydrateIcons) SG.hydrateIcons(btn);
        btn.setAttribute('aria-label', mode === 'light' ? 'الوضع الليلي' : 'الوضع النهاري');
      });
    },
    toggle: () => {
      const next = SG.theme.get() === 'light' ? 'dark' : 'light';
      localStorage.setItem('sg_theme', next);
      SG.theme.apply(next);
    },
    init: () => {
      SG.theme.apply(SG.theme.get());
      const btn = SG.qs('[data-theme-toggle]');
      if (btn) btn.addEventListener('click', SG.theme.toggle);
    }
  };

  /* ---------- nav state ---------- */
  SG.markNav = () => {
    const page = SG.currentPage();
    SG.qsa('[data-nav]').forEach((link) => {
      const href = (link.getAttribute('href') || '').split('?')[0].toLowerCase();
      const also = (link.dataset.also || '').split(',').map((item) => item.trim().toLowerCase());
      const isHome = (page === 'index.html' || page === '/') && href === 'index.html';
      const active = href === page || isHome || also.includes(page);
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      if (link.dataset.iconFill) {
        if (!link.dataset.iconBase) link.dataset.iconBase = link.dataset.icon || '';
        link.dataset.icon = active ? link.dataset.iconFill : link.dataset.iconBase;
        const old = link.querySelector('svg');
        if (old) old.remove();
        link.dataset.iconDone = '0';
        if (SG.hydrateIcons) SG.hydrateIcons(link);
      }
    });
  };

  /* ---------- unread badge ---------- */
  SG.refreshBadges = () => {
    let unread = 0;
    try {
      if (typeof notificationSystem !== 'undefined' && SG.user.get()) {
        unread = notificationSystem.getUnreadCount(SG.user.get());
      }
    } catch (e) { unread = 0; }
    SG.qsa('[data-badge]').forEach((el) => el.classList.toggle('hidden', unread === 0));
  };

  /* ---------- images ---------- */
  SG.compressImage = (file, maxSide, quality) => {
    const max = maxSide || 1280;
    const q = quality || 0.82;
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('الملف مش صورة'));
      if (file.size > 12 * 1024 * 1024) return reject(new Error('الصورة كبيرة جدًا (أكبر من 12 ميجا)'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('مش قادر أقرأ الصورة'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('الصورة تالفة أو غير مدعومة'));
        img.onload = () => {
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', q));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  };

  /* ---------- pwa ---------- */
  SG.registerSW = () => {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  };

  SG.install = { deferred: null };
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    SG.install.deferred = event;
    SG.qsa('[data-install]').forEach((btn) => btn.classList.remove('hidden'));
  });
  SG.promptInstall = async () => {
    const deferred = SG.install.deferred;
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch (e) { /* ignore */ }
    SG.install.deferred = null;
    SG.qsa('[data-install]').forEach((btn) => btn.classList.add('hidden'));
  };

  /* ---------- شارات التوثيق (من السيرفر) ---------- */
  SG.badges = { verified: [], admins: [] };
  try {
    const savedBadges = JSON.parse(localStorage.getItem('sg_badges') || 'null');
    if (savedBadges && Array.isArray(savedBadges.verified) && Array.isArray(savedBadges.admins)) {
      SG.badges = savedBadges;
    }
  } catch (e) { /* كاش قديم */ }

  SG.loadBadges = async () => {
    try {
      const data = await SG.api('/api/social?action=badges');
      SG.badges = {
        verified: (data.verified || []).map((name) => String(name).toLowerCase()),
        admins: (data.admins || []).map((name) => String(name).toLowerCase())
      };
      try { localStorage.setItem('sg_badges', JSON.stringify(SG.badges)); } catch (e) { /* ignore */ }
    } catch (e) { /* يشتغل بالكاش لو الشبكة وقعت */ }
    return SG.badges;
  };

  /* ---------- boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    if (SG.hydrateIcons) SG.hydrateIcons(document);
    SG.theme.init();
    SG.qsa('[data-me-avatar]').forEach((el) => { el.textContent = SG.initial(SG.user.get() || '؟'); });
    SG.markNav();
    SG.refreshBadges();
    SG.qsa('[data-theme-toggle]').forEach((b) => b.addEventListener('click', () => {}));
    SG.qsa('[data-install]').forEach((btn) => btn.addEventListener('click', SG.promptInstall));
    SG.paintAvatars();
    let repaintQueued = false;
    const repaint = () => {
      if (repaintQueued) return;
      repaintQueued = true;
      requestAnimationFrame(() => { repaintQueued = false; SG.paintAvatars(); });
    };
    new MutationObserver(repaint).observe(document.body, {
      childList: true, subtree: true, characterData: true
    });
    SG.registerSW();
  });
})();
