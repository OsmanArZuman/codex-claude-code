import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { startServer } from '../server/index.mjs'

const origin = 'https://academy.example.test'
const target = new URL(origin)

async function fixture(t, trustedProxy) {
  const staticDir = await mkdtemp(join(tmpdir(), 'academy-proxy-'))
  t.after(() => rm(staticDir, { recursive: true, force: true }))
  await writeFile(join(staticDir, 'index.html'), '<!doctype html><title>Academy</title>')
  const server = await startServer({ databasePath: ':memory:', staticDir, port: 0, publicOrigin: origin, trustedProxy })
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())))

  return function send(clientIp, { path = '/api/auth/logout', host = target.host, requestOrigin = origin } = {}) {
    const headers = { Host: host, Origin: requestOrigin, 'Content-Type': 'application/json' }
    if (clientIp !== undefined) headers['X-Real-IP'] = clientIp
    return new Promise((resolve, reject) => {
      const req = request({ hostname: '127.0.0.1', port: server.address().port, path, method: 'POST', headers }, res => {
        res.resume()
        res.on('end', () => resolve(res.statusCode))
        res.on('error', reject)
      })
      req.on('error', reject)
      req.end('{}')
    })
  }
}

test('vekil IP yapılandırması HTTPS kökenine ve tek bir IP adresine bağlıdır', async () => {
  await assert.rejects(startServer({ trustedProxy: '127.0.0.1' }), /vekil sunucu.*HTTPS/i)
  await assert.rejects(startServer({ publicOrigin: origin, trustedProxy: '127.0.0.0/24' }), /tek bir IP/i)
})

test('güvenilen vekil tek IP gönderir, adresler ayrı kotalar kullanır', async t => {
  const send = await fixture(t, '127.0.0.1')
  assert.equal(await send(), 400)
  assert.equal(await send('203.0.113.1, 203.0.113.2'), 400)
  assert.equal(await send(['203.0.113.1', '203.0.113.2']), 400)
  assert.equal(await send('::1%lo'), 400)
  assert.equal(await send('203.0.113.1', { host: 'different.example.test' }), 400)
  assert.equal(await send('203.0.113.1', { requestOrigin: 'https://different.example.test' }), 403)
  for (let count = 0; count < 100; count++) assert.equal(await send('203.0.113.1'), 200)
  assert.equal(await send('203.0.113.1'), 429)
  assert.equal(await send('::ffff:cb00:7101'), 429, 'IPv4 eşlemeli adres ayrı kota üretmemeli')
  assert.equal(await send('203.0.113.2'), 200)
})

test('güvenilmeyen bağlantıdaki istemci adresi başlığı hız sınırını değiştirmez', async t => {
  const send = await fixture(t, '127.0.0.2')
  for (let count = 1; count <= 100; count++) assert.equal(await send(`203.0.113.${count}`), 200)
  assert.equal(await send('203.0.113.101'), 429)
})
