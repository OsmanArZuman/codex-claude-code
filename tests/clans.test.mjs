import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { clanSchema, handleClans, reportableClan } from '../server/clans.mjs'
import { schema } from '../server/core.mjs'

function setup(t) {
  const db = new DatabaseSync(':memory:')
  db.exec(schema)
  db.exec(clanSchema)
  t.after(() => db.close())
  for (const [id, username] of ['ada', 'berk', 'cem', 'deniz', 'ekin'].entries()) {
    db.prepare('INSERT INTO users(id,username,display_name,password_hash) VALUES (?,?,?,?)').run(id + 1, username, username, '')
  }
  const ctx = id => ({ db, user: db.prepare('SELECT id,username,role FROM users WHERE id = ?').get(id) })
  const api = (id, method, path, body = {}, query = '') => handleClans({
    ...ctx(id), method, parts: path.split('/'), query: new URLSearchParams(query), body,
  })
  return { db, ctx, api }
}

const status = statusCode => ({ statusCode })

test('open clans publish discoverable metadata and protect members-only content until joining', t => {
  const { api } = setup(t)
  assert.deepEqual(api(1, 'GET', 'clans'), { clans: [], invitations: [] })
  const made = api(1, 'POST', 'clans', {
    name: 'Türkçe CI', slug: 'turkce-ci', interest: 'CI % kalite', rules: 'Yalnızca örnek çıktılar.',
    goal: 'Regresyonları incele', projectUrl: 'https://example.test/task',
  })
  const path = 'clans/' + made.id
  assert.equal(made.clan.memberCount, 1)
  assert.equal(made.membership.role, 'owner')
  assert.equal(api(2, 'GET', 'clans', {}, 'q=%25').clans[0].slug, 'turkce-ci')
  assert.deepEqual(api(2, 'GET', 'clans', {}, 'q=_').clans, [])
  assert.throws(() => api(2, 'POST', 'clans', { name: 'Aynı kısa ad', slug: 'turkce-ci' }), status(409))
  assert.throws(() => api(2, 'POST', 'clans', { name: 'Geçersiz Proje', projectUrl: 'javascript:alert(1)' }), status(400))
  api(1, 'POST', path + '/posts', { kind: 'announcement', body: 'İlk buluşma' })
  api(1, 'POST', path + '/tasks', { title: 'CI çıktısı incele' })
  const outsider = api(2, 'GET', path)
  assert.equal(outsider.membership, null)
  assert.equal(outsider.clan.projectUrl, '')
  assert.deepEqual(outsider.posts, [])
  assert.deepEqual(outsider.tasks, [])
  assert.throws(() => api(2, 'POST', path + '/posts', { body: 'Giremem' }), status(403))
  const member = api(2, 'POST', path + '/join')
  assert.equal(member.membership.role, 'member')
  assert.equal(member.membership.status, 'active')
  assert.equal(member.clan.projectUrl, 'https://example.test/task')
  assert.equal(member.clan.memberCount, 2)
  assert.equal(member.posts[0].kind, 'announcement')
  assert.equal(member.tasks.length, 1)
  assert.equal(api(2, 'POST', path + '/join').clan.memberCount, 2)
  assert.deepEqual(api(2, 'POST', path + '/leave'), { ok: true })
  assert.equal(api(1, 'GET', path).clan.memberCount, 1)
  assert.equal(api(2, 'POST', path + '/join').membership.status, 'active')
})

test('request and invite transitions are consent-based and checked against the current user and clan', t => {
  const { api } = setup(t)
  const group = api(1, 'POST', 'clans', { name: 'Başvuru grubu', joinMode: 'request' })
  const path = 'clans/' + group.id
  assert.equal(api(2, 'POST', path + '/join').membership.status, 'pending')
  assert.equal(api(1, 'GET', path).requests[0].profile.username, 'berk')
  assert.equal(api(2, 'GET', path).clan.memberCount, 1)
  assert.throws(() => api(2, 'POST', path + '/requests/2', { decision: 'approve' }), status(403))
  api(1, 'POST', path + '/requests/2', { decision: 'approve' })
  assert.equal(api(2, 'GET', path).membership.status, 'active')
  api(1, 'PATCH', path, { joinMode: 'invite' })
  assert.throws(() => api(3, 'POST', path + '/join'), status(403))
  assert.throws(() => api(2, 'POST', path + '/invitations', { username: 'cem' }), status(403))
  api(1, 'POST', path + '/invitations', { username: 'cem' })
  api(1, 'POST', path + '/invitations', { username: '@cem' })
  const invites = api(3, 'GET', 'clans').invitations
  assert.equal(invites.length, 1)
  assert.equal(invites[0].inviter.username, 'ada')
  assert.throws(() => api(4, 'POST', path + '/invitations/' + invites[0].id, { decision: 'accept' }), status(404))
  const foreignPath = 'clans/' + api(1, 'POST', 'clans', { name: 'Başka Klan' }).id
  assert.throws(() => api(3, 'POST', foreignPath + '/invitations/' + invites[0].id, { decision: 'accept' }), status(404))
  const result = api(3, 'POST', path + '/invitations/' + invites[0].id, { decision: 'accept' })
  assert.equal(result.membership.status, 'active')
  assert.deepEqual(api(3, 'GET', 'clans').invitations, [])
})

test('server controls promotion hierarchy, tasks, membership removal and founder transfer', t => {
  const { api } = setup(t)
  const path = 'clans/' + api(1, 'POST', 'clans', { name: 'İnceleme Kulübü' }).id
  for (const member of [2, 3, 4]) api(member, 'POST', path + '/join')
  assert.throws(() => api(1, 'POST', path + '/leave'), status(409))
  assert.throws(() => api(2, 'POST', path + '/members/2', { role: 'admin' }), status(403))
  api(1, 'POST', path + '/members/2', { role: 'admin' })
  assert.throws(() => api(2, 'POST', path + '/members/1', { role: 'member' }), status(403))
  assert.throws(() => api(2, 'POST', path + '/members/3', { role: 'admin' }), status(403))
  api(2, 'POST', path + '/members/3', { role: 'moderator' })
  assert.throws(() => api(3, 'PATCH', path, { goal: 'Yetkisiz değişiklik' }), status(403))
  assert.throws(() => api(4, 'POST', path + '/posts', { body: 'Duyuru', kind: 'announcement' }), status(403))
  api(3, 'POST', path + '/posts', { body: 'Duyuru', kind: 'announcement' })
  assert.throws(() => api(4, 'POST', path + '/tasks', { title: 'Kötü görev' }), status(403))
  const task = api(3, 'POST', path + '/tasks', { title: 'Regresyon kanıtını oku' }).tasks[0]
  const taskPath = path + '/tasks/' + task.id
  assert.equal(api(4, 'PATCH', taskPath, { completed: true }).tasks[0].completedBy, 4)
  assert.throws(() => api(3, 'PATCH', taskPath, { completed: 'false' }), status(400))
  assert.equal(api(3, 'PATCH', taskPath, { completed: false }).tasks[0].completed, false)
  api(3, 'DELETE', path + '/members/4')
  assert.equal(api(4, 'GET', path).membership, null)
  assert.throws(() => api(2, 'POST', path + '/owner', { userId: 3 }), status(403))
  api(1, 'POST', path + '/owner', { userId: 3 })
  assert.equal(api(3, 'GET', path).membership.role, 'owner')
  assert.equal(api(1, 'GET', path).membership.role, 'admin')
  assert.equal(api(1, 'POST', path + '/leave').ok, true)
  assert.equal(api(3, 'GET', path).clan.ownerId, 3)
})

test('moderation reports require visibility and clan posts from blocked accounts stay hidden', t => {
  const { api, db, ctx } = setup(t)
  const clan = api(1, 'POST', 'clans', { name: 'Paylaşım grubu' }).clan
  const path = 'clans/' + clan.id
  api(2, 'POST', path + '/join')
  api(3, 'POST', path + '/join')
  const post = api(2, 'POST', path + '/posts', { body: 'Mesaj' }).posts[0]
  assert.equal(reportableClan(ctx(4), 'clan-post', post.id), null)
  assert.deepEqual(reportableClan(ctx(3), 'clan-post', post.id), { ownerId: 2, excerpt: 'Mesaj' })
  db.prepare('INSERT INTO blocks (blocker_id, blocked_id) VALUES (?,?)').run(3, 2)
  assert.deepEqual(api(3, 'GET', path).posts, [])
  assert.equal(api(3, 'GET', path).members.some(member => member.profile.id === 2), false)
  assert.equal(reportableClan(ctx(3), 'clan-post', post.id), null)
  api(1, 'DELETE', path + '/posts/' + post.id)
  assert.equal(reportableClan(ctx(1), 'clan-post', post.id), null)
  assert.ok(db.prepare('SELECT hidden_at FROM clan_posts WHERE id=?').get(post.id).hidden_at)
  db.prepare('UPDATE clans SET hidden_at=CURRENT_TIMESTAMP WHERE id=?').run(clan.id)
  assert.equal(reportableClan(ctx(4), 'clan', clan.id), null)
  assert.throws(() => api(3, 'GET', path), status(404))
  assert.deepEqual(api(3, 'GET', 'clans').clans, [])
})

test('clan removal restricts rejoining and only an equal or higher role can lift it', t => {
  const { api } = setup(t)
  const path = 'clans/' + api(1, 'POST', 'clans', { name: 'Açık çalışma grubu' }).id
  const secondClan = 'clans/' + api(5, 'POST', 'clans', { name: 'Başka çalışma grubu' }).id
  for (const participant of [2, 3, 4]) api(participant, 'POST', path + '/join')
  api(1, 'PATCH', path + '/members/2', { role: 'admin' })
  api(2, 'PATCH', path + '/members/3', { role: 'moderator' })

  const removed = api(2, 'DELETE', path + '/members/4')
  assert.equal(removed.clan.memberCount, 3)
  assert.equal(removed.restrictions[0].username, 'deniz')
  assert.equal(removed.restrictions[0].canLift, true)
  assert.equal(api(4, 'GET', path).clan.joinRestricted, true)
  assert.equal(api(4, 'GET', 'clans').clans.find(clan => clan.id === removed.clan.id).joinRestricted, true)
  assert.deepEqual(api(4, 'GET', path).restrictions, [])
  assert.equal(api(3, 'GET', path).restrictions[0].canLift, false)
  assert.throws(() => api(3, 'DELETE', path + '/restrictions/4'), status(403))
  assert.throws(() => api(4, 'DELETE', path + '/restrictions/4'), status(403))
  assert.throws(() => api(4, 'POST', path + '/join'), status(403))
  assert.throws(() => api(1, 'POST', path + '/invitations', { username: 'deniz' }), status(403))
  api(4, 'POST', path + '/leave')
  assert.throws(() => api(4, 'POST', path + '/join'), status(403))
  assert.equal(api(4, 'POST', secondClan + '/join').membership.status, 'active')

  api(1, 'PATCH', path, { joinMode: 'request' })
  assert.throws(() => api(4, 'POST', path + '/join'), status(403))
  assert.deepEqual(api(1, 'DELETE', path + '/restrictions/4').restrictions, [])
  assert.equal(api(4, 'GET', path).membership, null)
  assert.equal(api(4, 'GET', path).clan.joinRestricted, false)
  assert.equal(api(4, 'POST', path + '/join').membership.status, 'pending')
})
