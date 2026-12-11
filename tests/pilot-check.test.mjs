import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkPilot } from '../scripts/check-pilot.mjs'

const origin = 'https://egitim.example.test'

function fixture({ registration = 'invite', exposed = false } = {}) {
  return async (url, options) => {
    assert.equal(url.origin, origin)
    assert.equal(options.redirect, 'error')
    assert.equal(options.credentials, 'omit')
    if (url.pathname === '/') return new Response('<title>Agent Academy</title>', { headers: {
      'content-type': 'text/html', 'strict-transport-security': 'max-age=31536000',
      'content-security-policy': "script-src 'self'; frame-ancestors 'none'",
    } })
    if (url.pathname === '/sw.js') return new Response('', { headers: { 'content-type': 'text/javascript' } })
    const headers = { 'cache-control': 'no-store' }
    if (url.pathname === '/api/health') return Response.json({ ok: true }, { headers })
    if (url.pathname === '/api/me') return Response.json({ account: null, registration }, { headers })
    return Response.json({ error: 'Giriş yap.' }, { headers, status: exposed && url.pathname === '/api/messages' ? 200 : 401 })
  }
}

test('pilot denetimi çerez göndermeden aynı HTTPS kökenindeki korumaları doğrular', async () => {
  await checkPilot(origin, fixture())
  await checkPilot(origin + '/', fixture({ registration: 'closed' }))
  await assert.rejects(checkPilot('http://egitim.example.test', fixture()), /HTTPS/)
  await assert.rejects(checkPilot(origin + '/path', fixture()), /yol/)
})

test('pilot denetimi açık kayıt veya anonim mesaj erişiminde başarısız olur', async () => {
  await assert.rejects(checkPilot(origin, fixture({ registration: 'open' })), /davetli/)
  await assert.rejects(checkPilot(origin, fixture({ exposed: true })), /\/api\/messages yanıtı: 200/)
})
