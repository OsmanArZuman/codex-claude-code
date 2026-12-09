import { useEffect, useState } from 'react'
import { ArrowRight, Download, FileText } from 'lucide-react'
import { DocumentButton } from './DocumentButton.tsx'
import { native } from './native.ts'
import { lessons } from './content.ts'

export const guidePath = 'materials/baslangic-rehberi.pdf'

const glossary = [
  ['Ajan', 'Bir hedefi verilen araçlar, bağlam ve izinler doğrultusunda işleyen yardımcı. Eylemlerini ve kanıtını sen değerlendirirsin.'],
  ['Dal', 'Git geçmişinde değişikliklerin ayrı olarak ilerlediği çalışma çizgisi.'],
  ['Commit', 'Hazırlama alanına seçilen değişikliklerin Git geçmişindeki kaydı.'],
  ['Dosya farkı', 'Eklenen ve çıkarılan satırların karşılaştırması. Git’te diff olarak da adlandırılır.'],
  ['Pull request', 'Bir GitHub dalındaki değişiklikleri inceleme ve birleştirme için sunan talep.'],
  ['Kapsam', 'Görevin etkilemesine izin verilen dosyalar, işlemler ve davranışlar.'],
  ['Kabul ölçütü', 'İşin tamamlandığını gözlemlemenin yolu. Örneğin iki tıklamadan sonra sayaç 2 gösterir.'],
  ['Regresyon testi', 'Değişiklikten sonra önceden çalışan bir davranışı yeniden sınayan kontrol.'],
  ['Yerel veri', 'Kullandığın cihaz ve tarayıcı profilinde saklanan kayıt. JSON yedeğiyle başka bir profile taşıyabilirsin.'],
]

const videos = [
  'Sayaç farkını oku ve sına',
  'Pull request kapsamını incele',
  'Regresyonu test kanıtıyla yakala',
  'Yarım kalan güncellemeyi denetle',
]

function VideoLesson({ level, title }: { level: number; title: string }) {
  const [open, setOpen] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState(false)
  const asset = './materials/seviye-' + level
  useEffect(() => {
    if (!open) return
    setError(false)
    const fetchAbort = new AbortController()
    fetch(asset + '.txt', { signal: fetchAbort.signal })
      .then(response => {
        if (!response.ok) throw new Error('Metin dökümü erişilemiyor.')
        return response.text()
      })
      .then(text => { if (!fetchAbort.signal.aborted) setTranscript(text) })
      .catch(() => { if (!fetchAbort.signal.aborted) setError(true) })
    return () => fetchAbort.abort()
  }, [open, asset])
  return <details className="video-lesson" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Seviye {level} · {title}</summary>
    {open && <>
      <video controls playsInline preload="metadata" aria-label={title} src={asset + '.mp4'}>
        <track kind="captions" srcLang="tr" label="Türkçe" src={asset + '.vtt'} />
      </video>
      <details><summary>Metin dökümü</summary>
        <p className="transcript">{error ? 'Metin dökümü açılamadı.' : transcript || 'Metin dökümü yükleniyor…'}</p>
      </details>
    </>}
  </details>
}

export function Materials({ ready }: { ready: boolean }) {
  return <>
    <div className="page-heading"><h1>Materyaller ve sözlük</h1><p>Rehberi aç, temel terimleri öğren ve bir sonraki görevine hazırlan.</p></div>
    <section className="card article"><span className="tile violet"><FileText size={21} /></span>
      <h2>İlk ajan görevini doğrula</h2><p>Özgün Türkçe PDF · 2 sayfa · Prompt, Git çıktısı, dosya farkı ve sayaç alıştırmaları.</p>
      <p>{ready ? 'Çevrimdışı pakette hazır.' : 'Çevrimdışı paketin durumunu Ayarlar ekranından görebilirsin.'}</p>
      {native ? <DocumentButton name="baslangic-rehberi.pdf" label="PDF rehberi aç veya paylaş" contents={async () => {
        const response = await fetch('./' + guidePath)
        if (!response.ok) throw new Error('Rehber açılamadı.')
        return response.blob()
      }} /> : <a className="button primary" href={'./' + guidePath} download><Download size={17} /> PDF rehberi indir</a>}
    </section>
    <section className="card article">
      <h2>Video dersler</h2><p>Her seviyeden sessiz bir örnek anlatım. Türkçe altyazı ve metin dökümü bulunur.</p>
      {videos.map((title, index) => <VideoLesson key={title} level={index + 1} title={title} />)}
    </section>
    <section className="card article"><h2>Terim sözlüğü</h2>
      <dl className="glossary">{glossary.map(([term, definition]) => <div key={term}><dt>{term}</dt><dd>{definition}</dd></div>)}</dl>
    </section>
    <section className="card article"><h2>Başlangıç promptları</h2>
      <ul className="prompt-links">{lessons.map(lesson => <li key={lesson.id}><a className="text-link" href={'#/laboratuvar/' + lesson.id}>{lesson.exercise.title} <ArrowRight size={15} /></a></li>)}</ul>
    </section>
  </>
}
