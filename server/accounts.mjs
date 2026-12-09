import { randomBytes } from 'node:crypto'
import { account, checkPassword, fail, hashPassword, safeCode, string, tokenHash } from './core.mjs'

const lifetime = 7 * 24 * 3600
const avatars = ['code', 'terminal', 'book', 'spark', 'leaf', 'orbit']
const sessionUser = (db, token) => token && db.prepare(`SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id
  WHERE token_hash=? AND expires_at>unixepoch() AND disabled=0`).get(tokenHash(token))

export function session(ctx) {
  const name = ctx.secure ? '__Host-aa_session' : 'aa_session'
  const cookie = ctx.req.headers.cookie?.split(';').map(part => part.trim())
    .find(part => part.startsWith(name + '='))?.slice(name.length + 1)
  return { name, token: /^[A-Za-z0-9_-]{43}$/.test(cookie ?? '') ? cookie : undefined }
}

export function authenticated(ctx) {
  return sessionUser(ctx.db, session(ctx).token)
}

function cookie(ctx, value, maxAge) {
  ctx.res.setHeader('Set-Cookie', session(ctx).name + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + (ctx.secure ? '; Secure' : ''))
}

function begin(ctx, id) {
  const now = Math.floor(Date.now() / 1000)
  const token = randomBytes(32).toString('base64url')
  const current = session(ctx).token
  if (current) ctx.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(tokenHash(current))
  ctx.db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now)
  ctx.db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(tokenHash(token), id, now + lifetime)
  cookie(ctx, token, lifetime)
}

function end(ctx) {
  const token = session(ctx).token
  if (token) ctx.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(tokenHash(token))
  cookie(ctx, '', 0)
}

function username(value) {
  const name = string(value, 'Kullanıcı adı', 3, 24).toLowerCase()
  if (!/^[a-z0-9_]+$/.test(name)) fail(400, 'Kullanıcı adında küçük Latin harfi, sayı ve alt çizgi kullan.')
  return name
}

function password(value, registering) {
  if (typeof value !== 'string' || value.length < (registering ? 12 : 1) || value.length > 128) {
    fail(400, registering ? 'Parola 12–128 karakter olmalı.' : 'Kullanıcı adı veya parola geçersiz.')
  }
  return value
}

function registerAllowed(ctx) {
  return ctx.registration === 'open' || (ctx.registration === 'invite' && safeCode(ctx.body.registrationCode, ctx.registrationCode))
}

function changeProfile(ctx) {
  const { user, body, db } = ctx
  const display = body.displayName === undefined ? user.display_name : string(body.displayName, 'Görünen ad', 1, 60)
  const bio = body.bio === undefined ? user.bio : string(body.bio, 'Biyografi', 0, 400)
  const avatar = body.avatar ?? user.avatar
  const policy = body.dmPolicy ?? user.dm_policy
  const share = body.shareLearning ?? Boolean(user.share_learning)
  if (!avatars.includes(avatar) || !['none', 'mutual'].includes(policy) || typeof share !== 'boolean') fail(400, 'Profil tercihi geçersiz.')
  let interests = user.interests
  if (body.interests !== undefined) {
    if (!Array.isArray(body.interests) || body.interests.length > 8) fail(400, 'En fazla sekiz ilgi alanı eklenebilir.')
    interests = JSON.stringify([...new Set(body.interests.map(item => string(item, 'İlgi alanı', 1, 32)))])
  }
  const github = body.github === undefined ? user.github : string(body.github, 'GitHub bağlantısı', 0, 100)
  if (github && !/^https:\/\/github\.com\/[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?\/?$/i.test(github)) fail(400, 'https://github.com/kullanici biçiminde bir profil bağlantısı gir.')
  db.prepare(`UPDATE users SET display_name=?,bio=?,interests=?,avatar=?,github=?,dm_policy=?,share_learning=?,
    learning_level=CASE WHEN ? THEN learning_level ELSE NULL END,lesson_count=CASE WHEN ? THEN lesson_count ELSE NULL END WHERE id=?`)
    .run(display, bio, interests, avatar, github, policy, Number(share), Number(share), Number(share), user.id)
  return { account: account(db.prepare('SELECT * FROM users WHERE id=?').get(user.id)) }
}

async function verifyCurrentPassword(ctx) {
  ctx.limit('account-password', 8, 900)
  if (!await checkPassword(password(ctx.body.password,false), ctx.user.password_hash)) fail(401, 'Parola geçersiz.')
}

function currentAccount(ctx) {
  const current = authenticated(ctx)
  if (!current || current.password_hash !== ctx.user.password_hash) fail(401, 'Oturum değişti. Yeniden giriş yap.')
  return current
}

export async function handleAccounts(ctx) {
  const {parts, method, body, db, user} = ctx
  const route = parts.join('/')
  if (route === 'me' && method === 'GET') return { account: user ? account(user) : null, registration: ctx.registration }
  if (route === 'auth/register' && method === 'POST') {
    if (ctx.registration === 'invite') ctx.limit('invite-check', 24, 900)
    if (!registerAllowed(ctx)) fail(403, 'Kayıt davet kodu gerektiriyor veya bu sunucuda kapalı.')
    const name = username(body.username)
    ctx.limit('register', 8, 3600, name)
    const display = string(body.displayName, 'Görünen ad', 1, 60)
    const hash = await hashPassword(password(body.password, true))
    if (db.prepare('SELECT 1 FROM users WHERE username=?').get(name)) fail(409, 'Bu kullanıcı adı kullanılıyor.')
    const { lastInsertRowid } = db.prepare('INSERT INTO users (username,display_name,password_hash) VALUES (?,?,?)').run(name, display, hash)
    begin(ctx, Number(lastInsertRowid))
    return { account: account(db.prepare('SELECT * FROM users WHERE id=?').get(lastInsertRowid)) }
  }
  if (route === 'auth/login' && method === 'POST') {
    const name = username(body.username)
    ctx.limit('login', 12, 900, name)
    const existing = db.prepare('SELECT * FROM users WHERE username=?').get(name)
    const valid = await checkPassword(password(body.password, false), existing?.password_hash)
    const current = valid && db.prepare('SELECT * FROM users WHERE id=? AND disabled=0 AND password_hash=?').get(existing.id, existing.password_hash)
    if (!current) fail(401, 'Kullanıcı adı veya parola geçersiz.')
    begin(ctx, current.id)
    return { account: account(current) }
  }
  if (route === 'auth/logout' && method === 'POST') {
    end(ctx)
    return { ok: true }
  }
  if (!user) return
  if (route === 'me' && method === 'PATCH') return changeProfile(ctx)
  if (route === 'me/password' && method === 'PUT') {
    const next = password(body.newPassword,true)
    if (next === body.password) fail(400, 'Yeni parola mevcut parolandan farklı olmalı.')
    await verifyCurrentPassword(ctx)
    const hash = await hashPassword(next)
    db.exec('BEGIN IMMEDIATE')
    try {
      const current = currentAccount(ctx)
      db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hash,current.id)
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(current.id)
      begin(ctx,current.id)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    return { ok: true }
  }
  if (route === 'me/learning' && method === 'PUT') {
    const {level,lessonCount}=body
    if (!user.share_learning) fail(403, 'Önce profil ayarından öğrenme paylaşımını aç.')
    if (!(level === null || (Number.isInteger(level) && level >= 1 && level <= 4)) ||
      !Number.isInteger(lessonCount) || lessonCount < 0 || lessonCount > 19) fail(400, 'Öğrenme özeti geçersiz.')
    db.prepare('UPDATE users SET learning_level=?,lesson_count=? WHERE id=?').run(level, lessonCount, user.id)
    return { account: account(db.prepare('SELECT * FROM users WHERE id=?').get(user.id)) }
  }
  if (route === 'me/deactivation' && method === 'POST') {
    await verifyCurrentPassword(ctx)
    db.exec('BEGIN IMMEDIATE')
    try {
      const current = currentAccount(ctx)
      if (current.role === 'admin') fail(409, 'Yönetici devri tamamlanmadan bu hesap kapatılamaz.')
      if (db.prepare('SELECT 1 FROM clans WHERE owner_id=? AND hidden_at IS NULL').get(current.id)) {
        fail(409, 'Hesabı kapatmak için önce etkin klanlarının kuruculuğunu başka üyelere devret.')
      }
      db.prepare('UPDATE users SET disabled=1 WHERE id=?').run(user.id)
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id)
      db.prepare('INSERT OR IGNORE INTO account_requests(user_id) VALUES (?)').run(user.id)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    cookie(ctx,'',0)
    return { ok: true }
  }
}
