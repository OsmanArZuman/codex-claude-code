import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright'
import { startServer } from '../../server/index.mjs'
import { lessonsForLevel } from '../../src/content.ts'

const password = 'synthetic-browser-passphrase'
const peer = 'qa_browser_peer'
const peerTitle = 'QA örnek soru başlığı'
let server: Server
let browser: Browser
let origin: string

before(async () => {
  server = await startServer({ databasePath: ':memory:', host: '127.0.0.1', port: 0, registration: 'open', allowInsecureLocal: true })
  origin = 'http://127.0.0.1:' + (server.address() as AddressInfo).port
  browser = await chromium.launch({ executablePath: process.env.ACADEMY_CHROMIUM_PATH || undefined })
})

after(async () => {
  await browser?.close()
  if (server) await new Promise<void>((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  })
})

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })

async function write(context: BrowserContext, path: string, data: Record<string, unknown> = {}, method = 'POST') {
  const result = await context.request.fetch(origin + '/api' + path, { method, headers: { Origin: origin }, data })
  assert.ok(result.ok(), `${path}: ${result.status()} ${await result.text()}`)
  return result.json()
}

async function fitsViewport(page: Page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Sayfa ekran genişliğini aşmamalı')
}

test('tarayıcıda kayıt, takip, gönderi ve yorum çalışır; Academy çevrimdışı kalır', { timeout: 60_000 }, async t => {
  const peerContext = await browser.newContext({ extraHTTPHeaders: { Origin: origin } })
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  t.after(async () => { await Promise.all([context.close(), peerContext.close()]) })
  const page = await context.newPage()
  page.setDefaultTimeout(9_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))

  const peerRegister = await peerContext.request.post(origin + '/api/auth/register', {
    data: { username: peer, displayName: 'QA Örnek Üye', password },
  })
  assert.ok(peerRegister.ok(), await peerRegister.text())
  const peerPost = await peerContext.request.post(origin + '/api/posts', {
    data: { title: peerTitle, body: 'Yerel doğrulama kaydını nereden görebilirim?', kind: 'question', category: 'general' },
  })
  assert.ok(peerPost.ok(), await peerPost.text())
  const { post } = await peerPost.json()

  await page.goto(origin + '/#/topluluk')
  await page.getByRole('link', { name: 'Gizlilik ve veriler', exact: true }).click()
  await page.getByRole('heading', { level: 1, name: 'Gizlilik ve veriler', exact: true }).waitFor()
  await page.goBack()
  await button(page, 'Hesap oluştur').first().click()
  await field(page, 'Kullanıcı adı').fill('qa_browser')
  await field(page, 'Görünen ad').fill('QA Çevrimiçi Üye')
  await field(page, 'Parola').fill(password)
  await button(page, 'Kaydol').click()
  await button(page, 'Yeni gönderi').waitFor()

  await page.goto(origin + '/#/topluluk/profil/' + peer)
  await button(page, 'Takip et').click()
  await button(page, 'Takibi bırak').waitFor()

  await page.goto(origin + '/#/topluluk')
  await button(page, 'Yeni gönderi').click()
  const newTitle = 'QA öznitelik denemesi'
  const newBody = '<strong data-community-probe>Örnek içerik</strong>'
  await field(page, 'Başlık').fill(newTitle)
  await field(page, 'Metin').fill(newBody)
  await button(page, 'Paylaş').click()
  await page.getByText(newTitle, { exact: true }).first().waitFor()
  await page.getByText(newBody, { exact: true }).first().waitFor()
  assert.equal(await page.locator('[data-community-probe]').count(), 0, 'Gönderi metni HTML olarak yorumlanmamalı')

  await page.goto(origin + '/#/topluluk')
  await page.getByRole('heading', { name: peerTitle, exact: true }).waitFor()
  await field(page, 'Gönderilerde ara').fill('ÖZNİTELİK')
  await button(page, 'Ara').click()
  await page.getByRole('heading', { name: newTitle, exact: true }).waitFor()
  assert.equal(await page.getByRole('heading', { name: peerTitle, exact: true }).count(), 0)
  await button(page, 'Aramayı temizle').click()
  await page.getByRole('heading', { name: peerTitle, exact: true }).waitFor()

  await page.goto(origin + '/#/topluluk/gonderi/' + post.id)
  await page.getByRole('heading', { name: peerTitle, exact: true }).waitFor()
  const comment = 'QA tarayıcısından açıklamalı yanıt'
  await field(page, 'Yorum').fill(comment)
  await button(page, 'Yorum gönder').click()
  await page.getByText(comment, { exact: true }).waitFor()
  await page.reload()
  await page.getByText(comment, { exact: true }).waitFor()
  await page.setViewportSize({ width: 390, height: 850 })
  await fitsViewport(page)

  await page.waitForFunction(() => navigator.serviceWorker.controller !== null &&
    Boolean(document.querySelector('.network-state')?.textContent?.includes('Çevrimdışı hazır')))
  const cachedPaths = await page.evaluate(async () => {
    const keys = await caches.keys()
    const requests = await Promise.all(keys.map(async key => (await caches.open(key)).keys()))
    return requests.flat().map(request => new URL(request.url).pathname)
  })
  assert.ok(cachedPaths.includes('/index.html'))
  assert.ok(cachedPaths.every(path => !path.startsWith('/api/')), 'Kişiye bağlı API yanıtları çevrimdışı önbelleğe alınmamalı')

  await context.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: 'Topluluğa bağlanılamıyor', exact: true }).waitFor()
  assert.equal(await page.getByText(comment, { exact: true }).count(), 0)
  const lesson = lessonsForLevel(2)[0]
  await page.goto(origin + '/#/ders/' + lesson.id)
  await page.reload()
  await page.getByRole('heading', { level: 1, name: lesson.title, exact: true }).waitFor()
  assert.ok(await page.getByRole('heading', { name: 'Öğrenme hedefleri', exact: true }).isVisible())
  assert.equal(await page.evaluate(() => navigator.onLine), false)
  assert.deepEqual(errors, [])
})

test('iki tarayıcı oturumunda klan onayı, özel mesajlar ve bildirim bağlantıları çalışır', { timeout: 60_000 }, async t => {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const mobile = await browser.newContext({ viewport: { width: 390, height: 850 }, isMobile: true, hasTouch: true })
  t.after(async () => { await Promise.all([desktop.close(), mobile.close()]) })
  const ownerPage = await desktop.newPage()
  const memberPage = await mobile.newPage()
  ownerPage.setDefaultTimeout(9_000)
  memberPage.setDefaultTimeout(9_000)
  const owner = { username: 'qa_klan_kurucu', displayName: 'QA Klan Kurucusu', password }
  const member = { username: 'qa_klan_uye', displayName: 'QA Klan Üyesi', password }
  const { account: ownerAccount } = await write(desktop, '/auth/register', owner)
  await write(mobile, '/auth/register', member)
  await write(desktop, '/people/' + member.username + '/follow')
  await write(desktop, '/me', { dmPolicy: 'mutual' }, 'PATCH')

  const { clan } = await write(desktop, '/clans', { name: 'QA Çalışma Klanı', joinMode: 'request' })
  const announcement = 'QA klan üyelerine özel duyuru'
  await write(desktop, '/clans/' + clan.id + '/posts', { kind: 'announcement', body: announcement })

  await memberPage.goto(origin + '/#/bildirimler')
  await memberPage.getByRole('link', { name: owner.displayName + ' seni takip etti', exact: true }).click()
  await memberPage.getByRole('heading', { name: owner.displayName, level: 1 }).waitFor()
  assert.equal(new URL(memberPage.url()).hash, '#/topluluk/profil/' + owner.username)
  await button(memberPage, 'Takip et').click()
  await button(memberPage, 'Takibi bırak').waitFor()

  await memberPage.getByRole('link', { name: 'Mesaj gönder', exact: true }).click()
  await memberPage.getByText('Bu kullanıcıya şu anda mesaj gönderilemiyor.', { exact: false }).waitFor()
  assert.equal(await field(memberPage, 'Mesaj').count(), 0, 'Karşılıklı takip tek başına mesaj izni vermemeli')
  await memberPage.getByRole('region', { name: owner.displayName }).getByRole('link', { name: 'Mesaj gizliliği', exact: true }).click()
  await memberPage.getByRole('combobox', { name: /Kimler bana mesaj gönderebilir/ }).selectOption('mutual')
  await button(memberPage, 'Ayarları kaydet').click()
  await memberPage.getByText('Profil ve gizlilik ayarları kaydedildi.', { exact: true }).waitFor()
  await memberPage.goto(origin + '/#/mesajlar/' + ownerAccount.id)
  const privateMessage = 'QA özel sohbet metni yalnızca iki katılımcı için'
  await field(memberPage, 'Mesaj').fill(privateMessage)
  await button(memberPage, 'Mesaj gönder').click()
  await memberPage.getByText(privateMessage, { exact: true }).waitFor()
  await fitsViewport(memberPage)

  await ownerPage.goto(origin + '/#/bildirimler')
  const conversation = ownerPage.getByRole('link', { name: member.displayName + ' mesaj gönderdi', exact: true })
  await conversation.waitFor()
  assert.equal(await ownerPage.getByText(privateMessage, { exact: true }).count(), 0, 'Özel mesaj içeriği bildirimde gizli kalmalı')
  const read = ownerPage.waitForResponse(response => response.request().method() === 'POST' && /\/api\/messages\/\d+\/read$/.test(response.url()))
  await conversation.click()
  await ownerPage.getByText(privateMessage, { exact: true }).waitFor()
  assert.ok((await read).ok())
  await ownerPage.getByRole('link', { name: '@' + member.username + ' profilini aç', exact: true }).click()
  await ownerPage.getByRole('heading', { name: member.displayName, level: 1 }).waitFor()

  const clanRoute = origin + '/#/klanlar/' + clan.id
  await memberPage.goto(clanRoute)
  await memberPage.getByRole('heading', { name: clan.name, level: 1 }).waitFor()
  assert.equal(await memberPage.getByText(announcement, { exact: true }).count(), 0, 'Üye olmayan kişi klan duyurusunu görmemeli')
  await button(memberPage, 'Katılım başvurusu yap').click()
  await memberPage.getByText('Başvuru bekliyor', { exact: true }).waitFor()
  assert.equal(await memberPage.getByText(announcement, { exact: true }).count(), 0, 'Bekleyen başvuru klan duyurusunu açmamalı')
  await ownerPage.goto(clanRoute)
  await ownerPage.getByRole('region', { name: 'Katılım başvuruları' }).getByRole('button', { name: 'Onayla', exact: true }).click()
  await ownerPage.getByText('Başvuru onaylandı.', { exact: true }).waitFor()
  await fitsViewport(ownerPage)

  await memberPage.goto(origin + '/#/bildirimler')
  await memberPage.getByRole('link', { name: owner.displayName + ' klan başvurunu onayladı', exact: true }).click()
  await memberPage.getByText(announcement, { exact: true }).waitFor()
  await memberPage.getByRole('heading', { name: 'Takım görevleri', exact: true }).waitFor()
  assert.equal(await button(memberPage, 'Klan ayarlarını kaydet').count(), 0)
  await fitsViewport(memberPage)
})

test('hesap kapatma onayı giriş ekranında görünür ve yeni oturumda temizlenir', { timeout: 30_000 }, async t => {
  const context = await browser.newContext({ viewport: { width: 390, height: 850 } })
  const replacement = await browser.newContext()
  t.after(async () => { await Promise.all([context.close(), replacement.close()]) })
  await write(context, '/auth/register', { username: 'qa_closure_ui', displayName: 'QA Kapatma', password })
  await write(replacement, '/auth/register', { username: 'qa_next_session', displayName: 'QA Yeni Oturum', password })
  const page = await context.newPage()
  await page.goto(origin + '/#/topluluk/ayarlar')
  await button(page, 'Hesabı kapatma talebi').click()
  await field(page, 'Parolanı doğrula').fill('wrong-synthetic-password')
  await button(page, 'Talebi onayla').click()
  await page.getByRole('alert').and(page.getByText('Parola geçersiz.', { exact: true })).waitFor()
  await field(page, 'Parolanı doğrula').fill(password)
  await button(page, 'Talebi onayla').click()
  const receipt = page.getByText('Hesabın devre dışı bırakıldı. Veri silme talebin kayda alındı ve yönetici incelemesi bekliyor.', { exact: true })
  await receipt.and(page.locator(':focus')).waitFor()
  await field(page, 'Kullanıcı adı').fill('qa_next_session')
  await field(page, 'Parola').fill(password)
  await button(page, 'Giriş yap').click()
  await page.getByText('@qa_next_session', { exact: false }).waitFor()
  assert.equal(await receipt.count(), 0)
})
