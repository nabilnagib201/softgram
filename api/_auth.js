// ============================================================
// SoftWeb — التحقق من الجلسة (api/_auth.js)
// الملف ده مش مسار لوحده، بيستورده api/auth.js و api/posts.js
// و api/social.js و api/messages.js.
//
// السر بييجي من متغير بيئة واحد بس: AUTH_SECRET.
// مفيش أي قيمة احتياطية في الكود — لو المتغير مش موجود،
// مفيش توكن بيتصنع ومفيش توكن بيتقبل.
// ============================================================

const crypto = require('crypto');

const TOKEN_PREFIX = 'sg1';
const TOKEN_DAYS = 30;
const MIN_SECRET_LENGTH = 16;

/* السر من البيئة بس */
function secret() {
  const value = String(process.env.AUTH_SECRET || '').trim();
  return value.length >= MIN_SECRET_LENGTH ? value : '';
}

function hasSecret() {
  return Boolean(secret());
}

function b64url(value) {
  return Buffer.from(value, 'utf8').toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function sign(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function sameSignature(left, right) {
  const a = Buffer.from(String(left || ''), 'utf8');
  const b = Buffer.from(String(right || ''), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

function cleanName(value) {
  return String(value == null ? '' : value).trim().toLowerCase().slice(0, 24);
}

function createToken(username) {
  if (!hasSecret()) {
    const err = new Error('AUTH_SECRET مش متظبط على السيرفر');
    err.code = 'NO_SECRET';
    throw err;
  }
  const name = cleanName(username);
  if (!name) throw new Error('محتاج اسم المستخدم');
  const payload = b64url(name + '|' + (Date.now() + TOKEN_DAYS * 86400000));
  return TOKEN_PREFIX + '.' + payload + '.' + sign(payload);
}

/* بيرجع { username } أو null لو التوكن مش سليم أو منتهي */
function readToken(token) {
  if (!hasSecret()) return null;
  if (!token || typeof token !== 'string') return null;
  const value = token.trim();
  if (value.length < 8 || value.length > 400) return null;

  const parts = value.split('.');
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) return null;
  if (!sameSignature(sign(parts[1]), parts[2])) return null;

  let decoded;
  try {
    decoded = Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  } catch (err) {
    return null;
  }
  const split = decoded.lastIndexOf('|');
  if (split <= 0) return null;
  const username = cleanName(decoded.slice(0, split));
  const expiry = Number(decoded.slice(split + 1));
  if (!username || !expiry || !isFinite(expiry) || expiry < Date.now()) return null;
  return { username: username };
}

/* التوكن ممكن ييجي كـ "Bearer xxx" أو خام */
function bearer(req) {
  const headers = (req && req.headers) || {};
  const raw = headers.authorization || headers.Authorization || '';
  const value = String(raw).trim();
  if (!value) return '';
  return /^bearer\s+/i.test(value) ? value.replace(/^bearer\s+/i, '').trim() : value;
}

/* بيتحقق من الطلب: بيرجع اسم المستخدم أو بيبعت 401 ويرجع null */
function requireUser(req, res) {
  if (!hasSecret()) {
    res.status(500).json({ error: 'إعدادات السيرفر ناقصة، جرّب تاني بعد شوية' });
    return null;
  }
  const session = readToken(bearer(req));
  if (!session) {
    res.status(401).json({ error: 'سجل دخولك الأول عشان تكمل' });
    return null;
  }
  return session.username;
}

/* لو الطلب بعت اسم مستخدم، لازم يكون هو نفسه صاحب التوكن */
function ensureSame(username, provided, res) {
  const given = cleanName(provided);
  if (given && given !== username) {
    res.status(403).json({ error: 'مش مسموح تعمل العملية دي بحساب تاني' });
    return null;
  }
  return username;
}

module.exports = {
  TOKEN_DAYS,
  hasSecret,
  createToken,
  readToken,
  bearer,
  requireUser,
  ensureSame,
  cleanName
};
