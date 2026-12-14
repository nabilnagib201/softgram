// ============================================================
// SoftWeb — صورة البروفايل (api/avatar.js)
// بيرجّع صورة الحساب كملف صورة حقيقي: /api/avatar?u=username&v=نسخة
// الصورة نفسها محفوظة في Postgres كـ data URL صغير (المتصفح بيصغّرها
// قبل الرفع)، والنسخة v بتخلي المتصفح يعمل كاش من غير ما يشوف نسخة قديمة.
// ============================================================

const { query, readyDb, norm } = require('./_db');

const TYPES = { 'image/jpeg': 'image/jpeg', 'image/png': 'image/png', 'image/webp': 'image/webp' };

function decode(value) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(String(value || '').trim());
  if (!match) return null;
  const type = TYPES[match[1].toLowerCase()];
  if (!type) return null;
  return { type: type, bytes: Buffer.from(match[2], 'base64') };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).json({ error: 'أمر غير صالح' });
  }

  const q = req.query || {};
  const user = norm(q.u);
  if (!user) return res.status(400).json({ error: 'محتاج اسم المستخدم' });

  try {
    await readyDb();
    const found = await query('SELECT avatar, avatar_v FROM profiles WHERE username = $1', [user]);
    const row = found.rows[0];
    const image = decode(row && row.avatar);
    if (!image) {
      /* مفيش صورة مرفوعة: الحساب بيستخدم اللون المحسوب من اسمه */
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.status(404).json({ error: 'مفيش صورة' });
    }

    res.setHeader('Content-Type', image.type);
    res.setHeader('Content-Length', String(image.bytes.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', '"' + String((row && row.avatar_v) || '0') + '"');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.statusCode = 200;
    if (req.method === 'HEAD') return res.end();
    return res.end(image.bytes);
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ error: 'مش قادر أجيب الصورة دلوقتي' });
  }
};
