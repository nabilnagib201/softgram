// ============================================================
// SoftWeb — المنشورات (api/posts.js)
// المنشورات محفوظة في ذاكرة السيرفر (بتترجع للبيانات الأولية
// لما السيرفر يعيد التشغيل) — محتاجة قاعدة بيانات للحفظ الدائم.
// ============================================================

const { notify } = require('./_db');

const MAX_IMAGE_CHARS = 3800000; // ~2.8 ميجا بعد فك الترميز
const MAX_POSTS = 300;
const MAX_CAPTION = 500;
const MAX_COMMENT = 300;

function seed() {
  return [
    {
      id: 'post_3',
      user: 'nabil',
      src: 'https://images.unsplash.com/photo-1516116216624-53e697fedbea?w=900&q=80',
      caption: 'أول تجربة ليا في تصميم واجهات 🎨 #تصميم',
      likes: ['admin'],
      comments: [{ user: 'admin', text: 'شغل نظيف جدًا 👏', timestamp: '2026-07-04T19:02:00.000Z' }],
      sharesCount: 0,
      timestamp: '2026-07-04T18:45:00.000Z'
    },
    {
      id: 'post_2',
      user: 'admin',
      src: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=900&q=80',
      caption: 'أسبوع كامل كود بدون أعطال 😌 #برمجة',
      likes: ['nabil'],
      comments: [],
      sharesCount: 0,
      timestamp: '2026-07-04T18:38:00.000Z'
    },
    {
      id: 'post_1',
      user: 'admin',
      src: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=900&q=80',
      caption: 'التصميم الجديد الفخم لـ SoftWeb 🌟',
      likes: [],
      comments: [{ user: 'nabil', text: 'استايل رائع جدًا!', timestamp: '2026-07-04T18:30:15.000Z' }],
      sharesCount: 0,
      timestamp: '2026-07-04T18:30:15.000Z'
    }
  ];
}

function posts() {
  if (!Array.isArray(global.postsDatabase)) global.postsDatabase = seed();
  return global.postsDatabase;
}

function body(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (err) { return {}; }
  }
  return req.body;
}

function text(value, max) {
  return String(value == null ? '' : value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

function isImage(value) {
  return /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(value) || /^https?:\/\/[^\s]+$/i.test(value);
}

function publicPost(post) {
  return {
    id: post.id,
    user: post.user,
    src: post.src || '',
    caption: post.caption || '',
    likes: Array.isArray(post.likes) ? post.likes : [],
    comments: Array.isArray(post.comments) ? post.comments : [],
    sharesCount: Number(post.sharesCount) || 0,
    timestamp: post.timestamp || new Date().toISOString()
  };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const query = req.query || {};
  const action = query.action || '';
  const list = posts();

  /* ---------- قراءة ---------- */
  if (req.method === 'GET') {
    const id = String(query.id || '');
    if (id) {
      const one = list.find((item) => item.id === id);
      if (!one) return res.status(404).json({ error: 'المنشور غير موجود' });
      return res.status(200).json(publicPost(one));
    }
    const limit = Math.min(Math.max(Number(query.limit) || list.length, 1), 100);
    const sorted = list.slice().sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    return res.status(200).json(sorted.slice(0, limit).map(publicPost));
  }

  /* ---------- حذف ---------- */
  if (req.method === 'DELETE') {
    const id = String(query.id || '');
    const owner = String(query.user || '');
    const index = list.findIndex((post) => post.id === id);
    if (index === -1) return res.status(404).json({ error: 'المنشور غير موجود' });
    if (!owner || list[index].user !== owner) {
      return res.status(403).json({ error: 'مش مسموح تحذف منشور مش بتاعك' });
    }
    list.splice(index, 1);
    return res.status(200).json({ success: true });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'أمر غير صالح' });
  }

  const data = body(req);

  /* ---------- منشور جديد ---------- */
  if (!action) {
    const user = text(data.user, 24).toLowerCase();
    const caption = text(data.caption, MAX_CAPTION);
    const src = typeof data.src === 'string' ? data.src : '';

    if (!user) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    if (!caption && !src) return res.status(400).json({ error: 'اكتب حاجة أو اختار صورة الأول' });
    if (src && !isImage(src)) return res.status(400).json({ error: 'الملف لازم يكون صورة' });
    if (src.length > MAX_IMAGE_CHARS) return res.status(413).json({ error: 'الصورة كبيرة جدًا، جرّب صورة أصغر' });

    const post = {
      id: text(data.id, 40) || 'post_' + Date.now(),
      user: user,
      src: src,
      caption: caption,
      likes: [],
      comments: [],
      sharesCount: 0,
      timestamp: new Date().toISOString()
    };

    list.unshift(post);
    if (list.length > MAX_POSTS) list.length = MAX_POSTS;
    return res.status(200).json({ success: true, post: publicPost(post) });
  }

  const post = list.find((item) => item.id === String(query.postId || ''));
  if (!post) return res.status(404).json({ error: 'المنشور غير موجود' });
  const currentUser = text(data.currentUser, 24).toLowerCase();

  /* ---------- إعجاب ---------- */
  if (action === 'like') {
    if (!currentUser) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    if (!Array.isArray(post.likes)) post.likes = [];
    const at = post.likes.indexOf(currentUser);
    if (at === -1) post.likes.push(currentUser); else post.likes.splice(at, 1);
    if (at === -1) {
      notify(post.user, {
        from: currentUser,
        type: 'like',
        text: '@' + currentUser + ' أعجب بمنشورك',
        postId: post.id
      });
    }
    return res.status(200).json({ success: true, likesCount: post.likes.length, isLiked: at === -1 });
  }

  /* ---------- تعليق ---------- */
  if (action === 'comment') {
    if (!currentUser) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    const comment = text(data.text, MAX_COMMENT);
    if (!comment) return res.status(400).json({ error: 'اكتب التعليق الأول' });
    if (!Array.isArray(post.comments)) post.comments = [];
    post.comments.push({ user: currentUser, text: comment, timestamp: new Date().toISOString() });
    notify(post.user, {
      from: currentUser,
      type: 'comment',
      text: '@' + currentUser + ' علّق: ' + comment.slice(0, 80),
      postId: post.id
    });
    return res.status(200).json({ success: true, comments: post.comments });
  }

  /* ---------- مشاركة ---------- */
  if (action === 'share') {
    post.sharesCount = (Number(post.sharesCount) || 0) + 1;
    return res.status(200).json({ success: true, sharesCount: post.sharesCount });
  }

  return res.status(400).json({ error: 'أمر غير صالح' });
};
