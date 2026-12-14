// ============================================================
// SoftWeb — حد المحاولات (api/_ratelimit.js)
// بيمنع تخمين كلمة المرور: المحاولات الفاشلة بتتحسب في الداتابيز
// (مش في ذاكرة الدالة) عشان كل نسخة من السيرفر ليها ذاكرة لوحدها
// والنسخة بتقف وتقوم لوحدها.
//
// الحدّين اللي بنحسبهم على الدخول:
//   ١) نفس الجهاز + نفس اسم المستخدم: ٥ محاولات فاشلة في ربع ساعة
//   ٢) نفس الجهاز على أي اسم: ٢٠ محاولة فاشلة في ربع ساعة
// وبعد ما يوصل الحد بنقفل المحاولة ربع ساعة.
//
// الرد الناجح بيمسح عدّاد (الجهاز + الاسم) بس. عدّاد الجهاز بيفضل
// زي ما هو، عشان محدش يفضل يجرّب أسماء كتير ويصفّر عدّاده بمحاولة
// ناجحة على حسابه.
// ============================================================

const { query } = require('./_db');

const memory = new Map();

function clientIp(req) {
  const headers = (req && req.headers) || {};
  const raw = headers['x-forwarded-for'] || headers['x-real-ip'] || headers['cf-connecting-ip'] || '';
  const first = String(raw).split(',')[0].trim().toLowerCase();
  return (first || 'unknown').slice(0, 60);
}

function bucketsForLogin(req, username) {
  const ip = clientIp(req);
  const name = String(username || '').trim().toLowerCase().slice(0, 24);
  return [
    { key: 'login:' + ip + '|' + name, max: 5, windowMin: 15, blockMin: 15 },
    { key: 'login-ip:' + ip, max: 20, windowMin: 15, blockMin: 15 }
  ];
}

function bucketsForSignup(req) {
  return [
    { key: 'signup:' + clientIp(req), max: 8, windowMin: 60, blockMin: 60 }
  ];
}

/* ---------------- لو الداتابيز وقعت: حساب في الذاكرة ---------------- */

function memoryEntry(key, windowMin) {
  const now = Date.now();
  const found = memory.get(key);
  if (!found) return null;
  if (found.until && found.until > now) return found;
  if (now - found.first > windowMin * 60000) {
    memory.delete(key);
    return null;
  }
  return found;
}

function memoryBlocked(buckets) {
  const now = Date.now();
  let wait = 0;
  buckets.forEach((bucket) => {
    const found = memoryEntry(bucket.key, bucket.windowMin);
    if (found && found.until && found.until > now) {
      wait = Math.max(wait, Math.ceil((found.until - now) / 1000));
    }
  });
  return { blocked: wait > 0, retryAfter: wait };
}

function memoryHit(bucket) {
  const now = Date.now();
  const found = memoryEntry(bucket.key, bucket.windowMin) || { fails: 0, first: now, until: 0 };
  found.fails += 1;
  if (found.fails >= bucket.max) found.until = now + bucket.blockMin * 60000;
  memory.set(bucket.key, found);
}

/* ---------------- الحالة ---------------- */

/* بيرجع { blocked, retryAfter } — retryAfter بالثواني */
async function blocked(buckets) {
  const keys = buckets.map((bucket) => bucket.key);
  try {
    const found = await query(
      `SELECT GREATEST(CEIL(EXTRACT(EPOCH FROM (blocked_until - now())))::int, 1) AS wait
       FROM login_attempts
       WHERE key = ANY($1::text[]) AND blocked_until IS NOT NULL AND blocked_until > now()`,
      [keys]
    );
    if (!found.rows.length) return { blocked: false, retryAfter: 0 };
    const wait = Math.max.apply(null, found.rows.map((row) => Number(row.wait) || 0));
    return { blocked: true, retryAfter: wait || 60 };
  } catch (err) {
    return memoryBlocked(buckets);
  }
}

/* بتسجل محاولة (فاشلة أو محاولة إنشاء حساب) وبتقفل لو وصلت الحد */
async function hit(buckets) {
  for (const bucket of buckets) {
    try {
      const counted = await query(
        `INSERT INTO login_attempts (key, fails, first_at) VALUES ($1, 1, now())
         ON CONFLICT (key) DO UPDATE SET
           fails = CASE WHEN login_attempts.first_at < now() - ($2::int * interval '1 minute')
                        THEN 1 ELSE login_attempts.fails + 1 END,
           first_at = CASE WHEN login_attempts.first_at < now() - ($2::int * interval '1 minute')
                        THEN now() ELSE login_attempts.first_at END
         RETURNING fails`,
        [bucket.key, bucket.windowMin]
      );
      const fails = Number(counted.rows[0] && counted.rows[0].fails) || 0;
      if (fails >= bucket.max) {
        await query(
          `UPDATE login_attempts SET blocked_until = now() + ($2::int * interval '1 minute') WHERE key = $1`,
          [bucket.key, bucket.blockMin]
        );
        /* تنضيف قديم — بيحصل نادرًا (وقت القفل بس) */
        await query(`DELETE FROM login_attempts WHERE first_at < now() - interval '1 day'`);
      }
    } catch (err) {
      memoryHit(bucket);
    }
  }
}

/* بعد دخول ناجح: بنمسح عدّاد الجهاز + الاسم */
async function reset(keys) {
  const list = (keys || []).filter(Boolean);
  if (!list.length) return;
  list.forEach((key) => memory.delete(key));
  try {
    await query('DELETE FROM login_attempts WHERE key = ANY($1::text[])', [list]);
  } catch (err) {
    /* مش مشكلة: العدّاد هيتمسح لوحده بعد الربع ساعة */
  }
}

module.exports = {
  clientIp,
  bucketsForLogin,
  bucketsForSignup,
  blocked,
  hit,
  reset
};
