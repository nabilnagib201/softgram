/* ============================================================
   SoftWeb — الطبقة المشتركة بين كل الصفحات (ui.js)
   ============================================================ */
(function () {
  const SG = (window.SG = window.SG || {});

  /* ---------- أدوات ---------- */
  SG.qs = (sel, root) => (root || document).querySelector(sel);
  SG.qsa = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  SG.esc = (value) =>
    String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

  /* اسم مقروء: الاسم الظاهر لو موجود، وإلا بنحوّل الشرطة السفلية مسافة */
  SG.name = (user) => {
    const raw = String(user == null ? '' : user);
    if (!raw) return 'ضيف';
    try {
      if (typeof social !== 'undefined' && social && social.data && social.data.profiles) {
        const found = social.data.profiles[raw.toLowerCase()];
        if (found) return found;
      }
    } catch (e) { /* قبل ما features.js يتحمل */ }
    return raw.replace(/_/g, ' ');
  };

  SG.initial = (name) => {
    const clean = String(name || '').trim();
    return clean ? clean.charAt(0) : '؟';
  };

  /* ---------- الصور الرمزية: لون ثابت من الاسم، بدون صور محفوظة ---------- */
  SG.avatarGradient = (name) => {
    const text = String(name == null ? '' : name).trim() || '؟';
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
      hash = (hash * 31 + text.charCodeAt(i)) % 360;
    }
    const second = (hash + 38) % 360;
    return 'linear-gradient(150deg, hsl(' + hash + ' 48% 46%), hsl(' + second + ' 56% 32%))';
  };

  /* ---------- حضور: جدول ثابت لكل حساب، من غير أي كتابة في الداتابيز ---------- */
  SG.presence = (user) => {
    const text = String(user || '');
    if (!text) return false;
    let seed = 0;
    for (let i = 0; i < text.length; i += 1) seed = (seed * 37 + text.charCodeAt(i)) % 100003;
    const day = Math.floor(Date.now() / 86400000);
    const slot = (seed + day * 7) % 24;                 // ساعة البداية
    const length = 1 + (seed % 4);                      // من ساعة لـ ٤ ساعات
    const hour = new Date().getHours();
    const second = (seed % 5) + 18;                     // نافذة مسائية
    return (hour >= slot && hour < slot + length) || (hour >= second && hour < second + 2);
  };

  SG.avatarHue = (name) => {
    const text = String(name == null ? '' : name).trim() || '؟';
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 360;
    return 'hsl(' + hash + ' 44% 52%)';
  };

  /* ---------- صورة بروفايل مرفوعة ---------- */
  /* السيرفر بيقول لنا نسخة صورة كل حساب (avatarV)، وإحنا بنجيب الصورة
     من /api/avatar اللي المتصفح بيعملها كاش سنة كاملة. */
  SG.photos = {};
  let photosChanged = false;

  SG.setPhoto = (user, version) => {
    const key = String(user == null ? '' : user).trim().toLowerCase();
    if (!key) return;
    const next = String(version == null ? '' : version);
    const before = SG.photos[key] || '';
    if (before === next) return;
    if (next) SG.photos[key] = next;
    else delete SG.photos[key];
    photosChanged = true;
  };

  SG.photoUrl = (user) => {
    const key = String(user == null ? '' : user).trim().toLowerCase();
    const version = SG.photos[key];
    if (!key || !version) return '';
    return '/api/avatar?u=' + encodeURIComponent(key) + '&v=' + encodeURIComponent(version);
  };

  /* بيلقط نسخة الصورة من أي رد فيه { user, avatarV } */
  SG.collectAvatars = (data, depth) => {
    const level = depth || 0;
    if (!data || typeof data !== 'object' || level > 4) return;
    if (Array.isArray(data)) {
      data.forEach((item) => SG.collectAvatars(item, level + 1));
      return;
    }
    if (typeof data.avatarV === 'string') {
      const owner = data.user || data.username || data.from || '';
      if (owner) SG.setPhoto(owner, data.avatarV);
    }
    Object.keys(data).forEach((key) => SG.collectAvatars(data[key], level + 1));
  };

  SG.syncPhotos = () => {
    if (!photosChanged) return;
    photosChanged = false;
    SG.paintAvatars(document);
  };

  SG.applyPhoto = (el, user) => {
    const url = SG.photoUrl(user);
    if (url) {
      if (el.dataset.photo !== url) {
        el.style.backgroundImage = 'url("' + url + '")';
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
        el.style.backgroundRepeat = 'no-repeat';
        el.style.color = 'transparent';
        el.classList.add('has-photo');
        el.dataset.photo = url;
      }
      return;
    }
    if (el.dataset.photo) {
      el.style.backgroundImage = '';
      el.style.backgroundSize = '';
      el.style.backgroundPosition = '';
      el.style.backgroundRepeat = '';
      el.style.color = '#fff';
      el.classList.remove('has-photo');
      delete el.dataset.photo;
    }
  };

  SG.paintAvatars = (root) => {
    SG.qsa('.avatar', root || document).forEach((el) => {
      const name = el.dataset.avatar || el.textContent || '؟';
      if (el.dataset.gradName !== name) {
        el.style.background = SG.avatarGradient(name);
        el.style.color = el.classList.contains('has-photo') ? 'transparent' : '#fff';
        el.dataset.gradName = name;
      }
      if (el.dataset.avatar) SG.applyPhoto(el, el.dataset.avatar);
      if (el.dataset.presence === '1' && !el.querySelector('.presence') && SG.presence(name)) {
        el.insertAdjacentHTML('beforeend', '<span class="presence" aria-hidden="true"></span>');
        el.dataset.hasPresence = '1';
      }
    });
    /* صورة حسابك في الشريط السفلي */
    SG.qsa('[data-me-avatar]', root || document).forEach((el) => {
      if (el.dataset.avatar) SG.applyPhoto(el, el.dataset.avatar);
    });
  };

  SG.currentPage = () => {
    const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    return file === '' ? 'index.html' : file;
  };

  /* ---------- الجلسة ---------- */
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

  /* ---------- الشبكة ---------- */
  SG.api = async (path, options) => {
    const opts = Object.assign({}, options || {});
    opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    const token = SG.token.get();
    if (token) opts.headers.Authorization = 'Bearer ' + token;
    if (opts.body && typeof opts.body !== 'string') opts.body = JSON.stringify(opts.body);
    /* قراءة دايمًا من الشبكة: من غير كاش المتصفح */
    const method = String(opts.method || 'GET').toUpperCase();
    if (method === 'GET' && !opts.cache) opts.cache = 'no-store';
    const res = await fetch(path, opts);
    let data = null;
    try { data = await res.json(); } catch (e) { /* ممكن يكون فاضي */ }
    if (data && typeof data === 'object') { SG.collectAvatars(data); SG.syncPhotos(); }
    if (res.status === 401) {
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

  /* كاش بسيط في المتصفح: نعرض اللي عندنا فورًا ونجدد في الخلفية */
  SG.cached = (key, loader, maxAge) => {
    const limit = maxAge || 120000;
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem('sgc_' + key) || 'null'); } catch (e) { saved = null; }
    const fresh = saved && Date.now() - saved.at < limit;
    const network = loader().then((data) => {
      try { sessionStorage.setItem('sgc_' + key, JSON.stringify({ at: Date.now(), data: data })); } catch (e) { /* ممتلئ */ }
      return data;
    });
    if (fresh) return { instant: saved.data, fresh: network };
    return { instant: null, fresh: network };
  };

  /* ---------- إعلان لقارئ الشاشة ---------- */
  SG.say = (message) => {
    let host = SG.qs('#sg-live');
    if (!host) {
      host = document.createElement('div');
      host.id = 'sg-live';
      host.className = 'sr-only';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      host.setAttribute('aria-atomic', 'true');
      document.body.appendChild(host);
    }
    host.textContent = '';
    setTimeout(() => { host.textContent = message; }, 60);
  };

  /* ---------- تنبيه ---------- */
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
    SG.say(message);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => host.classList.remove('show'), 2800);
  };

  /* ---------- الوقت ---------- */
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  SG.parseTime = (value) => {
    if (value == null || value === '') return null;
    if (typeof value === 'number') return value;
    const text = String(value).trim();
    if (text === 'الآن' || text === 'now') return Date.now();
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
    if (min < 1) return 'دلوقتي';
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
  SG.commentsLabel = (n) => SG.countLabel(n, 'رد واحد', 'ردّان', '%n ردود', '%n رد');

  SG.shortNumber = (n) => {
    const num = Number(n) || 0;
    if (num < 1000) return String(num);
    if (num < 1000000) return (num / 1000).toFixed(num < 10000 ? 1 : 0).replace(/\.0$/, '') + ' ألف';
    return (num / 1000000).toFixed(1).replace(/\.0$/, '') + ' مليون';
  };

  /* ---------- الثيم ---------- */
  SG.theme = {
    get: () => {
      const saved = localStorage.getItem('sg_theme');
      if (saved === 'light' || saved === 'dark') return saved;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    },
    apply: (mode) => {
      document.documentElement.dataset.theme = mode;
      SG.qsa('[data-theme-toggle]').forEach((btn) => {
        const old = btn.querySelector('svg');
        if (old) old.remove();
        btn.dataset.icon = mode === 'light' ? 'moon' : 'sun';
        btn.dataset.iconDone = '0';
        if (SG.hydrateIcons) SG.hydrateIcons(btn);
        btn.setAttribute('aria-label', mode === 'light' ? 'الوضع الليلي' : 'الوضع النهاري');
      });
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', mode === 'dark' ? '#12140f' : '#f4eee1');
    },
    toggle: () => {
      const next = SG.theme.get() === 'light' ? 'dark' : 'light';
      localStorage.setItem('sg_theme', next);
      SG.theme.apply(next);
      SG.say(next === 'dark' ? 'الوضع الليلي اتشغّل' : 'الوضع النهاري اتشغّل');
    },
    init: () => {
      SG.theme.apply(SG.theme.get());
      SG.qsa('[data-theme-toggle]').forEach((btn) => {
        btn.addEventListener('click', SG.theme.toggle);
      });
    }
  };

  /* ---------- حجم الخط: ٣ درجات ---------- */
  SG.text = {
    steps: [1, 1.12, 1.25],
    get: () => {
      const saved = Number(localStorage.getItem('sg_scale'));
      return SG.text.steps.indexOf(saved) === -1 ? 1 : saved;
    },
    apply: (value) => {
      document.documentElement.style.setProperty('--scale', value);
      const label = value === 1 ? 'عادي' : value === SG.text.steps[1] ? 'كبير' : 'أكبر';
      SG.qsa('[data-text-toggle]').forEach((btn) => btn.setAttribute('aria-label', 'حجم الخط: ' + label + ' (اضغط للتغيير)'));
    },
    cycle: () => {
      const current = SG.text.get();
      const next = SG.text.steps[(SG.text.steps.indexOf(current) + 1) % SG.text.steps.length];
      localStorage.setItem('sg_scale', String(next));
      SG.text.apply(next);
      SG.say(next === 1 ? 'حجم الخط عادي' : next === SG.text.steps[1] ? 'حجم الخط كبير' : 'حجم الخط أكبر');
      SG.toast(next === 1 ? 'حجم الخط: عادي' : next === SG.text.steps[1] ? 'حجم الخط: كبير' : 'حجم الخط: أكبر');
    },
    init: () => {
      SG.text.apply(SG.text.get());
      SG.qsa('[data-text-toggle]').forEach((btn) => btn.addEventListener('click', SG.text.cycle));
    }
  };

  /* ---------- التنقل ---------- */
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
        const wanted = active ? link.dataset.iconFill : link.dataset.iconBase;
        if (link.dataset.icon !== wanted) {
          link.dataset.icon = wanted;
          const old = link.querySelector('svg');
          if (old) old.remove();
          link.dataset.iconDone = '0';
          if (SG.hydrateIcons) SG.hydrateIcons(link);
        }
      }
    });
  };

  /* ---------- شارة الإشعارات ---------- */
  SG.refreshBadges = () => {
    let unread = 0;
    try {
      if (typeof notificationSystem !== 'undefined' && SG.user.get()) {
        unread = notificationSystem.getUnreadCount();
      }
    } catch (e) { unread = 0; }
    SG.qsa('[data-badge]').forEach((el) => {
      el.classList.toggle('hidden', unread === 0);
      const link = el.closest('a,button');
      if (link) link.setAttribute('aria-label', unread ? 'الإشعارات، ' + unread + ' جديد' : 'الإشعارات');
    });
  };

  /* ---------- الصور ---------- */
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

  /* ---------- نوافذ: إغلاق بـ Esc وحصر التركيز ---------- */
  SG.openModal = (modal, opener) => {
    if (!modal) return;
    modal.dataset.openerId = opener && opener.id ? opener.id : '';
    modal.classList.add('open');
    const focusable = modal.querySelector('input, textarea, button, [href], select');
    if (focusable) setTimeout(() => focusable.focus(), 40);
    document.body.style.overflow = 'hidden';
  };
  SG.closeModal = (modal) => {
    if (!modal) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
    const openerId = modal.dataset.openerId;
    if (openerId) {
      const opener = document.getElementById(openerId);
      if (opener) opener.focus();
    }
  };
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = SG.qs('.modal.open, .story-viewer.open, .avatar-lightbox.open');
    if (open) {
      open.classList.remove('open');
      document.body.style.overflow = '';
    }
  });

  /* ---------- pwa ---------- */
  SG.registerSW = () => {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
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

  /* ---------- شارات التوثيق ---------- */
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
    } catch (e) { /* يشتغل بالكاش */ }
    return SG.badges;
  };

  /* ---------- boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    if (SG.hydrateIcons) SG.hydrateIcons(document);
    SG.theme.init();
    SG.text.init();
    SG.qsa('[data-me-avatar]').forEach((el) => {
      const name = SG.user.get() || '؟';
      el.textContent = SG.initial(name);
      el.dataset.avatar = name;
    });
    SG.markNav();
    SG.refreshBadges();
    SG.qsa('[data-install]').forEach((btn) => btn.addEventListener('click', SG.promptInstall));
    SG.paintAvatars();

    /* نرسم الصور الرمزية للعناصر الجديدة بس، ومن غير حلقة مستمرة */
    let queued = false;
    const pending = [];
    new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => {
          if (node.nodeType === 1) pending.push(node);
        });
      });
      if (queued || !pending.length) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const items = pending.splice(0, pending.length);
        items.forEach((node) => SG.paintAvatars(node));
      });
    }).observe(document.body, { childList: true, subtree: true });

    SG.registerSW();
  });
})();
