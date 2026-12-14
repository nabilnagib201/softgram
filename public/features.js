/* ============================================================
   SoftWeb — المميزات والأنظمة المساعدة (features.js)
   يعتمد على ui.js (window.SG) للاتصال بالسيرفر والتنسيقات
   ============================================================ */

const SGX = window.SG;

const readStore = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
};
const writeStore = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const me = () => (SGX ? SGX.user.get() : localStorage.getItem('currentUser') || '');

/* 0) طبقة السوشيال — المتابعات والإشعارات والمحفوظات والقصص على السيرفر */
const social = (SGX.social = {
  loaded: false,
  data: {
    profile: { displayName: '', bio: '' },
    following: [],
    followers: [],
    saved: [],
    notifications: [],
    stories: {},
    profiles: {}
  },

  async refresh() {
    const current = me();
    if (!current) { this.loaded = true; return this.data; }
    try {
      const data = await SGX.api('/api/social?action=bootstrap&user=' + encodeURIComponent(current));
      this.data.profile = data.profile || { displayName: '', bio: '' };
      this.data.following = data.following || [];
      this.data.followers = data.followers || [];
      this.data.saved = data.saved || [];
      this.data.notifications = data.notifications || [];
      this.data.stories = data.stories || {};
      this.data.profiles = data.profiles || {};
      /* صور البروفايل المرفوعة: السيرفر بيبعت نسخة صورة كل حساب */
      const photos = data.avatars || {};
      Object.keys(photos).forEach((user) => SGX.setPhoto(user, photos[user]));
      SGX.syncPhotos();
      this.loaded = true;
    } catch (err) {
      this.loaded = true;
    }
    return this.data;
  },

  async loadStories() {
    try {
      const data = await SGX.api('/api/social?action=stories');
      this.data.stories = data.stories || {};
    } catch (err) { /* مفيش نت */ }
    return this.data.stories;
  },

  name(user) {
    const key = String(user || '').toLowerCase();
    return this.data.profiles[key] || key;
  }
});

/* 1) البحث */
class SearchEngine {
  constructor() { this.history = readStore('searchHistory', []); }

  async search(query) {
    const q = String(query || '').trim();
    if (!q) return [];
    const posts = await SGX.api('/api/posts');
    const needle = q.toLowerCase();
    const results = posts.filter((post) => {
      const haystack = [post.user, post.caption]
        .concat((post.comments || []).map((c) => c.text))
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
    this.addToHistory(q);
    return results;
  }

  async searchUsers(query) {
    const q = String(query || '').trim();
    const data = await SGX.api('/api/social?action=users&q=' + encodeURIComponent(q) +
      '&current=' + encodeURIComponent(me()));
    return data.users || [];
  }

  addToHistory(query) {
    this.history = this.history.filter((item) => item !== query);
    this.history.unshift(query);
    if (this.history.length > 12) this.history.pop();
    writeStore('searchHistory', this.history);
  }

  getHistory() { return this.history; }
  clearHistory() { this.history = []; writeStore('searchHistory', this.history); }
}

/* 2) المتابعة — على السيرفر، فتشتغل من أي جهاز */
class FollowSystem {
  getFollowing() { return social.data.following || []; }
  getFollowers() { return social.data.followers || []; }
  isFollowing(user) { return this.getFollowing().includes(String(user || '').toLowerCase()); }

  async setFollowing(user, wantFollow) {
    const current = me();
    if (!current) { SGX.toast('سجل دخولك الأول', 'error'); return false; }
    const target = String(user || '').toLowerCase();
    if (!target) return false;
    if (current.toLowerCase() === target) { SGX.toast('مش ممكن تتابع نفسك 🙂', 'error'); return false; }
    const data = await SGX.api('/api/social?action=' + (wantFollow ? 'follow' : 'unfollow'), {
      method: 'POST', body: { current: current, target: target }
    });
    const list = this.getFollowing().filter((name) => name !== target);
    if (data.isFollowing) list.push(target);
    social.data.following = list;
    return !!data.isFollowing;
  }

  follow(user) { return this.setFollowing(user, true); }
  unfollow(user) { return this.setFollowing(user, false); }
  async toggle(user) {
    return this.setFollowing(user, !this.isFollowing(user));
  }
}

/* 3) الإشعارات — من السيرفر */
class NotificationSystem {
  getNotifications() { return social.data.notifications || []; }
  getUnreadCount() { return this.getNotifications().filter((note) => !note.read).length; }

  async refresh() {
    if (!me()) return [];
    const data = await SGX.api('/api/social?action=notifications&user=' + encodeURIComponent(me()));
    social.data.notifications = data.notifications || [];
    if (SGX) SGX.refreshBadges();
    return social.data.notifications;
  }

  async markAllAsRead() {
    if (!me()) return;
    this.getNotifications().forEach((note) => { note.read = true; });
    if (SGX) SGX.refreshBadges();
    try { await SGX.api('/api/social?action=read', { method: 'POST', body: { current: me() } }); }
    catch (err) { /* يحاول تاني بعدين */ }
  }

  markAsRead() { return this.markAllAsRead(); }

  async clearAll() {
    if (!me()) return;
    social.data.notifications = [];
    if (SGX) SGX.refreshBadges();
    try { await SGX.api('/api/social?action=clear-notifications', { method: 'POST', body: { current: me() } }); }
    catch (err) { /* تجاهل */ }
  }
}

/* 4) الهاشتاغات */
class HashtagSystem {
  constructor() { this.tags = readStore('hashtags', {}); }

  indexPost(postId, text) {
    const matches = String(text || '').match(/#[\w\u0600-\u06FF_]+/g);
    if (!matches) return;
    matches.forEach((tag) => {
      if (!this.tags[tag]) this.tags[tag] = [];
      if (!this.tags[tag].includes(postId)) this.tags[tag].push(postId);
    });
    writeStore('hashtags', this.tags);
  }

  getTrendingTags(limit) {
    return Object.keys(this.tags)
      .map((tag) => ({ tag: tag, count: this.tags[tag].length }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit || 8);
  }
}

/* 5) الإحصائيات */
class StatisticsSystem {
  async getStats() {
    const posts = await SGX.api('/api/posts');
    let likes = 0;
    let comments = 0;
    posts.forEach((post) => {
      likes += Array.isArray(post.likes) ? post.likes.length : (Number(post.likesCount) || 0);
      comments += post.commentCount != null ? Number(post.commentCount) : (post.comments || []).length;
    });
    return { totalPosts: posts.length, totalLikes: likes, totalComments: comments };
  }
}

/* 6) سجل النشاط */
class ActivityLogger {
  constructor() { this.activities = readStore('activities', []); }

  logActivity(type, details) {
    this.activities.unshift({ id: Date.now(), type: type, details: details, timestamp: new Date().toISOString() });
    if (this.activities.length > 50) this.activities.pop();
    writeStore('activities', this.activities);
  }
  getAll() { return this.activities; }
}

/* 7) الوضع الليلي/النهاري */
class DarkModeSystem {
  constructor() { this.enabled = (localStorage.getItem('sg_theme') || 'dark') === 'dark'; }
  toggleDarkMode() {
    if (SGX) SGX.theme.toggle();
    this.enabled = (localStorage.getItem('sg_theme') || 'dark') === 'dark';
  }
  apply() { if (SGX) SGX.theme.apply(SGX.theme.get()); }
}

/* 8) تصدير نسخة احتياطية */
class ExportSystem {
  async exportJSON() {
    const posts = await SGX.api('/api/posts');
    const backup = {
      exportedAt: new Date().toISOString(),
      posts: posts,
      following: social.data.following,
      saved: social.data.saved,
      activities: readStore('activities', [])
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'softweb-backup-' + Date.now() + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/* 9) المحفوظات — على السيرفر */
class SaveSystem {
  getSavedIds() { return social.data.saved || []; }
  isSaved(postId) { return this.getSavedIds().includes(String(postId)); }

  async toggleSave(postId) {
    if (!me()) { SGX.toast('سجل دخولك الأول', 'error'); return false; }
    const data = await SGX.api('/api/social?action=save', {
      method: 'POST', body: { current: me(), postId: String(postId) }
    });
    social.data.saved = data.savedIds || [];
    return !!data.saved;
  }
}

/* 10) القصص اليومية — على السيرفر، فبتظهر لكل الناس */
class StoriesSystem {
  getActiveStories() {
    const all = social.data.stories || {};
    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const out = {};
    Object.keys(all).forEach((user) => {
      const items = (all[user] || []).filter((story) => now - Number(story.ts || 0) < day);
      if (items.length) out[user] = items;
    });
    return out;
  }

  async addStory(imageSrc) {
    const user = me();
    if (!user) return null;
    const data = await SGX.api('/api/social?action=story', {
      method: 'POST', body: { current: user, src: imageSrc }
    });
    social.data.stories = data.stories || social.data.stories;
    return data.story;
  }
}

/* 11) مؤشر الكتابة */
class TypingIndicator {
  constructor() { this.typingUsers = new Set(); }
  setUserTyping(username, isTyping) {
    if (isTyping) this.typingUsers.add(username); else this.typingUsers.delete(username);
    this.updateUI();
  }
  updateUI() {
    const el = document.getElementById('typing-indicator');
    if (!el) return;
    if (this.typingUsers.size) {
      el.textContent = '✍️ ' + Array.from(this.typingUsers).join('، ') + ' بيكتب...';
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  }
}

/* 12) التفاعلات */
class ReactionSystem {
  constructor() { this.reactions = readStore('postReactions', {}); }
  addReaction(postId, emoji) {
    if (!this.reactions[postId]) this.reactions[postId] = {};
    this.reactions[postId][me() || 'ضيف'] = emoji;
    writeStore('postReactions', this.reactions);
  }
  getReactionCounts(postId) {
    const counts = {};
    Object.values(this.reactions[postId] || {}).forEach((emoji) => {
      counts[emoji] = (counts[emoji] || 0) + 1;
    });
    return counts;
  }
}

/* 13) شارات التوثيق */
class VerificationSystem {
  list(kind) {
    const source = (SGX.badges && SGX.badges[kind]) || [];
    return source.map((name) => String(name).toLowerCase());
  }
  isAdmin(username) {
    const key = String(username || '').toLowerCase();
    return !!key && this.list('admins').indexOf(key) !== -1;
  }
  isVerified(username) {
    const key = String(username || '').toLowerCase();
    if (!key) return null;
    if (this.isAdmin(key)) return 'gold';
    if (this.list('verified').indexOf(key) !== -1) return 'blue';
    return null;
  }
  getBadgeHtml(username) {
    const key = String(username || '').toLowerCase();
    if (!key) return '';
    const out = [];
    if (this.isAdmin(key)) {
      out.push('<span class="badge-ver gold" title="أدمن">' + SGX.icon('crown') + '</span>');
    }
    if (this.list('verified').indexOf(key) !== -1) {
      out.push('<span class="badge-ver" title="حساب موثق">' + SGX.icon('verified') + '</span>');
    }
    return out.join('');
  }
}

/* 14) الرسائل المباشرة */
class DirectMessages {
  constructor() { this.cache = readStore('dmCache', {}); }

  key(a, b) { return [a, b].sort().join('~'); }

  getConversation(other) { return this.cache[this.key(me(), other)] || []; }

  conversations() {
    const current = me();
    const seen = {};
    Object.keys(this.cache).forEach((key) => {
      const parts = key.split('~');
      if (!parts.includes(current)) return;
      const other = parts.find((p) => p !== current);
      const rows = this.cache[key] || [];
      const last = rows[rows.length - 1];
      seen[other] = { user: other, last: last ? last.text : '', ts: last ? last.ts : '' };
    });
    return Object.values(seen).sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
  }

  async refresh(other) {
    const current = me();
    if (!current || !other) return [];
    const rows = await SGX.api('/api/messages?user1=' + encodeURIComponent(current) + '&user2=' + encodeURIComponent(other));
    this.cache[this.key(current, other)] = rows;
    writeStore('dmCache', this.cache);
    return rows;
  }

  async send(to, text) {
    const current = me();
    const data = await SGX.api('/api/messages', { method: 'POST', body: { from: current, to: to, text: text } });
    const key = this.key(current, to);
    if (!this.cache[key]) this.cache[key] = [];
    this.cache[key].push(data.message);
    writeStore('dmCache', this.cache);
    return data.message;
  }
}

/* 15) Trending + توصيات (تستخدمها صفحة الاكتشاف) */
class TrendingSystem {
  async getTrendingPosts(limit) {
    const posts = await SGX.api('/api/posts');
    return posts
      .map((post) => ({
        post: post,
        score: (Array.isArray(post.likes) ? post.likes.length : (Number(post.likesCount) || 0)) +
          (post.commentCount != null ? Number(post.commentCount) : (post.comments || []).length) * 2
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit || 5)
      .map((item) => item.post);
  }
}

class RecommendationSystem {
  async getRecommendedUsers() {
    const data = await SGX.api('/api/social?action=users&current=' + encodeURIComponent(me()));
    return (data.users || []).slice(0, 8);
  }
}

/* ---------------- التهيئة ---------------- */
const searchEngine = new SearchEngine();
const followSystem = new FollowSystem();
const notificationSystem = new NotificationSystem();
const hashtags = new HashtagSystem();
const statistics = new StatisticsSystem();
const activityLogger = new ActivityLogger();
const darkMode = new DarkModeSystem();
const exportData = new ExportSystem();
const saveSystem = new SaveSystem();
const storiesSystem = new StoriesSystem();
const typingIndicator = new TypingIndicator();
const reactionSystem = new ReactionSystem();
const verificationSystem = new VerificationSystem();
const directMessages = new DirectMessages();
const trending = new TrendingSystem();
const recommendations = new RecommendationSystem();
