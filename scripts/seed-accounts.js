// ============================================================
// SoftWeb — تهيئة الحسابات التجريبية (scripts/seed-accounts.js)
// بيقرا DATABASE_URL ويضيف حسابات لحد العدد المطلوب، وبيدّي كل
// حساب طبع ثابت، وبيبني شبكة متابعة واقعية.
//
// التشغيل: DATABASE_URL=... node scripts/seed-accounts.js 500000
// السكربت بيشتغل على مراحل: لو الوقت خلص بيرجع تاني يكمل من حيث
// وقف (ON CONFLICT DO NOTHING)، فممكن تشغله كذا مرة ورا بعض.
//
// مساحة التخزين: الحسابات البوت بتتخزن من غير كلمة سر (مش بتسجل
// دخول)، والطبع بيتخزن للحسابات اللي بتنشر بس، وشبكة المتابعة
// بتبني من الأول لكل الحسابات اللي بتتابع.
// ============================================================

const crypto = require('crypto');
const { Pool } = require('pg');

const TARGET = Number(process.argv[2] || 500000);
const MAX_SECONDS = Number(process.env.SEED_SECONDS || 95);
const RAW = String(process.env.DATABASE_URL || '').trim();
if (!RAW) {
  console.error('DATABASE_URL مش موجود');
  process.exit(1);
}
const pool = new Pool({ connectionString: RAW.split('?')[0], max: 4, ssl: { rejectUnauthorized: false } });

const MALE = ('أحمد محمد محمود مصطفى إبراهيم خالد يوسف عمر علي حسن حسين طارق كريم عمرو شريف وائل هشام سامح رمضان عادل مجدي ياسر بسام سيد صابر فتحي عاطف رأفت ثروت مينا بيشوي جرجس نبيل أسامة تامر هاني أيمن رامي شادي زياد آدم أنس بلال تميم جهاد حمزة سيف مروان مؤمن نشأت وليد يحيى').split(' ');
const FEMALE = ('مريم فاطمة آية سارة نورهان هبة منى رانيا دينا شيماء إيمان سلمى ياسمين أمنية ندى رنا هدى نهى صفاء أميرة دعاء إسراء بسنت مي رغد جميلة حسناء سماح ولاء غادة سوسن إنجي نهال مها نسمة حنان عبير رحمة تقى زينب سمية فاتن سعاد رقية ملك جنى ليلى ميار هالة').split(' ');
const FAMILY = ('عبدالحميد الشرقاوي الغزالي الفولي الحلبي القاضي عوض الطاهر مختار فهمي بيومي عبدالرازق وهدان خليل نصر البنا الشافعي هريدي مجاهد صبري شعبان عرفة دياب سليمان حجازي شلبي عامر منصور الشاذلي زهران بركات الجندي عياد سيف النجار الحداد الطنطاوي المصري الحسيني العدل رزق سلامة بدوي سعيد فرغلي قنديل مرسي الشامي الحلواني الجزار حمدان رمضان عثمان زايد درايش بسيوني شقير عميرة غانم قطب كامل لطفي مهنا نصار هلال واصل يونس الألفي الحديدي الخولي الديب الرفاعي الزيني السقا').split(' ');

const TOPIC_WEIGHT = [
  ['life', 18], ['study', 15], ['tech', 13], ['food', 8], ['football', 8], ['music', 7],
  ['cinema', 7], ['sport', 6], ['design', 5], ['books', 4], ['travel', 5], ['work', 4]
];
const BIOS = {
  life: ['يوميات وحاجات صغيرة', 'بكتب اللي في دماغي', 'الحياة بسيطة', 'قهوة و شغل و خلاص', ''],
  study: ['طالب وبحاول أرتب وقتي', 'مذاكرة و امتحانات', 'بحب أذاكر بالليل', 'ثانوية عامة ودعواتكم', ''],
  tech: ['بكتب كود على قد ما أقدر', 'مبرمج مبتدئ', 'بحب البرمجة والتفاصيل', 'مشروع صغير كل شهر', ''],
  food: ['بحب الطبخ وتجربة وصفات جديدة', 'المطبخ مكاني المفضل', 'بحب الأكل البيتي', ''],
  football: ['متابع الكورة بجنون ⚽', 'الأهلي أو الزمالك؟ الاتنين 😅', 'ماتش كل أسبوع', ''],
  music: ['بسمع كل حاجة', 'موسيقى طول اليوم 🎧', 'بحب الأغاني القديمة', ''],
  cinema: ['أفلام و مسلسلات', 'بشوف فيلم كل يوم', 'بحب الأفلام القديمة', ''],
  sport: ['بتمرن على قد ما أقدر', 'الجيم جزء من يومي', 'بحاول ألتزم', ''],
  design: ['بحب التصميم البسيط', 'بتعلم واجهات', 'ألوان وخطوط', ''],
  books: ['بحب القراءة قبل النوم', 'كتاب كل شهر', 'مكتبتي بتكبر', ''],
  travel: ['بحب أسافر وأرجع بحكايات', 'الطريق أحلى من الوصول', ''],
  work: ['بشتغل فريلانس', 'بحاول أظبط شغلي', 'عميل جديد كل شهر', '']
};
const TONES = ['casual', 'casual', 'casual', 'playful', 'dry', 'formal'];

const MAX_NAME = 24;           /* الحد اللي التطبيق بيقص عنده الأسماء */
const POSTER_PERCENT = 8;      /* نسبة الحسابات اللي بتنشر فعلًا */
const FOLLOWERS_WANTED = 145000; /* عدد الحسابات اللي بتتابع حد */

function hashOf(value) {
  let hash = 7;
  const text = String(value || '');
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 1000003;
  return hash;
}
/* الهاش القديم بيدّي أرقام مترابطة (الاسمين اللي بينهم فرق بسيط بيطلعوا
   قريبين)، فبنخلط قبل ما ناخد باقي القسمة عشان التوزيع يبقى عادل */
function mix(value) {
  let h = value >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}
function roll(value, salt, modulo) {
  return mix(hashOf(String(salt) + '::' + value)) % modulo;
}
function pickIndex(list, hash, salt) {
  return list[((hash >> salt) + salt * 7) % list.length];
}
function weightedTopic(hash) {
  const total = TOPIC_WEIGHT.reduce((sum, item) => sum + item[1], 0);
  let roll = ((hash % 1000) + 0.5) / 1000 * total;
  for (const item of TOPIC_WEIGHT) {
    roll -= item[1];
    if (roll <= 0) return item[0];
  }
  return 'life';
}
function personaFor(username) {
  const hash = mix(hashOf(username));
  const roll = hash % 100;
  const activity = roll < 45 ? 0 : roll < 73 ? 1 : roll < 92 ? 2 : 3;
  const peakRoll = (hash >>> 7) % 100;
  const peak = peakRoll < 40 ? 21 + (hash % 5) % 24 : peakRoll < 75 ? 7 + (hash % 5) : 12 + (hash % 9);
  return {
    topic: weightedTopic(hash % 1000),
    activity: activity,
    peak: peak % 24,
    tone: TONES[(hash >>> 11) % TONES.length],
    verbosity: (hash >>> 3) % 3,
    typo: hash % 5 === 0 ? 0.2 : hash % 3 === 0 ? 0.07 : 0,
    emoji: hash % 4 === 0 ? 0 : hash % 3 === 0 ? 2 : 1,
    off_day: hash % 9 === 0 ? (hash >>> 5) % 7 : -1
  };
}
/* الحسابات اللي بتنشر: نسبة صغيرة من الشبكة، والباقي بيتفرج ويتفاعل.
   بنستخدم هاش مختلف عن هاش الطبع، عشان اختيار الناشرين ميتلخبطش مع
   توزيع النشاط (لو استخدمنا نفس الهاش كل الناشرين يطلعوا نشاط صفر) */
function isPoster(username) {
  return roll(username, 'poster', 100) < POSTER_PERCENT;
}
/* الحسابات اللي بتتابع حد: رقم ثابت عشان الشبكة متتغيرش مع كل تشغيل.
   ٢٩٠ من كل ١٠٠٠ = ١٤٥ ألف من ٥٠٠ ألف */
const FOLLOWER_PERMILLE = 290;
function isFollower(username) {
  return roll(username, 'follower', 1000) < FOLLOWER_PERMILLE;
}
function displayNameFor(first, family) {
  const hash = hashOf(first + family);
  if (hash % 13 === 0) return first;
  if (hash % 17 === 0) return first + ' ' + family.charAt(0) + '.';
  return first + ' ' + family;
}
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
  }
  return list;
}

const started = Date.now();
function timeLeft() {
  return MAX_SECONDS - (Date.now() - started) / 1000;
}

async function main() {
  process.env.DATABASE_URL = RAW.split('?')[0];
  const { readyDb } = require('../api/_db');
  await readyDb();

  /* ---------- 1) الحسابات ---------- */
  const have = await pool.query('SELECT username FROM users');
  const existing = new Set(have.rows.map((row) => row.username));
  console.log('existing users:', existing.size);

  const ALL_FIRST = MALE.concat(FEMALE);
  let added = 0;
  const CHUNK = 2000;

  while (existing.size < TARGET && timeLeft() > 8) {
    const batch = [];
    let guard = 0;
    while (batch.length < CHUNK && existing.size + batch.length < TARGET && guard < CHUNK * 40) {
      guard += 1;
      const first = ALL_FIRST[Math.floor(Math.random() * ALL_FIRST.length)];
      const middle = ALL_FIRST[Math.floor(Math.random() * ALL_FIRST.length)];
      const family = FAMILY[Math.floor(Math.random() * FAMILY.length)];
      if (middle === first) continue;
      const username = first + '_' + middle + '_' + family;
      if (username.length > MAX_NAME) continue;
      if (existing.has(username)) continue;
      existing.add(username);
      batch.push([username, first, family]);
    }
    if (!batch.length) break;
    const names = [];
    const displayNames = [];
    const bios = [];
    const joins = [];
    for (const [username, first, family] of batch) {
      const hash = hashOf(username);
      names.push(username);
      displayNames.push(displayNameFor(first, family));
      bios.push(hash % 3 === 0 ? '' : pickIndex(BIOS[weightedTopic(hash)], hash, 2));
      joins.push(new Date(Date.now() - Math.floor(Math.pow(Math.random(), 1.7) * 560) * 86400000));
    }
    /* البوتات من غير كلمة سر: مش بيسجلوا دخول، وتوفير ٦٤ بايت لكل حساب */
    await pool.query(
      `INSERT INTO users (username, pass_hash, joined)
       SELECT * FROM unnest($1::text[], $2::text[], $3::timestamptz[]) ON CONFLICT DO NOTHING`,
      [names, names.map(() => ''), joins]
    );
    await pool.query(
      `INSERT INTO profiles (username, display_name, bio)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[]) ON CONFLICT DO NOTHING`,
      [names, displayNames, bios]
    );
    added += batch.length;
    if (added % 20000 === 0) console.log('added', added, 'users, time left', Math.round(timeLeft()) + 's');
  }

  const total = (await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n;
  console.log('users now:', total, '| added this run:', added);

  if (total < TARGET) {
    console.log('STOP: users not complete yet — run again to continue');
    await pool.end();
    return;
  }

  /* ---------- 2) كلمات السر القديمة بتتشال (البوتات بس) ---------- */
  const cleared = await pool.query(
    "UPDATE users SET pass_hash = '' WHERE is_admin = false AND pass_hash <> ''"
  );
  if (cleared.rowCount) console.log('cleared bot passwords:', cleared.rowCount);

  /* ---------- 3) الطبع للحسابات اللي بتنشر بس ---------- */
  const done = await pool.query("SELECT value FROM meta WHERE key = 'seed_personas_v2'");
  if (!done.rowCount) {
    const rows = (await pool.query('SELECT username FROM users WHERE is_admin = false')).rows;
    const posters = rows.filter((row) => isPoster(row.username));
    await pool.query('DELETE FROM personas');
    for (let start = 0; start < posters.length; start += CHUNK) {
      const slice = posters.slice(start, start + CHUNK).map((row) => Object.assign({ username: row.username }, personaFor(row.username)));
      await pool.query(
        `INSERT INTO personas (username, topic, activity, peak, tone, verbosity, typo, emoji, off_day)
         SELECT * FROM unnest($1::text[], $2::text[], $3::smallint[], $4::smallint[], $5::text[], $6::smallint[], $7::real[], $8::smallint[], $9::smallint[])
         ON CONFLICT DO NOTHING`,
        [slice.map((r) => r.username), slice.map((r) => r.topic), slice.map((r) => r.activity), slice.map((r) => r.peak),
          slice.map((r) => r.tone), slice.map((r) => r.verbosity), slice.map((r) => r.typo), slice.map((r) => r.emoji), slice.map((r) => r.off_day)]
      );
    }
    await pool.query("INSERT INTO meta (key, value) VALUES ('seed_personas_v2', 'done') ON CONFLICT (key) DO UPDATE SET value = 'done'");
    console.log('personas rebuilt for', posters.length, 'posters');
  }

  /* ---------- 4) شبكة المتابعة ---------- */
  const graph = await pool.query("SELECT value FROM meta WHERE key = 'seed_graph_v2'");
  if (!graph.rowCount) {
    const all = (await pool.query('SELECT username, is_admin FROM users')).rows;
    const bots = all.filter((row) => !row.is_admin).map((row) => row.username);
    const admins = all.filter((row) => row.is_admin).map((row) => row.username);

    /* المتابعات الحقيقية بتتحفظ زي ما هي */
    const keep = await pool.query(
      `SELECT f.follower, f.target FROM follows f
       JOIN users u ON u.username = f.follower
       WHERE u.is_admin = true`
    );
    console.log('keeping real follows:', keep.rowCount);

    await pool.query('ALTER TABLE follows DISABLE TRIGGER follows_count_change').catch(() => {});
    await pool.query('TRUNCATE follows');

    /* النجوم: أعلى 400 حساب حسب الهاش — ناس معروفة عند الكل */
    const stars = bots.slice().sort((a, b) => mix(hashOf(a)) - mix(hashOf(b))).slice(0, 400);
    const byTopic = {};
    for (const name of bots) (byTopic[weightedTopic(hashOf(name))] = byTopic[weightedTopic(hashOf(name))] || []).push(name);

    const followers = bots.filter((name) => isFollower(name));
    console.log('accounts that follow:', followers.length);

    let edges = 0;
    let batch = [];
    const flush = async () => {
      if (!batch.length) return;
      await pool.query(
        `INSERT INTO follows (follower, target, created_at)
         SELECT f, t, now() - (random() * 500) * interval '1 day'
         FROM unnest($1::text[], $2::text[]) AS x(f, t) ON CONFLICT DO NOTHING`,
        [batch.map((p) => p[0]), batch.map((p) => p[1])]
      );
      edges += batch.length;
      batch = [];
    };

    for (const follower of followers) {
      const hash = hashOf(follower);
      const roll = hash % 100;
      let count = 1;
      if (roll < 40) count = 1 + (hash % 2);
      else if (roll < 75) count = 3 + (hash % 3);
      else if (roll < 95) count = 6 + (hash % 4);
      else count = 10 + (hash % 9);
      const seen = new Set();
      for (let i = 0; i < count; i += 1) {
        let target = '';
        const pickRoll = (hash + i * 37) % 100;
        if (pickRoll < 22) target = stars[(hash + i * 11) % stars.length];
        else if (pickRoll < 85) {
          const sameTopic = byTopic[weightedTopic(hash)] || bots;
          target = sameTopic[(hash + i * 53) % sameTopic.length];
        } else target = bots[(hash + i * 71) % bots.length];
        if (!target || target === follower || seen.has(target)) continue;
        seen.add(target);
        batch.push([follower, target]);
      }
      /* نسبة صغيرة بتتابع صاحب الموقع */
      if (admins.length && hash % 60 === 0) {
        const admin = admins[hash % admins.length];
        if (!seen.has(admin)) { seen.add(admin); batch.push([follower, admin]); }
      }
      if (batch.length >= 5000) await flush();
    }
    await flush();
    for (const row of keep.rows) {
      await pool.query(
        'INSERT INTO follows (follower, target) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [row.follower, row.target]
      );
    }
    console.log('follow edges:', edges);

    /* العدادات من الأول، وبعدها نشغّل التريجر تاني */
    await pool.query('UPDATE users SET followers_count = 0');
    await pool.query(
      `UPDATE users u SET followers_count = c.n
       FROM (SELECT target, count(*)::int AS n FROM follows GROUP BY target) c
       WHERE c.target = u.username`
    );
    await pool.query('ALTER TABLE follows ENABLE TRIGGER follows_count_change').catch(() => {});
    await pool.query("INSERT INTO meta (key, value) VALUES ('seed_graph_v2', 'done') ON CONFLICT (key) DO UPDATE SET value = 'done'");
    console.log('follow graph rebuilt');
  }

  /* ---------- 5) تنظيف المساحة ---------- */
  await pool.query('DROP INDEX IF EXISTS follows_follower_idx').catch(() => {});
  const size = (await pool.query("SELECT pg_size_pretty(pg_database_size(current_database())) AS size")).rows[0].size;
  console.log('database size:', size);
  console.log('done in', Math.round((Date.now() - started) / 1000) + 's');
  await pool.end();
}

main().catch(async (err) => {
  console.error('ERR', err.message);
  try { await pool.end(); } catch (e) { /* ignore */ }
  process.exit(1);
});
