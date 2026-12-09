import { useState } from 'react'
import { Download } from 'lucide-react'
import { native, shareFile } from './native.ts'

export function DocumentButton({ name, label, contents }: { name: string; label: string; contents: () => Blob | Promise<Blob> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  async function save() {
    setBusy(true)
    setError(false)
    try {
      const blob = await contents()
      if (native) await shareFile(name, blob)
      else {
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = name
        link.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch (reason) {
      if (!(native && reason instanceof Error && /(?:cancel|dismiss)/i.test(reason.message))) setError(true)
    } finally {
      setBusy(false)
    }
  }

  return <div className="document-action">
    <button className="button primary" type="button" disabled={busy} onClick={save}><Download size={17} />{busy ? 'Dosya hazırlanıyor…' : label}</button>
    {error && <p className="notice error" role="alert">Dosya hazırlanamadı. Depolama erişimini ve boş alanı kontrol et.</p>}
  </div>
}
