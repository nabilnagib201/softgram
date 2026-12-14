/* ============================================================
   SoftWeb — منطق الصفحة الرئيسية (app.js)
   الخيط: منشورات بترتيب الكلام أول، ردود على شكل خيط، وتحميل تدريجي.
   ============================================================ */
(function () {
  const SG = window.SG;
  const me = () => SG.user.get();
  const PAGE = 20;
  const FEED_CACHE = 'feed_v2';

  let pendingImage = null;
  let cameraStream = null;
  const state = { posts: [], cursor: null, done: false, loading: false };

  const profileHref = (user) => 'profile.html?u=' + encodeURIComponent(user || '');
  const postHref = (id) => 'post.html?id=' + encodeURIComponent(id || '');

  /* ---------------- أدوات عرض ---------------- */
  function badgeFor(user) {
    return typeof verificationSystem !== 'undefined' ? verificationSystem.getBadgeHtml(user) : '';
  }

  function likesOf(post) {
    if (Array.isArray(post.likes)) return post.likes.length;
    return Number(post.likesCount) || 0;
  }

  function commentsOf(post) {
    return Array.isArray(post.comments) ? post.comments : [];
  }

  function countOf(post) {
    return post.commentCount != null ? Number(post.commentCount) : commentsOf(post).length;
  }

  function isLiked(post, current) {
    if (typeof post.liked === 'boolean') return post.liked;
    return Array.isArray(post.likes) && current ? post.likes.includes(current) : false;
  }

  /* @الاسم بيتحول للينك بروفايل، والنص بيتأمّن قبل أي HTML */
  function commentText(value) {
    return SG.esc(value || '').replace(/@([\w\u0600-\u06FF_]+)/g, function (all, name) {
      return '<a class="mention" href="' + profileHref(name) + '">@' + SG.esc(name) + '</a>';
    });
  }

  function commentsHtml(post, limit) {
    const list = commentsOf(post);
    const total = countOf(post);
    if (!list.length) return '<span class="empty-comments">لسه مفيش ردود — ابدأ الخيط.</span>';
    const shown = limit ? list.slice(0, limit) : list;
    const rows = shown.map((c) => {
      const name = c.name || c.user;
      const replyTo = c.replyTo ? '<span class="reply-to">رد على <strong>' + SG.esc(c.replyName || c.replyUser || '') + '</strong></span> ' : '';
      return '<div class="comment' + (c.replyTo ? ' reply' : '') + '">' +
        '<a class="avatar avatar-sm" data-avatar="' + SG.esc(c.user || '') + '" href="' + profileHref(c.user) + '" aria-hidden="true" tabindex="-1">' + SG.esc(SG.initial(name)) + '</a>' +
        '<div class="txt"><a href="' + profileHref(c.user) + '"><strong>' + SG.esc(name) + '</strong></a> ' + replyTo + commentText(c.text) + '</div>' +
        '</div>';
    }).join('');
    const more = total > shown.length
      ? '<a class="more-comments" href="' + postHref(post.id) + '">عرض باقي الردود (' + total + ')</a>'
      : '';
    return rows + more;
  }

  function actionsHtml(post) {
    const current = me();
    const liked = isLiked(post, current);
    const saved = typeof saveSystem !== 'undefined' && saveSystem.isSaved(post.id);
    const likes = likesOf(post);
    return '' +
      '<button class="act like' + (liked ? ' liked' : '') + '" data-like aria-pressed="' + liked + '" aria-label="' + (liked ? 'إلغاء الإعجاب' : 'إعجاب') + '">' +
        '<span class="heart">' + SG.icon(liked ? 'heart-fill' : 'heart') + '</span>' +
        '<span class="n num" data-like-count>' + (likes ? SG.shortNumber(likes) : '') + '</span>' +
        '<span class="lbl">' + (liked ? 'أعجبني' : 'أعجبني') + '</span>' +
      '</button>' +
      '<button class="act" data-focus-comment aria-label="اكتب رد">' + SG.icon('comment') +
        '<span class="n num">' + (countOf(post) || '') + '</span><span class="lbl">رد</span></button>' +
      '<button class="act" data-share aria-label="شارك المنشور">' + SG.icon('share') + '</button>' +
      '<button class="act save-btn' + (saved ? ' saved' : '') + '" data-save aria-pressed="' + saved + '" aria-label="' + (saved ? 'إزالة من المحفوظات' : 'حفظ المنشور') + '">' +
        SG.icon(saved ? 'bookmark-fill' : 'bookmark') + '</button>';
  }

  function renderPost(post) {
    const current = me();
    const who = post.displayName || SG.name(post.user) || 'ضيف';
    const mine = current && post.user === current;
    const canDelete = mine || (!!current && typeof verificationSystem !== 'undefined' && verificationSystem.isAdmin(current));
    const caption = post.caption ? SG.esc(post.caption).replace(/(#[\w\u0600-\u06FF_]+)/g, '<bdi class="tag">$1</bdi>') : '';
    const alt = (post.caption || ('منشور من ' + who)).slice(0, 120);

    const article = document.createElement('article');
    article.className = 'post';
    article.id = 'post-' + post.id;
    article.dataset.postId = post.id;
    article.dataset.user = post.user || '';
    article.style.setProperty('--thread-color', SG.avatarHue(post.user || who));

    article.innerHTML = '' +
      '<header class="post-head">' +
        '<a class="avatar" data-avatar="' + SG.esc(post.user || '') + '" data-presence="1" href="' + profileHref(post.user) + '" aria-label="حساب ' + SG.esc(who) + '">' + SG.esc(SG.initial(who)) + '</a>' +
        '<div class="post-user grow">' +
          '<a class="truncate" href="' + profileHref(post.user) + '"><strong>' + SG.esc(who) + ' ' + badgeFor(post.user) + '</strong></a>' +
          '<small>' + SG.esc(SG.timeAgo(post.timestamp)) + '</small>' +
        '</div>' +
        '<button class="icon-btn" data-menu aria-label="خيارات المنشور" aria-expanded="false" data-icon="more"></button>' +
      '</header>' +
      (caption ? '<p class="post-caption">' + caption + '</p>' : '') +
      (post.src ? '<a class="post-media" href="' + postHref(post.id) + '"><img src="' + SG.esc(post.src) + '" alt="' + SG.esc(alt) + '" loading="lazy" decoding="async" width="900" height="675"></a>' : '') +
      '<div class="post-actions">' + actionsHtml(post) + '</div>' +
      '<div class="thread" data-comments>' + commentsHtml(post, 3) + '</div>' +
      '<form class="comment-form" data-comment-form>' +
        '<label class="sr-only" for="c-' + SG.esc(post.id) + '">اكتب رد على ' + SG.esc(who) + '</label>' +
        '<input class="input" id="c-' + SG.esc(post.id) + '" type="text" placeholder="اكتب رد…" maxlength="300" autocomplete="off" enterkeyhint="send">' +
        '<button class="btn btn-primary btn-sm" type="submit">رد</button>' +
      '</form>' +
      '<div class="menu hidden" data-post-menu>' +
        '<button class="btn btn-soft btn-sm" data-copy>' + SG.icon('link') + ' نسخ الرابط</button>' +
        (canDelete ? '<button class="btn btn-danger btn-sm" data-delete>' + SG.icon('trash') + ' حذف</button>' : '') +
      '</div>';

    if (SG.hydrateIcons) SG.hydrateIcons(article);
    return article;
  }

  /* ---------------- الخيط ---------------- */
  function showSkeletons(count) {
    const feed = document.getElementById('feed');
    feed.innerHTML = '';
    for (let i = 0; i < (count || 2); i += 1) {
      const sk = document.createElement('div');
      sk.className = 'skeleton skeleton-post';
      feed.appendChild(sk);
    }
  }

  function renderFeed(posts, append) {
    const feed = document.getElementById('feed');
    if (!append) feed.innerHTML = '';
    if (!posts.length && !append) {
      feed.innerHTML = '<div class="empty"><span class="big">' + SG.icon('spark') + '</span>' +
        '<p>الخيط فاضي لسه. أول منشور يبقى بداية الحكاية.</p></div>';
      feed.setAttribute('aria-busy', 'false');
      return;
    }
    const frag = document.createDocumentFragment();
    posts.forEach((post) => frag.appendChild(renderPost(post)));
    feed.appendChild(frag);
    SG.paintAvatars(feed);
    feed.setAttribute('aria-busy', 'false');
  }

  function updateMoreButton() {
    const host = document.getElementById('feed-more');
    if (!host) return;
    if (state.done || !state.posts.length) { host.innerHTML = ''; return; }
    if (host.querySelector('[data-more]')) return;
    host.innerHTML = '<button class="btn btn-ghost" data-more>حمّل منشورات أقدم</button>';
    const btn = host.querySelector('[data-more]');
    btn.addEventListener('click', () => loadPage(false));
  }

  async function loadPage(first) {
    if (state.loading) return;
    state.loading = true;
    const feed = document.getElementById('feed');
    if (first) {
      showSkeletons(2);
      feed.setAttribute('aria-busy', 'true');
    }
    try {
      const query = '/api/posts?limit=' + PAGE + (state.cursor ? '&before=' + encodeURIComponent(state.cursor) : '') +
        (me() ? '&current=' + encodeURIComponent(me()) : '');
      const posts = await SG.api(query);
      const list = Array.isArray(posts) ? posts : [];
      if (first) state.posts = [];
      state.posts = state.posts.concat(list);
      const last = list[list.length - 1];
      state.cursor = last ? last.timestamp + '|' + last.id : state.cursor;
      state.done = list.length < PAGE;
      renderFeed(list, !first);
      if (first) {
        try { sessionStorage.setItem('sgc_' + FEED_CACHE, JSON.stringify({ at: Date.now(), data: list })); } catch (e) { /* ignore */ }
      }
      updateMoreButton();
    } catch (err) {
      if (first) {
        feed.innerHTML = '<div class="empty"><p>مش قادر أجيب الخيط دلوقتي.</p>' +
          '<button class="btn btn-ghost" data-retry>حاول تاني</button></div>';
        feed.setAttribute('aria-busy', 'false');
        const retry = feed.querySelector('[data-retry]');
        if (retry) retry.addEventListener('click', () => loadPage(true));
      } else {
        SG.toast(err.message, 'error');
      }
    } finally {
      state.loading = false;
    }
  }

  function paintFromCache() {
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem('sgc_' + FEED_CACHE) || 'null'); } catch (e) { saved = null; }
    if (!saved || !Array.isArray(saved.data) || !saved.data.length) return false;
    state.posts = saved.data;
    const lastCached = saved.data[saved.data.length - 1];
    state.cursor = lastCached ? lastCached.timestamp + '|' + lastCached.id : null;
    renderFeed(saved.data, false);
    return true;
  }

  /* ---------------- تفاعلات ---------------- */
  function bindFeed() {
    const feed = document.getElementById('feed');
    if (!feed) return;

    feed.addEventListener('click', async (event) => {
      const card = event.target.closest('[data-post-id]');
      if (!card) return;
      const postId = card.dataset.postId;

      const menuBtn = event.target.closest('[data-menu]');
      if (menuBtn) {
        const menu = card.querySelector('[data-post-menu]');
        const open = menu.classList.toggle('hidden') === false;
        menuBtn.setAttribute('aria-expanded', String(open));
        return;
      }

      if (event.target.closest('[data-copy]')) {
        const url = location.origin + '/post.html?id=' + encodeURIComponent(postId);
        try {
          await navigator.clipboard.writeText(url);
          SG.toast('تم نسخ رابط المنشور');
        } catch (err) { SG.toast('مش قادر أنسخ الرابط', 'error'); }
        return;
      }

      if (event.target.closest('[data-delete]')) {
        if (!confirm('تحذف المنشور ده؟')) return;
        try {
          await SG.api('/api/posts?id=' + encodeURIComponent(postId) + '&user=' + encodeURIComponent(me()), { method: 'DELETE' });
          card.remove();
          SG.toast('تم حذف المنشور');
        } catch (err) { SG.toast(err.message, 'error'); }
        return;
      }

      if (event.target.closest('[data-like]')) {
        if (!requireLogin()) return;
        const btn = card.querySelector('[data-like]');
        const countEl = btn.querySelector('[data-like-count]');
        const wasLiked = btn.getAttribute('aria-pressed') === 'true';
        /* تفاعل فوري قبل ما السيرفر يرد */
        btn.setAttribute('aria-pressed', String(!wasLiked));
        btn.classList.toggle('liked', !wasLiked);
        btn.querySelector('.heart').innerHTML = SG.icon(!wasLiked ? 'heart-fill' : 'heart');
        const guess = Math.max(0, (Number(countEl.textContent.replace(/\D/g, '')) || 0) + (wasLiked ? -1 : 1));
        countEl.textContent = guess ? SG.shortNumber(guess) : '';
        try {
          const data = await SG.api('/api/posts?action=like&postId=' + encodeURIComponent(postId), {
            method: 'POST', body: { currentUser: me() }
          });
          btn.classList.toggle('liked', data.isLiked);
          btn.setAttribute('aria-pressed', String(data.isLiked));
          btn.querySelector('.heart').innerHTML = SG.icon(data.isLiked ? 'heart-fill' : 'heart');
          countEl.textContent = data.likesCount ? SG.shortNumber(data.likesCount) : '';
          SG.say(data.isLiked ? 'تم الإعجاب' : 'تم إلغاء الإعجاب');
          if (data.isLiked) {
            SG.api('/api/social?action=notify', {
              method: 'POST',
              body: { current: me(), target: card.dataset.user, type: 'like', postId: postId }
            }).catch(() => {});
          }
        } catch (err) {
          btn.setAttribute('aria-pressed', String(wasLiked));
          btn.classList.toggle('liked', wasLiked);
          btn.querySelector('.heart').innerHTML = SG.icon(wasLiked ? 'heart-fill' : 'heart');
          SG.toast(err.message, 'error');
        }
        return;
      }

      if (event.target.closest('[data-focus-comment]')) {
        const input = card.querySelector('[data-comment-form] input');
        if (input) input.focus();
        return;
      }

      if (event.target.closest('[data-save]')) {
        if (!requireLogin()) return;
        const save = event.target.closest('[data-save]');
        try {
          const on = await saveSystem.toggleSave(postId);
          save.classList.toggle('saved', on);
          save.setAttribute('aria-pressed', String(on));
          save.innerHTML = SG.icon(on ? 'bookmark-fill' : 'bookmark');
          SG.toast(on ? 'اتحفظ في حسابك' : 'اتشال من المحفوظات');
        } catch (err) { SG.toast(err.message, 'error'); }
        return;
      }

      if (event.target.closest('[data-share]')) {
        const url = location.origin + '/post.html?id=' + encodeURIComponent(postId);
        try {
          if (navigator.share) await navigator.share({ title: 'SoftWeb', url: url });
          else { await navigator.clipboard.writeText(url); SG.toast('تم نسخ رابط المنشور'); }
          SG.api('/api/posts?action=share&postId=' + encodeURIComponent(postId), { method: 'POST' }).catch(() => {});
        } catch (err) { /* المستخدم قفل المشاركة */ }
      }
    });

    feed.addEventListener('submit', async (event) => {
      const form = event.target.closest('[data-comment-form]');
      if (!form) return;
      event.preventDefault();
      if (!requireLogin()) return;
      const card = form.closest('[data-post-id]');
      const input = form.querySelector('input');
      const text = input.value.trim();
      if (!text) return;
      const submit = form.querySelector('button');
      submit.disabled = true;
      try {
        const data = await SG.api('/api/posts?action=comment&postId=' + encodeURIComponent(card.dataset.postId), {
          method: 'POST', body: { currentUser: me(), text: text }
        });
        const post = { id: card.dataset.postId, comments: data.comments, commentCount: data.comments.length };
        card.querySelector('[data-comments]').innerHTML = commentsHtml(post, 3);
        const counter = card.querySelector('[data-focus-comment] .n');
        if (counter) counter.textContent = data.comments.length;
        input.value = '';
        SG.toast('تم إضافة الرد');
        SG.api('/api/social?action=notify', {
          method: 'POST',
          body: { current: me(), target: card.dataset.user, type: 'comment', postId: card.dataset.postId, preview: text }
        }).catch(() => {});
      } catch (err) { SG.toast(err.message, 'error'); }
      finally { submit.disabled = false; }
    });
  }

  function requireLogin() {
    if (me()) return true;
    SG.toast('سجّل دخولك الأول عشان تتفاعل', 'error');
    setTimeout(() => { location.href = 'login.html?next=index.html'; }, 800);
    return false;
  }

  /* ---------------- صندوق الكتابة ---------------- */
  function setPendingImage(dataUrl) {
    pendingImage = dataUrl;
    const preview = document.getElementById('composer-preview');
    const img = document.getElementById('preview-img');
    if (!preview || !img) return;
    if (dataUrl) { img.src = dataUrl; preview.classList.remove('hidden'); }
    else { img.removeAttribute('src'); preview.classList.add('hidden'); }
    updatePublishState();
  }

  function updatePublishState() {
    const caption = document.getElementById('post-caption');
    const btn = document.getElementById('publish-btn');
    const hint = document.getElementById('composer-hint');
    if (!btn || !caption) return;
    const len = caption.value.trim().length;
    btn.disabled = !(pendingImage || len);
    if (hint) hint.textContent = len ? len + ' / ٥٠٠' : '٥٠٠ حرف';
  }

  function bindComposer() {
    const fileInput = document.getElementById('image-file');
    const pickBtn = document.getElementById('pick-image');
    const caption = document.getElementById('post-caption');
    const publishBtn = document.getElementById('publish-btn');
    const cancelBtn = document.getElementById('cancel-preview');
    const cameraBtn = document.getElementById('open-camera');

    if (pickBtn && fileInput) pickBtn.addEventListener('click', () => fileInput.click());
    if (cameraBtn) cameraBtn.addEventListener('click', openCamera);

    if (fileInput) {
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        try {
          setPendingImage(await SG.compressImage(file, 1280, 0.82));
        } catch (err) { SG.toast(err.message, 'error'); }
        fileInput.value = '';
      });
    }

    if (caption) {
      caption.addEventListener('input', updatePublishState);
      caption.addEventListener('keydown', (event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault();
          if (publishBtn && !publishBtn.disabled) publishBtn.click();
        }
      });
    }
    if (cancelBtn) cancelBtn.addEventListener('click', () => setPendingImage(null));

    if (publishBtn) {
      publishBtn.addEventListener('click', async () => {
        if (!requireLogin()) return;
        const text = caption ? caption.value.trim() : '';
        if (!pendingImage && !text) return;
        publishBtn.disabled = true;
        publishBtn.textContent = 'بينشر…';
        const post = {
          id: 'post_' + Date.now(),
          user: me(),
          displayName: '',
          src: pendingImage || '',
          caption: text,
          likes: [],
          likesCount: 0,
          comments: [],
          commentCount: 0,
          sharesCount: 0,
          timestamp: SG.now()
        };
        try {
          await SG.api('/api/posts', { method: 'POST', body: post });
          const feed = document.getElementById('feed');
          if (feed) {
            const emptyCard = feed.querySelector('.empty');
            if (emptyCard) feed.innerHTML = '';
            feed.insertBefore(renderPost(post), feed.firstChild);
            SG.paintAvatars(feed);
          }
          if (caption) caption.value = '';
          setPendingImage(null);
          SG.toast('المنشور اتنشر');
        } catch (err) {
          SG.toast(err.message, 'error');
        } finally {
          publishBtn.textContent = 'انشر';
          updatePublishState();
        }
      });
    }
  }

  /* ---------------- الكاميرا ---------------- */
  async function openCamera() {
    if (!requireLogin()) return;
    const modal = document.getElementById('camera-modal');
    const video = document.getElementById('webcam');
    if (!modal || !video) return;
    SG.openModal(modal, document.getElementById('open-camera'));
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false
      });
      video.srcObject = cameraStream;
    } catch (err) {
      SG.toast('مش قادر أفتح الكاميرا. اسمح للمتصفح بالكاميرا.', 'error');
      closeCamera();
    }
  }

  function closeCamera() {
    SG.closeModal(document.getElementById('camera-modal'));
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }
  }

  function takeSnapshot() {
    const video = document.getElementById('webcam');
    const canvas = document.getElementById('capture-canvas');
    if (!video || !canvas || !video.videoWidth) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    setPendingImage(canvas.toDataURL('image/jpeg', 0.82));
    closeCamera();
    SG.toast('الصورة جاهزة، اكتب حاجة وانشر');
  }

  /* ---------------- اللقطات ---------------- */
  function renderStories() {
    const host = document.getElementById('active-stories');
    if (!host || typeof storiesSystem === 'undefined') return;
    const active = storiesSystem.getActiveStories();
    const users = Object.keys(active);
    if (!users.length) { host.innerHTML = ''; return; }
    host.innerHTML = users.map((user) => {
      const story = active[user][0];
      return '<button class="snap" data-story="' + SG.esc(story.src) + '" data-story-user="' + SG.esc(user) + '">' +
        '<span class="snap-frame"><img src="' + SG.esc(story.src) + '" alt="لقطة من ' + SG.esc(SG.name(user)) + '" loading="lazy"></span>' +
        '<span class="snap-name">' + SG.esc(SG.name(user)) + '</span></button>';
    }).join('');
  }

  function bindStories() {
    const fileInput = document.getElementById('story-upload');
    const addBtn = document.getElementById('add-story');
    if (addBtn && fileInput) addBtn.addEventListener('click', () => {
      if (!me()) { requireLogin(); return; }
      fileInput.click();
    });
    if (fileInput) {
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (!requireLogin()) return;
        try {
          const src = await SG.compressImage(file, 900, 0.78);
          await storiesSystem.addStory(src);
          renderStories();
          SG.toast('اللقطة اتضافت');
        } catch (err) { SG.toast(err.message, 'error'); }
        fileInput.value = '';
      });
    }

    document.body.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-story]');
      if (!btn) return;
      const viewer = document.getElementById('story-viewer');
      const img = document.getElementById('story-viewer-img');
      if (!viewer || !img) return;
      img.src = btn.dataset.story;
      img.alt = 'لقطة من ' + btn.dataset.storyUser;
      viewer.classList.add('open');
    });
    const viewer = document.getElementById('story-viewer');
    if (viewer) viewer.addEventListener('click', () => viewer.classList.remove('open'));
  }

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', async () => {
    SG.qsa('[data-me-avatar]').forEach((el) => { el.textContent = SG.initial(me() || '؟'); });
    const hint = document.getElementById('composer-guest');
    if (hint && !me()) hint.classList.remove('hidden');

    const tabCompose = document.getElementById('tab-compose');
    if (tabCompose) {
      tabCompose.addEventListener('click', (event) => {
        event.preventDefault();
        const caption = document.getElementById('post-caption');
        if (caption) {
          caption.focus();
          caption.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    }

    bindFeed();
    bindComposer();
    bindStories();
    updatePublishState();

    paintFromCache();
    loadPage(true);

    try {
      await SG.loadBadges();
      if (me()) await SG.social.refresh();
      else await SG.social.loadStories();
      SG.refreshBadges();
    } catch (err) { /* التطبيق يشتغل حتى لو السوشيال وقع */ }

    renderStories();

    const closeBtn = document.getElementById('close-camera');
    if (closeBtn) closeBtn.addEventListener('click', closeCamera);
    const shotBtn = document.getElementById('take-snapshot');
    if (shotBtn) shotBtn.addEventListener('click', takeSnapshot);

    /* تحميل تلقائي لما نقرب من آخر الخيط */
    const more = document.getElementById('feed-more');
    if (more && 'IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadPage(false);
      }, { rootMargin: '600px' }).observe(more);
    }
  });
})();
