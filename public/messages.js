/* ============================================================
   SoftWeb — صفحة الرسائل المباشرة (messages.js)
   ============================================================ */
(function () {
  const SG = window.SG;
  const me = () => SG.user.get();
  let openWith = null;
  let pollTimer = null;

  const box = () => document.getElementById('dm');

  function renderConversations() {
    const host = document.getElementById('conversations');
    const rows = directMessages.conversations();
    document.getElementById('dm-count').textContent = rows.length + ' محادثة';

    if (!rows.length) {
      host.innerHTML = `
        <div class="empty">
          <p>مفيش محادثات لسه</p>
          <div class="chips center top-gap" style="justify-content:center" id="dm-suggestions"></div>
        </div>`;
      suggestPeople();
      return;
    }

    host.innerHTML = rows.map((row) => `
      <button class="dm-item ${openWith === row.user ? 'active' : ''}" data-open="${SG.esc(row.user)}">
        <div class="avatar" data-avatar="${SG.esc(row.user)}">${SG.esc(SG.initial(SG.name(row.user)))}</div>
        <div class="grow" style="min-width:0;text-align:start">
          <strong class="truncate" style="display:block">${SG.esc(SG.name(row.user))}</strong>
          <span class="preview truncate" style="display:block">${SG.esc(row.last || '')}</span>
        </div>
      </button>`).join('');
  }

  async function suggestPeople() {
    const host = document.getElementById('dm-suggestions');
    if (!host) return;
    try {
      const data = await SG.api('/api/social?action=users&current=' + encodeURIComponent(me()));
      const people = (data.users || []).slice(0, 6);
      host.innerHTML = people.map((p) =>
        `<button class="chip" data-start="${SG.esc(p.user)}">${SG.esc(p.displayName || p.user)}</button>`).join('');
    } catch (err) {
      host.innerHTML = '';
    }
  }

  function renderThread(rows) {
    const host = document.getElementById('thread-messages');
    if (!rows.length) {
      host.innerHTML = `<div class="empty"><p>ابدأ المحادثة بأول رسالة</p></div>`;
      return;
    }
    host.innerHTML = rows.map((msg) => {
      const mine = msg.from === me();
      return `<div class="bubble ${mine ? 'me' : 'other'}">${mine ? '' : `<span class="who">${SG.esc(SG.name(msg.from))}</span>`}${SG.esc(msg.text)}</div>`;
    }).join('');
    host.scrollTop = host.scrollHeight;
  }

  async function open(other) {
    openWith = other;
    const thread = box();
    thread.classList.add('thread-open');
    document.getElementById('thread-title').textContent = SG.name(other);
    const threadAvatar = document.getElementById('thread-avatar');
    threadAvatar.dataset.avatar = other;
    threadAvatar.textContent = SG.initial(other);
    SG.paintAvatars(threadAvatar);
    renderConversations();
    renderThread(directMessages.getConversation(other));

    try {
      renderThread(await directMessages.refresh(other));
    } catch (err) {
      SG.toast(err.message, 'error');
    }

    clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      if (!openWith || document.hidden) return;
      try {
        renderThread(await directMessages.refresh(openWith));
      } catch (err) { /* نحاول تاني في الدورة الجاية */ }
    }, 6000);
  }

  async function send(event) {
    event.preventDefault();
    const input = document.getElementById('dm-input');
    const text = input.value.trim();
    if (!text) return;
    if (!openWith) { SG.toast('اختار محادثة الأول', 'error'); return; }

    input.value = '';
    try {
      await directMessages.send(openWith, text);
      renderThread(directMessages.getConversation(openWith));
      renderConversations();
    } catch (err) {
      SG.toast(err.message, 'error');
      input.value = text;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!SG.requireAuth()) return;

    renderConversations();

    document.getElementById('conversations').addEventListener('click', (event) => {
      const openBtn = event.target.closest('[data-open]');
      if (openBtn) { open(openBtn.dataset.open); return; }
      const startBtn = event.target.closest('[data-start]');
      if (startBtn) { open(startBtn.dataset.start); }
    });

    document.getElementById('new-chat-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const input = document.getElementById('new-recipient');
      const name = input.value.trim().replace(/^@/, '');
      if (!name) return;
      if (name === me()) { SG.toast('مش ممكن تكلم نفسك', 'error'); return; }
      input.value = '';
      open(name);
    });

    document.getElementById('dm-form').addEventListener('submit', send);

    document.getElementById('dm-back').addEventListener('click', () => {
      box().classList.remove('thread-open');
      openWith = null;
      clearInterval(pollTimer);
      renderConversations();
    });

    const params = new URLSearchParams(location.search);
    const to = params.get('to');
    if (to) open(to.replace(/^@/, ''));
  });
})();
