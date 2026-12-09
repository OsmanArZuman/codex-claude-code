import { useId, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Copy, ExternalLink } from 'lucide-react'
import type { Save } from './database.ts'
import { copyText, native, openSource } from './native.ts'
import type { Note } from './storage.ts'

const reviewed = '3 Aralık 2026'
const tools = {
  Codex: {
    summary: 'OpenAI’nin proje belgesi yerel komut satırını, editör seçeneklerini ve bulutta çalışan Codex Web’i tanımlar.',
    context: 'Tarayıcıda bir deneme deposu görevi yürütmek istiyorsan Codex Web’i değerlendir. Ekranında görünen çalışma ortamı ve erişim seçeneklerini doğrula.',
    publisher: 'OpenAI · Codex proje belgesi',
    url: 'https://github.com/openai/codex/blob/c59e7d456b8a367f16a885216379138e1cd737b3/README.md',
  },
  'Claude Code': {
    summary: 'Anthropic’in proje belgesi terminal ve editör seçeneklerini, kod tabanını açıklamayı ve Git iş akışlarını tanımlar.',
    context: 'Depo ve test komutların zaten yereldeyse terminalden Claude Code kullanmayı değerlendir. Çalışma dizinini ve verilen izinleri oturum başında kontrol et.',
    publisher: 'Anthropic · Claude Code proje belgesi',
    url: 'https://github.com/anthropics/claude-code/blob/b185ea5ca738b9a154638742b3d6719b6fa0e496/README.md',
  },
} as const
type ToolName = keyof typeof tools

const prompt = `Kayıt formu yalnızca boşluklardan oluşan adı reddetsin.
İlk olarak ilgili doğrulamayı ve mevcut testleri bul, sonra planı özetle.
Yalnızca form doğrulaması ve ilgili testi değiştir. Normal bir adın kabul
edilmeye devam ettiğini kontrol et. Çalıştırdığın komutları, sonuçları ve
değişen dosyaları yaz. Ağ erişimi gerekirse sebebini açıkla.`

const evidence = [
  ['Başlangıç', 'Görevde görünen depo, dal ve başlangıç commit’i.', 'Yerel depoda git rev-parse HEAD çıktısı ve deneme dalı.'],
  ['Değişiklik', 'Görevdeki fark görünümü. Etkilenen dosya ve satırları kaydet.', 'git diff çıktısı. Farkı kendi terminalinde de incele.'],
  ['Test', 'Görev raporundaki gerçek komut ve çıkış sonucu. Eksikse denenmedi olarak kaydet.', 'Terminalde ilgili testi tekrar çalıştır. Başarısız ve çalıştırılmamış kontrolü ayrı kaydet.'],
  ['İzin', 'Ortamın erişebildiği depo ve görev için talep edilen ek izin.', 'Çalışma klasörü ve terminal oturumunda görünen izin istemleri.'],
  ['Sınırlama', 'Uzak çalışma ortamına gereken bağımlılıklar veya test verisi eklenmemiş olabilir.', 'Yerel testin sonucu kurulu çalışma zamanına ve deponun durumuna bağlıdır.'],
] as const

export function Comparison({ save }: { save: Save }) {
  const formId = useId()
  const [tool, setTool] = useState<ToolName>('Codex')
  const [body, setBody] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const [sourceError, setSourceError] = useState(false)
  const promptText = useRef<HTMLElement>(null)

  async function saveObservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const observation = body.trim()
    if (pending || !observation) return
    setPending(true)
    setSaved(false)
    try {
      const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)
      const note: Note = { id, type: 'Kişisel not', title: tool + ' · Görev gözlemi', body: observation, lesson: 'karsilastirma' }
      if (await save(current => ({ ...current, notes: [note, ...current.notes] }))) {
        setBody('')
        setSaved(true)
      }
    } finally {
      setPending(false)
    }
  }

  async function copyPrompt() {
    try {
      await copyText(prompt)
      setCopyStatus('Kopyalandı')
    } catch {
      if (promptText.current) {
        const range = document.createRange()
        range.selectNodeContents(promptText.current)
        const selection = window.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(range)
      }
      setCopyStatus('Metni seçerek kopyalayabilirsin.')
    }
  }

  return <>
    <div className="page-heading">
      <h1>Codex ve Claude Code</h1>
      <p>Aynı görevi iki araçta dene ve sonuçlarını ortak ölçütlerle kaydet.</p>
    </div>
    <div className="cards-grid comparison-summary">
      {(Object.keys(tools) as ToolName[]).map(name => {
        const detail = tools[name]
        return <article key={name} className="card article">
          <h2>{name}</h2>
          <p>{detail.summary}</p>
          <p>{detail.context}</p>
          <ul className="sources"><li>
            <a href={detail.url} target="_blank" rel="noreferrer" onClick={event => {
              if (!native) return
              event.preventDefault()
              setSourceError(false)
              void openSource(detail.url).catch(() => setSourceError(true))
            }}>{detail.publisher} <ExternalLink size={14} aria-hidden="true" /></a>
            <small>Belge kontrolü · <time dateTime="2026-12-03">{reviewed}</time></small>
          </li></ul>
        </article>
      })}
    </div>
    {sourceError && <p className="notice error" role="alert">Kaynak tarayıcıda açılamadı.</p>}
    <section className="card article">
      <h2>Ortak görev</h2>
      <p>Bir deneme deposunda form doğrulamasındaki aynı küçük davranışı düzelt. İki denemeye aynı commit’ten başla. Denemelerden birinde düzeltilmiş kodu diğerinin başlangıcına aktarırsan karşılaştırma değişir.</p>
      <p>Başlangıç örneğinde <code>isValidName(name)</code> işlevi <code>name.length &gt; 0</code> döndürür. Bu koşul üç boşluğu da geçerli sayar. Örneği kendi deneme depona ekleyebilir veya aynı kuralı kullanan bir işlev seçebilirsin.</p>
      <div className="code-block"><div><span>Ortak prompt</span><button type="button" className="code-copy" onClick={copyPrompt}><Copy size={14} aria-hidden="true" /> Kopyala</button></div>
        <pre tabIndex={0}><code ref={promptText}>{prompt}</code></pre>
        <span className={copyStatus ? 'copy-feedback' : 'sr-only'} role="status">{copyStatus}</span>
      </div>
      <p>Her iki denemede de <code>isValidName('   ')</code> için <code>false</code>, <code>isValidName('Ada')</code> için <code>true</code> bekle. Boşlukları temizleyen bir değişiklik görüldüğünde ilgili testi çalıştırarak normal adın hâlâ kabul edildiğini kontrol et.</p>
    </section>
    <div className="cards-grid comparison-summary">
      <section className="card article">
        <h2>Codex Web ile dene</h2>
        <ol>
          <li>Erişimin varsa tarayıcıdan kendi deneme deponu ve başlangıç dalını seç. İlk görevde yalnız bu depoya erişim ver.</li>
          <li>Ortak promptu gönder, çalışma ortamında ilgili testin çalıştırılıp çalıştırılamadığını rapordan kontrol et.</li>
          <li>Dosya farkını ve komut çıktısını depodaki beklenen değişiklikle karşılaştır.</li>
        </ol>
      </section>
      <section className="card article">
        <h2>Claude Code terminalinde dene</h2>
        <ol>
          <li>Claude Code erişimin ve uygun terminalin varsa aynı başlangıç commit’inden farklı bir deneme dalı aç.</li>
          <li>Ortak promptu gönder. Yalnızca ilgili dosyaları düzenleme ve test komutunu çalıştırma izinlerini değerlendir.</li>
          <li><code>git diff</code> ile farkı kontrol et. Depoda belirtilen testi kendi terminalinde tekrar çalıştır ve sonucu karşılaştır.</li>
        </ol>
      </section>
    </div>
    <section className="card article comparison">
      <table>
        <caption>Karşılaştırma ölçütleri</caption>
        <thead><tr><th scope="col">Ölçüt</th><th scope="col">Codex Web denemesi</th><th scope="col">Claude Code terminal denemesi</th></tr></thead>
        <tbody>{evidence.map(([criterion, codex, claude]) =>
          <tr key={criterion}><th scope="row">{criterion}</th><td>{codex}</td><td>{claude}</td></tr>
        )}</tbody>
      </table>
      <p>Araç erişimi, çalışma ortamı ve izinler hesabına göre değişebilir. İnternet bağlantın veya gerekli araç erişimin yoksa ölçütleri örnek vaka üzerinden inceleyebilirsin. Gerçek deneme yapılmadıysa gözlemde “denenmedi” yaz.</p>
    </section>
    <form className="card article form" onSubmit={saveObservation}>
      <h2>Görev gözlemini kaydet</h2>
      <div className="field">
        <label htmlFor={formId + '-tool'}>Araç</label>
        <select id={formId + '-tool'} value={tool} disabled={pending} onChange={e => { setTool(e.target.value as ToolName); setSaved(false) }}>
          <option>Codex</option><option>Claude Code</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor={formId + '-observation'}>Gözlemin</label>
        <textarea id={formId + '-observation'} required maxLength={20000} rows={4} value={body} disabled={pending} onChange={e => { setBody(e.target.value); setSaved(false) }} />
      </div>
      <p>Başlangıç commit’ini, gördüğün dosya farkını ve test sonucunu kaydet. Test hiç çalışmadıysa nedenini yaz.</p>
      <div className="toolbar">
        <button className="button primary" disabled={pending || !body.trim()}>Deftere kaydet</button>
        <a className="text-link" href="#/defter">Defteri aç <ArrowRight size={16} aria-hidden="true" /></a>
      </div>
      {saved && <p role="status">Gözlemin deftere kaydedildi.</p>}
    </form>
  </>
}
