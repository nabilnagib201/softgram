/* ============================================================
   SoftGram — منطق الصفحة الرئيسية (app.js)
   ============================================================ */
(function () {
  const SG = window.SG;
  const me = () => SG.user.get();
  let pendingImage = null;
  let cameraStream = null;

  /* ---------------- feed ---------------- */
  async function loadFeed() {
    const feed = document.getElementById('feed');
    if (!feed) return;
    feed.innerHTML = '<div class="skeleton skeleton-post"></div><div class="skeleton skeleton-post"></div>';
    try {
      const posts = await SG.api('/api/posts');
      feed.innerHTML = '';
      if (!posts.length) {
        feed.innerHTML = '<div class="empty"><span class="big">' + SG.icon('camera') + '</span><p>لسه مفيش منشورات. ابدأ أول منشور ليك.</p></div>';
        return;
      }
      posts.forEach((post) => feed.appendChild(renderPost(post)));
    } catch (err) {
      feed.innerHTML = '<div class="empty"><p>مش قادر أجيب المنشورات دلوقتي.</p><button class="btn btn-ghost btn-sm top-gap" data-retry>حاول تاني</button></div>';
      const retry = feed.querySelector('[data-retry]');
      if (retry) retry.addEventListener('click', loadFeed);
    }
  }

  function likesCount(post) {
    return Array.isArray(post.likes) ? post.likes.length : Number(post.likes) || 0;
  }

  function renderPost(post) {
    const current = me();
    const liked = Array.isArray(post.likes) && current ? post.likes.includes(current) : false;
    const badge = typeof verificationSystem !== 'undefined' ? verificationSystem.getBadgeHtml(post.user) : '';
    const mine = current && post.user === current;

    const article = document.createElement('article');
    article.className = 'post';
    article.id = 'post-' + post.id;
    article.dataset.postId = post.id;

    article.innerHTML = `
      <header class="post-head">
        <div class="avatar">${SG.esc(SG.initial(post.user))}</div>
        <div class="post-user grow">
          <strong class="truncate">${SG.esc(post.user || 'ضيف')} ${badge}</strong>
        </div>
        ${mine ? `<button class="icon-btn" data-delete title="حذف المنشور" aria-label="حذف المنشور">${SG.icon('more')}</button>` : ''}
      </header>
      ${post.src ? `<div class="post-media"><img src="${SG.esc(post.src)}" alt="منشور ${SG.esc(post.user || '')}" loading="lazy"></div>` : ''}
      <div class="post-actions">
        <button class="icon-btn" data-like aria-pressed="${liked}" aria-label="إعجاب">
          <span class="heart">${SG.icon(liked ? 'heart-fill' : 'heart')}</span>
        </button>
        <button class="icon-btn" data-focus-comment aria-label="تعليق">${SG.icon('comment')}</button>
        <button class="icon-btn" data-share aria-label="مشاركة">${SG.icon('share')}</button>
        <button class="icon-btn save-btn" data-save aria-label="حفظ المنشور">${SG.icon('bookmark')}</button>
      </div>
      <div class="post-likes">${SG.likesLabel(likesCount(post))}</div>
      ${post.caption ? `<p class="post-caption"><span class="who">${SG.esc(post.user || 'ضيف')}</span>${SG.esc(post.caption)}</p>` : ''}
      ${(post.comments || []).length ? `<button class="btn btn-link" style="padding:6px 14px 0;display:block" data-focus-comment>عرض كل التعليقات (<span data-comment-count>${post.comments.length}</span>)</button>` : ''}
      <div class="post-time">${SG.esc(SG.timeAgo(post.timestamp))}</div>
      <div class="comments" data-comments>${commentsHtml(post.comments)}</div>
      <form class="comment-form" data-comment-form>
        <input class="input" type="text" placeholder="أضف تعليقًا..." maxlength="300" autocomplete="off">
        <button class="btn btn-link" type="submit">نشر</button>
      </form>
    `;
    return article;
  }

  function commentsHtml(comments) {
    if (!comments || !comments.length) return '<span class="empty-comments">كن أول واحد يعلّق.</span>';
    return comments.map((c) => `
      <div class="comment">
        <div class="avatar avatar-sm">${SG.esc(SG.initial(c.user))}</div>
        <div class="txt"><strong>${SG.esc(c.user)}</strong> ${SG.esc(c.text)}</div>
      </div>
    `).join('');
  }

  /* ---------------- actions (delegated) ---------------- */
  function bindFeed() {
    const feed = document.getElementById('feed');
    if (!feed) return;

    feed.addEventListener('click', async (event) => {
      const card = event.target.closest('[data-post-id]');
      if (!card) return;
      const postId = card.dataset.postId;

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
        try {
          const data = await SG.api('/api/posts?action=like&postId=' + encodeURIComponent(postId), {
            method: 'POST', body: { currentUser: me() }
          });
          btn.classList.toggle('liked', data.isLiked);
          btn.setAttribute('aria-pressed', String(data.isLiked));
          btn.querySelector('.heart').innerHTML = SG.icon(data.isLiked ? 'heart-fill' : 'heart');
          const likesEl = card.querySelector('.post-likes');
          if (likesEl) likesEl.textContent = SG.likesLabel(data.likesCount);
        } catch (err) { SG.toast(err.message, 'error'); }
        return;
      }

      if (event.target.closest('[data-focus-comment]')) {
        const input = card.querySelector('[data-comment-form] input');
        if (input) input.focus();
        return;
      }

      if (event.target.closest('[data-save]')) {
        const save = event.target.closest('[data-save]');
        const on = !save.classList.contains('saved');
        save.classList.toggle('saved', on);
        save.innerHTML = SG.icon(on ? 'bookmark-fill' : 'bookmark');
        SG.toast(on ? 'تم حفظ المنشور' : 'تم إلغاء الحفظ');
        return;
      }

      if (event.target.closest('[data-share]')) {
        const url = location.origin + location.pathname + '#post-' + postId;
        try {
          if (navigator.share) await navigator.share({ title: 'SoftGram', url: url });
          else { await navigator.clipboard.writeText(url); SG.toast('تم نسخ رابط المنشور 🔗'); }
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
      try {
        const data = await SG.api('/api/posts?action=comment&postId=' + encodeURIComponent(card.dataset.postId), {
          method: 'POST', body: { currentUser: me(), text: text }
        });
        card.querySelector('[data-comments]').innerHTML = commentsHtml(data.comments);
        const cc = card.querySelector('[data-comment-count]');
        if (cc) cc.textContent = data.comments.length;
        input.value = '';
      } catch (err) { SG.toast(err.message, 'error'); }
    });
  }

  function requireLogin() {
    if (me()) return true;
    SG.toast('سجل دخولك الأول عشان تتفاعل', 'error');
    setTimeout(() => { location.href = 'login.html?next=index.html'; }, 700);
    return false;
  }

  /* ---------------- composer ---------------- */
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
    if (!btn || !caption) return;
    btn.disabled = !(pendingImage || caption.value.trim());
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

    if (caption) caption.addEventListener('input', updatePublishState);
    if (cancelBtn) cancelBtn.addEventListener('click', () => setPendingImage(null));

    if (publishBtn) {
      publishBtn.addEventListener('click', async () => {
        if (!requireLogin()) return;
        const text = caption ? caption.value.trim() : '';
        if (!pendingImage && !text) return;
        publishBtn.disabled = true;
        publishBtn.textContent = 'بينشر...';
        try {
          const post = {
            id: 'post_' + Date.now(),
            user: me(),
            src: pendingImage || '',
            caption: text,
            likes: [],
            comments: [],
            sharesCount: 0,
            timestamp: SG.now()
          };
          await SG.api('/api/posts', { method: 'POST', body: post });
          const feed = document.getElementById('feed');
          if (feed) {
            const emptyCard = feed.querySelector('.empty');
            if (emptyCard) feed.innerHTML = '';
            feed.insertBefore(renderPost(post), feed.firstChild);
          }
          if (caption) caption.value = '';
          setPendingImage(null);
          SG.toast('تم نشر المنشور ✨');
        } catch (err) {
          SG.toast(err.message, 'error');
        } finally {
          publishBtn.textContent = 'نشر';
          updatePublishState();
        }
      });
    }
  }

  /* ---------------- camera ---------------- */
  async function openCamera() {
    if (!requireLogin()) return;
    const modal = document.getElementById('camera-modal');
    const video = document.getElementById('webcam');
    if (!modal || !video) return;
    modal.classList.add('open');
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
    const modal = document.getElementById('camera-modal');
    if (modal) modal.classList.remove('open');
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
    SG.toast('الصورة جاهزة، اكتب تعليق واضغط نشر');
  }

  /* ---------------- stories ---------------- */
  function renderStories() {
    const host = document.getElementById('active-stories');
    if (!host || typeof storiesSystem === 'undefined') return;
    const active = storiesSystem.getActiveStories();
    host.innerHTML = Object.keys(active).map((user) => {
      const story = active[user][0];
      return `
        <button class="story" data-story="${SG.esc(story.src)}" data-story-user="${SG.esc(user)}">
          <span class="story-ring"><img src="${SG.esc(story.src)}" alt="قصة ${SG.esc(user)}"></span>
          <small>${SG.esc(user)}</small>
        </button>`;
    }).join('');
  }

  function bindStories() {
    const fileInput = document.getElementById('story-upload');
    const addBtn = document.getElementById('add-story');
    if (addBtn && fileInput) addBtn.addEventListener('click', () => fileInput.click());
    if (fileInput) {
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (!requireLogin()) return;
        try {
          storiesSystem.addStory(await SG.compressImage(file, 900, 0.8));
          renderStories();
          SG.toast('تمت إضافة القصة');
        } catch (err) { SG.toast(err.message, 'error'); }
        fileInput.value = '';
      });
    }

    const host = document.getElementById('active-stories');
    if (host) {
      host.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-story]');
        if (!btn) return;
        const viewer = document.getElementById('story-viewer');
        const img = document.getElementById('story-viewer-img');
        if (!viewer || !img) return;
        img.src = btn.dataset.story;
        viewer.classList.add('open');
      });
    }
    const viewer = document.getElementById('story-viewer');
    if (viewer) viewer.addEventListener('click', () => viewer.classList.remove('open'));
  }

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', () => {
    SG.qsa('[data-me-avatar]').forEach((el) => { el.textContent = SG.initial(me() || '؟'); });
    const hint = document.getElementById('composer-guest');
    if (hint && !me()) hint.classList.remove('hidden');

    const tabCompose = document.getElementById('tab-compose');
    if (tabCompose) {
      tabCompose.addEventListener('click', (event) => {
        event.preventDefault();
        const caption = document.getElementById('post-caption');
        if (caption) { caption.focus(); caption.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      });
    }

    bindFeed();
    bindComposer();
    bindStories();
    renderStories();
    updatePublishState();
    loadFeed();

    const closeBtn = document.getElementById('close-camera');
    if (closeBtn) closeBtn.addEventListener('click', closeCamera);
    const shotBtn = document.getElementById('take-snapshot');
    if (shotBtn) shotBtn.addEventListener('click', takeSnapshot);
  });
})();
