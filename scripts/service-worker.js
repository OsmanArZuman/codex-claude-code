const scope = self.registration.scope
const prefix = 'agent-academy:' + scope + ':'
const cacheName = prefix + RELEASE
const index = new URL('index.html', scope).href
const assets = new Map(ASSETS.map(([path, integrity]) => [new URL(path, scope).href, integrity]))

function prefetch(cache) {
  return cache.addAll([...assets].map(([url, integrity]) => new Request(url, { cache: 'reload', integrity })))
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(prefetch))
})

async function appWindows() {
  return (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
    .filter(client => client.url.startsWith(scope))
}

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const windows = await appWindows()
    if (windows.length <= 1) {
      const previous = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName)
      await Promise.all(previous.map(name => caches.delete(name)))
    }
    await self.clients.claim()
  })())
})

self.addEventListener('message', event => {
  const reply = event.ports[0]
  if (!reply) return
  if (event.data === 'CHECK_PACKAGE' || event.data === 'REPAIR_PACKAGE') {
    event.waitUntil((async () => {
      try {
        const cache = await caches.open(cacheName)
        if (event.data === 'REPAIR_PACKAGE') {
          await prefetch(cache)
        }
        const entries = await Promise.all([...assets.keys()].map(url => cache.match(url)))
        reply.postMessage({ ready: entries.every(response => response?.ok) })
      } catch {
        reply.postMessage({ ready: false })
      }
    })())
  }
  if (event.data === 'APPLY_UPDATE') {
    event.waitUntil((async () => {
      const others = (await appWindows()).some(client => client.id !== event.source?.id)
      if (others) { reply.postMessage({ applied: false }); return }
      reply.postMessage({ applied: true })
      await self.skipWaiting()
    })())
  }
})

async function videoRange(response, range) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  const content = await response.arrayBuffer()
  const size = content.byteLength
  const start = match?.[1] ? Number(match[1]) : Math.max(0, size - Number(match?.[2]))
  const end = match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  if (!match || (!match[1] && !match[2]) || start >= size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } })
  }
  return new Response(content.slice(start, end + 1), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Type': response.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
      'Content-Length': String(end - start + 1),
    },
  })
}

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const url = new URL(request.url)
  if (url.pathname.startsWith('/api/')) return
  url.search = ''
  url.hash = ''

  if (assets.has(url.href) && url.href !== index) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName)
      const response = await cache.match(url.href)
      if (!response) return fetch(request)
      const range = request.headers.get('Range')
      return range && url.pathname.endsWith('.mp4') ? videoRange(response, range) : response
    })())
    return
  }
  if (request.mode === 'navigate' && (url.href === scope || url.href === index)) {
    event.respondWith((async () => (await caches.open(cacheName)).match(index))().then(cached => cached ?? fetch(request)))
  }
})
