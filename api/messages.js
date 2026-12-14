// ============================================================
// SoftGram — الرسائل (api/messages.js)
// الرسائل محفوظة في ذاكرة السيرفر (مؤقتة) — محتاجة قاعدة بيانات
// عشان تفضل محفوظة بعد إعادة التشغيل.
// ============================================================

const ROOM = 'عام';
const MAX_MESSAGES = 500;
const MAX_TEXT = 500;

function store() {
  if (!Array.isArray(global.messagesDatabase)) global.messagesDatabase = [];
  return global.messagesDatabase;
}

function body(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (err) { return {}; }
  }
  return req.body;
}

function clean(value, max) {
  return String(value == null ? '' : value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const messages = store();

  if (req.method === 'GET') {
    const query = req.query || {};
    const user1 = clean(query.user1, 24).toLowerCase();
    const user2 = clean(query.user2, 24).toLowerCase();
    const room = clean(query.room, 24);

    if (room) return res.status(200).json(messages.filter((msg) => msg.to === room));

    if (user1 && user2) {
      const thread = messages.filter((msg) =>
        (msg.from === user1 && msg.to === user2) || (msg.from === user2 && msg.to === user1)
      );
      return res.status(200).json(thread);
    }
    return res.status(200).json(messages);
  }

  if (req.method === 'POST') {
    const data = body(req);
    const from = clean(data.from, 24).toLowerCase();
    const to = data.to === ROOM ? ROOM : clean(data.to, 24).toLowerCase();
    const text = clean(data.text, MAX_TEXT);

    if (!from || !to) return res.status(400).json({ error: 'بيانات ناقصة' });
    if (!text) return res.status(400).json({ error: 'اكتب نص الرسالة الأول' });

    const message = {
      id: 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      from: from,
      to: to,
      text: text,
      timestamp: new Date().toISOString()
    };
    messages.push(message);
    if (messages.length > MAX_MESSAGES) messages.splice(0, messages.length - MAX_MESSAGES);
    return res.status(201).json({ success: true, message: message });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
