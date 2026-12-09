import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Plus, Search } from 'lucide-react'
import { lessons } from './content.ts'
import { lessonLink } from './Dashboard.tsx'
import type { Save } from './database.ts'
import { foldTurkish, maxNoteTags, maxTagLength, normalizeTags, tagInputError } from './note-tags.ts'
import { noteTypes, type Data, type Note } from './storage.ts'

type Draft = { note: Note; tags: string; editing: boolean }

function newId() {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)
}

export function Notebook({ data, save }: { data: Data; save: Save }) {
  const [query, setQuery] = useState('')
  const [type, setType] = useState<Note['type'] | ''>('')
  const [tag, setTag] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [remove, setRemove] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const newButton = useRef<HTMLButtonElement>(null)
  const searchField = useRef<HTMLInputElement>(null)
  const operation = useRef(false)
  const term = foldTurkish(query).trim().replace(/^[# ]+/u, '')
  const tags = [...new Set(data.notes.flatMap(note => note.tags ?? []))].sort((a, b) => a.localeCompare(b, 'tr'))
  const currentTag = tags.includes(tag) ? tag : ''
  const filtered = Boolean(term || type || currentTag)
  const matching = data.notes.filter(note =>
    (!type || note.type === type) &&
    (!currentTag || note.tags?.includes(currentTag)) &&
    (!term || [note.title, note.body, note.type, ...(note.tags ?? [])].some(field => foldTurkish(field).includes(term))),
  )

  function openDraft(note?: Note) {
    setFormError('')
    setRemove(null)
    setDraft({
      note: note ?? { id: newId(), type: noteTypes[0], title: '', body: '' },
      tags: note?.tags?.join(', ') ?? '',
      editing: note !== undefined,
    })
  }

  function closeDraft() {
    setDraft(null)
    requestAnimationFrame(() => newButton.current?.focus())
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft || operation.current) return
    const title = draft.note.title.trim()
    const body = draft.note.body.trim()
    const error = tagInputError(draft.tags) ?? (!title || !body ? 'Başlık ve not alanlarını doldur.' : '')
    setFormError(error)
    if (error) return

    const tags = normalizeTags([draft.tags])
    const note: Note = { ...draft.note, title, body, tags: tags.length ? tags : undefined }
    operation.current = true
    setBusy(true)
    try {
      let removedElsewhere = false
      const saved = await save(current => {
        if (draft.editing && !current.notes.some(item => item.id === note.id)) {
          removedElsewhere = true
          return current
        }
        const notes = draft.editing ? current.notes.map(item => item.id === note.id ? note : item) : [note, ...current.notes]
        return { ...current, notes }
      })
      if (removedElsewhere) setFormError('Bu not başka bir oturumda silindi. Metni kopyalayıp yeni bir not olarak kaydedebilirsin.')
      else if (saved) closeDraft()
    } finally {
      operation.current = false
      setBusy(false)
    }
  }

  async function deleteNote(id: string) {
    if (operation.current) return
    operation.current = true
    setBusy(true)
    try {
      if (await save(current => ({ ...current, notes: current.notes.filter(item => item.id !== id) }))) {
        setRemove(null)
        if (draft?.note.id === id) closeDraft()
        else requestAnimationFrame(() => newButton.current?.focus())
      }
    } finally {
      operation.current = false
      setBusy(false)
    }
  }

  return <>
    <div className="page-heading"><h1>Öğrenme defteri</h1><p>Kavramlarını, promptlarını ve çözümlerini bir arada tut.</p></div>
    <div className="toolbar note-filters" role="search" aria-label="Defter filtreleri">
      <label className="search"><Search size={18} aria-hidden="true" /><input ref={searchField} aria-label="Notlarda ara" placeholder="Başlık, not veya etiket ara" value={query} onChange={event => setQuery(event.target.value)} /></label>
      {data.notes.length > 0 && <label className="field">Not türüne göre
        <select value={type} onChange={event => setType(event.target.value as Note['type'] | '')}>
          <option value="">Tüm türler</option>{noteTypes.map(noteType => <option key={noteType}>{noteType}</option>)}
        </select>
      </label>}
      {tags.length > 0 && <label className="field">Etikete göre
        <select value={currentTag} onChange={event => setTag(event.target.value)}>
          <option value="">Tüm etiketler</option>{tags.map(noteTag => <option key={noteTag}>{noteTag}</option>)}
        </select>
      </label>}
      {filtered && <button className="button secondary" type="button" onClick={() => { setQuery(''); setType(''); setTag(''); searchField.current?.focus() }}>Filtreleri temizle</button>}
      <button ref={newButton} className="button primary" type="button" disabled={busy || draft !== null} onClick={() => openDraft()}><Plus size={18} />Yeni not</button>
    </div>

    {draft && <form className="card article form" onSubmit={submit}>
      <h2>{draft.editing ? 'Notu düzenle' : 'Yeni not'}</h2>
      <label className="field">Tür
        <select disabled={busy} value={draft.note.type} onChange={event => setDraft({ ...draft, note: { ...draft.note, type: event.target.value as Note['type'] } })}>
          {noteTypes.map(noteType => <option key={noteType}>{noteType}</option>)}
        </select>
      </label>
      <label className="field">Başlık
        <input autoFocus disabled={busy} required maxLength={150} value={draft.note.title} onChange={event => setDraft({ ...draft, note: { ...draft.note, title: event.target.value } })} />
      </label>
      <label className="field">İlişkili ders
        <select disabled={busy} value={draft.note.lesson ?? ''} onChange={event => setDraft({ ...draft, note: { ...draft.note, lesson: event.target.value || undefined } })}>
          <option value="">Ders seçilmedi</option>{lessons.map(lesson => <option key={lesson.id} value={lesson.id}>{lesson.title}</option>)}
        </select>
      </label>
      <div className="field">
        <label htmlFor="note-tags">Etiketler</label>
        <input id="note-tags" disabled={busy} aria-describedby="note-tags-help" value={draft.tags} maxLength={1024} onChange={event => setDraft({ ...draft, tags: event.target.value })} />
        <small id="note-tags-help">Virgülle ayır. En fazla {maxNoteTags} etiket, her biri en fazla {maxTagLength} karakter.</small>
      </div>
      <label className="field">Not
        <textarea disabled={busy} required maxLength={20000} rows={5} value={draft.note.body} onChange={event => setDraft({ ...draft, note: { ...draft.note, body: event.target.value } })} />
      </label>
      {formError && <p className="notice error" role="alert">{formError}</p>}
      <div className="toolbar"><button className="button primary" disabled={busy}>Kaydet</button><button type="button" className="button secondary" disabled={busy} onClick={closeDraft}>Vazgeç</button></div>
    </form>}

    {filtered && <p className="note-results" role="status">{matching.length} not bulundu.</p>}
    {matching.length === 0 && <p className="notice">{filtered ? 'Aramana veya filtrelerine uyan not bulunamadı.' : 'Henüz not yok. Öğrendiğin bir kavramı kaydederek başla.'}</p>}
    <div className="cards-grid">
      {matching.map(note => {
        const lesson = lessons.find(item => item.id === note.lesson)
        return <article className="card article note" key={note.id}>
          <small>{note.type}</small><h2>{note.title}</h2><p>{note.body}</p>
          {lesson && <a className="text-link" href={lessonLink(lesson.id)}>{lesson.title} <ArrowRight size={14} /></a>}
          {!!note.tags?.length && <ul className="note-tags" aria-label="Etiketler">
            {note.tags.map(noteTag => <li key={noteTag}><button className="note-tag" type="button" aria-pressed={currentTag === noteTag} onClick={() => setTag(currentTag === noteTag ? '' : noteTag)}>{noteTag}</button></li>)}
          </ul>}
          {remove === note.id ? <>
            <p>Bu not silinsin mi?</p>
            <div className="toolbar"><button className="button danger" type="button" disabled={busy} onClick={() => void deleteNote(note.id)}>Silmeyi onayla</button><button className="button secondary" type="button" disabled={busy} onClick={() => setRemove(null)}>Vazgeç</button></div>
          </> : <div className="toolbar">
            <button className="button secondary" type="button" disabled={busy || draft !== null} onClick={() => openDraft(note)}>Düzenle</button>
            <button className="button secondary" type="button" disabled={busy} onClick={() => setRemove(note.id)}>Sil</button>
          </div>}
        </article>
      })}
    </div>
  </>
}
