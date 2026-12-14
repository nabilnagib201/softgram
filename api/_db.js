// ============================================================
// SoftWeb — التخزين المشترك بين دوال الـ API (api/_db.js)
// كل حاجة في ذاكرة السيرفر، زي باقي التطبيق. الملف ده مش مسار
// لوحده، بيستورده api/posts.js و api/social.js.
// ============================================================

const MAX_NOTIFICATIONS = 80;
const DEFAULT_USERS = ['admin', 'nabil'];

function db() {
  if (!global.__softwebDB) {
    global.__softwebDB = {
      profiles: {},      // user -> { displayName, bio }
      follows: {},       // user -> [targets]
      saved: {},         // user -> [postIds]
      notifications: {}, // user -> [{ id, type, from, text, postId, ts, read }]
      stories: {}        // user -> [{ id, src, ts }]
    };
  }
  return global.__softwebDB;
}

function norm(value) {
  return String(value == null ? '' : value).trim().toLowerCase().slice(0, 24);
}

function profile(user) {
  const store = db();
  const key = norm(user);
  if (!store.profiles[key]) store.profiles[key] = { displayName: '', bio: '' };
  return store.profiles[key];
}

function profileRead(user) {
  const store = db();
  return store.profiles[norm(user)] || { displayName: '', bio: '' };
}

function displayName(user) {
  const saved = profileRead(user).displayName;
  return saved || norm(user);
}

/* إشعار لمستخدم عن تفاعل مستخدم تاني معاه */
function notify(target, payload) {
  const store = db();
  const to = norm(target);
  const from = norm(payload && payload.from);
  if (!to || !from || to === from) return null;
  if (!Array.isArray(store.notifications[to])) store.notifications[to] = [];
  const item = {
    id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    type: (payload && payload.type) || 'info',
    from: from,
    text: String((payload && payload.text) || '').slice(0, 160),
    postId: String((payload && payload.postId) || ''),
    ts: new Date().toISOString(),
    read: false
  };
  store.notifications[to].unshift(item);
  if (store.notifications[to].length > MAX_NOTIFICATIONS) {
    store.notifications[to].length = MAX_NOTIFICATIONS;
  }
  return item;
}

module.exports = { db, norm, profile, profileRead, displayName, notify, MAX_NOTIFICATIONS, DEFAULT_USERS };
