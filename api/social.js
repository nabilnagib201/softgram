// ============================================================
// SoftWeb — السوشيال (api/social.js)
// البروفايل، المتابعات، المحفوظات، الإشعارات، والقصص.
// البيانات في ذاكرة السيرفر (مؤقتة) زي باقي الـ API.
// ============================================================

const { db, norm, profile, profileRead, displayName, notify, DEFAULT_USERS } = require('./_db');

const MAX_BIO = 160;
const MAX_DISPLAY = 32;
const MAX_STORY_CHARS = 900000; // ~650 كيلو بعد فك الترميز
const STORY_HOURS = 24;

function text(value, max) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, max);
}

function body(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (err) { return {}; }
  }
  return req.body;
}

function following(user) {
  const store = db();
  return store.follows[norm(user)] || [];
}

function followingWrite(user) {
  const store = db();
  const key = norm(user);
  if (!Array.isArray(store.follows[key])) store.follows[key] = [];
  return store.follows[key];
}

function followers(user) {
  const store = db();
  const key = norm(user);
  return Object.keys(store.follows).filter((name) => store.follows[name].includes(key));
}

function savedList(user) {
  const store = db();
  const key = norm(user);
  if (!Array.isArray(store.saved[key])) store.saved[key] = [];
  return store.saved[key];
}

function notifications(user) {
  const store = db();
  const key = norm(user);
  if (!Array.isArray(store.notifications[key])) store.notifications[key] = [];
  return store.notifications[key];
}

function stories() {
  const store = db();
  if (!store.stories || typeof store.stories !== 'object') store.stories = {};
  return store.stories;
}

function activeStories() {
  const all = stories();
  const cutoff = Date.now() - STORY_HOURS * 3600000;
  const out = {};
  Object.keys(all).forEach((user) => {
    const items = (all[user] || []).filter((story) => Number(story.ts) > cutoff);
    if (items.length) out[user] = items.slice(-10);
    else delete all[user];
  });
  return out;
}

function publicProfile(user) {
  const key = norm(user);
  const row = profileRead(key);
  return { user: key, displayName: row.displayName || key, bio: row.bio || '' };
}

function people(names, current) {
  const who = norm(current);
  return names.map((name) => {
    const row = publicProfile(name);
    row.followers = followers(name).length;
    row.isFollowing = who ? following(who).includes(norm(name)) : false;
    return row;
  });
}

function knownUsers() {
  const store = db();
  const all = new Set(DEFAULT_USERS.concat(Object.keys(store.profiles)));
  (global.postsDatabase || []).forEach((post) => { if (post.user) all.add(norm(post.user)); });
  (global.usersDatabase || []).forEach((user) => { if (user.username) all.add(norm(user.username)); });
  Object.keys(store.follows).forEach((name) => {
    all.add(name);
    (store.follows[name] || []).forEach((target) => all.add(target));
  });
  all.delete('');
  return Array.from(all);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const query = req.query || {};
  const action = query.action || '';
  const data = body(req);

  /* ======================= GET ======================= */
  if (req.method === 'GET') {
    /* كل اللي محتاجه التطبيق في طلب واحد */
    if (action === 'bootstrap') {
      const user = norm(query.user);
      if (!user) return res.status(400).json({ error: 'محتاج اسم المستخدم' });
      const notes = notifications(user).slice(0, 60);
      const names = new Set([].concat(following(user), followers(user)));
      notes.forEach((note) => names.add(note.from));
      Object.keys(activeStories()).forEach((name) => names.add(name));
      const profiles = {};
      names.forEach((name) => { if (name) profiles[norm(name)] = displayName(name); });
      return res.status(200).json({
        profile: publicProfile(user),
        following: following(user),
        followers: followers(user),
        saved: savedList(user),
        notifications: notes,
        unread: notes.filter((note) => !note.read).length,
        stories: activeStories(),
        profiles: profiles
      });
    }

    if (action === 'profile') {
      const user = norm(query.user);
      const current = norm(query.current);
      if (!user) return res.status(400).json({ error: 'محتاج اسم المستخدم' });
      return res.status(200).json({
        profile: publicProfile(user),
        followersCount: followers(user).length,
        followingCount: following(user).length,
        isFollowing: current ? following(current).includes(user) : false,
        isMe: current === user
      });
    }

    if (action === 'followers' || action === 'following') {
      const user = norm(query.user);
      const current = norm(query.current);
      if (!user) return res.status(400).json({ error: 'محتاج اسم المستخدم' });
      const list = action === 'followers' ? followers(user) : following(user);
      return res.status(200).json({ users: people(list, current) });
    }

    if (action === 'users') {
      const q = norm(query.q);
      const current = norm(query.current);
      let list = knownUsers();
      if (current) list = list.filter((name) => name !== current);
      if (q) {
        list = list.filter((name) =>
          name.includes(q) || String(displayName(name)).toLowerCase().includes(q));
      }
      const rows = people(list, current).sort((a, b) => b.followers - a.followers || a.user.localeCompare(b.user));
      return res.status(200).json({ users: rows.slice(0, 30) });
    }

    if (action === 'saved') {
      return res.status(200).json({ saved: savedList(query.user) });
    }

    if (action === 'notifications') {
      return res.status(200).json({ notifications: notifications(query.user).slice(0, 60) });
    }

    if (action === 'stories') {
      return res.status(200).json({ stories: activeStories() });
    }

    return res.status(404).json({ error: 'المسار غير موجود' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'أمر غير صالح' });
  }

  /* ======================= POST ======================= */
  const current = norm(data.current);

  if (action === 'follow' || action === 'unfollow') {
    const target = norm(data.target);
    if (!current || !target) return res.status(400).json({ error: 'بيانات ناقصة' });
    if (current === target) return res.status(400).json({ error: 'مش ممكن تتابع نفسك' });
    const mine = followingWrite(current);
    const at = mine.indexOf(target);
    if (action === 'follow') {
      if (at === -1) {
        mine.push(target);
        notify(target, { from: current, type: 'follow', text: '@' + current + ' بدأ يتابعك' });
      }
    } else if (at !== -1) {
      mine.splice(at, 1);
    }
    return res.status(200).json({
      success: true,
      isFollowing: action === 'follow',
      followersCount: followers(target).length,
      followingCount: following(current).length
    });
  }

  if (action === 'profile') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    const row = profile(current);
    row.displayName = text(data.displayName, MAX_DISPLAY);
    row.bio = text(data.bio, MAX_BIO);
    return res.status(200).json({ success: true, profile: publicProfile(current) });
  }

  if (action === 'save') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    const postId = text(data.postId, 60);
    if (!postId) return res.status(400).json({ error: 'محتاج المنشور' });
    const list = savedList(current);
    const at = list.indexOf(postId);
    if (at === -1) list.unshift(postId); else list.splice(at, 1);
    return res.status(200).json({ success: true, saved: at === -1, savedIds: list });
  }

  if (action === 'story') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    const src = typeof data.src === 'string' ? data.src : '';
    if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(src) && !/^https?:\/\/[^\s]+$/i.test(src)) {
      return res.status(400).json({ error: 'القصة لازم تكون صورة' });
    }
    if (src.length > MAX_STORY_CHARS) return res.status(413).json({ error: 'الصورة كبيرة جدًا' });
    const all = stories();
    if (!Array.isArray(all[current])) all[current] = [];
    const story = { id: 'st_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), src: src, ts: Date.now() };
    all[current].push(story);
    if (all[current].length > 10) all[current] = all[current].slice(-10);
    return res.status(200).json({ success: true, story: story, stories: activeStories() });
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
    const item = notify(target, {
      from: current, type: type, text: lines[type], postId: text(data.postId, 60)
    });
    return res.status(200).json({ success: true, notification: item });
  }

  if (action === 'read') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    notifications(current).forEach((note) => { note.read = true; });
    return res.status(200).json({ success: true, unread: 0 });
  }

  if (action === 'clear-notifications') {
    if (!current) return res.status(400).json({ error: 'لازم تكون مسجل دخولك' });
    const store = db();
    store.notifications[current] = [];
    return res.status(200).json({ success: true, unread: 0 });
  }

  return res.status(400).json({ error: 'أمر غير صالح' });
};
