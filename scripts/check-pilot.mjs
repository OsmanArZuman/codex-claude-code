import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export async function checkPilot(address, request = fetch) {
  if (typeof address !== 'string' || !address.startsWith('https://')) {
    throw new Error('Tam bir HTTPS kökeni ver. Örnek: https://egitim.example.org')
  }
  const target = new URL(address)
  if (target.protocol !== 'https:' || (address !== target.origin && address !== target.origin + '/')) {
    throw new Error('HTTPS kökeni kullanıcı bilgisi, yol, sorgu veya parça içermemeli.')
  }

  async function get(path, status, type) {
    const response = await request(new URL(path, target), {
      redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(8_000),
    })
    if (response.status !== status) throw new Error(`${path} yanıtı: ${response.status}. Beklenen: ${status}.`)
    if (!response.headers.get('content-type')?.startsWith(type)) throw new Error(`${path} için içerik türü geçersiz.`)
    if (path.startsWith('/api/') && !response.headers.get('cache-control')?.split(',').some(value => value.trim() === 'no-store')) {
      throw new Error(`${path} yanıtında no-store eksik.`)
    }
    return response
  }

  const page = await get('/', 200, 'text/html')
  const hsts = page.headers.get('strict-transport-security') ?? ''
  if (!/(^|;)\s*max-age\s*=\s*[1-9]\d*\s*(;|$)/i.test(hsts)) throw new Error('HTTPS için HSTS eksik veya süresi geçersiz.')
  const policy = page.headers.get('content-security-policy')?.split(';').map(value => value.trim()) ?? []
  if (!policy.includes("script-src 'self'") || !policy.includes("frame-ancestors 'none'")) {
    throw new Error('İçerik güvenliği başlığı beklenen betik ve çerçeve kısıtlarını içermiyor.')
  }
  if (!(await page.text()).includes('<title>Agent Academy</title>')) throw new Error('Bu kökende Agent Academy ana sayfası bulunamadı.')

  const worker = await get('/sw.js', 200, 'text/javascript')
  await worker.body?.cancel()
  const health = await get('/api/health', 200, 'application/json')
  if ((await health.json()).ok !== true) throw new Error('Sağlık kontrolü hazır durumunda değil.')
  const session = await get('/api/me', 200, 'application/json')
  const anonymous = await session.json()
  if (anonymous.account !== null || !['closed', 'invite'].includes(anonymous.registration)) {
    throw new Error('Anonim oturum boş olmalı ve kayıt kapalı ya da davetli olmalı.')
  }
  for (const path of ['/api/notifications', '/api/messages', '/api/moderation']) {
    const denied = await get(path, 401, 'application/json')
    await denied.body?.cancel()
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    await checkPilot(process.argv[2])
    console.log('HTTPS, uygulama ve Service Worker, kapalı/davetli kayıt ve anonim erişim sınırları doğrulandı.')
  } catch (error) {
    console.error(error.message)
    if (typeof error.cause?.code === 'string') console.error(error.cause.code)
    process.exitCode = 1
  }
}
