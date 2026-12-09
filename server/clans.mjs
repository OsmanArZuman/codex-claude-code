import { randomUUID } from 'node:crypto'
import { blocked, fail, notify, positiveId, publicProfile, string } from './core.mjs'

export const clanSchema = `
CREATE TABLE IF NOT EXISTS clans (
  id INTEGER PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',
  cover TEXT NOT NULL DEFAULT 'indigo',
  interest TEXT NOT NULL DEFAULT '',
  rules TEXT NOT NULL DEFAULT '',
  goal TEXT NOT NULL DEFAULT '',
  project_url TEXT NOT NULL DEFAULT '',
  join_mode TEXT NOT NULL CHECK (join_mode IN ('open', 'request', 'invite')),
  created_at TEXT NOT NULL,
  hidden_at TEXT
);
CREATE TABLE IF NOT EXISTS clan_members (
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'moderator', 'member')),
  status TEXT NOT NULL CHECK (status IN ('active', 'pending')),
  requested_at TEXT NOT NULL,
  joined_at TEXT,
  PRIMARY KEY (clan_id, user_id)
);
CREATE TABLE IF NOT EXISTS clan_invitations (
  id INTEGER PRIMARY KEY,
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  inviter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE(clan_id, user_id)
);
CREATE TABLE IF NOT EXISTS clan_restrictions (
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  removed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  removed_by_rank INTEGER NOT NULL CHECK (removed_by_rank BETWEEN 2 AND 4),
  removed_at TEXT NOT NULL,
  PRIMARY KEY (clan_id, user_id)
);
CREATE TABLE IF NOT EXISTS clan_posts (
  id INTEGER PRIMARY KEY,
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('post', 'announcement')),
  created_at TEXT NOT NULL,
  hidden_at TEXT
);
CREATE TABLE IF NOT EXISTS clan_tasks (
  id INTEGER PRIMARY KEY,
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  completed_at TEXT,
  completed_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS clan_members_by_user ON clan_members(user_id, status, clan_id);
CREATE INDEX IF NOT EXISTS clan_invitations_by_user ON clan_invitations(user_id, created_at);
CREATE INDEX IF NOT EXISTS clan_posts_recent ON clan_posts(clan_id, id DESC);
CREATE INDEX IF NOT EXISTS clan_tasks_recent ON clan_tasks(clan_id, id DESC);
`

const roleRank = Object.freeze({ member: 1, moderator: 2, admin: 3, owner: 4 })
const joinModes = new Set(['open', 'request', 'invite'])
const covers = new Set(['indigo', 'teal', 'rose', 'amber'])
const catalogSql = `
  SELECT c.*, (SELECT count(*) FROM clan_members counted JOIN users account ON account.id = counted.user_id
    WHERE counted.clan_id = c.id AND counted.status = 'active' AND account.disabled = 0) AS member_count
  FROM clans c JOIN users owner ON owner.id = c.owner_id
`

const text = (value, limit, field, minimum = 0) => string(value, field, minimum, limit)

function choice(value, options, message) {
  if (!options.has(value)) fail(400, message)
  return value
}

function projectUrl(value) {
  const clean = text(value, 500, 'Proje bağlantısı')
  if (!clean) return clean
  let url
  try { url = new URL(clean) } catch { fail(400, 'Geçerli bir HTTPS proje bağlantısı gir.') }
  if (url.protocol !== 'https:' || url.username || url.password) fail(400, 'Geçerli bir HTTPS proje bağlantısı gir.')
  return url.href
}

function generatedSlug(name) {
  const stem = name.toLocaleLowerCase('tr-TR').normalize('NFKD').replace(/\p{Mark}/gu, '').replaceAll('ı', 'i')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28).replace(/-$/g, '')
  return (stem.length >= 3 ? stem : 'klan') + '-' + randomUUID().slice(0, 8)
}

function slug(value, name) {
  if (value === undefined || value === '') return generatedSlug(name)
  const clean = text(value, 40, 'Kısa ad', 3).toLowerCase()
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(clean)) fail(400, 'Kısa adda küçük Latin harfleri, rakamlar ve kelime aralarında tire kullan.')
  return clean
}

function normalizeSettings(body, existing = {}) {
  const previous = (field, fallback = '') => existing[field] ?? fallback
  return {
    name: text(body.name ?? previous('name'), 80, 'Klan adı', 3),
    description: text(body.description ?? previous('description'), 1200, 'Klan açıklaması'),
    avatar: text(body.avatar ?? previous('avatar'), 8, 'Klan simgesi'),
    cover: choice(body.cover ?? previous('cover', 'indigo'), covers, 'Geçerli bir kapak rengi seç.'),
    interest: text(body.interest ?? previous('interest'), 60, 'İlgi alanı'),
    rules: text(body.rules ?? previous('rules'), 1800, 'Klan kuralları'),
    goal: text(body.goal ?? previous('goal'), 600, 'Ortak hedef'),
    projectUrl: projectUrl(body.projectUrl ?? previous('project_url')),
    joinMode: choice(body.joinMode ?? previous('join_mode', 'open'), joinModes, 'Geçerli bir üyelik türü seç.'),
  }
}

function transaction(db, act) {
  db.exec('SAVEPOINT clan_write')
  try {
    const result = act()
    db.exec('RELEASE clan_write')
    return result
  } catch (error) {
    db.exec('ROLLBACK TO clan_write; RELEASE clan_write')
    throw error
  }
}

function member(db, clanId, userId) {
  return db.prepare('SELECT * FROM clan_members WHERE clan_id = ? AND user_id = ?').get(clanId, userId)
}

function membership(row) {
  return row ? { role: row.role, status: row.status, joinedAt: row.joined_at } : null
}

function restriction(db, clanId, userId) {
  return db.prepare('SELECT removed_by_rank FROM clan_restrictions WHERE clan_id = ? AND user_id = ?').get(clanId, userId)
}

function requireJoinAllowed(db, clanId, userId) {
  if (restriction(db, clanId, userId)) fail(403, 'Bu klana katılım kısıtlı.')
}

function visibleClan(ctx, id) {
  const row = ctx.db.prepare(catalogSql + ' WHERE c.id = ? AND c.hidden_at IS NULL AND owner.disabled = 0').get(id)
  return row && !blocked(ctx.db, ctx.user.id, row.owner_id) ? row : null
}

function summarize(row, own, restricted) {
  const active = own?.status === 'active'
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    avatar: row.avatar,
    cover: row.cover,
    interest: row.interest,
    rules: row.rules,
    goal: active ? row.goal : '',
    projectUrl: active ? row.project_url : '',
    joinMode: row.join_mode,
    joinRestricted: Boolean(restricted),
    memberCount: row.member_count,
    createdAt: row.created_at,
    membership: membership(own),
  }
}

function inviteVisible(ctx, invitation, clan) {
  if (!clan || !invitation || invitation.disabled || blocked(ctx.db, ctx.user.id, invitation.inviter_id)) return false
  const inviter = member(ctx.db, clan.id, invitation.inviter_id)
  return inviter?.status === 'active' && roleRank[inviter.role] >= roleRank.admin
}

function list(ctx) {
  const { db, user, query } = ctx
  const search = text(query?.get('q') ?? '', 100, 'Arama').replace(/[\\%_]/g, '\\$&')
  const mode = query?.get('joinMode') ?? ''
  if (mode && !joinModes.has(mode)) fail(400, 'Geçerli bir üyelik türü seç.')
  const filter = '%' + search + '%'
  const clans = db.prepare(catalogSql + `
    WHERE c.hidden_at IS NULL AND owner.disabled = 0 AND (? = '' OR c.join_mode = ?)
      AND (c.name LIKE ? ESCAPE '\\' OR c.interest LIKE ? ESCAPE '\\' OR c.slug LIKE ? ESCAPE '\\')
    ORDER BY c.id DESC LIMIT 100
  `).all(mode, mode, filter, filter, filter)
    .filter(row => !blocked(db, user.id, row.owner_id))
    .map(row => summarize(row, member(db, row.id, user.id), restriction(db, row.id, user.id)))
  const invitations = db.prepare(`
    SELECT u.*, ci.id AS invitation_id, ci.clan_id, ci.inviter_id, ci.created_at AS invited_at, c.name AS clan_name
    FROM clan_invitations ci JOIN clans c ON c.id = ci.clan_id JOIN users u ON u.id = ci.inviter_id
    WHERE ci.user_id = ? AND c.hidden_at IS NULL ORDER BY ci.id DESC LIMIT 100
  `).all(user.id).filter(row => inviteVisible(ctx, row, visibleClan(ctx, row.clan_id))).map(row => ({
    id: row.invitation_id, clanId: row.clan_id, clanName: row.clan_name, inviter: publicProfile(row), createdAt: row.invited_at,
  }))
  return { clans, invitations }
}

function details(ctx, row) {
  const { db, user } = ctx
  const own = member(db, row.id, user.id)
  const response = {
    clan: summarize(row, own, restriction(db, row.id, user.id)),
    membership: membership(own),
    members: [], requests: [], restrictions: [], posts: [], tasks: [],
  }
  if (own?.status !== 'active') return response

  const members = db.prepare(`
    SELECT u.*, cm.role AS clan_role, cm.status AS clan_status, cm.joined_at, cm.requested_at
    FROM clan_members cm JOIN users u ON u.id = cm.user_id
    WHERE cm.clan_id = ? AND cm.status = ? AND u.disabled = 0 ORDER BY cm.requested_at, u.id LIMIT 100
  `)
  const permitted = row => !blocked(db, user.id, row.id)
  response.members = members.all(row.id, 'active').filter(permitted)
    .map(entry => ({ profile: publicProfile(entry), role: entry.clan_role, joinedAt: entry.joined_at }))
  if (roleRank[own.role] >= roleRank.moderator) {
    response.requests = members.all(row.id, 'pending').filter(permitted)
      .map(entry => ({ profile: publicProfile(entry), requestedAt: entry.requested_at }))
    response.restrictions = db.prepare(`
      SELECT r.user_id AS userId, u.username, r.removed_at AS removedAt, r.removed_by_rank AS removedByRank
      FROM clan_restrictions r JOIN users u ON u.id = r.user_id
      WHERE r.clan_id = ? ORDER BY r.removed_at DESC, r.user_id LIMIT 100
    `).all(row.id).map(({ userId, username, removedAt, removedByRank }) => ({
      userId, username, removedAt, canLift: roleRank[own.role] >= removedByRank,
    }))
  }

  response.posts = db.prepare(`
    SELECT u.*, p.id AS post_id, p.kind, p.body, p.created_at AS posted_at
    FROM clan_posts p JOIN users u ON u.id = p.author_id
    WHERE p.clan_id = ? AND p.hidden_at IS NULL AND u.disabled = 0 ORDER BY p.id DESC LIMIT 100
  `).all(row.id).filter(permitted)
    .map(entry => ({ id: entry.post_id, author: publicProfile(entry), kind: entry.kind, body: entry.body, createdAt: entry.posted_at }))

  const person = id => {
    if (id == null || blocked(db, user.id, id)) return null
    return db.prepare('SELECT id FROM users WHERE id = ? AND disabled = 0').get(id)?.id ?? null
  }
  response.tasks = db.prepare('SELECT * FROM clan_tasks WHERE clan_id = ? ORDER BY id DESC LIMIT 100').all(row.id)
    .map(task => ({
      id: task.id, title: task.title, description: task.description, completed: !!task.completed_at,
      createdAt: task.created_at, createdBy: person(task.created_by),
      completedAt: task.completed_at, completedBy: person(task.completed_by),
    }))
  return response
}

function mustBeMember(ctx, clanId, minimum = 'member') {
  const own = member(ctx.db, clanId, ctx.user.id)
  if (own?.status !== 'active' || roleRank[own.role] < roleRank[minimum]) fail(403, 'Bu işlem için klan yetkin yok.')
  return own
}

function create(ctx) {
  const { db, user, body } = ctx
  const settings = normalizeSettings(body)
  const short = slug(body.slug, settings.name)
  const rowId = transaction(db, () => {
    if (db.prepare('SELECT 1 FROM clans WHERE slug = ?').get(short)) fail(409, 'Bu klan kısa adı zaten kullanılıyor.')
    const now = new Date().toISOString()
    const newRow = db.prepare(`
      INSERT INTO clans (owner_id, name, slug, description, avatar, cover, interest, rules, goal, project_url, join_mode, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(user.id, settings.name, short, settings.description, settings.avatar, settings.cover, settings.interest, settings.rules, settings.goal, settings.projectUrl, settings.joinMode, now)
    const id = Number(newRow.lastInsertRowid)
    db.prepare(`
      INSERT INTO clan_members (clan_id, user_id, role, status, requested_at, joined_at)
      VALUES (?, ?, 'owner', 'active', ?, ?)
    `).run(id, user.id, now, now)
    return id
  })
  return { id: rowId, ...details(ctx, visibleClan(ctx, rowId)) }
}

function activate(db, id, userId, now) {
  requireJoinAllowed(db, id, userId)
  db.prepare(`
    INSERT INTO clan_members (clan_id, user_id, role, status, requested_at, joined_at)
    VALUES (?, ?, 'member', 'active', ?, ?)
    ON CONFLICT (clan_id, user_id) DO UPDATE SET status = 'active', joined_at = excluded.joined_at
      WHERE clan_members.status = 'pending'
  `).run(id, userId, now, now)
  db.prepare('DELETE FROM clan_invitations WHERE clan_id = ? AND user_id = ?').run(id, userId)
}

function join(ctx, clan) {
  const { db, user } = ctx
  const own = member(db, clan.id, user.id)
  if (own?.status === 'active') return details(ctx, clan)
  requireJoinAllowed(db, clan.id, user.id)
  if (clan.join_mode === 'invite') fail(403, 'Bu klana katılmak için davet gerekiyor.')
  const now = new Date().toISOString()
  transaction(db, () => {
    if (clan.join_mode === 'open') {
      activate(db, clan.id, user.id, now)
      notify(db, clan.owner_id, user.id, 'clan_join', clan.id)
    } else {
      const inserted = db.prepare(`
        INSERT INTO clan_members (clan_id,user_id,role,status,requested_at)
        VALUES (?, ?, 'member', 'pending', ?) ON CONFLICT DO NOTHING
      `).run(clan.id, user.id, now)
      if (inserted.changes) notify(db, clan.owner_id, user.id, 'clan_request', clan.id)
    }
  })
  return details(ctx, visibleClan(ctx, clan.id))
}

function reviewRequest(ctx, clan, targetId) {
  const { db, user, body } = ctx
  mustBeMember(ctx, clan.id, 'moderator')
  if (body.decision !== 'approve' && body.decision !== 'reject') fail(400, 'Başvuruyu onayla veya reddet.')
  const target = db.prepare('SELECT id FROM users WHERE id = ? AND disabled = 0').get(targetId)
  if (!target || blocked(db, user.id, targetId) || blocked(db, clan.owner_id, targetId) ||
      member(db, clan.id, targetId)?.status !== 'pending') fail(404, 'Başvuru bulunamadı.')
  transaction(db, () => {
    if (body.decision === 'approve') activate(db, clan.id, targetId, new Date().toISOString())
    else db.prepare("DELETE FROM clan_members WHERE clan_id = ? AND user_id = ? AND status = 'pending'").run(clan.id, targetId)
    notify(db, targetId, user.id, body.decision === 'approve' ? 'clan_approved' : 'clan_declined', clan.id)
  })
  return details(ctx, visibleClan(ctx, clan.id))
}

function sendInvitation(ctx, clan) {
  const { db, user, body } = ctx
  mustBeMember(ctx, clan.id, 'admin')
  const username = text(body.username, 40, 'Kullanıcı adı', 1).replace(/^@/, '')
  const target = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE AND disabled = 0').get(username)
  if (!target || blocked(db, user.id, target.id) || blocked(db, clan.owner_id, target.id)) fail(404, 'Kullanıcı bulunamadı.')
  requireJoinAllowed(db, clan.id, target.id)
  if (member(db, clan.id, target.id)?.status === 'active') fail(409, 'Kullanıcı zaten bu klanın üyesi.')
  transaction(db, () => {
    const existing = db.prepare(`
      SELECT ci.*, u.disabled FROM clan_invitations ci JOIN users u ON u.id = ci.inviter_id
      WHERE ci.clan_id = ? AND ci.user_id = ?
    `).get(clan.id, target.id)
    if (inviteVisible({ ...ctx, user: target }, existing, clan)) return
    db.prepare(`
      INSERT INTO clan_invitations (clan_id,user_id,inviter_id,created_at) VALUES (?,?,?,?)
      ON CONFLICT (clan_id, user_id) DO UPDATE SET inviter_id = excluded.inviter_id, created_at = excluded.created_at
    `).run(clan.id, target.id, user.id, new Date().toISOString())
    notify(db, target.id, user.id, 'clan_invite', clan.id)
  })
  return { ok: true }
}

function decideInvitation(ctx, clan, invitationId) {
  const { db, user, body } = ctx
  if (body.decision !== 'accept' && body.decision !== 'decline') fail(400, 'Daveti kabul et veya reddet.')
  const invitation = db.prepare(`
    SELECT ci.*, u.disabled FROM clan_invitations ci JOIN users u ON u.id = ci.inviter_id
    WHERE ci.id = ? AND ci.clan_id = ? AND ci.user_id = ?
  `).get(invitationId, clan.id, user.id)
  if (!inviteVisible(ctx, invitation, clan)) fail(404, 'Davet bulunamadı.')
  transaction(db, () => {
    if (body.decision === 'accept') {
      activate(db, clan.id, user.id, new Date().toISOString())
      notify(db, invitation.inviter_id, user.id, 'clan_join', clan.id)
    } else db.prepare('DELETE FROM clan_invitations WHERE id = ?').run(invitationId)
  })
  return details(ctx, visibleClan(ctx, clan.id))
}

function manageMember(ctx, clan, targetId) {
  const { db, user, method, body } = ctx
  const own = mustBeMember(ctx, clan.id, method === 'DELETE' ? 'moderator' : 'admin')
  const target = member(db, clan.id, targetId)
  if (target?.status !== 'active') fail(404, 'Klan üyesi bulunamadı.')
  if (roleRank[own.role] <= roleRank[target.role] || blocked(db, user.id, targetId)) fail(403, 'Bu üyeyi yönetemezsin.')
  if (method === 'DELETE') {
    transaction(db, () => {
      db.prepare('INSERT INTO clan_restrictions(clan_id,user_id,removed_by,removed_by_rank,removed_at) VALUES (?,?,?,?,?)')
        .run(clan.id, targetId, user.id, roleRank[own.role], new Date().toISOString())
      db.prepare('DELETE FROM clan_members WHERE clan_id = ? AND user_id = ?').run(clan.id, targetId)
      db.prepare('DELETE FROM clan_invitations WHERE clan_id = ? AND user_id = ?').run(clan.id, targetId)
    })
  } else {
    const role = body.role
    if (!Object.hasOwn(roleRank, role) || role === 'owner') fail(400, 'Geçerli bir üye rolü seç.')
    if (roleRank[own.role] <= roleRank[role]) fail(403, 'Bu rolü atayamazsın.')
    db.prepare('UPDATE clan_members SET role = ? WHERE clan_id = ? AND user_id = ?').run(role, clan.id, targetId)
  }
  return details(ctx, visibleClan(ctx, clan.id))
}

function liftRestriction(ctx, clan, targetId) {
  const { db } = ctx
  const own = mustBeMember(ctx, clan.id, 'moderator')
  const entry = restriction(db, clan.id, targetId)
  if (!entry) fail(404, 'Katılım kısıtı bulunamadı.')
  if (roleRank[own.role] < entry.removed_by_rank) fail(403, 'Bu katılım kısıtını kaldırma yetkin yok.')
  db.prepare('DELETE FROM clan_restrictions WHERE clan_id = ? AND user_id = ?').run(clan.id, targetId)
  return details(ctx, clan)
}

function transfer(ctx, clan) {
  const { db, user } = ctx
  mustBeMember(ctx, clan.id, 'owner')
  const targetId = positiveId(ctx.body.userId)
  const target = db.prepare('SELECT id FROM users WHERE id = ? AND disabled = 0').get(targetId)
  if (targetId === user.id || !target || blocked(db, user.id, targetId) || member(db, clan.id, targetId)?.status !== 'active') {
    fail(400, 'Kuruculuğu devralacak etkin ve erişilebilir bir üye seç.')
  }
  transaction(db, () => {
    db.prepare("UPDATE clan_members SET role = 'admin' WHERE clan_id = ? AND user_id = ?").run(clan.id, user.id)
    db.prepare("UPDATE clan_members SET role = 'owner' WHERE clan_id = ? AND user_id = ?").run(clan.id, targetId)
    db.prepare('UPDATE clans SET owner_id = ? WHERE id = ?').run(targetId, clan.id)
  })
  return details(ctx, visibleClan(ctx, clan.id))
}

function updateSettings(ctx, clan) {
  const { db, body } = ctx
  mustBeMember(ctx, clan.id, 'admin')
  const fields = normalizeSettings(body, clan)
  const short = body.slug === undefined ? clan.slug : slug(body.slug, fields.name)
  transaction(db, () => {
    if (db.prepare('SELECT 1 FROM clans WHERE slug = ? AND id != ?').get(short, clan.id)) fail(409, 'Bu klan kısa adı zaten kullanılıyor.')
    db.prepare(`
      UPDATE clans SET name=?, slug=?, description=?, avatar=?, cover=?, interest=?, rules=?, goal=?, project_url=?, join_mode=? WHERE id=?
    `).run(fields.name, short, fields.description, fields.avatar, fields.cover, fields.interest, fields.rules, fields.goal, fields.projectUrl, fields.joinMode, clan.id)
  })
  return details(ctx, visibleClan(ctx, clan.id))
}

function publish(ctx, clan) {
  const { db, user, body } = ctx
  const kind = choice(body.kind ?? 'post', new Set(['post', 'announcement']), 'Geçerli bir gönderi türü seç.')
  mustBeMember(ctx, clan.id, kind === 'announcement' ? 'moderator' : 'member')
  db.prepare('INSERT INTO clan_posts (clan_id,author_id,body,kind,created_at) VALUES (?,?,?,?,?)')
    .run(clan.id, user.id, text(body.body, 2000, 'Gönderi', 1), kind, new Date().toISOString())
  return details(ctx, clan)
}

function hidePost(ctx, clan, postId) {
  const { db, user } = ctx
  const own = mustBeMember(ctx, clan.id)
  const post = db.prepare('SELECT * FROM clan_posts WHERE id = ? AND clan_id = ? AND hidden_at IS NULL').get(postId, clan.id)
  if (!post || blocked(db, user.id, post.author_id)) fail(404, 'Klan gönderisi bulunamadı.')
  const authorRole = member(db, clan.id, post.author_id)?.role ?? 'member'
  if (post.author_id !== user.id && (roleRank[own.role] < roleRank.moderator || roleRank[own.role] <= roleRank[authorRole])) {
    fail(403, 'Bu gönderiyi kaldırma yetkin yok.')
  }
  db.prepare('UPDATE clan_posts SET hidden_at=? WHERE id=?').run(new Date().toISOString(), postId)
  return details(ctx, clan)
}

function taskUpdate(ctx, clan, actionId) {
  const { db, user, body } = ctx
  const own = mustBeMember(ctx, clan.id, actionId === undefined ? 'moderator' : 'member')
  const now = new Date().toISOString()
  if (actionId === undefined) {
    db.prepare('INSERT INTO clan_tasks (clan_id,title,description,created_by,created_at) VALUES (?,?,?,?,?)')
      .run(clan.id, text(body.title, 120, 'Görev adı', 1), text(body.description ?? '', 1200, 'Görev açıklaması'), user.id, now)
  } else {
    if (typeof body.completed !== 'boolean') fail(400, 'Görev durumu doğru veya yanlış olmalı.')
    const task = db.prepare('SELECT * FROM clan_tasks WHERE id=? AND clan_id=?').get(actionId, clan.id)
    if (!task) fail(404, 'Takım görevi bulunamadı.')
    if (!!task.completed_at === body.completed) return details(ctx, clan)
    if (!body.completed && task.completed_by !== user.id && roleRank[own.role] < roleRank.moderator) {
      fail(403, 'Bu görevi tamamlayan üye veya bir moderatör yeniden açabilir.')
    }
    db.prepare('UPDATE clan_tasks SET completed_at=?, completed_by=? WHERE id=?')
      .run(body.completed ? now : null, body.completed ? user.id : null, actionId)
  }
  return details(ctx, clan)
}

export function handleClans(ctx) {
  const { db, user, method, parts } = ctx
  if (parts[0] !== 'clans' || parts.length > 4) return undefined
  const [, id, route, arg] = parts
  if (!id) {
    if (method === 'GET') return list(ctx)
    if (method === 'POST') return create(ctx)
    return undefined
  }

  const clanId = positiveId(id)
  // Leaving and cancelling a request remain possible even after another member blocks the user.
  if (route === 'leave' && !arg && method === 'POST') {
    const own = member(db, clanId, user.id)
    if (own?.role === 'owner') fail(409, 'Ayrılmadan önce kuruculuğu başka bir üyeye devret.')
    db.prepare('DELETE FROM clan_members WHERE clan_id = ? AND user_id = ?').run(clanId, user.id)
    return { ok: true }
  }
  const clan = visibleClan(ctx, clanId)
  if (!clan) fail(404, 'Klan bulunamadı.')
  if (!route && method === 'GET') return details(ctx, clan)
  if (!route && method === 'PATCH') return updateSettings(ctx, clan)
  if (!arg && route === 'join' && method === 'POST') return join(ctx, clan)
  if (!arg && route === 'owner' && method === 'POST') return transfer(ctx, clan)
  if (!arg && route === 'posts' && method === 'POST') return publish(ctx, clan)
  if (!arg && route === 'tasks' && method === 'POST') return taskUpdate(ctx, clan)
  if (!arg && route === 'invitations' && method === 'POST') return sendInvitation(ctx, clan)
  if (arg && route === 'requests' && method === 'POST') return reviewRequest(ctx, clan, positiveId(arg))
  if (arg && route === 'invitations' && method === 'POST') return decideInvitation(ctx, clan, positiveId(arg))
  if (arg && route === 'members' && ['POST', 'PATCH', 'DELETE'].includes(method)) return manageMember(ctx, clan, positiveId(arg))
  if (arg && route === 'restrictions' && method === 'DELETE') return liftRestriction(ctx, clan, positiveId(arg))
  if (arg && route === 'posts' && method === 'DELETE') return hidePost(ctx, clan, positiveId(arg))
  if (arg && route === 'tasks' && method === 'PATCH') return taskUpdate(ctx, clan, positiveId(arg))
  return undefined
}

export function reportableClan(ctx, type, id) {
  if (type === 'clan') {
    const row = visibleClan(ctx, id)
    return row ? { ownerId: row.owner_id, excerpt: (row.name + ': ' + row.description).slice(0, 180) } : null
  }
  if (type !== 'clan-post') return null
  const post = ctx.db.prepare(`
    SELECT cp.* FROM clan_posts cp JOIN users u ON u.id = cp.author_id
    WHERE cp.id = ? AND cp.hidden_at IS NULL AND u.disabled = 0
  `).get(id)
  if (!post || !visibleClan(ctx, post.clan_id) || member(ctx.db, post.clan_id, ctx.user.id)?.status !== 'active' ||
      blocked(ctx.db, ctx.user.id, post.author_id)) return null
  return { ownerId: post.author_id, excerpt: post.body.slice(0, 180) }
}
