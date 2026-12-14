// ============================================================
// SoftWeb — نشاط الحسابات التجريبية (api/_bots.js)
// بيعمل نشاط خفيف كل كام ساعة عشان التطبيق يبان حي: منشور أو
// اتنين، شوية إعجابات، تعليق، متابعة، ورسالة في الغرفة العامة.
// مفيش صور محفوظة في قاعدة البيانات — الصور روابط، والصور
// الرمزية بتتولد في المتصفح من أول حرف في الاسم.
// التكلفة: شوية كتابات صغيرة كل ٣ ساعات، مفيش أي وظيفة مستمرة.
// ============================================================

const { query, MAX_POSTS, MAX_MESSAGES } = require('./_db');

const ROOM = 'عام';
const GAP_HOURS = 3;

const PHOTOS = [
  'https://picsum.photos/seed/sw11/900/900',
  'https://picsum.photos/seed/sw12/900/900',
  'https://picsum.photos/seed/sw13/900/900',
  'https://picsum.photos/seed/sw14/900/900',
  'https://picsum.photos/seed/sw15/900/900',
  'https://picsum.photos/seed/sw16/900/900',
  'https://picsum.photos/seed/sw17/900/900',
  'https://picsum.photos/seed/sw18/900/900',
  'https://picsum.photos/seed/sw19/900/900',
  'https://picsum.photos/seed/sw20/900/900'
];

const CAPTIONS = [
  'الجو النهاردة تحفة ☀️',
  'أول قهوة في اليوم ☕',
  'مذاكرة من الصبح 😮‍💨',
  'خطوة صغيرة كل يوم بتفرق',
  'خلصت المشروع أخيرًا 🎉',
  'حد عنده فكرة نتغدى إيه؟',
  'الصورة دي طلعت أحلى من المتوقع 📷',
  'يوم طويل ومحتاج نوم 😴',
  'بحب الشغل الهادي بالليل',
  'مين جرب المطعم الجديد ده؟',
  'الشغل النهاردة كتير بس الحمد لله',
  'كتاب جديد على القائمة 📚',
  'رياضة الصبح بتغير اليوم كله',
  'أحلى حاجة في اليوم القهوة واللمة',
  'مشروع التخرج بدأ ياخد شكل 🚀',
  'أول مرة أطبخ لوحدي 😂',
  'الجيم النهاردة كان قاسي 💪',
  'فكرة حلوة جت في نص الليل',
  'الطريق للشغل بقى أسرع من الأول',
  'شكرًا لكل اللي ساعدني',
  'لقطة من المشي النهاردة 🌿',
  'محتاج إجازة قصيرة',
  'بدأت أتعلم حاجة جديدة 🎯',
  'الامتحانات خلصت خلاص 🎊',
  'كوب شاي وهدوء',
  'السماء النهاردة لونها غريب 🌅',
  'صباح الخير يا جماعة',
  'حاجة بسيطة بس فرحتني',
  'أسبوع طويل وخلص',
  'تجربة جديدة النهاردة، النتيجة معقولة'
];

const COMMENTS = [
  'تحفة 🔥',
  'ما شاء الله',
  'جامد جدًا',
  'كلامك صح',
  'ربنا يوفقك',
  'حلو أوي 👏',
  'شغل نظيف بجد',
  'بالتوفيق يا صاحبي',
  'عاش جدًا',
  'متابعك من زمان',
  'أحلى حاجة شفتها النهاردة',
  'الله ينور',
  'مش فاهم بس حبيتها 😅',
  'كمل كده',
  'ههههه جامدة دي',
  'أنا كمان',
  'نفس الحكاية عندي',
  'قولي عملتها إزاي',
  'مستني الجديد',
  'كل التوفيق',
  'شكلها حلوة',
  'دي فكرة عبقرية'
];

const CHAT = [
  'صباح الخير يا جماعة',
  'حد هنا؟',
  'الغرفة نايمة النهاردة 😅',
  'أنا موجود',
  'إيه الأخبار؟',
  'حد شاف المنشور الجديد؟',
  'الموقع بقى أحلى من الأول',
  'مين من القاهرة هنا؟',
  'أنا من طنطا',
  'الجو حر النهاردة 🥵',
  'حد عنده شغل فريلانس؟',
  'بذاكر ومش قادر أركز',
  'متابع من أول يوم 👌',
  'الغرفة محتاجة نشاط',
  'أهلاً بيكم',
  'تسلم يا صاحبي',
  'أنا بجهز مشروع صغير',
  'ربنا يوفقنا كلنا',
  'هستنى المنشور الجاي',
  'الليل بقى طويل'
];

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function chance(probability) {
  return Math.random() < probability;
}

function newId(prefix) {
  return prefix + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
}

async function randomUsers(count) {
  const rows = await query(
    'SELECT username FROM users WHERE is_admin = false ORDER BY random() LIMIT $1',
    [count]
  );
  return rows.rows.map((row) => row.username);
}

/* بيحاول ياخد "دور" النشاط؛ الـ UPDATE ده ذري، فطلب واحد بس بينجح كل GAP_HOURS */
async function claimTurn() {
  const claimed = await query(
    `UPDATE meta SET value = now()::text
     WHERE key = 'last_activity' AND value::timestamptz < now() - ($1::int * interval '1 hour')
     RETURNING value`,
    [GAP_HOURS]
  );
  return claimed.rowCount > 0;
}

async function addPost(user) {
  const id = newId('post_');
  const withPhoto = chance(0.65);
  const inserted = await query(
    'INSERT INTO posts (id, username, src, caption) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING id',
    [id, user, withPhoto ? pick(PHOTOS) : '', pick(CAPTIONS)]
  );
  if (inserted.rowCount === 0) return null;

  const likes = 4 + Math.floor(Math.random() * 22);
  await query(
    `INSERT INTO post_likes (post_id, username)
     SELECT $1, username FROM users WHERE username <> $2 ORDER BY random() LIMIT $3
     ON CONFLICT DO NOTHING`,
    [id, user, likes]
  );

  const comments = Math.floor(Math.random() * 3);
  if (comments) {
    const commenters = await randomUsers(comments);
    for (const commenter of commenters) {
      await query(
        'INSERT INTO post_comments (post_id, username, body) VALUES ($1, $2, $3)',
        [id, commenter, pick(COMMENTS)]
      );
    }
  }
  return id;
}

async function addFollow() {
  const people = await randomUsers(2);
  if (people.length < 2 || people[0] === people[1]) return;
  await query(
    'INSERT INTO follows (follower, target) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [people[0], people[1]]
  );
}

async function addChatMessage() {
  const [who] = await randomUsers(1);
  if (!who) return;
  await query(
    'INSERT INTO messages (id, from_user, to_user, body) VALUES ($1, $2, $3, $4)',
    [newId('msg_'), who, ROOM, pick(CHAT)]
  );
}

async function trim() {
  await query(
    `DELETE FROM posts WHERE id IN (
       SELECT id FROM posts ORDER BY created_at DESC, id DESC OFFSET $1
     )`,
    [MAX_POSTS]
  );
  await query(
    `DELETE FROM messages WHERE id IN (
       SELECT id FROM messages ORDER BY created_at DESC, id DESC OFFSET $1
     )`,
    [MAX_MESSAGES]
  );
}

/* بترجع true لو حصل نشاط في النداء ده */
async function spawnActivity() {
  const total = await query('SELECT count(*)::int AS n FROM users');
  if (total.rows[0].n < 10) return false;
  if (!(await claimTurn())) return false;

  try {
    const posters = await randomUsers(1 + Math.floor(Math.random() * 2));
    for (const poster of posters) {
      await addPost(poster);
    }
    if (chance(0.5)) await addFollow();
    if (chance(0.6)) await addChatMessage();
    await trim();
    return true;
  } catch (err) {
    return false;
  }
}

module.exports = { spawnActivity, ROOM };
