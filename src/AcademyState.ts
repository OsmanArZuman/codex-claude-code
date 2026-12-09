import { useEffect, useRef, useState } from 'react'
import { importData, loadData, updateData, type Save } from './database.ts'
import { clearExports } from './native.ts'
import { initial, key, serialize, type Data } from './storage.ts'

export function useAcademyState() {
  const [data, setData] = useState(initial)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [writing, setWriting] = useState(0)
  const channel = useRef<BroadcastChannel | null>(null)
  const revision = useRef(0)

  useEffect(() => {
    let mounted = true
    const refresh = async () => {
      const observed = revision.current
      try {
        const next = await loadData()
        if (mounted && observed === revision.current) {
          setData(next)
          setError('')
        }
      } catch {
        if (mounted && observed === revision.current) setError('Tarayıcı kaydı okunamadı. Ayarlardan geçerli bir yedeği geri yükleyebilirsin.')
      } finally {
        if (mounted) setLoading(false)
      }
    }
    if (typeof BroadcastChannel !== 'undefined') {
      channel.current = new BroadcastChannel('agent-academy-records')
      channel.current.onmessage = () => { void refresh() }
    }
    window.addEventListener('focus', refresh)
    void refresh()
    return () => {
      mounted = false
      window.removeEventListener('focus', refresh)
      channel.current?.close()
      channel.current = null
    }
  }, [])

  async function commit(operation: () => Promise<Data>) {
    revision.current++
    setWriting(count => count + 1)
    try {
      const next = await operation()
      revision.current++
      setData(next)
      setError('')
      channel.current?.postMessage('saved')
      return true
    } catch {
      setError('Tarayıcı kaydı yapılamadı. Mevcut kayıt korunuyor. Depolama erişimini ve boş alanı kontrol et.')
      return false
    } finally {
      setWriting(count => count - 1)
    }
  }

  const save: Save = change => commit(() => updateData(change))
  const restore = (json: string) => commit(() => importData(json))
  const eraseData = () => commit(async () => {
    await clearExports()
    localStorage.removeItem(key)
    return importData(serialize(initial()))
  })
  return { data, loading, error, writing, save, restore, eraseData }
}
