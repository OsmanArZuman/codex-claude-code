import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { clanSchema } from '../server/clans.mjs'
import { schema } from '../server/core.mjs'
import { handleSocial, reportableSocial, socialSchema } from '../server/social.mjs'

function community(t) {
  const db = new DatabaseSync(':memory:')
  db.exec(schema)
  db.exec(socialSchema)
  db.exec(clanSchema)
  t.after(() => db.close())
  const users = new Map([
    [1, { id: 1, username: 'ada', role: 'member' }],
    [2, { id: 2, username: 'bugra', role: 'member' }],
    [3, { id: 3, username: 'ozge', role: 'member' }],
  ])
  const add = db.prepare('INSERT INTO users (id, username, display_name, password_hash) VALUES (?, ?, ?, ?)')
  add.run(1, 'ada', 'Ada', 'fixture')
  add.run(2, 'bugra', 'Buğra', 'fixture')
  add.run(3, 'ozge', 'Özge Işık', 'fixture')
  function context(actor, method, path, body = {}, queryText = '') {
    return { db, user: users.get(actor), method, parts: path.split('/'), query: new URLSearchParams(queryText), body }
  }
  function request(...args) {
    return handleSocial(context(...args))
  }
  function publish(actor, overrides = {}) {
    return request(actor, 'POST', 'posts', { title: 'Deneme', body: 'Örnek metin', ...overrides }).post
  }
  return { db, context, request, publish }
}

const status = code => ({ statusCode: code })

test('uses stable feed pagination, post kinds, topic filters, tags and optional links', t => {
  const { publish, request } = community(t)
  const question = publish(1, { kind: 'question', category: 'terminal', tags: ['#Git', 'git', 'Çevrimdışı'] })
  const project = publish(2, { kind: 'project', category: 'projects', image: 'https://images.example.com/project.png' })
  const code = publish(1, { kind: 'code', category: 'terminal', body: '~~~js\nconsole.log("test")\n~~~' })
  assert.deepEqual(question.tags, ['git', 'çevrimdışı'])
  assert.equal(project.image, 'https://images.example.com/project.png')
  assert.equal(question.isOwner, true)
  assert.equal(Object.hasOwn(question.author, 'password_hash'), false)
  assert.deepEqual(request(3, 'GET', 'posts', {}, 'category=terminal').posts.map(item => item.id), [code.id, question.id])
  assert.deepEqual(request(3, 'GET', 'posts', {}, 'kind=project').posts.map(item => item.id), [project.id])
  const first = request(3, 'GET', 'posts', {}, 'limit=1')
  assert.deepEqual(first.posts.map(item => item.id), [code.id])
  assert.equal(first.nextCursor, code.id)
  assert.deepEqual(request(3, 'GET', 'posts', {}, 'before=' + first.nextCursor).posts.map(item => item.id), [project.id, question.id])
})

test('searches visible feed titles and bodies with literal Turkish text, filters and pagination', t => {
  const { db, publish, request } = community(t)
  const first = publish(2, { title: 'IŞIK %_ notları', category: 'terminal', kind: 'question' })
  const second = publish(1, { body: 'GIT testinde ışık %_ kullanıldı.', category: 'terminal', kind: 'question' })
  publish(2, { title: 'Işık %_ yazısı', category: 'projects', kind: 'project' })
  publish(1, { title: 'Işık %_ genel', category: 'terminal', kind: 'post' })
  const hidden = publish(3, { title: 'Işık %_ gizli', category: 'terminal', kind: 'question' })
  db.prepare('UPDATE posts SET hidden = 1 WHERE id = ?').run(hidden.id)
  const query = new URLSearchParams({ q: 'ışık %_', category: 'terminal', kind: 'question', limit: '1' })
  const page = request(1, 'GET', 'posts', {}, query).posts
  assert.deepEqual(page.map(item => item.id), [second.id])
  query.set('before', String(second.id))
  assert.deepEqual(request(1, 'GET', 'posts', {}, query).posts.map(item => item.id), [first.id])
  request(1, 'POST', 'people/bugra/block')
  assert.deepEqual(request(1, 'GET', 'posts', {}, query).posts, [])
  const literal = request(1, 'GET', 'posts', {}, 'q=%25_').posts
  assert.equal(literal.length, 2)
  assert.ok(literal.every(post => (post.title + post.body).includes('%_')))
  assert.deepEqual(request(1, 'GET', 'posts', {}, 'q=git').posts.map(post => post.id), [second.id])
  assert.throws(() => request(1, 'GET', 'posts', {}, new URLSearchParams({ q: 'a'.repeat(81) })), status(400))
})

test('enforces owner writes, comment parent boundaries, question solution and safe delete', t => {
  const { db, publish, request } = community(t)
  const question = publish(1, { kind: 'question' })
  const another = publish(3)
  assert.throws(() => request(2, 'PATCH', 'posts/' + question.id, { title: 'İzinsiz' }), status(403))
  const feedback = request(2, 'POST', 'posts/' + question.id + '/comments', { body: 'Birincil yanıt.' }).comment
  const nested = request(3, 'POST', 'posts/' + question.id + '/comments', { body: 'Alt yanıt.', parentId: feedback.id }).comment
  assert.equal(nested.parentId, feedback.id)
  assert.throws(() => request(3, 'POST', 'posts/' + another.id + '/comments', { body: 'Yanlış gönderi', parentId: feedback.id }), status(400))
  assert.throws(() => request(1, 'PATCH', 'comments/' + feedback.id, { body: 'İzinsiz' }), status(403))
  assert.throws(() => request(2, 'POST', 'posts/' + question.id + '/solution', { commentId: feedback.id }), status(403))
  assert.equal(request(1, 'POST', 'posts/' + question.id + '/solution', { commentId: feedback.id }).post.solutionId, feedback.id)
  assert.equal(request(2, 'PATCH', 'comments/' + feedback.id, { body: 'Güncellenen yanıt.' }).comment.body, 'Güncellenen yanıt.')
  request(2, 'DELETE', 'comments/' + feedback.id)
  const detail = request(1, 'GET', 'posts/' + question.id)
  assert.equal(detail.post.solutionId, null)
  assert.equal(detail.comments.length, 1)
  assert.equal(detail.comments[0].id, nested.id)
  assert.equal(detail.comments[0].parentId, null)
  request(1, 'DELETE', 'posts/' + question.id)
  assert.throws(() => request(2, 'GET', 'posts/' + question.id), status(404))
  assert.equal(db.prepare('SELECT body FROM comments WHERE id = ?').get(nested.id).body, 'Alt yanıt.')
})

test('keeps saves private, deduplicates likes, and enforces mutual block boundaries', t => {
  const { db, publish, request, context } = community(t)
  const post = publish(2)
  request(1, 'POST', 'people/bugra/follow')
  request(2, 'POST', 'people/ada/follow')
  assert.equal(request(1, 'GET', 'people/bugra').profile.isFollowing, true)
  assert.equal(request(2, 'GET', 'people/bugra/followers').people[0].username, 'ada')
  assert.deepEqual(request(1, 'GET', 'posts', {}, 'scope=following').posts.map(item => item.id), [post.id])
  request(1, 'POST', 'posts/' + post.id + '/save')
  assert.equal(request(1, 'GET', 'posts', {}, 'scope=saved').posts[0].saved, true)
  assert.deepEqual(request(3, 'GET', 'posts', {}, 'scope=saved').posts, [])
  assert.deepEqual(request(1, 'POST', 'posts/' + post.id + '/like'), { liked: true, likeCount: 1 })
  assert.deepEqual(request(1, 'POST', 'posts/' + post.id + '/like'), { liked: true, likeCount: 1 })
  assert.equal(db.prepare("SELECT COUNT(*) AS value FROM notifications WHERE kind='like'").get().value, 1)
  assert.deepEqual(request(1, 'POST', 'people/bugra/block'), { blocked: true })
  assert.equal(db.prepare('SELECT COUNT(*) AS value FROM follows').get().value, 0)
  assert.throws(() => request(1, 'GET', 'posts/' + post.id), status(404))
  assert.throws(() => request(2, 'GET', 'people/ada'), status(404))
  assert.throws(() => request(2, 'POST', 'people/ada/follow'), status(404))
  assert.equal(reportableSocial(context(1, 'POST', 'reports'), 'post', post.id), null)
  assert.deepEqual(request(1, 'GET', 'posts', {}, 'scope=saved').posts, [])
  assert.deepEqual(request(1, 'GET', 'people', {}, 'scope=blocked').people.map(person => person.username), ['bugra'])
  assert.deepEqual(request(1, 'GET', 'people', {}, 'scope=suggested').people.map(person => person.username), ['ozge'])
  assert.deepEqual(request(1, 'DELETE', 'people/bugra/block'), { blocked: false })
  assert.equal(request(1, 'GET', 'posts/' + post.id).post.id, post.id)
  assert.equal(request(1, 'GET', 'people/bugra').profile.isFollowing, false)
})

test('respects disabled authors, moderation, profile privacy and Turkish case folding', t => {
  const { db, request, publish, context } = community(t)
  const project = publish(3, { kind: 'project' })
  const post = publish(2)
  const comment = request(3, 'POST', 'posts/' + post.id + '/comments', { body: 'Örnek yorum' }).comment
  db.prepare('UPDATE users SET learning_level=2, lesson_count=8 WHERE id=3').run()
  assert.equal(request(1, 'GET', 'people', {}, 'q=özge').people[0].username, 'ozge')
  assert.equal(request(1, 'GET', 'people', {}, 'q=ışık').people[0].username, 'ozge')
  assert.equal(request(1, 'GET', 'people/ozge').profile.learningLevel, null)
  assert.equal(request(1, 'GET', 'people/ozge').projects[0].id, project.id)
  assert.deepEqual(reportableSocial(context(1, 'POST', 'reports'), 'comment', comment.id), { ownerId: 3, excerpt: 'Örnek yorum' })
  db.prepare('UPDATE comments SET hidden=1 WHERE id=?').run(comment.id)
  assert.equal(request(1, 'GET', 'posts/' + post.id).post.commentCount, 0)
  assert.equal(reportableSocial(context(1, 'POST', 'reports'), 'comment', comment.id), null)
  db.prepare('UPDATE posts SET hidden=1 WHERE id=?').run(project.id)
  assert.equal(request(1, 'GET', 'people/ozge').projects.length, 0)
  db.prepare('UPDATE users SET disabled=1 WHERE id=2').run()
  assert.deepEqual(request(1, 'GET', 'posts').posts, [])
  assert.throws(() => request(1, 'GET', 'people/bugra'), status(404))
})

test('shows active public clan memberships only to others', t => {
  const { db, request } = community(t)
  const now = new Date().toISOString()
  const clans = db.prepare('INSERT INTO clans (id, owner_id, name, slug, join_mode, created_at) VALUES (?, 1, ?, ?, ?, ?)')
  clans.run(1, 'Açık', 'acik', 'open', now)
  clans.run(2, 'Gizli', 'gizli', 'invite', now)
  clans.run(3, 'Beklemede', 'beklemede', 'open', now)
  const member = db.prepare("INSERT INTO clan_members (clan_id, user_id, role, status, requested_at) VALUES (?, 3, 'member', ?, ?)")
  member.run(1, 'active', now)
  member.run(2, 'active', now)
  member.run(3, 'pending', now)
  assert.deepEqual(request(2, 'GET', 'people/ozge').clans.map(clan => clan.id), [1])
  assert.deepEqual(request(3, 'GET', 'people/ozge').clans.map(clan => clan.id), [1, 2])
})

test('validates inputs and bounds the posting rate after soft deletion', t => {
  const { publish, request } = community(t)
  assert.throws(() => publish(1, { kind: 'unknown' }), status(400))
  assert.throws(() => publish(1, { category: 'unknown' }), status(400))
  assert.throws(() => publish(1, { tags: ['<html>'] }), status(400))
  assert.throws(() => publish(1, { image: 'http://images.example.com/test.png' }), status(400))
  assert.throws(() => publish(1, { image: 'https://localhost/test.png' }), status(400))
  assert.throws(() => publish(1, { image: 'https://name:password@images.example.com/test.png' }), status(400))
  assert.throws(() => request(1, 'GET', 'posts', {}, 'limit=500'), status(400))
  assert.throws(() => request(1, 'GET', 'posts/no-id'), status(400))
  for (let index = 0; index < 8; index++) {
    const post = publish(1, { title: 'Gönderi ' + index })
    request(1, 'DELETE', 'posts/' + post.id)
  }
  assert.throws(() => publish(1), status(429))
})
