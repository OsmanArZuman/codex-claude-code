import { blocked, fail, positiveId, string } from './core.mjs'
import { hasVisibleAcceptedAnswer, reportableSocial, visibleClanMemberships } from './social.mjs'
import { reportableMessage } from './messages.mjs'
import { reportableClan } from './clans.mjs'

const targets = {
  profile: { check: reportableProfile },
  post: { check: reportableSocial, hide: 'UPDATE posts SET hidden=1 WHERE id=?' },
  comment: { check: reportableSocial, hide: 'UPDATE comments SET hidden=1 WHERE id=?' },
  message: { check: reportableMessage },
  clan: { check: reportableClan, hide: 'UPDATE clans SET hidden_at=CURRENT_TIMESTAMP WHERE id=?' },
  'clan-post': { check: reportableClan, hide: 'UPDATE clan_posts SET hidden_at=CURRENT_TIMESTAMP WHERE id=?' },
}

function reportableProfile({ db, user }, _type, id) {
  const profile = db.prepare('SELECT display_name,bio FROM users WHERE id=? AND disabled=0').get(id)
  if (profile && !blocked(db,user.id,id)) return { ownerId:id, excerpt:[profile.display_name,profile.bio].filter(Boolean).join('\n') }
}

export function handleModeration(ctx) {
  const { db, user, parts, method, body } = ctx
  if (parts[0] === 'notifications') {
    if (parts.length === 1 && method === 'GET') {
      return { notifications: db.prepare(`SELECT n.id,n.kind,n.target_id AS targetId,n.seen,n.created_at AS createdAt,
        u.display_name AS actor,u.username AS actorUsername
        FROM notifications n JOIN users u ON u.id=n.actor_id
        WHERE n.user_id=? AND u.disabled=0 AND NOT EXISTS (SELECT 1 FROM blocks b WHERE
          (b.blocker_id=n.actor_id AND b.blocked_id=n.user_id) OR (b.blocker_id=n.user_id AND b.blocked_id=n.actor_id))
        ORDER BY n.created_at DESC,n.id DESC LIMIT 50`).all(user.id) }
    }
    if (parts.length === 2 && parts[1] === 'read' && method === 'POST') {
      const through = positiveId(body.throughId)
      db.prepare('UPDATE notifications SET seen=1 WHERE user_id=? AND id<=?').run(user.id, through)
      return { ok: true }
    }
  }
  if (parts[0] === 'reports' && parts.length === 1 && method === 'POST') {
    const type = body.type
    if (typeof type !== 'string' || !Object.hasOwn(targets, type)) fail(400, 'Şikâyet türü geçersiz.')
    const id = positiveId(body.id)
    const reason = string(body.reason, 'Şikâyet nedeni', 8, 500)
    ctx.limit('report', 10, 3600)
    const item = targets[type].check(ctx, type, id)
    if (!item || item.ownerId === user.id) fail(404, 'Şikâyet konusu bulunamadı.')
    const result = db.prepare('INSERT OR IGNORE INTO reports (reporter_id,owner_id,type,target_id,excerpt,reason) VALUES (?,?,?,?,?,?)')
      .run(user.id,item.ownerId,type,id,item.excerpt.slice(0,500),reason)
    return { ok:true, duplicate: result.changes === 0 }
  }
  if (parts[0] !== 'moderation') return
  if (!['admin','moderator'].includes(user.role)) fail(403, 'Bu işlem moderasyon yetkisi gerektirir.')
  if (parts.length === 1 && method === 'GET') {
    const status = ctx.query.get('status') ?? 'open'
    if (!['open','closed'].includes(status)) fail(400, 'Şikâyet filtresi geçersiz.')
    const cursor = ctx.query.get('after')
    const after = cursor === null ? null : positiveId(cursor)
    const limit = 25
    // Pending reports start with the oldest so a busy queue cannot bury them.
    const order = status === 'open' ? "r.status='open' AND (? IS NULL OR r.id>?) ORDER BY r.id"
      : "r.status<>'open' AND (? IS NULL OR r.id<?) ORDER BY r.id DESC"
    const rows = db.prepare(`SELECT r.id,r.type,r.target_id AS targetId,r.excerpt,r.reason,r.status,r.action,r.created_at AS createdAt,
      owner.username AS owner,reporter.username AS reporter FROM reports r JOIN users owner ON owner.id=r.owner_id
      JOIN users reporter ON reporter.id=r.reporter_id WHERE ${order} LIMIT ?`).all(after,after,limit+1)
    const reports = rows.slice(0,limit)
    return {
      reports, nextAfter: rows.length>limit ? reports.at(-1).id : null,
      requests: user.role === 'admin' ? db.prepare(`SELECT u.username,a.requested_at AS requestedAt FROM account_requests a
        JOIN users u ON u.id=a.user_id ORDER BY a.requested_at DESC LIMIT 100`).all() : [],
    }
  }
  if (parts.length === 2 && method === 'PATCH') {
    const id = positiveId(parts[1])
    const report = db.prepare('SELECT * FROM reports WHERE id=?').get(id)
    if (!report) fail(404, 'Şikâyet bulunamadı.')
    if (report.status !== 'open') fail(409, 'Bu şikâyet daha önce incelendi.')
    const action = body.action
    if (!['resolve','dismiss','hide','suspend'].includes(action)) fail(400, 'İnceleme işlemi geçersiz.')
    const hide = targets[report.type]?.hide
    if (action === 'hide' && !hide) fail(422, 'Bu içerik türü gizlenemiyor.')
    db.exec('BEGIN IMMEDIATE')
    try {
      if (action === 'hide') db.prepare(hide).run(report.target_id)
      if (action === 'suspend') {
        const owner = db.prepare('SELECT role FROM users WHERE id=?').get(report.owner_id)
        if (user.role !== 'admin' || !owner || owner.role !== 'member') fail(403, 'Bu hesabı askıya alma yetkin yok.')
        db.prepare('UPDATE users SET disabled=1 WHERE id=?').run(report.owner_id)
        db.prepare('DELETE FROM sessions WHERE user_id=?').run(report.owner_id)
      }
      db.prepare('UPDATE reports SET status=?,action=?,resolved_by=? WHERE id=?').run(action === 'dismiss' ? 'dismissed' : 'resolved',action,user.id,id)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    return { ok: true }
  }
}

export function discoverProfiles(ctx) {
  const {db,user,parts,method}=ctx
  if (parts[0] !== 'badges' || parts.length !== 2 || method !== 'GET') return
  const id = positiveId(parts[1])
  const profile = db.prepare('SELECT * FROM users WHERE id=? AND disabled=0').get(id)
  if (!profile || blocked(db,user.id,id)) fail(404, 'Profil bulunamadı.')
  const visiblePosts = 'author_id=? AND hidden=0 AND deleted_at IS NULL'
  const badges = []
  if (profile.share_learning && profile.lesson_count > 0) badges.push({ label:'İlk Ders', origin:'Öğrencinin paylaştığı öğrenme özeti' })
  if (db.prepare("SELECT 1 FROM posts WHERE " + visiblePosts + " AND kind='question' LIMIT 1").get(id)) badges.push({label:'İlk Teknik Soru',origin:'Topluluk etkinliği'})
  if (hasVisibleAcceptedAnswer(db,user.id,id)) badges.push({label:'İlk Faydalı Cevap',origin:'Bir başka üyenin teknik sorusunda çözüm seçilen cevap'})
  if (db.prepare("SELECT 1 FROM posts WHERE " + visiblePosts + " AND kind='project' LIMIT 1").get(id)) badges.push({label:'İlk Proje Paylaşımı',origin:'Topluluk etkinliği'})
  if (visibleClanMemberships(db,user.id,id).length) badges.push({label:'Takım Oyuncusu',origin:'Klan üyeliği'})
  return { badges }
}
