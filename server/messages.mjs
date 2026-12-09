import { blocked, fail, notify, positiveId, publicProfile } from './core.mjs'

const threadPageSize = 50
const messagePageSize = 40
const messageLimit = 1000
const maxId = Number.MAX_SAFE_INTEGER

export const messageSchema = `
CREATE TABLE IF NOT EXISTS dm_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  user_low INTEGER GENERATED ALWAYS AS (min(sender_id, recipient_id)) STORED,
  user_high INTEGER GENERATED ALWAYS AS (max(sender_id, recipient_id)) STORED,
  CHECK (sender_id <> recipient_id)
);
CREATE INDEX IF NOT EXISTS dm_messages_pair ON dm_messages(user_low, user_high, id);
CREATE INDEX IF NOT EXISTS dm_messages_inbox ON dm_messages(recipient_id, sender_id, id);
CREATE INDEX IF NOT EXISTS dm_messages_rate ON dm_messages(sender_id, created_at);

CREATE TABLE IF NOT EXISTS dm_threads (
  user_low INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_high INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_message_id INTEGER NOT NULL REFERENCES dm_messages(id) ON DELETE CASCADE,
  PRIMARY KEY (user_low, user_high),
  CHECK (user_low < user_high)
);
CREATE INDEX IF NOT EXISTS dm_threads_low ON dm_threads(user_low, last_message_id);
CREATE INDEX IF NOT EXISTS dm_threads_high ON dm_threads(user_high, last_message_id);

CREATE TABLE IF NOT EXISTS dm_reads (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  peer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  through_id INTEGER NOT NULL REFERENCES dm_messages(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, peer_id),
  CHECK (user_id <> peer_id)
);
`

function beforeCursor(query) {
  return query?.has('before') ? positiveId(query.get('before')) : maxId
}

function participant(row) {
  const { id, username, displayName, avatar } = publicProfile(row)
  return { id, username, displayName, avatar }
}

function isoDate(seconds) {
  return new Date(seconds * 1000).toISOString()
}

function message(row) {
  return { id: row.id, senderId: row.sender_id, body: row.body, createdAt: isoDate(row.created_at) }
}

function permitted(db, actorId, peerId) {
  return Boolean(db.prepare(`
    SELECT 1
    FROM users sender
    JOIN users recipient ON recipient.id = ? AND recipient.disabled = 0 AND recipient.dm_policy = 'mutual'
    WHERE sender.id = ? AND sender.disabled = 0 AND sender.dm_policy = 'mutual'
      AND EXISTS (SELECT 1 FROM follows WHERE follower_id = sender.id AND followed_id = recipient.id)
      AND EXISTS (SELECT 1 FROM follows WHERE follower_id = recipient.id AND followed_id = sender.id)
  `).get(peerId, actorId))
}

function activePeer(db, actorId, peerId) {
  if (actorId === peerId || blocked(db, actorId, peerId)) fail(404, 'Konuşma bulunamadı.')
  const peer = db.prepare('SELECT * FROM users WHERE id = ? AND disabled = 0').get(peerId)
  if (!peer) fail(404, 'Konuşma bulunamadı.')
  return peer
}

const noBlock = `
  NOT EXISTS (
    SELECT 1 FROM blocks b
    WHERE (b.blocker_id = $owner AND b.blocked_id = peer.id)
       OR (b.blocker_id = peer.id AND b.blocked_id = $owner)
  )
`

function inbox({ db, user, query }) {
  const owner = user.id
  const rows = db.prepare(`
    SELECT peer.*, t.last_message_id, last.created_at AS updated_at,
      (SELECT COUNT(*) FROM dm_messages incoming
       WHERE incoming.recipient_id = $owner AND incoming.sender_id = peer.id
         AND incoming.id > COALESCE(r.through_id, 0)) AS unread_count
    FROM dm_threads t
    JOIN users peer ON peer.id = CASE WHEN t.user_low = $owner THEN t.user_high ELSE t.user_low END
    JOIN dm_messages last ON last.id = t.last_message_id
    LEFT JOIN dm_reads r ON r.user_id = $owner AND r.peer_id = peer.id
    WHERE (t.user_low = $owner OR t.user_high = $owner)
      AND t.last_message_id < $before AND peer.disabled = 0 AND ${noBlock}
    ORDER BY t.last_message_id DESC LIMIT ${threadPageSize + 1}
  `).all({ $owner: owner, $before: beforeCursor(query) })
  const more = rows.length > threadPageSize
  const threads = rows.slice(0, threadPageSize).map(row => ({
    peer: participant(row), updatedAt: isoDate(row.updated_at), unread: row.unread_count, lastMessageId: row.last_message_id,
  }))
  const { unread } = db.prepare(`
    SELECT COUNT(*) AS unread
    FROM dm_messages incoming
    JOIN users peer ON peer.id = incoming.sender_id
    LEFT JOIN dm_reads r ON r.user_id = $owner AND r.peer_id = peer.id
    WHERE incoming.recipient_id = $owner AND incoming.id > COALESCE(r.through_id, 0)
      AND peer.disabled = 0 AND ${noBlock}
  `).get({ $owner: owner })
  return { threads, unread, nextBefore: more ? threads.at(-1).lastMessageId : null }
}

function history({ db, user, query }, peerId) {
  const peer = activePeer(db, user.id, peerId)
  const [low, high] = [Math.min(user.id, peerId), Math.max(user.id, peerId)]
  const rows = db.prepare(`
    SELECT id, sender_id, body, created_at FROM dm_messages
    WHERE user_low = ? AND user_high = ? AND id < ?
    ORDER BY id DESC LIMIT ${messagePageSize + 1}
  `).all(low, high, beforeCursor(query))
  const more = rows.length > messagePageSize
  const messages = rows.slice(0, messagePageSize).reverse().map(message)
  return { peer: participant(peer), messages, nextBefore: more ? messages[0].id : null, canSend: permitted(db, user.id, peerId) }
}

function savepoint(db, operation) {
  db.exec('SAVEPOINT academy_dm')
  try {
    const result = operation()
    db.exec('RELEASE academy_dm')
    return result
  } catch (error) {
    db.exec('ROLLBACK TO academy_dm; RELEASE academy_dm')
    throw error
  }
}

function messageBody(value) {
  if (typeof value !== 'string') fail(400, 'Bir mesaj yaz.')
  const text = value.trim()
  if (!text || [...text].length > messageLimit || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) {
    fail(400, 'Mesaj 1–1000 karakter olmalı ve geçerli metin içermeli.')
  }
  return text
}

function send({ db, user, body }, peerId) {
  const text = messageBody(body?.body)
  return savepoint(db, () => {
    activePeer(db, user.id, peerId)
    if (!permitted(db, user.id, peerId)) fail(403, 'Mesaj için birbirinizi takip etmeli ve ikiniz de mesajlara izin vermelisiniz.')
    const { burst, hourly } = db.prepare(`
      SELECT COUNT(*) AS hourly, COUNT(*) FILTER (WHERE created_at >= unixepoch() - 10) AS burst
      FROM dm_messages WHERE sender_id = ? AND created_at >= unixepoch() - 3600
    `).get(user.id)
    if (burst >= 6 || hourly >= 60) fail(429, 'Çok hızlı mesaj gönderiyorsun. Biraz sonra tekrar dene.')
    const row = db.prepare(`
      INSERT INTO dm_messages (sender_id, recipient_id, body) VALUES (?, ?, ?)
      RETURNING id, sender_id, body, created_at, user_low, user_high
    `).get(user.id, peerId, text)
    db.prepare(`
      INSERT INTO dm_threads (user_low, user_high, last_message_id) VALUES (?, ?, ?)
      ON CONFLICT (user_low, user_high) DO UPDATE SET last_message_id = excluded.last_message_id
    `).run(row.user_low, row.user_high, row.id)
    notify(db, peerId, user.id, 'message', user.id)
    return { message: message(row) }
  })
}

function read({ db, user, body }, peerId) {
  const throughId = positiveId(body?.throughId)
  return savepoint(db, () => {
    activePeer(db, user.id, peerId)
    const [low, high] = [Math.min(user.id, peerId), Math.max(user.id, peerId)]
    const match = db.prepare('SELECT 1 FROM dm_messages WHERE id = ? AND user_low = ? AND user_high = ?').get(throughId, low, high)
    if (!match) fail(404, 'Okuma konumu bulunamadı.')
    const cursor = db.prepare(`
      INSERT INTO dm_reads (user_id, peer_id, through_id) VALUES (?, ?, ?)
      ON CONFLICT (user_id, peer_id) DO UPDATE SET through_id = max(through_id, excluded.through_id)
      RETURNING through_id
    `).get(user.id, peerId, throughId)
    return { readThroughId: cursor.through_id }
  })
}

export function handleMessages(ctx) {
  const { method, parts } = ctx
  if (parts[0] !== 'messages') return
  if (parts.length === 1 && method === 'GET') return inbox(ctx)
  if (parts.length === 2 && method === 'GET') return history(ctx, positiveId(parts[1]))
  if (parts.length === 2 && method === 'POST') return send(ctx, positiveId(parts[1]))
  if (parts.length === 3 && parts[2] === 'read' && method === 'POST') return read(ctx, positiveId(parts[1]))
}

export function reportableMessage({ db, user }, type, id) {
  if (type !== 'message' || !user) return null
  let messageId
  try { messageId = positiveId(id) } catch { return null }
  // Keep an explicit report available after blocking so people can act on past abuse.
  const row = db.prepare(`
    SELECT sender_id, substr(body, 1, 300) AS excerpt
    FROM dm_messages
    WHERE id = ? AND (sender_id = ? OR recipient_id = ?)
  `).get(messageId, user.id, user.id)
  return row ? { ownerId: row.sender_id, excerpt: row.excerpt } : null
}
