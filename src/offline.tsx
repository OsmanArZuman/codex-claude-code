/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Network } from '@capacitor/network'
import { native } from './native.ts'

type Package = 'disabled' | 'preparing' | 'ready' | 'incomplete' | 'bundled'

function askWorker<T>(worker: ServiceWorker, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel()
    const timer = window.setTimeout(() => {
      channel.port1.close()
      reject(new Error('Çevrimdışı paket yanıt vermedi.'))
    }, 5000)
    channel.port1.onmessage = event => {
      window.clearTimeout(timer)
      channel.port1.close()
      resolve(event.data)
    }
    worker.postMessage(message, [channel.port2])
  })
}

const supported = !native && import.meta.env.PROD && 'serviceWorker' in navigator

export function useOffline() {
  const [online, setOnline] = useState(navigator.onLine)
  const [status, setStatus] = useState<Package>(native ? 'bundled' : supported ? 'preparing' : 'disabled')
  const [update, setUpdate] = useState(false)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const apply = useRef(false)
  const registration = useRef<ServiceWorkerRegistration | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (native) {
      let active = true
      const listener = Network.addListener('networkStatusChange', status => {
        if (active) setOnline(status.connected)
      }).catch(() => undefined)
      void Network.getStatus().then(status => {
        if (active) setOnline(status.connected)
      }, () => undefined)
      return () => {
        active = false
        void listener.then(handle => handle?.remove())
      }
    }
    const connection = () => setOnline(navigator.onLine)
    window.addEventListener('online', connection)
    window.addEventListener('offline', connection)
    return () => {
      window.removeEventListener('online', connection)
      window.removeEventListener('offline', connection)
    }
  }, [])

  useEffect(() => {
    if (!supported) return
    let mounted = true
    let refreshSequence = 0
    const watched = new Set<ServiceWorker>()
    async function refresh() {
      const sequence = ++refreshSequence
      const controller = navigator.serviceWorker.controller
      const current = registration.current
      if (!mounted) return
      setUpdate(Boolean(controller && current?.waiting))
      if (!controller) {
        setStatus(current?.installing || current?.active ? 'preparing' : 'incomplete')
        return
      }
      const ready = await askWorker<{ ready: boolean }>(controller, 'CHECK_PACKAGE').then(state => state.ready, () => false)
      if (mounted && sequence === refreshSequence) setStatus(ready ? 'ready' : 'incomplete')
    }
    function observe() {
      const worker = registration.current?.installing
      if (worker && !watched.has(worker)) {
        watched.add(worker)
        worker.addEventListener('statechange', refresh)
      }
      void refresh()
    }
    function controllerChange() {
      if (apply.current) window.location.reload()
      else void refresh()
    }
    navigator.serviceWorker.addEventListener('controllerchange', controllerChange)
    window.addEventListener('focus', refresh)
    navigator.serviceWorker.register(new URL('./sw.js', document.baseURI), { updateViaCache: 'none' })
      .then(current => {
        if (!mounted) return
        registration.current = current
        current.addEventListener('updatefound', observe)
        observe()
      })
      .catch(() => { if (mounted) setStatus('incomplete') })
    return () => {
      mounted = false
      navigator.serviceWorker.removeEventListener('controllerchange', controllerChange)
      window.removeEventListener('focus', refresh)
      registration.current?.removeEventListener('updatefound', observe)
      for (const worker of watched) worker.removeEventListener('statechange', refresh)
    }
  }, [retry])

  async function check() {
    if (!navigator.onLine) { setMessage('Güncellemeyi kontrol etmek için internete bağlan.'); return }
    setMessage('')
    setLoading(true)
    try {
      // A cache entry can be evicted while the worker remains installed.
      const controller = navigator.serviceWorker.controller
      if (status === 'incomplete' && controller) {
        const repaired = await askWorker<{ ready: boolean }>(controller, 'REPAIR_PACKAGE')
        setStatus(repaired.ready ? 'ready' : 'incomplete')
        if (!repaired.ready) setMessage('Paket tamamlanamadı. Bağlantını ve tarayıcı depolamasını kontrol et.')
      }
      const current = registration.current
      if (!current?.active && !current?.installing && !current?.waiting) {
        setStatus('preparing')
        setRetry(count => count + 1)
      } else await current.update()
    } catch { setMessage('Güncelleme kontrolü tamamlanamadı.') }
    finally { setLoading(false) }
  }

  async function applyUpdate() {
    const waiting = registration.current?.waiting
    if (!waiting) return
    setLoading(true)
    setMessage('')
    apply.current = true
    try {
      const result = await askWorker<{ applied: boolean }>(waiting, 'APPLY_UPDATE')
      if (result.applied) return
      setMessage('Güncellemeyi uygulamak için Agent Academy’nin diğer sekmelerini kapat.')
    } catch { setMessage('Güncelleme uygulanamadı.') }
    apply.current = false
    setLoading(false)
  }
  return { online, status, ready: status === 'ready' || status === 'bundled', update, message, loading, check, applyUpdate }
}

const statusLabels: Record<Package, string> = {
  disabled: 'Çevrimdışı paket için üretim derlemesini desteklenen bir tarayıcıda HTTPS veya localhost üzerinden aç.',
  preparing: 'Çevrimdışı paket hazırlanıyor.',
  ready: 'Temel dersler, sınavlar ve PDF çevrimdışı hazır.',
  incomplete: 'Çevrimdışı paket henüz hazır değil.',
  bundled: 'Temel dersler, sınavlar ve PDF uygulamaya dahil. İlk açılışta internet gerekmiyor.',
}

export function OfflineControls({ offline, writing }: { offline: ReturnType<typeof useOffline>; writing: boolean }) {
  return <section className="card article">
    <h2>Çevrimdışı kullanım</h2>
    <p role="status">{statusLabels[offline.status]}</p>
    <p>Bağlantı: {offline.online ? 'Çevrimiçi' : 'Çevrimdışı'}. Gerçek Codex ve Claude Code görevleri internet bağlantısı ister.</p>
    {offline.update && <p className="notice">Yeni sürüm hazır. Uygulandıktan sonra sayfa yenilenir.</p>}
    {offline.status !== 'disabled' && offline.status !== 'bundled' && <button className="button secondary" disabled={offline.loading || writing} onClick={offline.update ? offline.applyUpdate : offline.check}><RefreshCw size={16} />{offline.update ? 'Güncellemeyi uygula' : 'Paketi ve güncellemeyi kontrol et'}</button>}
    {offline.message && <p className="notice" role="status">{offline.message}</p>}
  </section>
}
