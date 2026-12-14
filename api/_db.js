// ============================================================
// SoftWeb — قاعدة البيانات (api/_db.js)
// Postgres حقيقي (Neon) بدل الذاكرة المؤقتة. الملف ده مش مسار
// لوحده، بيستورده api/auth.js و api/posts.js و api/social.js
// و api/messages.js.
// ============================================================

const { Pool } = require('pg');
const crypto = require('crypto');

const DEFAULT_USERS = [];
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
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS users_admin_idx ON users (is_admin) WHERE is_admin;

CREATE TABLE IF NOT EXISTS meta (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT ''
);
INSERT INTO meta (key, value) VALUES ('next_burst_at', '2000-01-01T00:00:00Z')
  ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS profiles (
  username text PRIMARY KEY,
  display_name text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
/* صورة البروفايل المرفوعة: بتتخزن كنص صغير (data URL) بعد تصغيرها في المتصفح،
   والنسخة avatar_v بتتغير مع كل رفع عشان الكاش في المتصفح يتجدد */
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar text NOT NULL DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar_v text NOT NULL DEFAULT '';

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
/* الرد على رد: عمود بيشاور على الرد الأصلي، واسم صاحبه عشان يتعرض من غير join */
ALTER TABLE post_comments ADD COLUMN IF NOT EXISTS reply_to bigint;
ALTER TABLE post_comments ADD COLUMN IF NOT EXISTS reply_user text NOT NULL DEFAULT '';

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

/* طبع كل حساب تجريبي: اهتمام وأسلوب كلام وساعة نشاط مفضلة */
CREATE TABLE IF NOT EXISTS personas (
  username text PRIMARY KEY,
  topic text NOT NULL DEFAULT 'life',
  activity smallint NOT NULL DEFAULT 0,
  peak smallint NOT NULL DEFAULT 20,
  tone text NOT NULL DEFAULT 'casual',
  verbosity smallint NOT NULL DEFAULT 1,
  typo real NOT NULL DEFAULT 0,
  emoji smallint NOT NULL DEFAULT 1,
  off_day smallint NOT NULL DEFAULT -1
);
CREATE INDEX IF NOT EXISTS personas_activity_idx ON personas (activity, topic);

/* عدد المتابعين محفوظ على الحساب نفسه عشان البحث والاستكشاف يفضلوا سريعين
   مهما زاد عدد الحسابات */
ALTER TABLE users ADD COLUMN IF NOT EXISTS followers_count integer NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS users_followers_idx ON users (followers_count DESC);

CREATE OR REPLACE FUNCTION softweb_follow_count() RETURNS trigger AS $fn$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE users SET followers_count = followers_count + 1 WHERE username = NEW.target;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE users SET followers_count = GREATEST(followers_count - 1, 0) WHERE username = OLD.target;
  END IF;
  RETURN NULL;
END;
$fn$ LANGUAGE plpgsql;

DO $do$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'follows_count_change') THEN
    CREATE TRIGGER follows_count_change AFTER INSERT OR DELETE ON follows
      FOR EACH ROW EXECUTE FUNCTION softweb_follow_count();
  END IF;
END;
$do$;

/* فهارس بتخلي القراءة سريعة مع أي عدد من الحسابات حساب */
CREATE INDEX IF NOT EXISTS posts_user_created_idx ON posts (username, created_at DESC);
CREATE INDEX IF NOT EXISTS post_likes_post_idx ON post_likes (post_id);
CREATE INDEX IF NOT EXISTS post_comments_post_idx2 ON post_comments (post_id, created_at);
CREATE INDEX IF NOT EXISTS follows_follower_idx ON follows (follower, created_at);
CREATE INDEX IF NOT EXISTS messages_to_created_idx ON messages (to_user, created_at DESC);
CREATE INDEX IF NOT EXISTS stories_created_idx ON stories (created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_user_created_idx ON notifications (username, created_at DESC);

/* محاولات الدخول: محفوظة في الداتابيز مش في ذاكرة الدالة، عشان
   السيرفر بيعيد التشغيل وكل نسخة ليها ذاكرة لوحدها */
CREATE TABLE IF NOT EXISTS login_attempts (
  key text PRIMARY KEY,
  fails integer NOT NULL DEFAULT 0,
  first_at timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz
);
CREATE INDEX IF NOT EXISTS login_attempts_first_idx ON login_attempts (first_at);
`;

/* مفيش حسابات أو منشورات افتراضية: الحسابات بتتزرع مرة واحدة بسكربت
   التهيئة، والنشاط الخفيف بييجي من api/_bots.js. عشان كده مسح
   المستخدمين مايرجعهمش تاني مع أول تشغيل. */
async function seed() {
  return true;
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
