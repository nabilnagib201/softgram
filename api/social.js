// ============================================================
// SoftWeb — السوشيال (api/social.js)
// البروفايل، المتابعات، المحفوظات، الإشعارات، والقصص.
// كل ده محفوظ في Postgres (Neon) — مفيش حاجة بتضيع بعد إعادة التشغيل.
// ============================================================

const {
  query,
  readyDb,
  norm,
  text,
  body,
  iso,
  DEFAULT_USERS,
  MAX_NOTIFICATIONS,
  STORY_HOURS
} = require('./_db');
const { requireUser, ensureSame } = require('./_auth');

const MAX_BIO = 160;
const MAX_AVATAR_CHARS = 200000; // ~150 كيلو بعد فك الترميز (المتصفح بيصغّرها قبل الرفع)
const MAX_DISPLAY = 32;
const MAX_STORY_CHARS = 900000; // ~650 كيلو بعد فك الترميز
const MAX_STORIES_PER_USER = 10;

let statsCache = null;

/* قراءات خاصة: صاحب الحساب بس */
const PRIVATE_READS = ['bootstrap', 'notifications', 'saved'];

/* ---------------- قراءات ---------------- */

async function profileRow(user) {
  const key = norm(user);
  const found = await query('SELECT display_name, bio, avatar_v FROM profiles WHERE username = $1', [key]);
  const row = found.rows[0];
  return {
    display_name: (row && row.display_name) || '',
    bio: (row && row.bio) || '',
    avatar_v: (row && row.avatar_v) || ''
  };
}

async function displayName(user) {
  const row = await profileRow(user);
  return row.display_name || norm(user);
}

async function publicProfile(user) {
  const key = norm(user);
  const found = await query(
    `SELECT COALESCE(p.display_name, '') AS display_name,
            COALESCE(p.bio, '') AS bio,
            COALESCE(p.avatar_v, '') AS avatar_v,
            COALESCE(u.is_verified, false) AS verified,
            COALESCE(u.is_admin, false) AS admin
     FROM (SELECT $1::text AS username) AS x
     LEFT JOIN profiles p ON p.username = x.username
     LEFT JOIN users u ON u.username = x.username`,
    [key]
  );
  const row = found.rows[0] || {};
  return {
    user: key,
    displayName: row.display_name || key,
    bio: row.bio || '',
    avatarV: row.avatar_v || '',
    verified: Boolean(row.verified),
    admin: Boolean(row.admin)
  };
}

/* قوائم المتابعة بتترجع بحد أقصى — العدد الحقيقي بييجي من users.followers_count
   عشان صفحة أي حساب تفضل سريعة مهما كبرت الشبكة */
const LIST_CAP = 300;

async function following(user, limit) {
  const key = norm(user);
  const rows = await query(
    'SELECT target FROM follows WHERE follower = $1 ORDER BY created_at ASC LIMIT $2',
    [key, limit || LIST_CAP]
  );
  return rows.rows.map((row) => row.target);
}

async function followers(user, limit) {
  const key = norm(user);
  const rows = await query(
    'SELECT follower FROM follows WHERE target = $1 ORDER BY created_at ASC LIMIT $2',
    [key, limit || LIST_CAP]
  );
  return rows.rows.map((row) => row.follower);
}

/* عدّادات المتابعة من غير ما نسحب كل الأسماء */
async function followStats(user, current) {
  const key = norm(user);
  const who = norm(current);
  const rows = await query(
    `SELECT COALESCE(u.followers_count, 0)::int AS fans,
            (SELECT count(*)::int FROM follows f WHERE f.follower = $1) AS following,
            CASE WHEN $2 = '' THEN false ELSE EXISTS (
              SELECT 1 FROM follows f WHERE f.follower = $2 AND f.target = $1
            ) END AS is_following
     FROM (SELECT $1::text AS username) x
     LEFT JOIN users u ON u.username = x.username`,
    [key, who]
  );
  const row = rows.rows[0] || {};
  return {
    fans: Number(row.fans) || 0,
    following: Number(row.following) || 0,
    isFollowing: Boolean(row.is_following)
  };
}

async function savedList(user) {
  const key = norm(user);
  const rows = await query('SELECT post_id FROM saves WHERE username = $1 ORDER BY created_at DESC', [key]);
  return rows.rows.map((row) => row.post_id);
}

async function notifications(user, limit) {
  const key = norm(user);
  const rows = await query(
    `SELECT id, from_user, type, body, post_id, is_read, created_at
     FROM notifications WHERE username = $1
     ORDER BY created_at DESC, id DESC LIMIT $2`,
    [key, limit || MAX_NOTIFICATIONS]
  );
  return rows.rows.map((row) => ({
    id: row.id,
    type: row.type,
    from: row.from_user,
    text: row.body,
    postId: row.post_id,
    ts: iso(row.created_at),
    read: Boolean(row.is_read)
  }));
}

async function activeStories() {
  const rows = await query(
    `SELECT id, username, src, created_at FROM stories
     WHERE created_at > now() - ($1::int * interval '1 hour')
     ORDER BY created_at ASC`,
    [STORY_HOURS]
  );
  const out = {};
  rows.rows.forEach((row) => {
    const key = norm(row.username);
    if (!out[key]) out[key] = [];
    out[key].push({ id: row.id, src: row.src, ts: new Date(row.created_at).getTime() });
  });
  Object.keys(out).forEach((key) => { out[key] = out[key].slice(-MAX_STORIES_PER_USER); });
  return out;
}

async function people(names, current) {
  const who = norm(current);
  const list = [];
  const seen = {};
  names.forEach((name) => {
    const key = norm(name);
    if (key && !seen[key]) { seen[key] = true; list.push(key); }
  });
  if (!list.length) return [];

  const found = await query(
    `SELECT n.username AS user,
            COALESCE(p.display_name, '') AS "displayName",
            COALESCE(p.bio, '') AS bio,
            COALESCE(p.avatar_v, '') AS "avatarV",
            COALESCE(u.is_verified, false) AS verified,
            COALESCE(u.is_admin, false) AS admin,
            COALESCE(u.followers_count, 0)::int AS followers
     FROM unnest($1::text[]) AS n(username)
     LEFT JOIN profiles p ON p.username = n.username
     LEFT JOIN users u ON u.username = n.username`,
    [list]
  );

  const mine = who ? await following(who) : [];
  const byUser = {};
  found.rows.forEach((row) => { byUser[row.user] = row; });

  return list.map((key) => {
    const row = byUser[key] || {};
    return {
      user: key,
      displayName: row.displayName || key,
      bio: row.bio || '',
      avatarV: row.avatarV || '',
      verified: Boolean(row.verified),
      admin: Boolean(row.admin),
      followers: Number(row.followers) || 0,
      isFollowing: who ? mine.indexOf(key) !== -1 : false
    };
  });
}

async function displayOf(user) {
  const key = norm(user);
  if (!key) return '';
  const found = await query('SELECT display_name FROM profiles WHERE username = $1', [key]);
  const name = found.rows[0] && found.rows[0].display_name;
  return name || key.replace(/_/g, ' ');
}

async function notify(target, payload) {
  const to = norm(target);
  const from = norm(payload && payload.from);
  if (!to || !from || to === from) return null;
  const item = {
    id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    type: (payload && payload.type) || 'info',
    from: from,
    text: text(payload && payload.text, 160),
    postId: String((payload && payload.postId) || ''),
    ts: new Date().toISOString(),
    read: false
  };
  await query(
    `INSERT INTO notifications (id, username, from_user, type, body, post_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [item.id, to, item.from, item.type, item.text, item.postId]
  );
  await query(
    `DELETE FROM notifications WHERE id IN (
       SELECT id FROM notifications WHERE username = $1 ORDER BY created_at DESC, id DESC OFFSET $2
     )`,
    [to, MAX_NOTIFICATIONS]
  );
  return item;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();

  /* كل الكتابة محتاجة توكن سليم — قبل أي لمسة للداتابيز */
  let session = '';
  if (req.method === 'POST') {
    session = requireUser(req, res);
    if (!session) return;
  }

  await readyDb();

  const q = req.query || {};
  const action = q.action || '';
  const data = body(req);

  /* ======================= GET ======================= */
  if (req.method === 'GET') {
    /* الحاجات اللي بتتقرأ بحساب صاحبها بس: الإشعارات والمحفوظات
       وبيانات التطبيق. أي حد تاني بياخد 401 أو 403 */
    if (PRIVATE_READS.indexOf(action) !== -1) {
      const who = requireUser(req, res);
      if (!who) return;
      const asked = norm(q.user);
      if (asked && asked !== who) {
        return res.status(403).json({ error: 'مش مسموح تقرأ بيانات حساب تاني' });
      }
      q.user = who;
    }

    /* كل اللي محتاجه التطبيق في طلب واحد */
    if (action === 'bootstrap') {
      const user = norm(q.user);
      if (!user) return res.status(400).json({ error: 'محتاج اسم المستخدم' });

      const [profile, follows, fans, saved, notes, storyMap] = await Promise.all([
        publicProfile(user),
        following(user),
        followers(user),
        savedList(user),
        notifications(user, 60),
        activeStories()
      ]);

      const names = new Set([].concat(follows.slice(0, 600), fans.slice(0, 600)));
      notes.forEach((note) => names.add(note.from));
      Object.keys(storyMap).forEach((name) => names.add(name));

      const profiles = {};
      const avatars = {};
      const list = Array.from(names).filter(Boolean).map(norm);
      if (list.length) {
        const rows = await query(
          `SELECT n.username AS username, COALESCE(p.display_name, '') AS display_name,
                  COALESCE(p.avatar_v, '') AS avatar_v
           FROM unnest($1::text[]) AS n(username)
           LEFT JOIN profiles p ON p.username = n.username`,
          [list]
        );
        rows.rows.forEach((row) => {
          profiles[row.username] = row.display_name || row.username;
          if (row.avatar_v) avatars[row.username] = row.avatar_v;
        });
      }

      return res.status(200).json({
        profile: profile,
        following: follows,
        followers: fans,
        saved: saved,
        notifications: notes,
        unread: notes.filter((note) => !note.read).length,
        stories: storyMap,
        profiles: profiles,
        avatars: avatars
      });
    }

    if (action === 'profile') {
      const user = norm(q.user);
      const current = norm(q.current);
      if (!user) return res.status(400).json({ error: 'محتاج اسم المستخدم' });
      const [profile, stats] = await Promise.all([
        publicProfile(user),
        followStats(user, current)
      ]);
      return res.status(200).json({
        profile: profile,
        followersCount: stats.fans,
        followingCount: stats.following,
        isFollowing: stats.isFollowing,
        isMe: current === user
      });
    }

    if (action === 'followers' || action === 'following') {
      const user = norm(q.user);
      const current = norm(q.current);
      if (!user) return res.status(400).json({ error: 'محتاج اسم المستخدم' });
      const list = action === 'followers' ? await followers(user) : await following(user);
      return res.status(200).json({ users: await people(list, current) });
    }

    if (action === 'users') {
      const term = norm(q.q);
      const current = norm(q.current);
      const found = await query(
        `SELECT u.username AS user,
                COALESCE(p.display_name, '') AS "displayName",
                COALESCE(p.bio, '') AS bio,
                COALESCE(p.avatar_v, '') AS "avatarV",
                u.is_verified AS verified,
                u.is_admin AS admin,
                u.followers_count::int AS followers,
                EXISTS (SELECT 1 FROM follows f2 WHERE f2.follower = $2 AND f2.target = u.username) AS "isFollowing"
         FROM users u
         LEFT JOIN profiles p ON p.username = u.username
         WHERE ($2 = '' OR u.username <> $2)
           AND ($1 = '' OR u.username ILIKE '%' || $1 || '%' OR p.display_name ILIKE '%' || $1 || '%')
         ORDER BY u.followers_count DESC, u.username ASC
         LIMIT 30`,
        [term, current]
      );
      return res.status(200).json({
        users: found.rows.map((row) => ({
          user: row.user,
          displayName: row.displayName || row.user,
          bio: row.bio || '',
          avatarV: row.avatarV || '',
          verified: Boolean(row.verified),
          admin: Boolean(row.admin),
          followers: Number(row.followers) || 0,
          isFollowing: Boolean(row.isFollowing)
        }))
      });
    }

    /* إحصاء الشبكة — بيتحسب مرة كل دقيقة وبعدها بيتخدم من الذاكرة */
    if (action === 'stats') {
      if (statsCache && Date.now() - statsCache.at < 60000) return res.status(200).json(statsCache.value);
      const counted = await query(
        `SELECT (SELECT count(*) FROM users)::int AS users,
                (SELECT count(*) FROM follows)::int AS follows,
                (SELECT count(*) FROM posts)::int AS posts,
                (SELECT count(*) FROM post_comments)::int AS comments`
      );
      const value = counted.rows[0];
      statsCache = { at: Date.now(), value: value };
      return res.status(200).json(value);
    }

    if (action === 'badges') {
      const found = await query(
        'SELECT username, is_admin, is_verified FROM users WHERE is_admin OR is_verified'
      );
      return res.status(200).json({
        verified: found.rows.filter((row) => row.is_verified).map((row) => row.username),
        admins: found.rows.filter((row) => row.is_admin).map((row) => row.username)
      });
    }

    if (action === 'saved') {
      return res.status(200).json({ saved: await savedList(q.user) });
    }

    if (action === 'notifications') {
      return res.status(200).json({ notifications: await notifications(q.user, 60) });
    }

    if (action === 'stories') {
      return res.status(200).json({ stories: await activeStories() });
    }

    return res.status(404).json({ error: 'المسار غير موجود' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'أمر غير صالح' });
  }

  /* ======================= POST ======================= */
  const current = ensureSame(session, data.current, res);
  if (!current) return;

  if (action === 'follow' || action === 'unfollow') {
    const target = norm(data.target);
    if (!current || !target) return res.status(400).json({ error: 'بيانات ناقصة' });
    if (current === target) return res.status(400).json({ error: 'مش ممكن تتابع نفسك' });

    if (action === 'follow') {
      const added = await query(
        'INSERT INTO follows (follower, target) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING follower',
        [current, target]
      );
      if (added.rowCount > 0) {
        await notify(target, { from: current, type: 'follow', text: await displayOf(current) + ' بدأ يتابعك' });
      }
    } else {
      await query('DELETE FROM follows WHERE follower = $1 AND target = $2', [current, target]);
    }

    const [fans, mine] = await Promise.all([followers(target), following(current)]);
    return res.status(200).json({
      success: true,
      isFollowing: action === 'follow',
      followersCount: fans.length,
      followingCount: mine.length
    });
  }

  if (action === 'profile') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    const display = text(data.displayName, MAX_DISPLAY);
    const bio = text(data.bio, MAX_BIO);
    await query(
      `INSERT INTO profiles (username, display_name, bio, updated_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (username) DO UPDATE
         SET display_name = EXCLUDED.display_name, bio = EXCLUDED.bio, updated_at = now()`,
      [current, display, bio]
    );
    return res.status(200).json({ success: true, profile: await publicProfile(current) });
  }

  if (action === 'avatar') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });

    /* شيل الصورة */
    if (data.remove) {
      await query(
        `INSERT INTO profiles (username, avatar, avatar_v, updated_at)
         VALUES ($1, '', '', now())
         ON CONFLICT (username) DO UPDATE SET avatar = '', avatar_v = '', updated_at = now()`,
        [current]
      );
      return res.status(200).json({ success: true, avatarV: '' });
    }

    const image = typeof data.image === 'string' ? data.image : '';
    if (!/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/i.test(image)) {
      return res.status(400).json({ error: 'الملف لازم يكون صورة (JPG أو PNG)' });
    }
    if (image.length > MAX_AVATAR_CHARS) {
      return res.status(413).json({ error: 'الصورة كبيرة، جرّب صورة أصغر' });
    }

    const version = String(Date.now());
    await query(
      `INSERT INTO profiles (username, avatar, avatar_v, updated_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (username) DO UPDATE
         SET avatar = EXCLUDED.avatar, avatar_v = EXCLUDED.avatar_v, updated_at = now()`,
      [current, image, version]
    );
    return res.status(200).json({ success: true, avatarV: version });
  }

  if (action === 'save') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    const postId = text(data.postId, 60);
    if (!postId) return res.status(400).json({ error: 'محتاج المنشور' });
    const removed = await query('DELETE FROM saves WHERE username = $1 AND post_id = $2', [current, postId]);
    let saved = false;
    if (removed.rowCount === 0) {
      await query('INSERT INTO saves (username, post_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [current, postId]);
      saved = true;
    }
    return res.status(200).json({ success: true, saved: saved, savedIds: await savedList(current) });
  }

  if (action === 'story') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    const src = typeof data.src === 'string' ? data.src : '';
    if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(src) && !/^https?:\/\/[^\s]+$/i.test(src)) {
      return res.status(400).json({ error: 'القصة لازم تكون صورة' });
    }
    if (src.length > MAX_STORY_CHARS) return res.status(413).json({ error: 'الصورة كبيرة جدًا' });

    const id = 'st_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const inserted = await query(
      'INSERT INTO stories (id, username, src) VALUES ($1, $2, $3) RETURNING id, created_at',
      [id, current, src]
    );
    await query(
      `DELETE FROM stories WHERE id IN (
         SELECT id FROM stories WHERE username = $1 ORDER BY created_at DESC, id DESC OFFSET $2
       )`,
      [current, MAX_STORIES_PER_USER]
    );
    const story = { id: id, src: src, ts: new Date(inserted.rows[0].created_at).getTime() };
    return res.status(200).json({ success: true, story: story, stories: await activeStories() });
  }

  if (action === 'notify') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    const target = norm(data.target);
    const type = String(data.type || '');
    if (!target || ['like', 'comment', 'follow'].indexOf(type) === -1) {
      return res.status(400).json({ error: 'بيانات ناقصة' });
    }
    const preview = text(data.preview, 80);
    const who = await displayOf(current);
    const lines = {
      like: who + ' أعجب بمنشورك',
      comment: who + ' رد' + (preview ? ': ' + preview : ' على منشورك'),
      follow: who + ' بدأ يتابعك'
    };
    const item = await notify(target, {
      from: current, type: type, text: lines[type], postId: text(data.postId, 60)
    });
    return res.status(200).json({ success: true, notification: item });
  }

  if (action === 'read') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    await query('UPDATE notifications SET is_read = true WHERE username = $1', [current]);
    return res.status(200).json({ success: true, unread: 0 });
  }

  if (action === 'clear-notifications') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    await query('DELETE FROM notifications WHERE username = $1', [current]);
    return res.status(200).json({ success: true, unread: 0 });
  }

  return res.status(400).json({ error: 'أمر غير صالح' });
};
