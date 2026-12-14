// ============================================================
// SoftWeb — المصادقة (api/auth.js)
// الحسابات محفوظة في قاعدة بيانات Postgres (Neon) فبتفضل موجودة
// بعد أي إعادة تشغيل.
// ============================================================

const crypto = require('crypto');
const { query, readyDb, hashPassword, body } = require('./_db');
const { createToken, bearer, readToken, requireUser } = require('./_auth');
const { bucketsForLogin, bucketsForSignup, blocked, hit, reset } = require('./_ratelimit');

/* مقارنة الهاش من غير ما نسرّب وقت */
function sameHash(left, right) {
  const a = Buffer.from(String(left || ''), 'utf8');
  const b = Buffer.from(String(right || ''), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

/* رد موحد لما العدد يعدّي الحد */
function tooMany(res, retryAfter) {
  const seconds = Math.max(1, Number(retryAfter) || 60);
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  res.setHeader('Retry-After', String(seconds));
  return res.status(429).json({
    error: 'محاولات كتير على نفس الحساب. استنى ' + minutes + ' دقيقة وجرّب تاني',
    retryAfter: seconds
  });
}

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

    /* الحد قبل أي محاولة تخمين */
    const buckets = bucketsForLogin(req, username);
    const limit = await blocked(buckets);
    if (limit.blocked) return tooMany(res, limit.retryAfter);

    const found = await query('SELECT username, pass_hash FROM users WHERE username = $1', [username]);
    const user = found.rows[0];
    if (!user || !sameHash(user.pass_hash, hashPassword(password))) {
      await hit(buckets);
      return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
    }

    await reset([buckets[0].key]);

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

    /* حد لإنشاء الحسابات من نفس الجهاز */
    const buckets = bucketsForSignup(req);
    const limit = await blocked(buckets);
    if (limit.blocked) return tooMany(res, limit.retryAfter);
    await hit(buckets);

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

  /* قايمة الأسماء كلها مش للعامة: محتاجة جلسة سليمة */
  if (req.method === 'GET' && action === 'users') {
    const who = requireUser(req, res);
    if (!who) return;
    const rows = await query('SELECT username, joined FROM users ORDER BY joined ASC');
    return res.status(200).json(rows.rows.map((user) => ({ username: user.username, joined: user.joined })));
  }

  return res.status(404).json({ error: 'المسار غير موجود' });
};
