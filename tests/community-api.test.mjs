import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { openDatabase, startServer } from '../server/index.mjs'

const password = 'durable-lab-test-passphrase'
const registration = 'open'

async function fixture(t, databasePath = ':memory:', options = {}) {
  const staticDir = await mkdtemp(join(tmpdir(), 'academy-api-assets-'))
  let server
  const close = async () => {
    if (!server?.listening) return
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  }
  t.after(async () => {
    await close()
    await rm(staticDir, { recursive: true, force: true })
  })
  // API tests start without building the web application.
  await writeFile(join(staticDir, 'index.html'), '<!doctype html><html lang="tr"><title>QA</title>')
  server = await startServer({ databasePath, staticDir, registration, host: '127.0.0.1', port: 0, allowInsecureLocal: true, ...options })
  const origin = 'http://127.0.0.1:' + server.address().port

  function client() {
    let cookie = ''
    return {
      async request(path, { method = 'GET', body, headers: override = {} } = {}) {
        const headers = { Accept: 'application/json', ...(method !== 'GET' && { Origin: origin }), ...override }
        if (cookie) headers.Cookie = cookie
        if (body !== undefined) headers['Content-Type'] = 'application/json'
        const response = await fetch(origin + '/api' + path, {
          method, headers, body: body === undefined ? undefined : JSON.stringify(body),
        })
        const setCookie = response.headers.get('set-cookie')
        if (setCookie) cookie = setCookie.split(';', 1)[0]
        const raw = await response.text()
        assert.match(response.headers.get('content-type') ?? '', /^application\/json\b/i, path + ' should return JSON')
        return { status: response.status, ok: response.ok, body: JSON.parse(raw), headers: response.headers }
      },
    }
  }
  return { client, close }
}

async function successful(result) {
  const response = await result
  assert.ok(response.ok, 'Expected success, got ' + response.status + ': ' + JSON.stringify(response.body))
  return response.body
}

async function register(client, username) {
  return successful(client.request('/auth/register', {
    method: 'POST',
    body: { username, displayName: 'QA ' + username, password },
  }))
}

function write(client, path, body, method = 'POST') {
  return client.request(path, { method, body: body ?? {} })
}

async function assertDenied(response, reason) {
  assert.ok([401, 403, 404].includes(response.status), reason + ': expected denial, got ' + response.status)
}

test('oturum çerezi, aynı kaynak gereksinimi, çıkış ve kalıcı SQLite hesabı', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'agent-academy-test-'))
  let first
  let second
  t.after(async () => {
    await first?.close()
    await second?.close()
    await rm(directory, { recursive: true, force: true })
  })
  const databasePath = join(directory, 'test.sqlite')
  first = await fixture(t, databasePath)
  const client = first.client()
  const initial = await client.request('/me')
  assert.equal(initial.body.account, null)
  assert.equal(initial.body.registration, 'open')
  assert.match(initial.headers.get('cache-control') ?? '', /no-store/i)

  const denied = await client.request('/auth/register', {
    method: 'POST',
    body: { username: 'qa_outside', displayName: 'QA Outside', password },
    headers: { Origin: 'http://localhost:1' },
  })
  assert.equal(denied.status, 403)

  const created = await client.request('/auth/register', {
    method: 'POST',
    body: { username: 'qa_persist', displayName: 'QA Persistent', password },
  })
  assert.ok(created.ok, JSON.stringify(created.body))
  assert.match(created.headers.get('set-cookie') ?? '', /\bHttpOnly\b/i)
  assert.match(created.headers.get('set-cookie') ?? '', /\bSameSite=(?:Strict|Lax)\b/i)
  const account = (await successful(client.request('/me'))).account
  assert.equal(account.username, 'qa_persist')
  assert.ok(!JSON.stringify(account).includes(password), 'Account response cannot expose credentials')
  await successful(write(client, '/auth/logout'))
  assert.equal((await successful(client.request('/me'))).account, null)
  await first.close()

  second = await fixture(t, databasePath)
  const returning = second.client()
  const bad = await write(returning, '/auth/login', { username: 'qa_persist', password: 'not-the-account-password' })
  assert.equal(bad.status, 401)
  assert.equal((await successful(returning.request('/me'))).account, null)
  await successful(write(returning, '/auth/login', { username: 'qa_persist', password }))
  assert.equal((await successful(returning.request('/me'))).account.id, account.id)
})

test('takip, soru, yorum, çözüm ve yetkisiz gönderi/yorum düzenleme', async t => {
  const { client } = await fixture(t)
  const author = client()
  const responder = client()
  const stranger = client()

  await register(author, 'qa_author')
  const { account: answeringUser } = await register(responder, 'qa_responder')
  await register(stranger, 'qa_stranger')
  await successful(write(responder, '/people/qa_author/follow'))
  const created = await successful(write(author, '/posts', {
    title: 'Yerel test çıktısı nasıl okunur?',
    body: 'Örnek çalışmada terminal çıktısını nasıl karşılaştırabilirim?',
    kind: 'question',
    category: 'terminal',
    tags: ['test', 'terminal'],
  }))
  const { id } = created.post
  const comment = (await successful(write(responder, '/posts/' + id + '/comments', {
    body: 'Çıktıyı beklenen değerle karşılaştır ve testi ikinci kez çalıştır.',
  }))).comment

  await assertDenied(await write(stranger, '/posts/' + id, { body: 'Bu değişiklik yetkisiz.' }, 'PATCH'), 'Post ownership')
  await assertDenied(await write(stranger, '/comments/' + comment.id, { body: 'Bu değişiklik yetkisiz.' }, 'PATCH'), 'Comment ownership')
  await assertDenied(await write(responder, '/posts/' + id + '/solution', { commentId: comment.id }), 'Only the author accepts a solution')
  await successful(write(author, '/posts/' + id + '/solution', { commentId: comment.id }))
  const detail = await successful(stranger.request('/posts/' + id))
  assert.equal(detail.post.title, 'Yerel test çıktısı nasıl okunur?')
  assert.ok(JSON.stringify(detail).includes(comment.body))
  assert.ok(!JSON.stringify(detail).includes('Bu değişiklik yetkisiz.'))
  const { notifications } = await successful(author.request('/notifications'))
  assert.ok(notifications.some(item => item.kind === 'follow' && item.actorUsername === 'qa_responder'))
  assert.ok(notifications.some(item => item.kind === 'comment' && item.targetId === id))
  assert.deepEqual((await successful(stranger.request('/notifications'))).notifications, [])
  const qaAuthor = (await successful(author.request('/me'))).account
  assert.ok((await successful(stranger.request('/badges/' + qaAuthor.id))).badges.some(item => item.label === 'İlk Teknik Soru'))
  const answerBadges = '/badges/' + answeringUser.id
  assert.ok((await successful(stranger.request(answerBadges))).badges.some(item => item.label === 'İlk Faydalı Cevap'))
  await successful(write(stranger, '/people/qa_author/block'))
  assert.ok(!(await successful(stranger.request(answerBadges))).badges.some(item => item.label === 'İlk Faydalı Cevap'), 'A badge must not reveal a solution on an inaccessible post')
})

test('özel sohbet karşılıklı takiple ve onayla açılır, mesaj yetkileri katılımcıyla sınırlıdır', async t => {
  const { client } = await fixture(t)
  const sender = client()
  const receiver = client()
  const outsider = client()

  await register(sender, 'qa_sender')
  await register(receiver, 'qa_receiver')
  await register(outsider, 'qa_reader')
  const senderId = (await successful(sender.request('/me'))).account.id
  const receiverId = (await successful(receiver.request('/me'))).account.id
  const text = 'QA örnek özel mesajı 32d7'
  const thread = '/messages/' + receiverId
  await successful(write(sender, '/people/qa_receiver/follow'))
  await successful(write(receiver, '/people/qa_sender/follow'))
  await assertDenied(await write(sender, thread, { body: text }), 'Both participants must opt into mutual messages')
  await successful(write(sender, '/me', { dmPolicy: 'mutual' }, 'PATCH'))
  await assertDenied(await write(sender, thread, { body: text }), 'Recipient keeps the default message privacy')
  await successful(write(receiver, '/me', { dmPolicy: 'mutual' }, 'PATCH'))
  const message = (await successful(write(sender, thread, { body: text }))).message

  const inbox = await successful(receiver.request('/messages'))
  assert.equal(inbox.unread, 1)
  const view = await successful(receiver.request('/messages/' + senderId))
  assert.ok(view.messages.some(item => item.id === message.id && item.body === text))
  assert.equal((await successful(receiver.request('/messages'))).unread, 1, 'Read state is updated only when explicitly confirmed')

  const unrelated = await outsider.request('/messages/' + senderId)
  if (unrelated.ok) assert.equal(unrelated.body.messages.length, 0)
  else await assertDenied(unrelated, 'A stranger cannot see private message history')
  assert.deepEqual((await successful(outsider.request('/messages'))).threads, [])

  await assertDenied(await write(outsider, '/messages/' + senderId + '/read', { throughId: message.id }), 'Only a participant may mark this message read')
  await assertDenied(await write(outsider, '/reports', { type: 'message', id: message.id, reason: 'Kendi konuşmamda olmayan deneme mesajı' }), 'Only a participant may report this message')
  await successful(write(receiver, '/messages/' + senderId + '/read', { throughId: message.id }))
  assert.equal((await successful(receiver.request('/messages'))).unread, 0)

  await successful(write(receiver, '/reports', { type: 'message', id: message.id, reason: 'Yerel test ortamında moderasyon provası' }))
  await assertDenied(await receiver.request('/moderation'), 'Regular members cannot view moderation queue')
  await successful(write(receiver, '/people/qa_sender/block'))
  await assertDenied(await write(sender, thread, { body: 'Engellemeden sonra iletişim kapalı.' }), 'Blocked accounts cannot send DMs')
})

test('klan üyeliği ve rol güncellemesi üyeye özel duyuruları korur', async t => {
  const { client } = await fixture(t)
  const owner = client()
  const candidate = client()
  const stranger = client()

  await register(owner, 'qa_owner')
  await register(candidate, 'qa_member')
  await register(stranger, 'qa_visitor')
  const candidateId = (await successful(candidate.request('/me'))).account.id
  const clan = (await successful(write(owner, '/clans', {
    name: 'Öğrenme Atölyesi', slug: 'ogrenme-atolyesi', description: 'Fixture klanı',
    interest: 'Test', rules: 'Yalnızca örnek veri kullan.',
    joinMode: 'request', projectUrl: '', goal: 'Bir test senaryosunu tamamla.',
  }))).clan
  const path = '/clans/' + clan.id
  const announcement = 'QA üyelik duyurusu a62b'
  await successful(write(owner, path + '/posts', { body: announcement, kind: 'announcement' }))
  const summary = await successful(stranger.request(path))
  assert.ok(JSON.stringify(summary).includes(clan.name))
  assert.ok(!JSON.stringify(summary).includes(announcement))
  await successful(write(candidate, path + '/join'))
  assert.ok(!JSON.stringify(await successful(candidate.request(path))).includes(announcement), 'Pending applicants cannot read member-only announcements')
  const badgePath = '/badges/' + candidateId
  assert.ok(!(await successful(candidate.request(badgePath))).badges.some(item => item.label === 'Takım Oyuncusu'), 'Pending applicants are not clan members')
  await assertDenied(await write(stranger, path + '/requests/' + candidateId, { decision: 'approve' }), 'Only leaders or moderators can approve membership')
  await successful(write(owner, path + '/requests/' + candidateId, { decision: 'approve' }))
  assert.ok(JSON.stringify(await successful(candidate.request(path))).includes(announcement))
  assert.ok((await successful(candidate.request(badgePath))).badges.some(item => item.label === 'Takım Oyuncusu'))
  assert.ok(!(await successful(stranger.request(badgePath))).badges.some(item => item.label === 'Takım Oyuncusu'), 'Other accounts cannot infer membership of a closed-join clan via badges')

  await assertDenied(await write(candidate, path, { description: 'Yetkisiz ayar değişikliği' }, 'PATCH'), 'Regular clan members cannot edit clan')
  await assertDenied(await write(candidate, path + '/members/' + candidateId, { role: 'admin' }), 'Regular clan members cannot give themselves roles')
  await successful(write(owner, path + '/members/' + candidateId, { role: 'moderator' }))
  const status = await successful(candidate.request(path))
  assert.equal(status.membership.role, 'moderator')
  assert.ok(!JSON.stringify(await successful(stranger.request(path))).includes(announcement))
})

test('öğrenme özeti yalnızca izinle yayımlanır ve izin kaldırılınca gizlenir', async t => {
  const { client } = await fixture(t)
  const learner = client()
  const observer = client()
  await register(learner, 'qa_learner')
  await register(observer, 'qa_observer')

  const preferences = (await successful(learner.request('/me'))).account
  assert.equal(preferences.shareLearning, false)
  assert.equal(preferences.dmPolicy, 'none')
  await assertDenied(await write(learner, '/me/learning', { level: 3, lessonCount: 8 }, 'PUT'), 'Summary sharing requires consent')
  const profilePath = '/people/qa_learner'
  assert.equal((await successful(observer.request(profilePath))).profile.learningLevel, null)
  await successful(write(learner, '/me', { shareLearning: true }, 'PATCH'))
  await successful(write(learner, '/me/learning', { level: 3, lessonCount: 8 }, 'PUT'))
  const shared = (await successful(observer.request(profilePath))).profile
  assert.equal(shared.learningLevel, 3)
  assert.equal(shared.lessonCount, 8)
  assert.ok(!Object.hasOwn(shared, 'dmPolicy'), 'Public profile does not expose private preferences')
  await successful(write(learner, '/me', { shareLearning: false }, 'PATCH'))
  const hidden = (await successful(observer.request(profilePath))).profile
  assert.equal(hidden.learningLevel, null)
  assert.equal(hidden.lessonCount, null)
})

test('davetli kayıt ve örnek hesaptaki oturum iptali', async t => {
  const registrationCode = 'local-fixture-invite-only'
  const { client } = await fixture(t, ':memory:', { registration: 'invite', registrationCode })
  const accountClient = client()
  const fields = { username: 'qa_invitee', displayName: 'QA Davetli', password }
  assert.equal((await successful(accountClient.request('/me'))).registration, 'invite')
  assert.equal((await write(accountClient, '/auth/register', fields)).status, 403)
  assert.equal((await write(accountClient, '/auth/register', { ...fields, registrationCode: 'not-the-invite-code' })).status, 403)
  await successful(write(accountClient, '/auth/register', { ...fields, registrationCode }))
  const settings = (await successful(write(accountClient, '/me', { role: 'admin', displayName: 'QA Davetli Üye' }, 'PATCH'))).account
  assert.equal(settings.role, 'member')
  assert.equal(settings.displayName, 'QA Davetli Üye')
  assert.equal((await write(accountClient, '/me/deactivation', { password: 'not-the-account-password' })).status, 401)
  assert.ok((await successful(accountClient.request('/me'))).account)
  await successful(write(accountClient, '/me/deactivation', { password }))
  assert.equal((await successful(accountClient.request('/me'))).account, null)
  assert.equal((await write(accountClient, '/auth/login', { username: fields.username, password })).status, 401)
})

test('hesap kapatma tüm oturumları iptal eder ve talep yalnızca yöneticiye görünür', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'academy-deactivation-'))
  const databasePath = join(directory, 'community.sqlite')
  let app
  t.after(async () => {
    await app?.close()
    await rm(directory, { recursive: true, force: true })
  })
  app = await fixture(t, databasePath)
  const requester = app.client()
  const otherDevice = app.client()
  const admin = app.client()
  const moderator = app.client()
  const member = app.client()
  const username = 'qa_closure_requester'
  const login = { username, password }
  await register(requester, username)
  await register(admin, 'qa_closure_admin')
  await register(moderator, 'qa_closure_moderator')
  await register(member, 'qa_closure_member')
  const db = openDatabase(databasePath)
  try {
    db.prepare('UPDATE users SET role=? WHERE username=?').run('admin', 'qa_closure_admin')
    db.prepare('UPDATE users SET role=? WHERE username=?').run('moderator', 'qa_closure_moderator')
  } finally { db.close() }

  await successful(write(otherDevice, '/auth/login', login))
  assert.deepEqual((await successful(admin.request('/moderation'))).requests, [])
  assert.equal((await write(requester, '/me/deactivation', { password: 'wrong-password' })).status, 401)
  assert.deepEqual((await successful(admin.request('/moderation'))).requests, [])
  assert.deepEqual(await successful(write(requester, '/me/deactivation', { password })), { ok:true })
  for (const device of [requester, otherDevice]) {
    assert.equal((await successful(device.request('/me'))).account, null)
    assert.equal((await device.request('/moderation')).status, 401)
  }
  assert.equal((await write(otherDevice, '/auth/login', login)).status, 401)
  assert.equal((await member.request('/people/' + username)).status, 404)
  assert.equal((await member.request('/moderation')).status, 403)
  assert.deepEqual((await successful(moderator.request('/moderation'))).requests, [])

  await app.close()
  app = await fixture(t, databasePath)
  const adminAfterRestart = app.client()
  await successful(write(adminAfterRestart, '/auth/login', { username: 'qa_closure_admin', password }))
  const { requests } = await successful(adminAfterRestart.request('/moderation'))
  assert.deepEqual(requests.map(request => request.username), [username])
  assert.match(requests[0].requestedAt, /^\d{4}-\d{2}-\d{2} /)
  assert.deepEqual(Object.keys(requests[0]).sort(), ['requestedAt', 'username'])
})

test('operatör yönetici atar, yönetici profil ve gönderi şikâyetlerini inceleyebilir', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'academy-moderation-'))
  const databasePath = join(directory, 'moderation.sqlite')
  let app
  t.after(async () => {
    await app?.close()
    await rm(directory, { recursive: true, force: true })
  })
  app = await fixture(t, databasePath)
  const owner = app.client()
  const reporter = app.client()
  const moderator = app.client()
  const { account: writer } = await register(owner, 'qa_writer')
  const { account: reportingUser } = await register(reporter, 'qa_reporter')
  await register(moderator, 'qa_moderator')
  const run = promisify(execFile)
  const cli = fileURLToPath(new URL('../server/manage.mjs', import.meta.url))
  const env = { ...process.env, ACADEMY_DB: databasePath }
  await run(process.execPath, [cli, 'role', 'qa_moderator', 'admin'], { env })
  if (process.platform !== 'win32') assert.equal((await stat(databasePath)).mode & 0o777, 0o600)
  assert.equal((await successful(moderator.request('/me'))).account, null)
  await assert.rejects(run(process.execPath, [cli, 'role', 'qa_moderator', 'member'], { env }), /Son etkin yönetici/)
  await successful(write(moderator, '/auth/login', { username: 'qa_moderator', password }))

  const { post } = await successful(write(owner, '/posts', {
    title: 'QA moderasyon örneği',
    body: 'Yalnızca izole test ortamında kullanılan örnek gönderi.',
    kind: 'post',
    category: 'general',
  }))
  const report = { type: 'post', id: post.id, reason: 'Örnek moderasyon kuyruğu denemesi' }
  assert.equal((await successful(write(reporter, '/reports', report))).duplicate, false)
  assert.equal((await successful(write(reporter, '/reports', report))).duplicate, true)
  await successful(write(reporter, '/reports', { ...report, type: 'profile', id: writer.id }))
  await assertDenied(await reporter.request('/moderation'), 'Reporter must not view the moderation queue')

  const queue = await successful(moderator.request('/moderation'))
  const queued = queue.reports.find(item => item.type === 'post' && item.targetId === post.id)
  assert.ok(queued)
  assert.equal(queued.status, 'open')
  const profileReport = queue.reports.find(item => item.type === 'profile' && item.targetId === writer.id)
  assert.equal(profileReport.excerpt, 'QA qa_writer')
  await successful(write(moderator, '/moderation/' + queued.id, { action: 'hide' }, 'PATCH'))
  assert.equal((await reporter.request('/posts/' + post.id)).status, 404)
  const archive = await successful(moderator.request('/moderation?status=closed'))
  assert.equal(archive.reports.find(item => item.id === queued.id)?.status, 'resolved')
  await successful(write(moderator, '/moderation/' + profileReport.id, { action: 'suspend' }, 'PATCH'))
  assert.equal((await successful(owner.request('/me'))).account, null)
  await run(process.execPath, [cli, 'restore', 'qa_writer'], { env })
  await successful(write(owner, '/auth/login', { username: 'qa_writer', password }))

  const db = openDatabase(databasePath)
  try {
    const insert = db.prepare("INSERT INTO reports(reporter_id,owner_id,type,target_id,excerpt,reason) VALUES (?,?,'post',?,'Test','Pagination test')")
    for (let id = post.id+1; id <= post.id+27; id++) insert.run(reportingUser.id, writer.id, id)
  } finally { db.close() }
  const firstPage = await successful(moderator.request('/moderation'))
  const secondPage = await successful(moderator.request('/moderation?after=' + firstPage.nextAfter))
  assert.equal(firstPage.reports.length, 25)
  assert.equal(secondPage.reports.length, 2)
  assert.equal(secondPage.nextAfter, null)
  assert.ok(firstPage.reports.every(item => item.id < secondPage.reports[0].id && item.status === 'open'))
})

test('parola değişikliği diğer oturumları iptal eder ve kurucu etkin klanı devretmeden hesabını kapatamaz', async t => {
  const { client } = await fixture(t)
  const owner = client()
  const ownerDevice = client()
  const teammate = client()
  const username = 'qa_clan_founder'
  const newPassword = 'different-qa-password-only'
  await register(owner, username)
  const { account: member } = await register(teammate, 'qa_clan_successor')
  await successful(write(ownerDevice, '/auth/login', { username, password }))
  assert.equal((await write(owner, '/me/password', { password: 'bad-pass', newPassword }, 'PUT')).status, 401)
  await successful(write(owner, '/me/password', { password, newPassword }, 'PUT'))
  assert.ok((await successful(owner.request('/me'))).account)
  assert.equal((await successful(ownerDevice.request('/me'))).account, null)
  assert.equal((await write(ownerDevice, '/auth/login', { username, password })).status, 401)
  await successful(write(ownerDevice, '/auth/login', { username, password: newPassword }))

  const { clan } = await successful(write(owner, '/clans', { name: 'QA Klan Devri', slug: 'qa-klan-devri', description: 'Deneme amaçlı sahiplik devri.', interest: 'Test' }))
  const path = '/clans/' + clan.id
  await successful(write(teammate, path + '/join'))
  assert.equal((await write(owner, '/me/deactivation', { password: newPassword })).status, 409)
  await successful(write(owner, path + '/owner', { userId: member.id }))
  await successful(write(owner, '/me/deactivation', { password: newPassword }))
  assert.equal((await successful(ownerDevice.request('/me'))).account, null)
  assert.equal((await successful(teammate.request(path))).membership.role, 'owner')
})
