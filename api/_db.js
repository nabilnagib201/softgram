// ============================================================
// SoftWeb — قاعدة البيانات (api/_db.js)
// Postgres حقيقي (Neon) بدل الذاكرة المؤقتة. الملف ده مش مسار
// لوحده، بيستورده api/auth.js و api/posts.js و api/social.js
// و api/messages.js.
// ============================================================

const { Pool } = require('pg');
const crypto = require('crypto');

const DEFAULT_USERS = ['admin', 'nabil'];
const MAX_POSTS = 300;
const MAX_MESSAGES = 500;
const MAX_NOTIFICATIONS = 80;
const STORY_HOURS = 24;

const RAW_URL = String(process.env.DATABASE_URL || '').trim();

/* بنشيل الباراميترز اللي مش محتاجينها وبنظبط الـ SSL بنفسنا */
function cleanUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    parsed.search = '';
    return parsed.toString();
  } catch (err) {
    return url.split('?')[0];
  }
}

const CONNECTION = cleanUrl(RAW_URL);

let pool = null;

function hasDb() {
  return Boolean(CONNECTION);
}

function getPool() {
  if (!CONNECTION) throw new Error('DATABASE_URL مش متظبط');
  if (!pool) {
    pool = new Pool({
      connectionString: CONNECTION,
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 15000,
      ssl: { rejectUnauthorized: false }
    });
    pool.on('error', () => { /* اتصال ساكت اتقفل — الـ pool بيفتح واحد جديد */ });
  }
  return pool;
}

async function query(text, params) {
  return getPool().query(text, params);
}

function hashPassword(password) {
  return crypto.createHash('sha256').update('softweb::' + String(password)).digest('hex');
}

function norm(value) {
  return String(value == null ? '' : value).trim().toLowerCase().slice(0, 24);
}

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

/* التاريخ بنفس شكل التطبيق القديم: 2026-07-04T18:45:00.000Z */
function iso(value) {
  if (!value) return new Date().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  username text PRIMARY KEY,
  pass_hash text NOT NULL,
  joined timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  username text PRIMARY KEY,
  display_name text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS posts (
  id text PRIMARY KEY,
  username text NOT NULL,
  src text NOT NULL DEFAULT '',
  caption text NOT NULL DEFAULT '',
  shares_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS posts_created_idx ON posts (created_at DESC);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id text NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  username text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, username)
);

CREATE TABLE IF NOT EXISTS post_comments (
  id bigserial PRIMARY KEY,
  post_id text NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  username text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS post_comments_post_idx ON post_comments (post_id, created_at);

CREATE TABLE IF NOT EXISTS follows (
  follower text NOT NULL,
  target text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower, target)
);
CREATE INDEX IF NOT EXISTS follows_target_idx ON follows (target);

CREATE TABLE IF NOT EXISTS saves (
  username text NOT NULL,
  post_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (username, post_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id text PRIMARY KEY,
  username text NOT NULL,
  from_user text NOT NULL,
  type text NOT NULL DEFAULT 'info',
  body text NOT NULL DEFAULT '',
  post_id text NOT NULL DEFAULT '',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (username, created_at DESC);

CREATE TABLE IF NOT EXISTS stories (
  id text PRIMARY KEY,
  username text NOT NULL,
  src text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stories_user_idx ON stories (username, created_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id text PRIMARY KEY,
  from_user text NOT NULL,
  to_user text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_created_idx ON messages (created_at);
`;

const SEED_POSTS = [
  {
    id: 'post_3',
    user: 'nabil',
    src: 'https://images.unsplash.com/photo-1516116216624-53e697fedbea?w=900&q=80',
    caption: 'أول تجربة ليا في تصميم واجهات 🎨 #تصميم',
    likes: ['admin'],
    comments: [{ user: 'admin', text: 'شغل نظيف جدًا 👏', timestamp: '2026-07-04T19:02:00.000Z' }],
    timestamp: '2026-07-04T18:45:00.000Z'
  },
  {
    id: 'post_2',
    user: 'admin',
    src: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=900&q=80',
    caption: 'أسبوع كامل كود بدون أعطال 😌 #برمجة',
    likes: ['nabil'],
    comments: [],
    timestamp: '2026-07-04T18:38:00.000Z'
  },
  {
    id: 'post_1',
    user: 'admin',
    src: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=900&q=80',
    caption: 'التصميم الجديد الفخم لـ SoftWeb 🌟',
    likes: [],
    comments: [{ user: 'nabil', text: 'استايل رائع جدًا!', timestamp: '2026-07-04T18:30:15.000Z' }],
    timestamp: '2026-07-04T18:30:15.000Z'
  }
];

async function seed() {
  const users = await query('SELECT count(*)::int AS n FROM users');
  if (users.rows[0].n === 0) {
    for (const name of DEFAULT_USERS) {
      await query(
        'INSERT INTO users (username, pass_hash) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING',
        [name, hashPassword('123')]
      );
    }
  }

  const posts = await query('SELECT count(*)::int AS n FROM posts');
  if (posts.rows[0].n === 0) {
    for (const post of SEED_POSTS) {
      await query(
        'INSERT INTO posts (id, username, src, caption, created_at) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING',
        [post.id, post.user, post.src, post.caption, post.timestamp]
      );
      for (const liker of post.likes) {
        await query(
          'INSERT INTO post_likes (post_id, username, created_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
          [post.id, liker, post.timestamp]
        );
      }
      for (const comment of post.comments) {
        await query(
          'INSERT INTO post_comments (post_id, username, body, created_at) VALUES ($1, $2, $3, $4)',
          [post.id, comment.user, comment.text, comment.timestamp]
        );
      }
    }
  }
}

let ready = null;

/* بتتنفذ مرة واحدة في كل نسخة من الدالة: بتبني الجداول وبتزرع البيانات الأولية */
function readyDb() {
  if (!ready) {
    ready = (async () => {
      await query(SCHEMA);
      await seed();
      return true;
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

module.exports = {
  query,
  readyDb,
  hasDb,
  hashPassword,
  norm,
  text,
  body,
  iso,
  DEFAULT_USERS,
  MAX_POSTS,
  MAX_MESSAGES,
  MAX_NOTIFICATIONS,
  STORY_HOURS
};
