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
const MAX_DISPLAY = 32;
const MAX_STORY_CHARS = 900000; // ~650 كيلو بعد فك الترميز
const MAX_STORIES_PER_USER = 10;

/* ---------------- قراءات ---------------- */

async function profileRow(user) {
  const key = norm(user);
  const found = await query('SELECT display_name, bio FROM profiles WHERE username = $1', [key]);
  const row = found.rows[0];
  return { display_name: (row && row.display_name) || '', bio: (row && row.bio) || '' };
}

async function displayName(user) {
  const row = await profileRow(user);
  return row.display_name || norm(user);
}

async function publicProfile(user) {
  const key = norm(user);
  const row = await profileRow(key);
  return { user: key, displayName: row.display_name || key, bio: row.bio || '' };
}

async function following(user) {
  const key = norm(user);
  const rows = await query('SELECT target FROM follows WHERE follower = $1 ORDER BY created_at ASC', [key]);
  return rows.rows.map((row) => row.target);
}

async function followers(user) {
  const key = norm(user);
  const rows = await query('SELECT follower FROM follows WHERE target = $1 ORDER BY created_at ASC', [key]);
  return rows.rows.map((row) => row.follower);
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

async function knownUsers() {
  const rows = await query(
    `SELECT DISTINCT name FROM (
       SELECT username AS name FROM users
       UNION SELECT username FROM profiles
       UNION SELECT username FROM posts
       UNION SELECT follower FROM follows
       UNION SELECT target FROM follows
     ) AS all_names WHERE name <> ''`
  );
  const names = new Set(DEFAULT_USERS);
  rows.rows.forEach((row) => names.add(norm(row.name)));
  names.delete('');
  return Array.from(names);
}

async function followerCounts() {
  const rows = await query('SELECT target, count(*)::int AS n FROM follows GROUP BY target');
  const counts = {};
  rows.rows.forEach((row) => { counts[row.target] = row.n; });
  return counts;
}

async function people(names, current) {
  const who = norm(current);
  const mine = who ? await following(who) : [];
  const counts = await followerCounts();
  const out = [];
  for (const name of names) {
    const key = norm(name);
    const row = await publicProfile(key);
    row.followers = counts[key] || 0;
    row.isFollowing = who ? mine.indexOf(key) !== -1 : false;
    out.push(row);
  }
  return out;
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

      const names = new Set([].concat(follows, fans));
      notes.forEach((note) => names.add(note.from));
      Object.keys(storyMap).forEach((name) => names.add(name));

      const profiles = {};
      for (const name of names) {
        if (name) profiles[norm(name)] = await displayName(name);
      }

      return res.status(200).json({
        profile: profile,
        following: follows,
        followers: fans,
        saved: saved,
        notifications: notes,
        unread: notes.filter((note) => !note.read).length,
        stories: storyMap,
        profiles: profiles
      });
    }

    if (action === 'profile') {
      const user = norm(q.user);
      const current = norm(q.current);
      if (!user) return res.status(400).json({ error: 'محتاج اسم المستخدم' });
      const [profile, follows, fans] = await Promise.all([
        publicProfile(user),
        following(user),
        followers(user)
      ]);
      const mine = current ? await following(current) : [];
      return res.status(200).json({
        profile: profile,
        followersCount: fans.length,
        followingCount: follows.length,
        isFollowing: current ? mine.indexOf(user) !== -1 : false,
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
      let list = await knownUsers();
      if (current) list = list.filter((name) => name !== current);
      const rows = await people(list, current);
      let filtered = rows;
      if (term) {
        filtered = rows.filter((row) =>
          row.user.includes(term) || String(row.displayName).toLowerCase().includes(term));
      }
      filtered.sort((a, b) => b.followers - a.followers || a.user.localeCompare(b.user));
      return res.status(200).json({ users: filtered.slice(0, 30) });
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
        await notify(target, { from: current, type: 'follow', text: '@' + current + ' بدأ يتابعك' });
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
    const lines = {
      like: '@' + current + ' أعجب بمنشورك',
      comment: '@' + current + ' علّق' + (preview ? ': ' + preview : ' على منشورك'),
      follow: '@' + current + ' بدأ يتابعك'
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
