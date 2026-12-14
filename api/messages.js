// ============================================================
// SoftWeb — الرسائل (api/messages.js)
// الرسائل محفوظة في Postgres (Neon) عشان تفضل بعد إعادة التشغيل.
// ============================================================

const { query, readyDb, text, body, MAX_MESSAGES } = require('./_db');
const { requireUser, ensureSame } = require('./_auth');

const ROOM = 'عام';
const MAX_TEXT = 500;

const FIELDS = `
  id,
  from_user AS "from",
  to_user AS "to",
  body AS text,
  to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS timestamp
`;

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();

  /* القراءة والكتابة محتاجين توكن سليم — قبل أي لمسة للداتابيز */
  const session = requireUser(req, res);
  if (!session) return;

  await readyDb();

  if (req.method === 'GET') {
    const q = req.query || {};
    const user1 = text(q.user1, 24).toLowerCase();
    const user2 = text(q.user2, 24).toLowerCase();
    const room = text(q.room, 24);

    if (room) {
      const rows = await query(
        `SELECT ${FIELDS} FROM messages WHERE to_user = $1 ORDER BY created_at ASC, id ASC`,
        [room]
      );
      return res.status(200).json(rows.rows);
    }

    /* محادثة بين اتنين: لازم تكون واحد منهم */
    if (user1 && user2) {
      if (session !== user1 && session !== user2) {
        return res.status(403).json({ error: 'مش مسموح تقرأ محادثة مش بتاعتك' });
      }
      const rows = await query(
        `SELECT ${FIELDS} FROM messages
         WHERE (from_user = $1 AND to_user = $2) OR (from_user = $2 AND to_user = $1)
         ORDER BY created_at ASC, id ASC`,
        [user1, user2]
      );
      return res.status(200).json(rows.rows);
    }

    /* من غير تحديد: الغرفة العامة بس — مش كل الرسائل */
    const all = await query(
      `SELECT ${FIELDS} FROM messages WHERE to_user = $1 ORDER BY created_at DESC, id DESC LIMIT $2`,
      [ROOM, MAX_MESSAGES]
    );
    return res.status(200).json(all.rows.reverse());
  }

  if (req.method === 'POST') {
    const data = body(req);
    const from = ensureSame(session, data.from, res);
    if (!from) return;
    const to = data.to === ROOM ? ROOM : text(data.to, 24).toLowerCase();
    const message = text(data.text, MAX_TEXT);

    if (!from || !to) return res.status(400).json({ error: 'بيانات ناقصة' });
    if (!message) return res.status(400).json({ error: 'اكتب نص الرسالة الأول' });

    const id = 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const inserted = await query(
      `INSERT INTO messages (id, from_user, to_user, body) VALUES ($1, $2, $3, $4) RETURNING ${FIELDS}`,
      [id, from, to, message]
    );

    await query(
      `DELETE FROM messages WHERE id IN (
         SELECT id FROM messages ORDER BY created_at DESC, id DESC OFFSET $1
       )`,
      [MAX_MESSAGES]
    );

    return res.status(201).json({ success: true, message: inserted.rows[0] });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
