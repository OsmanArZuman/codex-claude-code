import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { schema } from '../server/core.mjs'
import { messageSchema, handleMessages, reportableMessage } from '../server/messages.mjs'

const fixture = (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(schema)
  db.exec(messageSchema)
  db.exec(`
    INSERT INTO users(id, username, display_name, password_hash) VALUES
      (1, 'ada', 'Ada', 'test'), (2, 'beren', 'Beren', 'test'), (3, 'cenk', 'Cenk', 'test');
  `)
  const request = (id, route = '/messages', method = 'GET', body) => {
    const url = new URL(route, 'http://localhost')
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
    return handleMessages({ db, user, method, parts: url.pathname.slice(1).split('/'), query: url.searchParams, body })
  }
  const allow = (a, b) => {
    db.prepare("UPDATE users SET dm_policy='mutual' WHERE id IN (?, ?)").run(a, b)
    db.prepare('INSERT OR IGNORE INTO follows (follower_id, followed_id) VALUES (?, ?), (?, ?)').run(a, b, b, a)
  }
  return { db, request, allow }
}

test('direct messages require mutual opt-in and both follows', t => {
  const { db, request, allow } = fixture(t)
  const route = '/messages/2'
  const send = body => request(1, route, 'POST', { body })
  assert.equal(request(1, route).canSend, false)
  assert.throws(() => send('Merhaba'), { statusCode: 403 })
  db.exec("UPDATE users SET dm_policy='mutual'; INSERT INTO follows(follower_id, followed_id) VALUES (1, 2)")
  assert.throws(() => send('Tek yönlü takip'), { statusCode: 403 })
  allow(1, 2)

  assert.throws(() => send(' '), { statusCode: 400 })
  assert.throws(() => send('a\u0000b'), { statusCode: 400 })
  assert.throws(() => send('a'.repeat(1001)), { statusCode: 400 })
  const { message } = send('  Merhaba <b>metin</b>  ')
  assert.equal(message.body, 'Merhaba <b>metin</b>')
  assert.equal(message.senderId, 1)
  assert.ok(Number.isFinite(Date.parse(message.createdAt)))

  const notification = db.prepare('SELECT kind, user_id, actor_id, target_id FROM notifications').get()
  assert.deepEqual({ ...notification }, { kind: 'message', user_id: 2, actor_id: 1, target_id: 1 })

  db.exec("UPDATE users SET dm_policy='none' WHERE id=2")
  assert.equal(request(1, route).canSend, false)
  assert.equal(request(1, route).messages.length, 1)
  assert.throws(() => send('İzin kalktı'), { statusCode: 403 })
})

test('only participants can access conversation records and explicitly report after a block', t => {
  const { db, request, allow } = fixture(t)
  allow(1, 2)
  const { message } = request(1, '/messages/2', 'POST', { body: 'A'.repeat(400) })
  assert.equal(request(3).threads.length, 0)
  assert.deepEqual(request(3, '/messages/1').messages, [])
  assert.throws(() => request(3, '/messages/1/read', 'POST', { throughId: message.id }), { statusCode: 404 })
  assert.equal(reportableMessage({ db, user: { id: 3, role: 'admin' } }, 'message', message.id), null)

  db.exec('INSERT INTO blocks (blocker_id, blocked_id) VALUES (2, 1)')
  for (const [user, peer] of [[1, 2], [2, 1]]) {
    assert.equal(request(user).threads.length, 0)
    assert.equal(request(user).unread, 0)
    assert.throws(() => request(user, '/messages/' + peer), { statusCode: 404 })
    assert.throws(() => request(user, '/messages/' + peer, 'POST', { body: 'Engelli mesaj' }), { statusCode: 404 })
    assert.throws(() => request(user, '/messages/' + peer + '/read', 'POST', { throughId: message.id }), { statusCode: 404 })
  }
  assert.deepEqual(reportableMessage({ db, user: { id: 2 } }, 'message', message.id), { ownerId: 1, excerpt: 'A'.repeat(300) })
})

test('unread counts update only for a valid monotonic read cursor', t => {
  const { request, allow } = fixture(t)
  allow(1, 2)
  const first = request(1, '/messages/2', 'POST', { body: 'Birinci' }).message
  const second = request(1, '/messages/2', 'POST', { body: 'İkinci' }).message
  const reply = request(2, '/messages/1', 'POST', { body: 'Yanıt' }).message
  assert.deepEqual(request(2, '/messages/1').messages.map(item => item.id), [first.id, second.id, reply.id])
  assert.equal(request(2).unread, 2)
  assert.deepEqual(request(2).threads[0], {
    peer: { id: 1, username: 'ada', displayName: 'Ada', avatar: 'code' },
    updatedAt: reply.createdAt,
    unread: 2,
    lastMessageId: reply.id,
  })
  assert.deepEqual(request(2, '/messages/1/read', 'POST', { throughId: second.id }), { readThroughId: second.id })
  assert.deepEqual(request(2, '/messages/1/read', 'POST', { throughId: first.id }), { readThroughId: second.id })
  assert.equal(request(2).unread, 0)
  assert.equal(request(1).unread, 1)
})

test('history is bounded and can retrieve older messages, and sends are rate limited', t => {
  const { db, request, allow } = fixture(t)
  allow(1, 2)
  const insert = db.prepare('INSERT INTO dm_messages (sender_id, recipient_id, body, created_at) VALUES (1, 2, ?, unixepoch() - 5000)')
  for (let index = 1; index <= 45; index++) insert.run('Mesaj ' + index)
  db.exec('INSERT INTO dm_threads (user_low, user_high, last_message_id) VALUES (1, 2, 45)')

  const page = request(1, '/messages/2')
  assert.equal(page.messages.length, 40)
  assert.equal(page.messages[0].id, 6)
  assert.equal(page.nextBefore, 6)
  const older = request(1, '/messages/2?before=' + page.nextBefore)
  assert.deepEqual(older.messages.map(item => item.id), [1, 2, 3, 4, 5])
  assert.equal(older.nextBefore, null)
  assert.throws(() => request(1, '/messages?before=foo'), { statusCode: 400 })

  for (let index = 0; index < 6; index++) request(1, '/messages/2', 'POST', { body: 'Yeni ' + index })
  assert.throws(() => request(1, '/messages/2', 'POST', { body: 'Hız sınırı' }), { statusCode: 429 })
  assert.equal(request(2).unread, 51)
  assert.equal(request(2).threads[0].lastMessageId, 51)
})
