// ============================================================
// SoftGram — المصادقة (api/auth.js)
// تنبيه: الحسابات محفوظة في ذاكرة السيرفر، فبتترجع للحسابات
// الافتراضية لما السيرفر يعيد التشغيل (محتاج قاعدة بيانات).
// ============================================================

const crypto = require('crypto');

const SECRET = process.env.SOFTGRAM_SECRET || 'softgram-demo-secret-2026';
const TOKEN_DAYS = 30;

function hashPassword(password) {
  return crypto.createHash('sha256').update('softgram::' + String(password)).digest('hex');
}

function users() {
  if (!global.usersDatabase) {
    global.usersDatabase = [
      { username: 'admin', passHash: hashPassword('123'), joined: '2026-07-04T18:30:00.000Z' },
      { username: 'nabil', passHash: hashPassword('123'), joined: '2026-07-04T18:31:00.000Z' }
    ];
  }
  return global.usersDatabase;
}

function b64url(value) {
  return Buffer.from(value, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function sign(payload) {
  return crypto.createHmac('sha256', SECRET).update(payload).digest('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function createToken(username) {
  const payload = b64url(username + '|' + (Date.now() + TOKEN_DAYS * 86400000));
  return 'sg1.' + payload + '.' + sign(payload);
}

function readToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'sg1') return null;
  if (sign(parts[1]) !== parts[2]) return null;
  let decoded;
  try {
    decoded = Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  } catch (err) {
    return null;
  }
  const [username, expiry] = decoded.split('|');
  if (!username || !expiry || Number(expiry) < Date.now()) return null;
  return { username: username };
}

function cleanUsername(value) {
  return String(value || '').trim().toLowerCase().slice(0, 24);
}

function validUsername(username) {
  return /^[a-z0-9_\u0621-\u064A\u0660-\u0669.]{2,24}$/.test(username);
}

function body(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (err) { return {}; }
  }
  return req.body;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const action = (req.query && req.query.action) || '';

  if (req.method === 'POST' && action === 'login') {
    const data = body(req);
    const username = cleanUsername(data.username);
    const password = String(data.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'الرجاء إدخال اسم المستخدم وكلمة المرور' });
    }

    const user = users().find((item) => item.username === username && item.passHash === hashPassword(password));
    if (!user) {
      return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
    }
    return res.status(200).json({ success: true, token: createToken(user.username), username: user.username });
  }

  if (req.method === 'POST' && action === 'signup') {
    const data = body(req);
    const username = cleanUsername(data.username);
    const password = String(data.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'البيانات غير مكتملة' });
    }
    if (!validUsername(username)) {
      return res.status(400).json({ error: 'اسم المستخدم لازم يكون 2-24 حرف (حروف أو أرقام أو _)' });
    }
    if (password.length < 3) {
      return res.status(400).json({ error: 'كلمة المرور قصيرة جدًا' });
    }
    if (users().some((item) => item.username === username)) {
      return res.status(409).json({ error: 'اسم المستخدم مسجل مسبقًا، اختر اسمًا آخر' });
    }

    users().push({ username: username, passHash: hashPassword(password), joined: new Date().toISOString() });
    return res.status(200).json({ success: true, message: 'تم إنشاء الحساب بنجاح' });
  }

  if (action === 'verify') {
    const session = readToken(req.headers.authorization || req.headers.Authorization);
    if (session) return res.status(200).json({ valid: true, username: session.username });
    return res.status(401).json({ valid: false });
  }

  if (req.method === 'GET' && action === 'users') {
    return res.status(200).json(users().map((user) => ({ username: user.username, joined: user.joined })));
  }

  return res.status(404).json({ error: 'المسار غير موجود' });
};
