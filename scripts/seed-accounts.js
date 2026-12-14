// ============================================================
// SoftWeb — تهيئة الحسابات التجريبية (scripts/seed-accounts.js)
// بيقرا DATABASE_URL ويضيف حسابات لحد العدد المطلوب، وبيدّي كل
// حساب طبع ثابت في جدول personas، وببيبني شبكة متابعة واقعية
// (كل واحد بيتبع اللي شبهه، وفيه ناس مشهورة وناس بتتابع ٠).
// التشغيل: DATABASE_URL=... node scripts/seed-accounts.js 50000
// ============================================================

const crypto = require('crypto');
const { Pool } = require('pg');

const TARGET = Number(process.argv[2] || 50000);
const RAW = String(process.env.DATABASE_URL || '').trim();
if (!RAW) {
  console.error('DATABASE_URL مش موجود');
  process.exit(1);
}
const pool = new Pool({ connectionString: RAW.split('?')[0], max: 4, ssl: { rejectUnauthorized: false } });

const MALE = ('أحمد محمد محمود مصطفى إبراهيم خالد يوسف عمر علي حسن حسين طارق كريم عمرو شريف وائل هشام سامح رمضان عادل مجدي ياسر بسام سيد صابر فتحي عاطف رأفت ثروت مينا بيشوي جرجس نبيل أسامة تامر هاني أيمن رامي شادي زياد آدم أنس بلال تميم جهاد حمزة سيف مروان مؤمن نشأت وليد يحيى').split(' ');
const FEMALE = ('مريم فاطمة آية سارة نورهان هبة منى رانيا دينا شيماء إيمان سلمى ياسمين أمنية ندى رنا هدى نهى صفاء أميرة دعاء إسراء بسنت مي رغد جميلة حسناء سماح ولاء غادة سوسن إنجي نهال مها سارة نسمة حنان عبير رحمة تقى زينب سمية فاتن سعاد رقية ملك جنى ليلى ميار هالة').split(' ');
const FAMILY = ('عبدالحميد الشرقاوي الغزالي الفولي الحلبي القاضي عوض الطاهر مختار فهمي بيومي عبدالرازق وهدان خليل نصر البنا الشافعي هريدي مجاهد صبري شعبان عرفة دياب سليمان حجازي شلبي عامر منصور الشاذلي زهران بركات الجندي عياد سيف النجار الحداد الطنطاوي المصري الحسيني العدل رزق سلامة بدوي سعيد فرغلي قنديل مرسي الشامي الحلواني الجزار حمدان رمضان عثمان زايد درويش بسيوني شقير عميرة غانم قطب كامل لطفي مهنا نصار هلال واصل يونس أبو زيد الألفي الحديدي الخولي الديب الرفاعي الزيني السقا').split(' ');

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

function hashOf(value) {
  let hash = 7;
  const text = String(value || '');
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 1000003;
  return hash;
}
function pickIndex(list, hash, salt) {
  return list[((hash >> salt) + salt * 7) % list.length];
}
function weightedTopic(hash) {
  const total = TOPIC_WEIGHT.reduce((sum, item) => sum + item[1], 0);
  let roll = (hash % 1000) / 1000 * total;
  for (const item of TOPIC_WEIGHT) {
    roll -= item[1];
    if (roll <= 0) return item[0];
  }
  return 'life';
}
function personaFor(username) {
  const hash = hashOf(username);
  const roll = hash % 100;
  const activity = roll < 45 ? 0 : roll < 73 ? 1 : roll < 92 ? 2 : 3;
  const peakRoll = hash % 100;
  const peak = peakRoll < 40 ? 21 + (hash % 5) % 24 : peakRoll < 75 ? 7 + (hash % 5) : 12 + (hash % 9);
  return {
    topic: weightedTopic(hash),
    activity: activity,
    peak: peak % 24,
    tone: pickIndex(TONES, hash, 3),
    verbosity: hash % 3,
    typo: hash % 5 === 0 ? 0.2 : hash % 3 === 0 ? 0.07 : 0,
    emoji: hash % 4 === 0 ? 0 : hash % 3 === 0 ? 2 : 1,
    off_day: hash % 9 === 0 ? hash % 7 : -1
  };
}
function passHash(username) {
  return crypto.createHash('sha256').update('softweb::' + crypto.randomBytes(9).toString('hex') + username).digest('hex');
}
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
  }
  return list;
}
function displayNameFor(first, family) {
  const hash = hashOf(first + family);
  if (hash % 13 === 0) return first;
  if (hash % 17 === 0) return first + ' ' + family.charAt(0) + '.';
  return first + ' ' + family;
}

async function main() {
  const started = Date.now();
  process.env.DATABASE_URL = RAW.split('?')[0];
  const { readyDb } = require('../api/_db');
  await readyDb();
  const have = await pool.query('SELECT username, is_admin FROM users');
  const existing = new Set(have.rows.map((row) => row.username));
  const admins = have.rows.filter((row) => row.is_admin).map((row) => row.username);
  console.log('existing users:', existing.size);

  /* 1) أسماء جديدة لحد العدد المطلوب.
     الاسم التلاتي (أول + أب + عيلة) بيدي تنويع كبير: ١٥٠ × ١٥٠ × ٦٠ */
  const ALL_FIRST = MALE.concat(FEMALE);
  const fresh = [];
  let tries = 0;
  while (existing.size < TARGET && tries < TARGET * 60) {
    tries += 1;
    const first = ALL_FIRST[Math.floor(Math.random() * ALL_FIRST.length)];
    const middle = ALL_FIRST[Math.floor(Math.random() * ALL_FIRST.length)];
    const family = FAMILY[Math.floor(Math.random() * FAMILY.length)];
    if (middle === first) continue;
    const username = first + '_' + middle + '_' + family;
    if (existing.has(username)) continue;
    existing.add(username);
    fresh.push([username, first, family]);
  }
  let suffix = 2;
  while (existing.size < TARGET) {
    const first = ALL_FIRST[suffix % ALL_FIRST.length];
    const family = FAMILY[(suffix * 7) % FAMILY.length];
    const username = first + '_' + family + suffix;
    suffix += 1;
    if (existing.has(username)) continue;
    existing.add(username);
    fresh.push([username, first, family]);
  }
  console.log('new accounts to add:', fresh.length);

  /* 2) إدخال الحسابات على دفعات */
  const CHUNK = 1500;
  for (let start = 0; start < fresh.length; start += CHUNK) {
    const slice = fresh.slice(start, start + CHUNK);
    const names = [];
    const hashes = [];
    const joins = [];
    const displayNames = [];
    const bios = [];
    const topics = [];
    const activities = [];
    const peaks = [];
    const tones = [];
    const verbs = [];
    const typos = [];
    const emojis = [];
    const offs = [];
    for (const [username, first, family] of slice) {
      const person = personaFor(username);
      const hash = hashOf(username);
      names.push(username);
      hashes.push(passHash(username));
      joins.push(new Date(Date.now() - Math.floor(Math.pow(Math.random(), 1.7) * 560) * 86400000));
      displayNames.push(displayNameFor(first, family));
      bios.push(hash % 3 === 0 ? '' : pickIndex(BIOS[person.topic], hash, 2));
      topics.push(person.topic);
      activities.push(person.activity);
      peaks.push(person.peak);
      tones.push(person.tone);
      verbs.push(person.verbosity);
      typos.push(person.typo);
      emojis.push(person.emoji);
      offs.push(person.off_day);
    }
    await pool.query(
      `INSERT INTO users (username, pass_hash, joined) SELECT * FROM unnest($1::text[], $2::text[], $3::timestamptz[]) ON CONFLICT DO NOTHING`,
      [names, hashes, joins]
    );
    await pool.query(
      `INSERT INTO profiles (username, display_name, bio) SELECT * FROM unnest($1::text[], $2::text[], $3::text[]) ON CONFLICT DO NOTHING`,
      [names, displayNames, bios]
    );
    await pool.query(
      `INSERT INTO personas (username, topic, activity, peak, tone, verbosity, typo, emoji, off_day)
       SELECT * FROM unnest($1::text[], $2::text[], $3::smallint[], $4::smallint[], $5::text[], $6::smallint[], $7::real[], $8::smallint[], $9::smallint[])
       ON CONFLICT DO NOTHING`,
      [names, topics, activities, peaks, tones, verbs, typos, emojis, offs]
    );
    process.stdout.write('.');
  }
  console.log('\nusers now:', (await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n);

  /* 3) الحسابات القديمة كمان لازم يبقى ليها طبع */
  const missing = await pool.query(
    `SELECT u.username FROM users u LEFT JOIN personas p ON p.username = u.username
     WHERE p.username IS NULL AND u.is_admin = false`
  );
  if (missing.rowCount) {
    const names = missing.rows.map((row) => row.username);
    const rows = names.map((username) => Object.assign({ username: username }, personaFor(username)));
    for (let start = 0; start < rows.length; start += CHUNK) {
      const slice = rows.slice(start, start + CHUNK);
      await pool.query(
        `INSERT INTO personas (username, topic, activity, peak, tone, verbosity, typo, emoji, off_day)
         SELECT * FROM unnest($1::text[], $2::text[], $3::smallint[], $4::smallint[], $5::text[], $6::smallint[], $7::real[], $8::smallint[], $9::smallint[])
         ON CONFLICT DO NOTHING`,
        [slice.map((r) => r.username), slice.map((r) => r.topic), slice.map((r) => r.activity), slice.map((r) => r.peak),
          slice.map((r) => r.tone), slice.map((r) => r.verbosity), slice.map((r) => r.typo), slice.map((r) => r.emoji), slice.map((r) => r.off_day)]
      );
    }
    console.log('personas backfilled:', rows.length);
  }
  await pool.query('DELETE FROM personas WHERE username NOT IN (SELECT username FROM users)');

  /* 4) شبكة المتابعة */
  const people = await pool.query(
    `SELECT p.username, p.topic, p.activity FROM personas p JOIN users u ON u.username = p.username
     WHERE u.is_admin = false`
  );
  const byTopic = {};
  for (const row of people.rows) {
    (byTopic[row.topic] = byTopic[row.topic] || []).push(row.username);
  }
  const all = people.rows.map((row) => row.username);
  const stars = shuffle(all.slice()).slice(0, 400);
  const admin = admins[0] || '';

  await pool.query('ALTER TABLE follows DISABLE TRIGGER follows_count_change').catch(() => {});
  const pairs = new Set();
  const rowsToInsert = [];
  for (const row of people.rows) {
    const hash = hashOf(row.username);
    let count = 0;
    const roll = hash % 100;
    if (roll < 22) count = 0;
    else if (roll < 62) count = 1 + (hash % 3);
    else if (roll < 88) count = 4 + (hash % 5);
    else if (roll < 97) count = 9 + (hash % 12);
    else count = 20 + (hash % 30);
    for (let i = 0; i < count; i += 1) {
      let target = '';
      if (Math.random() < 0.25) target = stars[Math.floor(Math.random() * stars.length)];
      else if (Math.random() < 0.72) {
        const pool = byTopic[row.topic] || all;
        target = pool[Math.floor(Math.random() * pool.length)];
      } else target = all[Math.floor(Math.random() * all.length)];
      if (!target || target === row.username) continue;
      const key = row.username + '>' + target;
      if (pairs.has(key)) continue;
      pairs.add(key);
      rowsToInsert.push([row.username, target]);
    }
    /* نسبة صغيرة بتتابع صاحب الموقع */
    if (admin && hash % 40 === 0) {
      const key = row.username + '>' + admin;
      if (!pairs.has(key)) { pairs.add(key); rowsToInsert.push([row.username, admin]); }
    }
  }
  console.log('follow edges to add:', rowsToInsert.length);
  for (let start = 0; start < rowsToInsert.length; start += 5000) {
    const slice = rowsToInsert.slice(start, start + 5000);
    await pool.query(
      `INSERT INTO follows (follower, target, created_at)
       SELECT f, t, now() - (random() * 400) * interval '1 day'
       FROM unnest($1::text[], $2::text[]) AS x(f, t) ON CONFLICT DO NOTHING`,
      [slice.map((p) => p[0]), slice.map((p) => p[1])]
    );
    process.stdout.write('+');
  }
  console.log('');

  /* 5) إعادة تشغيل عدّاد المتابعين */
  await pool.query(
    `UPDATE users u SET followers_count = COALESCE((SELECT count(*) FROM follows f WHERE f.target = u.username), 0)`
  );
  await pool.query('ALTER TABLE follows ENABLE TRIGGER follows_count_change').catch(() => {});
  await pool.query(
    `DO $do$ BEGIN
       IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'follows_count_change') THEN
         CREATE TRIGGER follows_count_change AFTER INSERT OR DELETE ON follows
           FOR EACH ROW EXECUTE FUNCTION softweb_follow_count();
       END IF;
     END $do$;`
  );

  const stats = await pool.query(
    `SELECT (SELECT count(*) FROM users) users, (SELECT count(*) FROM profiles) profiles,
            (SELECT count(*) FROM personas) personas, (SELECT count(*) FROM follows) follows,
            (SELECT count(*) FROM posts) posts, (SELECT count(*) FROM post_likes) likes,
            (SELECT count(*) FROM post_comments) comments,
            (SELECT count(*) FROM users WHERE followers_count > 0) with_followers,
            (SELECT max(followers_count) FROM users) top_followers,
            (SELECT pg_size_pretty(pg_database_size(current_database()))) db_size`
  );
  console.log(stats.rows[0]);
  console.log('seconds:', Math.round((Date.now() - started) / 1000));
  await pool.end();
}

main().catch((err) => {
  console.error('seed failed:', err.message);
  process.exit(1);
});
