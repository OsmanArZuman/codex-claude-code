import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { after, before, test, type TestContext } from 'node:test'
import { chromium, type Browser, type Locator, type Page } from 'playwright'
import { preview, type PreviewServer } from 'vite'
import { lessons, lessonsForLevel } from '../../src/content.ts'
import { levels, practices, questions } from '../../src/placement.ts'
import type { Data } from '../../src/storage.ts'

let server: PreviewServer
let browser: Browser
let origin: string

before(async () => {
  server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
  const address = server.httpServer.address() as AddressInfo
  origin = 'http://127.0.0.1:' + address.port
  browser = await chromium.launch({ executablePath: process.env.ACADEMY_CHROMIUM_PATH || undefined })
})

after(async () => {
  await browser?.close()
  if (server) await new Promise<void>((resolve, reject) => {
    server.httpServer.close(error => error ? reject(error) : resolve())
  })
})

async function session(t: TestContext, width = 1280) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(8_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  t.after(async () => {
    await context.close()
    assert.deepEqual(errors, [], 'Sayfada yakalanmamış JavaScript hatası')
  })
  return { context, page }
}

async function open(page: Page, route: string, heading: string | RegExp) {
  await page.goto(origin + '/#' + route)
  await page.getByRole('heading', { level: 1, name: heading, exact: true }).waitFor()
}

const dashboardTitle = /^(Kodlama ajanlarıyla üretmeye başla|Kaldığın yerden devam et)\.$/

async function workOffline(page: Page) {
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null && Boolean(document.querySelector('.network-state')?.textContent?.includes('Çevrimdışı hazır')))
  await page.context().setOffline(true)
  await page.reload()
  await page.getByText('Çevrimdışı', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => navigator.onLine), false)
}

// IndexedDB-backed controls can take a render to apply their new checked state.
async function choose(page: Page, option: Locator) {
  await option.click()
  await option.and(page.locator(':checked')).waitFor()
}


function lessonLinks(page: Page) {
  return page.getByRole('region', { name: 'Dersler', exact: true }).getByRole('link').evaluateAll(links => links.map(link => link.getAttribute('href')))
}

test('katalog, dört seviyeyi ve bütün ders yollarını açar', { timeout: 35_000 }, async t => {
  const { page } = await session(t)
  await open(page, '/kutuphane', 'Eğitim kütüphanesi')
  assert.ok(lessons.length >= 19)
  assert.deepEqual(await lessonLinks(page), lessons.map(lesson => '#/ders/' + lesson.id))

  for (const level of levels) {
    await page.getByRole('link', { name: level.name + ' derslerini gör', exact: true }).click()
    await page.getByRole('heading', { level: 1, name: 'Seviye ' + level.id + ' · ' + level.name, exact: true }).waitFor()
    assert.deepEqual(await lessonLinks(page), lessonsForLevel(level.id).map(lesson => '#/ders/' + lesson.id))
    await page.getByRole('link', { name: 'Bütün seviyeler', exact: true }).click()
    await page.getByRole('heading', { level: 1, name: 'Eğitim kütüphanesi', exact: true }).waitFor()
  }

  for (const lesson of lessons) {
    await open(page, '/ders/' + lesson.id, lesson.title)
    assert.ok(await page.getByRole('heading', { name: 'Öğrenme hedefleri', exact: true }).isVisible())
  }
})

test('mobil menü ve seviye sorusu klavye odağını korur', { timeout: 30_000 }, async t => {
  const { page } = await session(t, 360)
  await open(page, '/', dashboardTitle)
  const opener = page.getByRole('button', { name: 'Diğer', exact: true })
  const menu = page.getByRole('dialog', { name: 'Diğer bölümler', exact: true })
  await opener.focus()
  await page.keyboard.press('Enter')
  await menu.getByRole('link', { name: 'Ana panel', exact: true }).and(page.locator(':focus')).waitFor()
  await page.keyboard.press('Escape')
  await opener.and(page.locator(':focus')).waitFor()
  await page.keyboard.press('Enter')
  const settings = menu.getByRole('link', { name: 'Ayarlar ve yedekleme', exact: true })
  await settings.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('heading', { level: 1, name: 'Ayarlar ve yedekleme' }).waitFor()
  await page.locator('main:focus').waitFor()

  await page.setViewportSize({ width: 768, height: 900 })
  await opener.click()
  await menu.waitFor()
  await page.setViewportSize({ width: 1024, height: 900 })
  await menu.waitFor({ state: 'hidden' })
  await page.getByRole('navigation', { name: 'Ana menü', exact: true }).waitFor()
  await page.locator('main:focus').waitFor()

  await open(page, '/seviye-testi', 'Seviye belirleme')
  await page.getByRole('button', { name: 'Teste başla', exact: true }).click()
  const answer = page.getByRole('radio', { name: questions[0].options[0], exact: true })
  await answer.focus()
  await page.keyboard.press('Space')
  await answer.and(page.locator(':checked:focus')).waitFor()
  await page.locator('fieldset[aria-busy="false"]').waitFor()
  assert.ok(await answer.evaluate(input => input === document.activeElement))
})

test('çevrimdışı ileri seviye dersi, quiz, görev ve öğrenme geçmişi kalıcıdır', { timeout: 45_000 }, async t => {
  const { page } = await session(t)
  const lesson = lessonsForLevel(3)[1]
  await open(page, '/ders/' + lesson.id, lesson.title)
  await workOffline(page)
  await page.getByRole('heading', { level: 1, name: lesson.title, exact: true }).waitFor()

  await page.getByRole('button', { name: 'Mini sınav', exact: true }).click()
  for (const [index, question] of lesson.quiz.entries()) {
    const group = page.getByRole('group', { name: (index + 1) + '. ' + question.text, exact: true })
    await group.getByRole('radio', { name: question.options[(question.correct + 1) % question.options.length], exact: true }).check()
  }
  await page.getByRole('button', { name: 'Cevapları değerlendir', exact: true }).click()
  await page.getByText('Son puan: 0/' + lesson.quiz.length, { exact: false }).waitFor()
  assert.ok(await page.getByText(lesson.quiz[0].explanation, { exact: false }).isVisible())

  await open(page, '/', dashboardTitle)
  const gap = page.getByRole('link', { name: lesson.objectives[0], exact: true })
  assert.equal(await gap.getAttribute('href'), '#/ders/' + lesson.id)
  await gap.click()
  await page.getByRole('button', { name: 'Mini sınav', exact: true }).click()
  await page.getByRole('button', { name: 'Tekrar dene', exact: true }).click()
  for (const [index, question] of lesson.quiz.entries()) {
    const group = page.getByRole('group', { name: (index + 1) + '. ' + question.text, exact: true })
    await group.getByRole('radio', { name: question.options[question.correct], exact: true }).check()
  }
  await page.getByRole('button', { name: 'Cevapları değerlendir', exact: true }).click()
  await page.getByText('Son puan: ' + lesson.quiz.length + '/' + lesson.quiz.length, { exact: false }).waitFor()
  await page.getByRole('button', { name: 'Tamamlandı olarak işaretle', exact: true }).click()
  await page.getByRole('button', { name: 'Tamamlandı işaretini kaldır', exact: true }).waitFor()

  await open(page, '/laboratuvar/' + lesson.id, lesson.exercise.title)
  await page.getByText('Örnek veri ve açıklama', { exact: true }).click()
  assert.ok(await page.getByText(lesson.example, { exact: true }).isVisible())
  for (const check of lesson.exercise.checks) await choose(page, page.getByRole('checkbox', { name: check, exact: true }))
  await page.getByText(lesson.exercise.checks.length + ' / ' + lesson.exercise.checks.length + ' kontrol tamamlandı', { exact: true }).waitFor()
  await page.reload()
  await page.getByRole('heading', { level: 1, name: lesson.exercise.title, exact: true }).waitFor()
  for (const check of lesson.exercise.checks) assert.ok(await page.getByRole('checkbox', { name: check, exact: true }).isChecked())

  await open(page, '/', dashboardTitle)
  const history = page.getByRole('region', { name: 'Öğrenme geçmişi', exact: true })
  await history.getByRole('link', { name: 'Ders tamamlandı · ' + lesson.title, exact: true }).waitFor()
  await history.getByRole('link', { name: 'Görev tamamlandı · ' + lesson.title, exact: true }).waitFor()
  await history.getByRole('link', { name: 'Quiz · ' + lesson.title + ' · ' + lesson.quiz.length + '/' + lesson.quiz.length, exact: true }).waitFor()
  assert.equal(await gap.count(), 0)
  await history.getByRole('link', { name: 'Quiz · ' + lesson.title + ' · 0/' + lesson.quiz.length, exact: true }).click()
  await page.getByText(new RegExp('Seçilen denemenin puanı: 0/' + lesson.quiz.length)).waitFor()
})

const noteTitle = 'Tarayıcı QA notu'
const plainTextMarker = '<strong data-academy-probe>örnek</strong>'

async function createNote(page: Page, title: string, tags: string, body: string) {
  await page.getByRole('button', { name: 'Yeni not', exact: true }).click()
  await page.getByRole('textbox', { name: 'Başlık', exact: true }).fill(title)
  await page.getByRole('textbox', { name: 'Etiketler', exact: true }).fill(tags)
  await page.getByRole('textbox', { name: 'Not', exact: true }).fill(body)
  await page.getByRole('button', { name: 'Kaydet', exact: true }).click()
  await page.getByRole('heading', { level: 2, name: title, exact: true }).waitFor()
}

test('mobil ve çevrimdışı defterde etiket düzenlenir, yedek yeni profile geri yüklenir', { timeout: 50_000 }, async t => {
  const { page } = await session(t, 390)
  await open(page, '/', dashboardTitle)
  await workOffline(page)
  await page.locator('.dashboard-illustration').evaluate((image: HTMLImageElement) => image.decode())
  assert.equal(await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].some(font => font.family === 'Manrope' && font.status === 'loaded')
  }), true, 'Arayüz yazı tipi çevrimdışı paketten yüklenmeli')
  const menu = page.getByRole('button', { name: 'Diğer', exact: true })
  await menu.focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Ana panel')
  await page.keyboard.press('Escape')
  await menu.and(page.locator('[aria-expanded="false"]')).waitFor()
  await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Diğer')
  await page.keyboard.press('Enter')
  await page.getByRole('navigation', { name: 'Ana menü', exact: true }).getByRole('link', { name: 'Öğrenme defteri', exact: true }).click()
  await page.getByRole('heading', { level: 1, name: 'Öğrenme defteri', exact: true }).waitFor()
  await page.waitForFunction(() => document.activeElement === document.querySelector('main'))
  await createNote(page, noteTitle, '#İZİN, Git, İZİN', plainTextMarker)
  await createNote(page, 'İkinci not', 'test', 'Arama için farklı etiket')
  assert.equal(await page.locator('[data-academy-probe]').count(), 0)
  assert.ok(await page.getByText(plainTextMarker, { exact: true }).isVisible())
  await page.getByRole('combobox', { name: 'Etikete göre', exact: true }).selectOption('izin')
  await page.getByRole('status').getByText('1 not bulundu.', { exact: true }).waitFor()
  assert.equal(await page.getByRole('heading', { name: 'İkinci not', exact: true }).count(), 0)
  await page.getByRole('button', { name: 'Filtreleri temizle', exact: true }).click()

  const edited = noteTitle + ' güncel'
  const note = page.getByRole('article').filter({ has: page.getByRole('heading', { name: noteTitle, exact: true }) })
  await note.getByRole('button', { name: 'Düzenle', exact: true }).click()
  await page.getByRole('textbox', { name: 'Başlık', exact: true }).fill(edited)
  await page.getByRole('button', { name: 'Kaydet', exact: true }).click()
  await page.getByRole('heading', { level: 2, name: edited, exact: true }).waitFor()
  await page.reload()
  await page.getByRole('heading', { level: 2, name: edited, exact: true }).waitFor()
  await page.getByRole('textbox', { name: 'Notlarda ara', exact: true }).fill('İZİN')
  assert.equal(await page.getByRole('heading', { name: 'İkinci not', exact: true }).count(), 0)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

  await open(page, '/ayarlar', 'Ayarlar ve yedekleme')
  const downloadReady = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON yedeğini indir', exact: true }).click()
  const download = await downloadReady
  const path = await download.path()
  assert.ok(path)
  const backup = await readFile(path)
  const data: Data = JSON.parse(backup.toString('utf8'))
  assert.equal(data.version, 3)
  assert.deepEqual(data.notes.find(note => note.title === edited)?.tags, ['izin', 'git'])

  const { page: recovered } = await session(t)
  await open(recovered, '/ayarlar', 'Ayarlar ve yedekleme')
  const input = recovered.locator('input[type=file]')
  await recovered.evaluate(() => {
    const probe = window as Window & { finishOlderRead?: () => void; olderReadFinished?: boolean }
    const original = File.prototype.text
    File.prototype.text = async function () {
      if (this.name !== 'daha-eski.json') return original.call(this)
      await new Promise<void>(resolve => { probe.finishOlderRead = resolve })
      const result = await original.call(this)
      setTimeout(() => { probe.olderReadFinished = true }, 0)
      return result
    }
  })
  await input.setInputFiles({ name: 'daha-eski.json', mimeType: 'application/json', buffer: backup })
  await recovered.waitForFunction(() => 'finishOlderRead' in window)
  await input.setInputFiles({ name: 'yedek.json', mimeType: 'application/json', buffer: backup })
  await recovered.getByText('yedek.json', { exact: true }).waitFor()
  await recovered.evaluate(() => (window as Window & { finishOlderRead: () => void }).finishOlderRead())
  await recovered.waitForFunction(() => (window as Window & { olderReadFinished?: boolean }).olderReadFinished)
  await recovered.getByText('yedek.json', { exact: true }).waitFor()
  assert.equal(await recovered.getByText('daha-eski.json', { exact: true }).count(), 0)
  await recovered.getByRole('button', { name: 'Geri yüklemeyi onayla', exact: true }).click()
  await recovered.getByText('Yedek geri yüklendi.', { exact: true }).waitFor()
  await input.setInputFiles({ name: 'bozuk.json', mimeType: 'application/json', buffer: Buffer.from('{"version":2}') })
  await recovered.getByRole('alert').getByText('Yedek biçimi veya sürümü desteklenmiyor.', { exact: true }).waitFor()
  await open(recovered, '/defter', 'Öğrenme defteri')
  const restoredNote = recovered.getByRole('article').filter({ has: recovered.getByRole('heading', { name: edited, exact: true }) })
  await restoredNote.getByRole('button', { name: 'izin', exact: true }).waitFor()
  await restoredNote.getByRole('button', { name: 'Sil', exact: true }).click()
  await restoredNote.getByRole('button', { name: 'Silmeyi onayla', exact: true }).click()
  await recovered.getByRole('heading', { name: edited, exact: true }).waitFor({ state: 'detached' })
  await recovered.reload()
  await recovered.getByRole('heading', { name: 'İkinci not', exact: true }).waitFor()
  assert.equal(await recovered.getByRole('heading', { name: edited, exact: true }).count(), 0)
})

test('20 soruluk yerleştirme önerisi uygulama kanıtıyla yükselir', { timeout: 45_000 }, async t => {
  const { page } = await session(t)
  await open(page, '/', dashboardTitle)
  await page.getByRole('link', { name: 'Seviyeni belirle', exact: true }).click()
  await page.getByRole('button', { name: 'Teste başla', exact: true }).click()

  for (const [index, question] of questions.entries()) {
    await page.getByRole('heading', { level: 2, name: question.text, exact: true }).waitFor()
    await choose(page, page.getByRole('radio', { name: question.options[question.correct], exact: true }))
    if (index < questions.length - 1) await page.getByRole('button', { name: 'Sonraki', exact: true }).click()
  }

  await page.getByRole('button', { name: 'Testi değerlendir', exact: true }).click()
  await page.getByRole('heading', { name: 'Seviye 2 · Temel Kullanıcı', exact: true }).waitFor()
  await page.getByText('20 / 20 doğru · 0 bilmiyorum', { exact: true }).waitFor()
  for (const id of ['advanced', 'expert'] as const) {
    const practice = practices[id]
    await page.getByRole('link', { name: practice.title, exact: true }).click()
    await page.getByRole('heading', { level: 1, name: practice.title, exact: true }).waitFor()
    for (const question of practice.questions) {
      const group = page.getByRole('group', { name: question.text, exact: true })
      await choose(page, group.getByRole('radio', { name: question.options[question.correct], exact: true }))
    }
    await page.getByRole('button', { name: 'Uygulamayı değerlendir', exact: true }).click()
    await page.getByText('Tüm uygulama ölçütleri doğrulandı.', { exact: true }).waitFor()
    await page.getByRole('link', { name: 'Yerleştirme sonucuna dön', exact: true }).click()
    await page.getByRole('heading', { name: id === 'advanced' ? 'Seviye 3 · İleri Kullanıcı' : 'Seviye 4 · Uzmanlaşma', exact: true }).waitFor()
  }
  await page.getByRole('link', { name: 'Önerilen dersleri aç', exact: true }).click()
  await page.getByRole('heading', { level: 1, name: 'Seviye 4 · Uzmanlaşma', exact: true }).waitFor()
  assert.deepEqual(await lessonLinks(page), lessonsForLevel(4).map(lesson => '#/ders/' + lesson.id))
})

test('çevrimdışı video oynar, altyazı ve metin dökümü yüklenir', { timeout: 35_000 }, async t => {
  const { page } = await session(t, 390)
  const files = new URL('../../public/materials/', import.meta.url)
  const clip = await readFile(new URL('seviye-1.mp4', files))
  const transcript = (await readFile(new URL('seviye-1.txt', files), 'utf8')).trim()
  assert.ok(transcript.length > 0, 'Yerel metin dökümü boş olmamalı')

  await open(page, '/materyaller', 'Materyaller ve sözlük')
  await workOffline(page)
  await page.getByRole('heading', { name: 'Video dersler', exact: true }).waitFor()
  const lesson = page.locator('details.video-lesson').filter({ hasText: /^Seviye 1 · / })
  await lesson.locator(':scope > summary').click()
  const player = lesson.locator('video')
  await player.waitFor({ state: 'visible' })

  await page.waitForFunction(() => {
    const video = document.querySelector('video')
    return Boolean(video && video.readyState >= HTMLMediaElement.HAVE_METADATA && video.videoWidth > 0 && video.duration > 1)
  })
  await player.evaluate(video => {
    video.muted = true
    return video.play()
  })
  await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 0.15)
  await player.evaluate(video => {
    video.pause()
    video.textTracks[0].mode = 'hidden'
  })
  await page.waitForFunction(() => (document.querySelector('video')?.textTracks[0]?.cues?.length ?? 0) > 0)

  await lesson.getByText('Metin dökümü', { exact: true }).click()
  await lesson.getByText(transcript, { exact: true }).waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

  const part = await page.evaluate(async () => {
    const response = await fetch('./materials/seviye-1.mp4', { headers: { Range: 'bytes=0-31' } })
    return {
      status: response.status,
      type: response.headers.get('Content-Type'),
      range: response.headers.get('Content-Range'),
      data: Array.from(new Uint8Array(await response.arrayBuffer())),
    }
  })
  assert.equal(part.status, 206)
  assert.match(part.type ?? '', /^video\/mp4(?:;|$)/i)
  assert.equal(part.range, 'bytes 0-31/' + clip.length)
  assert.deepEqual(part.data, Array.from(clip.subarray(0, 32)))
})
