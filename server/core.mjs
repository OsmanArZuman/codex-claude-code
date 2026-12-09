import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'

export function fail(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode })
}

export function blocked(db, a, b) {
  return Boolean(db.prepare('SELECT 1 FROM blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)').get(a, b, b, a))
}

export function publicProfile(row) {
  return {
    id: row.id, username: row.username, displayName: row.display_name, bio: row.bio,
    interests: JSON.parse(row.interests), avatar: row.avatar, github: row.github,
    learningLevel: row.share_learning ? row.learning_level : null,
    lessonCount: row.share_learning ? row.lesson_count : null,
  }
}

export function account(row) {
  return { ...publicProfile(row), dmPolicy: row.dm_policy, shareLearning: Boolean(row.share_learning), role: row.role }
}

export function notify(db, recipient, actor, kind, targetId) {
  if (recipient === actor || blocked(db, recipient, actor)) return
  db.prepare(`INSERT INTO notifications(user_id,actor_id,kind,target_id) VALUES (?,?,?,?)
    ON CONFLICT(user_id,actor_id,kind,target_id) DO UPDATE SET seen=0,created_at=CURRENT_TIMESTAMP`).run(recipient, actor, kind, targetId)
}

export const schema = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  interests TEXT NOT NULL DEFAULT '[]',
  avatar TEXT NOT NULL DEFAULT 'code',
  github TEXT NOT NULL DEFAULT '',
  share_learning INTEGER NOT NULL DEFAULT 0 CHECK(share_learning IN (0,1)),
  learning_level INTEGER,
  lesson_count INTEGER,
  dm_policy TEXT NOT NULL DEFAULT 'none' CHECK(dm_policy IN ('none','mutual')),
  role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('member','admin','moderator')),
  disabled INTEGER NOT NULL DEFAULT 0 CHECK(disabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS follows (
  follower_id INTEGER NOT NULL REFERENCES users(id),
  followed_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(follower_id,followed_id),
  CHECK(follower_id<>followed_id)
);
CREATE INDEX IF NOT EXISTS follows_followed ON follows(followed_id);
CREATE TABLE IF NOT EXISTS blocks (
  blocker_id INTEGER NOT NULL REFERENCES users(id),
  blocked_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(blocker_id,blocked_id),
  CHECK(blocker_id<>blocked_id)
);
CREATE INDEX IF NOT EXISTS blocks_blocked ON blocks(blocked_id);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  actor_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id,actor_id,kind,target_id)
);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications(user_id,id DESC);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY,
  reporter_id INTEGER NOT NULL REFERENCES users(id),
  owner_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  excerpt TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','dismissed')),
  action TEXT,
  resolved_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(reporter_id,type,target_id)
);
CREATE INDEX IF NOT EXISTS reports_status ON reports(status,id DESC);
CREATE TABLE IF NOT EXISTS account_requests (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`

const scryptAsync = promisify(scrypt)
const options = { N: 32768, r: 8, p: 3, maxmem: 40 * 1024 * 1024 }
const dummy = 'MDAwMDAwMDAwMDAwMDAwMA:MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA'
let hashing = 0

async function derive(password, salt) {
  if (hashing >= 4) fail(429, 'Hesap işlemleri yoğun. Biraz sonra tekrar dene.')
  hashing++
  try { return await scryptAsync(password, salt, 32, options) }
  finally { hashing-- }
}

export async function hashPassword(password) {
  const salt = randomBytes(16)
  return salt.toString('base64url') + ':' + (await derive(password, salt)).toString('base64url')
}

export async function checkPassword(password, hash) {
  const [salt, digest] = (hash || dummy).split(':').map(value => Buffer.from(value, 'base64url'))
  const tested = await derive(password, salt)
  return Boolean(hash) && digest.length === tested.length && timingSafeEqual(tested, digest)
}

export const tokenHash = value => createHash('sha256').update(value).digest('hex')

export function safeCode(actual, expected) {
  if (typeof actual !== 'string' || typeof expected !== 'string') return false
  return timingSafeEqual(Buffer.from(tokenHash(actual), 'hex'), Buffer.from(tokenHash(expected), 'hex'))
}

export function string(value, title, min, max) {
  if (typeof value !== 'string') fail(400, title + ' geçersiz.')
  const clean = value.normalize('NFC').trim()
  if (clean.length < min || clean.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(clean)) fail(400, title + ' geçersiz.')
  return clean
}

export function positiveId(value) {
  if (typeof value === 'string' && !/^\d{1,15}$/.test(value)) fail(400, 'Kimlik geçersiz.')
  if (typeof value !== 'number' && typeof value !== 'string') fail(400, 'Kimlik geçersiz.')
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id < 1) fail(400, 'Kimlik geçersiz.')
  return id
}
