// ============================================================
// SoftWeb — المصادقة (api/auth.js)
// الحسابات محفوظة في قاعدة بيانات Postgres (Neon) فبتفضل موجودة
// بعد أي إعادة تشغيل.
// ============================================================

const { query, readyDb, hashPassword, body } = require('./_db');
const { createToken, bearer, readToken } = require('./_auth');

function cleanUsername(value) {
  return String(value || '').trim().toLowerCase().slice(0, 24);
}

function validUsername(username) {
  return /^[a-z0-9_\u0621-\u064A\u0660-\u0669.]{2,24}$/.test(username);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();

  await readyDb();

  const action = (req.query && req.query.action) || '';

  if (req.method === 'POST' && action === 'login') {
    const data = body(req);
    const username = cleanUsername(data.username);
    const password = String(data.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'الرجاء إدخال اسم المستخدم وكلمة المرور' });
    }

    const found = await query('SELECT username, pass_hash FROM users WHERE username = $1', [username]);
    const user = found.rows[0];
    if (!user || user.pass_hash !== hashPassword(password)) {
      return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
    }
    let token;
    try {
      token = createToken(user.username);
    } catch (err) {
      return res.status(500).json({ error: 'إعدادات السيرفر ناقصة، جرّب تاني بعد شوية' });
    }
    return res.status(200).json({ success: true, token: token, username: user.username });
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

    const created = await query(
      'INSERT INTO users (username, pass_hash) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING RETURNING username',
      [username, hashPassword(password)]
    );
    if (created.rowCount === 0) {
      return res.status(409).json({ error: 'اسم المستخدم مسجل مسبقًا، اختر اسمًا آخر' });
    }
    return res.status(200).json({ success: true, message: 'تم إنشاء الحساب بنجاح' });
  }

  if (action === 'verify') {
    const session = readToken(bearer(req));
    if (session) return res.status(200).json({ valid: true, username: session.username });
    return res.status(401).json({ valid: false });
  }

  if (req.method === 'GET' && action === 'users') {
    const rows = await query('SELECT username, joined FROM users ORDER BY joined ASC');
    return res.status(200).json(rows.rows.map((user) => ({ username: user.username, joined: user.joined })));
  }

  return res.status(404).json({ error: 'المسار غير موجود' });
};
