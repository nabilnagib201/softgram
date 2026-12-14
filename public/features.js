/* ============================================================
   SoftGram — المميزات والأنظمة المساعدة (features.js)
   يعتمد على ui.js (window.SG) للاتصال بالسيرفر والتنسيقات
   ============================================================ */

const SGX = window.SG;

const readStore = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
};
const writeStore = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const me = () => (SGX ? SGX.user.get() : localStorage.getItem('currentUser') || '');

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

  addToHistory(query) {
    this.history = this.history.filter((item) => item !== query);
    this.history.unshift(query);
    if (this.history.length > 12) this.history.pop();
    writeStore('searchHistory', this.history);
  }

  getHistory() { return this.history; }
  clearHistory() { this.history = []; writeStore('searchHistory', this.history); }
}

/* 2) المتابعة */
class FollowSystem {
  constructor() {
    this.followers = readStore('followers', {});
    this.following = readStore('following', {});
  }

  getFollowers(user) { return this.followers[user] || []; }
  getFollowing(user) { return this.following[user] || []; }
  isFollowing(user) { return this.getFollowing(me()).includes(user); }

  follow(username) {
    const current = me();
    if (!current) { SGX.toast('سجل دخولك الأول', 'error'); return false; }
    if (current === username) { SGX.toast('مش ممكن تتابع نفسك 🙂', 'error'); return false; }

    if (!this.following[current]) this.following[current] = [];
    if (!this.followers[username]) this.followers[username] = [];

    if (this.following[current].includes(username)) return false;
    this.following[current].push(username);
    this.followers[username].push(current);
    this.save();
    notificationSystem.addNotification(username, 'قام @' + current + ' بمتابعتك', 'follow');
    return true;
  }

  unfollow(username) {
    const current = me();
    this.following[current] = this.getFollowing(current).filter((u) => u !== username);
    this.followers[username] = this.getFollowers(username).filter((u) => u !== current);
    this.save();
  }

  toggle(username) {
    if (this.isFollowing(username)) { this.unfollow(username); return false; }
    return this.follow(username);
  }

  save() {
    writeStore('followers', this.followers);
    writeStore('following', this.following);
  }
}

/* 3) الإشعارات (محلية لكل حساب على نفس الجهاز) */
class NotificationSystem {
  constructor() { this.notifications = readStore('notifications', {}); }

  addNotification(username, text, type) {
    if (!username) return;
    if (!this.notifications[username]) this.notifications[username] = [];
    this.notifications[username].unshift({
      id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      text: text,
      type: type || 'info',
      read: false,
      timestamp: new Date().toISOString()
    });
    if (this.notifications[username].length > 60) this.notifications[username].pop();
    writeStore('notifications', this.notifications);
    if (SGX) SGX.refreshBadges();
  }

  getNotifications(username) { return this.notifications[username || me()] || []; }
  getUnreadCount(username) { return this.getNotifications(username).filter((n) => !n.read).length; }

  markAsRead(username) {
    const key = username || me();
    (this.notifications[key] || []).forEach((n) => { n.read = true; });
    writeStore('notifications', this.notifications);
    if (SGX) SGX.refreshBadges();
  }
  markAllAsRead() { this.markAsRead(); }

  clearAll(username) {
    const key = username || me();
    this.notifications[key] = [];
    writeStore('notifications', this.notifications);
    if (SGX) SGX.refreshBadges();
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
      likes += Array.isArray(post.likes) ? post.likes.length : Number(post.likes) || 0;
      comments += (post.comments || []).length;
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
      following: readStore('following', {}),
      activities: readStore('activities', [])
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'softgram-backup-' + Date.now() + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/* 9) المحفوظات */
class SaveSystem {
  constructor() { this.savedIds = readStore('savedPosts', []); }
  toggleSave(postId) {
    if (this.savedIds.includes(postId)) this.savedIds = this.savedIds.filter((id) => id !== postId);
    else this.savedIds.push(postId);
    writeStore('savedPosts', this.savedIds);
    return this.savedIds.includes(postId);
  }
  isSaved(postId) { return this.savedIds.includes(postId); }
}

/* 10) القصص اليومية */
class StoriesSystem {
  constructor() { this.stories = readStore('stories', {}); }

  addStory(imageSrc) {
    const user = me() || 'ضيف';
    if (!this.stories[user]) this.stories[user] = [];
    this.stories[user].push({ id: 'st_' + Date.now(), src: imageSrc, timestamp: Date.now() });
    this.save();
    if (typeof activityLogger !== 'undefined') activityLogger.logActivity('story', 'قصة جديدة');
  }

  getActiveStories() {
    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();
    Object.keys(this.stories).forEach((user) => {
      this.stories[user] = this.stories[user].filter((s) => now - s.timestamp < day);
      if (!this.stories[user].length) delete this.stories[user];
    });
    this.save();
    return this.stories;
  }

  save() { writeStore('stories', this.stories); }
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
  constructor() {
    this.verifiedUsers = { admin: 'gold', nabil: 'blue', developer: 'blue' };
  }
  isVerified(username) { return this.verifiedUsers[username] || null; }
  getBadgeHtml(username) {
    const type = this.isVerified(username);
    if (type === 'gold') return '<span class="badge-ver gold" title="حساب المطوّر">' + SGX.icon('crown') + '</span>';
    if (type === 'blue') return '<span class="badge-ver" title="حساب موثق">' + SGX.icon('verified') + '</span>';
    return '';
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
        score: (Array.isArray(post.likes) ? post.likes.length : Number(post.likes) || 0) + (post.comments || []).length * 2
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit || 5)
      .map((item) => item.post);
  }
}

class RecommendationSystem {
  async getRecommendedUsers() {
    const posts = await SGX.api('/api/posts');
    const current = me();
    const counts = {};
    posts.forEach((post) => {
      if (!post.user || post.user === current) return;
      counts[post.user] = (counts[post.user] || 0) + 1;
    });
    ['admin', 'nabil'].forEach((seed) => {
      if (seed !== current && !counts[seed]) counts[seed] = 1;
    });
    return Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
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
