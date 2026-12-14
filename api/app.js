// ============================================================
// SoftWeb — نقطة واحدة لكل الـ API (api/app.js)
// كل المسارات بتتصرف من الدالة الواحدة دي، فالذاكرة (global)
// بتتشارك بين المصادقة والمنشورات والرسائل والسوشيال.
// ============================================================

const { parse } = require('url');

const auth = require('./auth');
const posts = require('./posts');
const messages = require('./messages');
const social = require('./social');
const avatar = require('./avatar');

const ROUTES = {
  '/api/auth': auth,
  '/api/auth.js': auth,
  '/api/posts': posts,
  '/api/posts.js': posts,
  '/api/messages': messages,
  '/api/messages.js': messages,
  '/api/social': social,
  '/api/social.js': social,
  '/api/avatar': avatar,
  '/api/avatar.js': avatar
};

module.exports = async (req, res) => {
  const parsed = parse(req.url || '/', true);
  const path = String(parsed.pathname || '').replace(/\/+$/, '') || '/';
  req.query = Object.assign({}, parsed.query, req.query || {});

  const handler = ROUTES[path];
  if (!handler) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(404).json({ error: 'المسار غير موجود', path: path });
  }

  return handler(req, res);
};
