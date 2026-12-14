// ============================================================
// SoftWeb — المنشورات (api/posts.js)
// المنشورات والإعجابات والردود محفوظة في Postgres (Neon)
// القائمة بترجع حمولة خفيفة (عدّادات + أول ردين) عشان تفتح بسرعة.
// ============================================================

const { query, readyDb, norm, text, body, MAX_POSTS } = require('./_db');
const { spawnActivity } = require('./_bots');
const { requireUser, ensureSame } = require('./_auth');

const MAX_IMAGE_CHARS = 3800000; // ~2.8 ميجا بعد فك الترميز
const MAX_CAPTION = 500;
const MAX_COMMENT = 300;
const PAGE_DEFAULT = 20;
const PAGE_MAX = 50;

const BASE_FIELDS = `
  p.id,
  p.username AS user,
  COALESCE(pr.display_name, '') AS "displayName",
  COALESCE(us.is_verified, false) AS verified,
  COALESCE(us.is_admin, false) AS admin,
  COALESCE(pr.avatar_v, '') AS "avatarV",
  p.src,
  p.caption,
  p.shares_count AS "sharesCount",
  to_char(p.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS timestamp,
  (SELECT count(*)::int FROM post_likes l WHERE l.post_id = p.id) AS "likesCount",
  (SELECT count(*)::int FROM post_comments c WHERE c.post_id = p.id) AS "commentCount"
`;

function commentsJson(limit) {
  const inner = `
    SELECT c.username, COALESCE(cp.display_name, '') AS display_name,
           COALESCE(cp.avatar_v, '') AS avatar_v, c.body, c.created_at, c.id,
           c.reply_to, c.reply_user,
           COALESCE(rp.display_name, c.reply_user) AS reply_name
    FROM post_comments c
    LEFT JOIN profiles cp ON cp.username = c.username
    LEFT JOIN profiles rp ON rp.username = c.reply_user AND c.reply_user <> ''
    WHERE c.post_id = p.id
    ORDER BY c.created_at ASC, c.id ASC
    ${limit ? 'LIMIT ' + Number(limit) : ''}
  `;
  return `COALESCE((
    SELECT json_agg(json_build_object(
      'id', x.id,
      'user', x.username,
      'name', x.display_name,
      'avatarV', x.avatar_v,
      'text', x.body,
      'replyTo', x.reply_to,
      'replyUser', x.reply_user,
      'replyName', CASE WHEN x.reply_to IS NULL THEN '' ELSE x.reply_name END,
      'timestamp', to_char(x.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ) ORDER BY x.created_at, x.id)
    FROM (${inner}) x
  ), '[]'::json) AS comments`;
}

const POST_FROM = `
  FROM posts p
  LEFT JOIN profiles pr ON pr.username = p.username
  LEFT JOIN users us ON us.username = p.username
`;

function publicPost(row, withLikes) {
  const out = {
    id: row.id,
    user: row.user,
    displayName: row.displayName || '',
    verified: Boolean(row.verified),
    admin: Boolean(row.admin),
    avatarV: row.avatarV || '',
    src: row.src || '',
    caption: row.caption || '',
    likesCount: Number(row.likesCount) || 0,
    liked: Boolean(row.liked),
    commentCount: Number(row.commentCount) || 0,
    comments: Array.isArray(row.comments) ? row.comments : [],
    sharesCount: Number(row.sharesCount) || 0,
    timestamp: row.timestamp || new Date().toISOString()
  };
  if (withLikes && Array.isArray(row.likes)) out.likes = row.likes;
  return out;
}

function isImage(value) {
  return /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(value) || /^https?:\/\/[^\s]+$/i.test(value);
}

async function findPost(id, current) {
  const found = await query(
    `SELECT ${BASE_FIELDS}, ${commentsJson(0)},
       EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.username = $2) AS liked,
       COALESCE((SELECT json_agg(l.username ORDER BY l.created_at, l.username) FROM post_likes l WHERE l.post_id = p.id), '[]'::json) AS likes
     ${POST_FROM} WHERE p.id = $1`,
    [id, current || '']
  );
  return found.rows[0] || null;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();

  /* كل الكتابة محتاجة توكن سليم — قبل أي لمسة للداتابيز */
  const isWrite = req.method === 'POST' || req.method === 'DELETE';
  let session = '';
  if (isWrite) {
    session = requireUser(req, res);
    if (!session) return;
  }

  await readyDb();

  const q = req.query || {};
  const action = q.action || '';

  /* ---------- قراءة ---------- */
  if (req.method === 'GET') {
    const current = norm(q.current) || norm(session);
    const id = String(q.id || '');
    if (id) {
      const one = await findPost(id, current);
      if (!one) return res.status(404).json({ error: 'المنشور غير موجود' });
      return res.status(200).json(publicPost(one, true));
    }

    /* نشاط خفيف للحسابات التجريبية — مش بيوقف الطلب لو حصلت مشكلة */
    try { await spawnActivity(); } catch (err) { /* النشاط اختياري */ }

    const limit = Math.min(Math.max(Number(q.limit) || PAGE_DEFAULT, 1), PAGE_MAX);
    const only = norm(q.user);
    const before = String(q.before || '');
    const parts = before.split('|');
    const cursorTs = parts[0] && !isNaN(Date.parse(parts[0])) ? parts[0] : '';
    const cursorId = parts[1] || '';

    const where = [];
    const params = [current, limit];
    if (only) {
      params.push(only);
      where.push('p.username = $' + params.length);
    }
    if (cursorTs) {
      params.push(cursorTs, cursorId);
      where.push('(p.created_at, p.id) < ($' + (params.length - 1) + '::timestamptz, $' + params.length + '::text)');
    }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const rows = await query(
      `SELECT ${BASE_FIELDS}, ${commentsJson(2)},
         EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.username = $1) AS liked
       ${POST_FROM}
       ${whereSql}
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT $2`,
      params
    );
    return res.status(200).json(rows.rows.map((row) => publicPost(row)));
  }

  /* ---------- حذف ---------- */
  if (req.method === 'DELETE') {
    const id = String(q.id || '');
    const owner = ensureSame(session, q.user, res);
    if (!owner) return;
    const found = await query('SELECT id, username FROM posts WHERE id = $1', [id]);
    const post = found.rows[0];
    if (!post) return res.status(404).json({ error: 'المنشور غير موجود' });
    const rights = await query('SELECT is_admin FROM users WHERE username = $1', [owner]);
    const isAdmin = Boolean(rights.rows[0] && rights.rows[0].is_admin);
    if (post.username !== owner && !isAdmin) {
      return res.status(403).json({ error: 'مش مسموح تحذف منشور مش بتاعك' });
    }
    await query('DELETE FROM posts WHERE id = $1', [id]);
    return res.status(200).json({ success: true });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'أمر غير صالح' });
  }

  const data = body(req);

  /* ---------- منشور جديد ---------- */
  if (!action) {
    const user = ensureSame(session, data.user, res);
    if (!user) return;
    const caption = text(data.caption, MAX_CAPTION);
    const src = typeof data.src === 'string' ? data.src : '';

    if (!caption && !src) return res.status(400).json({ error: 'اكتب حاجة أو اختار صورة الأول' });
    if (src && !isImage(src)) return res.status(400).json({ error: 'الملف لازم يكون صورة' });
    if (src.length > MAX_IMAGE_CHARS) return res.status(413).json({ error: 'الصورة كبيرة جدًا، جرّب صورة أصغر' });

    const id = text(data.id, 40) || 'post_' + Date.now();
    const inserted = await query(
      'INSERT INTO posts (id, username, src, caption) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING RETURNING id',
      [id, user, src, caption]
    );
    if (inserted.rowCount === 0) {
      return res.status(409).json({ error: 'المنشور موجود بالفعل' });
    }
    await query(
      `DELETE FROM posts WHERE id IN (
         SELECT id FROM posts ORDER BY created_at DESC, id DESC OFFSET $1
       )`,
      [MAX_POSTS]
    );
    const post = await findPost(id, user);
    return res.status(200).json({ success: true, post: publicPost(post, true) });
  }

  const postId = String(q.postId || '');
  const existing = await query('SELECT id, username FROM posts WHERE id = $1', [postId]);
  if (existing.rowCount === 0) return res.status(404).json({ error: 'المنشور غير موجود' });
  const currentUser = ensureSame(session, data.currentUser, res);
  if (!currentUser) return;

  /* ---------- إعجاب ---------- */
  if (action === 'like') {
    const removed = await query('DELETE FROM post_likes WHERE post_id = $1 AND username = $2', [postId, currentUser]);
    let isLiked = false;
    if (removed.rowCount === 0) {
      await query(
        'INSERT INTO post_likes (post_id, username) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [postId, currentUser]
      );
      isLiked = true;
    }
    const counted = await query('SELECT count(*)::int AS n FROM post_likes WHERE post_id = $1', [postId]);
    return res.status(200).json({ success: true, likesCount: counted.rows[0].n, isLiked: isLiked });
  }

  /* ---------- رد ---------- */
  if (action === 'comment') {
    const comment = text(data.text, MAX_COMMENT);
    if (!comment) return res.status(400).json({ error: 'اكتب الرد الأول' });
    /* رد على رد تاني؟ بنتحقق إن الرد الأصلي في نفس البوست */
    let replyTo = null;
    let replyUser = '';
    const parentId = Number(data.replyTo) || 0;
    if (parentId > 0) {
      const parent = await query(
        'SELECT id, username FROM post_comments WHERE id = $1 AND post_id = $2',
        [parentId, postId]
      );
      if (parent.rowCount) {
        replyTo = parent.rows[0].id;
        replyUser = parent.rows[0].username;
      }
    }
    await query(
      'INSERT INTO post_comments (post_id, username, body, reply_to, reply_user) VALUES ($1, $2, $3, $4, $5)',
      [postId, currentUser, comment, replyTo, replyUser]
    );
    const updated = await findPost(postId, currentUser);
    const fresh = publicPost(updated, false);
    return res.status(200).json({ success: true, comments: fresh.comments, commentCount: fresh.commentCount });
  }

  /* ---------- مشاركة ---------- */
  if (action === 'share') {
    const updated = await query(
      'UPDATE posts SET shares_count = shares_count + 1 WHERE id = $1 RETURNING shares_count',
      [postId]
    );
    return res.status(200).json({ success: true, sharesCount: updated.rows[0].shares_count });
  }

  return res.status(400).json({ error: 'أمر غير صالح' });
};
