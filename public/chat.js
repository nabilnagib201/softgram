/* ============================================================
   SoftWeb — الشات العام (chat.js)
   ============================================================ */
(function () {
  const SG = window.SG;
  const ROOM = 'عام';
  const me = () => SG.user.get() || 'ضيف';
  const seen = new Set();
  let timer = null;

  const box = () => document.getElementById('chat-box');

  function appendMessage(msg) {
    if (!msg || seen.has(String(msg.id))) return;
    seen.add(String(msg.id));
    const host = box();
    const mine = msg.from === me();
    const bubble = document.createElement('div');
    bubble.className = 'bubble ' + (mine ? 'me' : 'other');
    bubble.innerHTML = (mine ? '' : `<span class="who">${SG.esc(SG.name ? SG.name(msg.from) : msg.from)}</span>`) + SG.esc(msg.text);
    host.appendChild(bubble);
  }

  function renderAll(rows) {
    const host = box();
    host.innerHTML = '';
    seen.clear();
    if (!rows.length) {
      host.innerHTML = '<div class="empty"><p>الغرفة فاضية... ابدأ الكلام</p></div>';
      return;
    }
    rows.forEach(appendMessage);
    host.scrollTop = host.scrollHeight;
  }

  async function load(first) {
    try {
      const all = await SG.api('/api/messages?room=' + encodeURIComponent(ROOM));
      const rows = (Array.isArray(all) ? all : []).filter((msg) => msg.to === ROOM);
      if (first) {
        renderAll(rows);
        return;
      }
      if (!rows.length) return;
      const placeholder = box().querySelector('.empty');
      if (placeholder) box().innerHTML = '';
      const atBottom = box().scrollHeight - box().scrollTop - box().clientHeight < 60;
      rows.forEach(appendMessage);
      if (atBottom) box().scrollTop = box().scrollHeight;
    } catch (err) {
      if (first) box().innerHTML = '<div class="empty"><p>مش قادر أجيب الرسائل دلوقتي</p></div>';
    }
  }

  async function send(event) {
    event.preventDefault();
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    try {
      const data = await SG.api('/api/messages', { method: 'POST', body: { from: me(), to: ROOM, text: text } });
      appendMessage(data.message);
      box().scrollTop = box().scrollHeight;
    } catch (err) {
      SG.toast(err.message, 'error');
      input.value = text;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('chat-form').addEventListener('submit', send);
    load(true);
    timer = setInterval(() => { if (!document.hidden) load(false); }, 8000);
    window.addEventListener('pagehide', () => clearInterval(timer));

    const input = document.getElementById('chat-input');
    input.addEventListener('input', () => {
      typingIndicator.setUserTyping(me(), !!input.value.trim());
    });
  });
})();
