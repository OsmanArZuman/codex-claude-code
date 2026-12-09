import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { openDatabase } from './index.mjs'

const [command, username, role, ...rest] = process.argv.slice(2)
const roles = ['member', 'moderator', 'admin']
const databasePath = process.env.ACADEMY_DB || fileURLToPath(new URL('../.academy/community.sqlite', import.meta.url))

function manage() {
  if (!username || !/^[a-z0-9_]{3,24}$/.test(username) || rest.length ||
      !((command === 'role' && roles.includes(role)) || (command === 'restore' && role === undefined))) {
    throw new Error('Kullanım: npm run manage -- role kullanıcı üye-rolü (member, moderator, admin) veya npm run manage -- restore kullanıcı')
  }
  if (!statSync(databasePath, { throwIfNoEntry: false })?.isFile()) {
    throw new Error('Mevcut topluluk veritabanı bulunamadı. ACADEMY_DB yolunu kontrol et.')
  }
  const db = openDatabase(databasePath)
  try {
    db.exec('BEGIN IMMEDIATE')
    const user = db.prepare('SELECT id,role,disabled FROM users WHERE username=?').get(username)
    if (!user) throw new Error('Kullanıcı bulunamadı.')
    if (command === 'role') {
      if (user.disabled) throw new Error('Rol atamak için hesabın etkin olması gerekir.')
      const otherAdmin = db.prepare("SELECT 1 FROM users WHERE role='admin' AND disabled=0 AND id<>? LIMIT 1")
      if (user.role === 'admin' && role !== 'admin' && !otherAdmin.get(user.id)) {
        throw new Error('Son etkin yöneticinin rolü düşürülemez. Önce başka bir yönetici ata.')
      }
      db.prepare('UPDATE users SET role=? WHERE id=?').run(role,user.id)
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id)
    } else {
      if (!user.disabled) throw new Error('Hesap zaten etkin.')
      if (db.prepare('SELECT 1 FROM account_requests WHERE user_id=?').get(user.id)) {
        throw new Error('Kullanıcının veri talebi yönetici incelemesinde. Bu komut yalnızca moderasyon askısını kaldırır.')
      }
      db.prepare('UPDATE users SET disabled=0 WHERE id=?').run(user.id)
    }
    db.exec('COMMIT')
  } finally {
    db.close()
  }
}

try {
  manage()
  console.log(command === 'role' ? `@${username} için ${role} rolü kaydedildi.` : `@${username} yeniden etkinleştirildi.`)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
