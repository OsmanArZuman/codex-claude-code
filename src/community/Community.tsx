import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Bookmark, Check, ChevronDown, CircleHelp, CodeXml, ExternalLink, Flag, Heart, Leaf, Link2, MessageCircle, Orbit, Plus, Search, Shield, Sparkles, Terminal } from 'lucide-react'
import { normalizeTags, tagInputError } from '../note-tags.ts'
import { copyText } from '../native.ts'
import { api } from './client.ts'
import './community-feed.css'

const base = '#/topluluk'
const categories = {
  general: 'Genel', codex: 'Codex', claude: 'Claude Code', github: 'GitHub',
  terminal: 'Terminal', prompt: 'Prompt mühendisliği', debugging: 'Hata ayıklama', projects: 'Projeler',
}
const kinds = {
  post: 'Genel paylaşım', question: 'Teknik soru', code: 'Kod örneği', prompt: 'Prompt paylaşımı',
  project: 'Proje tanıtımı', experience: 'Öğrenme deneyimi', resource: 'Eğitim kaynağı', solution: 'Hata ve çözüm',
}
type Category = keyof typeof categories
type Kind = keyof typeof kinds
type Scope = 'all' | 'following' | 'saved'
type Person = {
  id: number; username: string; displayName: string; bio?: string | null; interests?: string[] | string;
  avatar?: string | null; github?: string | null; learningLevel?: number | null; lessonCount?: number | null;
}
type Profile = Person & { followerCount: number; followingCount: number; isSelf: boolean; isFollowing: boolean; isBlocked: boolean }
type Post = {
  id: number; author: Person; title: string; body: string; category: Category; kind: Kind; tags: string[];
  image: string | null; createdAt: string; updatedAt: string; solutionId: number | null;
  likeCount: number; commentCount: number; liked: boolean; saved: boolean; isOwner: boolean;
}
type Comment = {
  id: number; postId: number; parentId: number | null; author: Person; body: string;
  createdAt: string; updatedAt: string; isOwner: boolean;
}
type PostPage = { posts: Post[]; nextCursor: number | string | null }
type PostDetails = { post: Post; comments: Comment[]; nextCommentCursor: number | string | null }
type ProfileDetails = { profile: Profile; projects: Post[]; clans?: { id: number; slug: string; name: string }[] }
type ComposerValues = { title: string; body: string; category: Category; kind: Kind; tags: string; image: string }

const postLink = (id: number) => `${base}/gonderi/${id}`
const profileLink = (name: string) => `${base}/profil/${encodeURIComponent(name)}`
const personApi = (name: string) => '/people/' + encodeURIComponent(name)
const dateFormat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })

function httpsLink(value: string | null | undefined) {
  try {
    const url = new URL(value ?? '')
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}

function readError(error: unknown) {
  return error instanceof Error ? error.message : 'İstek tamamlanamadı. Tekrar deneyebilirsin.'
}

type Resource<T> = { endpoint: string; data?: T; error?: string }
function useResource<T>(endpoint: string) {
  const [resource, setResource] = useState<Resource<T>>({ endpoint })
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    void api<T>(endpoint, { signal: controller.signal }).then(
      data => { if (!controller.signal.aborted) setResource({ endpoint, data }) },
      error => { if (!controller.signal.aborted) setResource({ endpoint, error: readError(error) }) },
    )
    return () => controller.abort()
  }, [endpoint, revision])

  const result = resource.endpoint === endpoint ? resource : { endpoint }
  return {
    ...result,
    refresh() {
      setResource({ endpoint })
      setRevision(value => value + 1)
    },
    update(change: (data: T) => T) {
      setResource(current => current.endpoint === endpoint && current.data
        ? { ...current, data: change(current.data) } : current)
    },
  }
}

function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const operation = useRef(false)
  async function run(action: () => Promise<void>) {
    if (operation.current) return
    operation.current = true
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (failure) {
      setError(readError(failure))
    } finally {
      operation.current = false
      setBusy(false)
    }
  }
  return { run, busy, error, setError }
}

function ErrorMessage({ message }: { message?: string }) {
  return message ? <p role="alert" className="notice error">{message}</p> : null
}

function ResourceProblem({ error, refresh }: { error?: string; refresh: () => void }) {
  return error ? <div className="card article"><ErrorMessage message={error} /><button className="button secondary" onClick={refresh}>Tekrar dene</button></div>
    : <p role="status" className="community-loading">Topluluk verisi yükleniyor…</p>
}

const avatars = { code: CodeXml, terminal: Terminal, book: BookOpen, spark: Sparkles, leaf: Leaf, orbit: Orbit }
function AuthorAvatar({ person }: { person: Person }) {
  const key = person.avatar ?? ''
  const Avatar = Object.hasOwn(avatars, key) ? avatars[key as keyof typeof avatars] : undefined
  return <span className="community-avatar" aria-hidden="true">{Avatar ? <Avatar size={19} /> : Array.from(person.displayName || person.username)[0]?.toLocaleUpperCase('tr') || '?'}</span>
}

function ProfileName({ person, date }: { person: Person; date?: string }) {
  const displayName = person.displayName || person.username
  const timestamp = date ? Date.parse(date) : NaN
  return <div className="community-author">
    <AuthorAvatar person={person} />
    <div><a className="text-link" href={profileLink(person.username)}>{displayName}</a>
      <small>@{person.username}{Number.isFinite(timestamp) && <> · <time dateTime={date}>{dateFormat.format(timestamp)}</time></>}</small></div>
  </div>
}

function BodyText({ body, preview = false }: { body: string; preview?: boolean }) {
  const full = body.replace(/\r\n?/gu, '\n')
  const text = preview && full.length > 450 ? full.slice(0, 450) + '…' : full
  const blocks: ReactNode[] = []
  let position = 0
  for (const match of text.matchAll(/^```[ \t]*([^\n`]*)\n([\s\S]*?)^```[ \t]*$/gm)) {
    if (match.index > position) blocks.push(<p key={position}>{text.slice(position, match.index).trim()}</p>)
    blocks.push(<div className="community-code" key={'code-' + match.index}>
      <span>{match[1].trim() || 'Kod örneği'}</span><pre tabIndex={0}><code>{match[2].trimEnd()}</code></pre>
    </div>)
    position = match.index + match[0].length
  }
  if (position < text.length) blocks.push(<p key={position}>{text.slice(position).trim()}</p>)
  return <div className="community-body">{blocks}</div>
}

function ExternalLinkButton({ url, children }: { url: string; children: ReactNode }) {
  return <a href={url} className="text-link" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
    {children} <ExternalLink size={14} aria-hidden="true" />
  </a>
}

function Report({ target, id }: { target: 'post' | 'comment' | 'profile'; id: number }) {
  const [open, setOpen] = useState(false)
  const [reported, setReported] = useState('')
  const [reason, setReason] = useState('')
  const { run, busy, error } = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (reason.trim().length < 8) return
    void run(async () => {
      const result = await api<{ duplicate: boolean }>('/reports', { method: 'POST', body: { type: target, id, reason: reason.trim() } })
      setOpen(false)
      setReported(result.duplicate ? 'Bu içerik için bildirimin zaten var.' : 'Bildirim incelemeye gönderildi.')
    })
  }
  if (reported) return <p role="status" className="community-status">{reported}</p>
  if (!open) return <button type="button" className="button secondary" onClick={() => setOpen(true)}><Flag size={15} aria-hidden="true" /> Şikâyet et</button>
  return <form className="community-inline-form" onSubmit={submit}>
    <label className="field">Şikâyet nedeni<textarea autoFocus required disabled={busy} value={reason} minLength={8} maxLength={500} rows={3} onChange={event => setReason(event.target.value)} /></label>
    <ErrorMessage message={error} />
    <div className="toolbar"><button className="button primary" disabled={busy || reason.trim().length < 8}>Bildirim gönder</button>
      <button type="button" className="button secondary" disabled={busy} onClick={() => setOpen(false)}>Vazgeç</button></div>
  </form>
}

function Composer({ post, initialKind, onSave, onCancel }: {
  post?: Post; initialKind: Kind; onSave: (post: Post) => void; onCancel: () => void
}) {
  const [draft, setDraft] = useState<ComposerValues>(() => post
    ? { title: post.title, body: post.body, category: post.category, kind: post.kind, tags: post.tags.join(', '), image: post.image ?? '' }
    : { title: '', body: '', category: initialKind === 'question' ? 'codex' : 'general', kind: initialKind, tags: '', image: '' })
  const { run, busy, error, setError } = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = draft.title.trim()
    const body = draft.body.trim()
    const image = draft.image.trim()
    const tags = normalizeTags([draft.tags])
    const validation = tagInputError(draft.tags) ??
      (tags.some(tag => tag.length > 32 || !/^[\p{L}\p{N}][\p{L}\p{N} _.\-]*$/u.test(tag)) ? 'Etiket bir harf veya sayıyla başlamalı. Boşluk, tire, alt çizgi ve nokta kullanılabilir.' : undefined) ??
      (!title || !body ? 'Başlığı ve metni yaz.' : image && !httpsLink(image) ? 'Geçerli bir HTTPS görsel bağlantısı yaz.' : undefined)
    if (validation) { setError(validation); return }
    void run(async () => {
      const result = await api<{ post: Post }>(post ? '/posts/' + post.id : '/posts', {
        method: post ? 'PATCH' : 'POST',
        body: { title, body, category: draft.category, kind: draft.kind, tags, image: image || null },
      })
      onSave(result.post)
    })
  }
  return <form className="card article form community-composer" onSubmit={submit}>
    <h2>{post ? 'Gönderiyi düzenle' : initialKind === 'question' ? 'Soru sor' : 'Gönderi oluştur'}</h2>
    <label className="field">Başlık<input autoFocus required disabled={busy} value={draft.title} maxLength={140}
      onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
    <div className="community-form-grid">
      <label className="field">Gönderi türü<select disabled={busy} value={draft.kind} onChange={event => setDraft({ ...draft, kind: event.target.value as Kind })}>
        {Object.entries(kinds).map(([kind, label]) => <option value={kind} key={kind}>{label}</option>)}
      </select></label>
      <label className="field">Kategori<select disabled={busy} value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value as Category })}>
        {Object.entries(categories).map(([category, label]) => <option value={category} key={category}>{label}</option>)}
      </select></label>
    </div>
    <label className="field">Metin<textarea required disabled={busy} value={draft.body} rows={7} maxLength={12000}
      onChange={event => setDraft({ ...draft, body: event.target.value })} /></label>
    <p className="community-hint"><CodeXml size={15} aria-hidden="true" /> Kod örneğini ayrı satırlarda üç ters tırnak arasına alabilirsin. Kişisel veri ve erişim anahtarı paylaşma.</p>
    <details className="community-composer-options" open={Boolean(post?.tags.length || post?.image)}>
      <summary>Etiket ve görsel ekle <ChevronDown size={14} aria-hidden="true" /></summary>
      <label className="field">Etiketler<input disabled={busy} maxLength={1024} value={draft.tags} placeholder="git, test"
        onChange={event => setDraft({ ...draft, tags: event.target.value })} /></label>
      <label className="field">Görsel bağlantısı <span className="community-hint">İsteğe bağlı HTTPS adresi</span>
        <input type="text" inputMode="url" disabled={busy} maxLength={1000} value={draft.image}
          onChange={event => setDraft({ ...draft, image: event.target.value })} />
      </label>
    </details>
    <ErrorMessage message={error} />
    <div className="toolbar"><button className="button primary" disabled={busy}>{post ? 'Değişiklikleri kaydet' : 'Paylaş'}</button>
      <button type="button" className="button secondary" disabled={busy} onClick={onCancel}>Vazgeç</button></div>
  </form>
}

function PostActions({ post, detailed, onUpdate }: { post: Post; detailed: boolean; onUpdate: (post: Post) => void }) {
  const { run, busy, error } = useAction()
  const [shared, setShared] = useState<'copied' | 'manual' | null>(null)
  const link = new URL(postLink(post.id), location.href).href
  return <div>
    <div className="toolbar community-actions community-reactions">
      <button type="button" className="button secondary" aria-pressed={post.liked} disabled={busy} onClick={() => void run(async () => {
        const result = await api<{ liked: boolean; likeCount: number }>('/posts/' + post.id + '/like', { method: post.liked ? 'DELETE' : 'POST' })
        onUpdate({ ...post, ...result })
      })}><Heart size={16} aria-hidden="true" /><span className="community-reaction-label">Beğeni</span> <span>{post.likeCount}</span></button>
      {!detailed && <a className="button secondary" href={postLink(post.id)}><MessageCircle size={16} aria-hidden="true" /><span className="community-reaction-label">{post.kind === 'question' ? 'Yanıt' : 'Yorum'}</span> <span>{post.commentCount}</span></a>}
      <button type="button" className="button secondary" aria-pressed={post.saved} disabled={busy} onClick={() => void run(async () => {
        const result = await api<{ saved: boolean }>('/posts/' + post.id + '/save', { method: post.saved ? 'DELETE' : 'POST' })
        onUpdate({ ...post, ...result })
      })}><Bookmark size={16} aria-hidden="true" /> {post.saved ? 'Kaydedildi' : 'Kaydet'}</button>
      <button type="button" className="button secondary community-share" aria-label="Bağlantıyı kopyala" title="Bağlantıyı kopyala" onClick={async () => {
        try { await copyText(link); setShared('copied') }
        catch { setShared('manual') }
      }}><Link2 size={16} aria-hidden="true" /></button>
    </div>
    <ErrorMessage message={error} />
    {shared === 'copied' && <p className="community-status" role="status">Gönderi bağlantısı kopyalandı.</p>}
    {shared === 'manual' && <label className="field community-inline-form">Gönderi bağlantısı<input autoFocus readOnly value={link} onFocus={event => event.target.select()} /></label>}
  </div>
}

function PostCard({ post, detailed = false, onUpdate }: { post: Post; detailed?: boolean; onUpdate: (post: Post) => void }) {
  const image = httpsLink(post.image)
  return <article className={'card article community-post' + (detailed ? ' community-post-detail' : '')} data-kind={post.kind}>
    <div className="community-post-top">
      <ProfileName person={post.author} date={post.createdAt} />
      <div className="community-marks">
        {post.kind === 'question' && <span className="community-question"><CircleHelp size={15} aria-hidden="true" /> Teknik soru</span>}
        {post.kind !== 'question' && post.kind !== 'post' && <span>{kinds[post.kind]}</span>}
        <span>{categories[post.category]}</span>
        {post.solutionId !== null && <span className="community-solved"><Check size={14} aria-hidden="true" /> Çözüldü</span>}</div>
    </div>
    {detailed ? <h1>{post.title}</h1> : <h2><a href={postLink(post.id)}>{post.title}</a></h2>}
    <BodyText body={post.body} preview={!detailed} />
    {image && <ExternalLinkButton url={image}>Görseli dış sitede aç</ExternalLinkButton>}
    {post.tags.length > 0 && <ul className="community-tags" aria-label="Gönderi etiketleri">
      {post.tags.map(tag => <li key={tag}>#{tag}</li>)}
    </ul>}
    <PostActions post={post} detailed={detailed} onUpdate={onUpdate} />
  </article>
}

function Feed({ scope, questions }: { scope: Scope; questions: boolean }) {
  const [category, setCategory] = useState<Category | ''>('')
  const [compose, setCompose] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const filters = new URLSearchParams({ scope })
  if (category) filters.set('category', category)
  if (search) filters.set('q', search)
  if (questions) filters.set('kind', 'question')
  const endpoint = '/posts?' + filters
  const resource = useResource<PostPage>(endpoint)
  const { run, busy, error } = useAction()
  const title = questions ? 'Soru-cevap' : scope === 'following' ? 'Takip ettiklerin' : scope === 'saved' ? 'Kaydedilenler' : 'Topluluk akışı'
  const active = questions ? base + '/soru' : scope === 'following' ? base + '/takip' : scope === 'saved' ? base + '/kaydedilenler' : base
  const feedTabs = [[base, 'Tümü'], [base + '/soru', 'Sorular'], [base + '/takip', 'Takip'], [base + '/kaydedilenler', 'Kaydedilenler']]

  function findPosts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = searchInput.trim()
    if (query === search) resource.refresh()
    else setSearch(query)
  }

  return <>
    <div className="page-heading community-feed-heading">
      <h1>{title}</h1>
      {scope === 'all' && !compose && <button type="button" className="button primary" onClick={() => setCompose(true)}><Plus size={17} aria-hidden="true" />
        {questions ? 'Soru sor' : 'Yeni gönderi'}</button>}
    </div>
    {compose && <Composer initialKind={questions ? 'question' : 'post'} onCancel={() => setCompose(false)} onSave={post => { location.hash = postLink(post.id) }} />}
    <div className="community-feed-tools">
      <nav className="community-feed-tabs" aria-label="Gönderi akışları">
        {feedTabs.map(([href, label]) => <a key={href} href={href} aria-current={href === active ? 'page' : undefined}>{label}</a>)}
      </nav>
      <form className="community-filters" role="search" aria-label="Gönderi arama" onSubmit={findPosts}>
        <div className="community-post-search">
          <label className="search"><Search size={17} aria-hidden="true" />
            <input aria-label="Gönderilerde ara" type="search" maxLength={80} placeholder="Gönderilerde ara" value={searchInput} onChange={event => setSearchInput(event.target.value)} />
          </label>
          <button className="button secondary">Ara</button>
        </div>
        <label className="field"><span className="sr-only">Kategoriye göre filtrele</span><select value={category} onChange={event => setCategory(event.target.value as Category | '')}>
          <option value="">Tüm kategoriler</option>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
      </form>
      {search && <p className="community-search-status"><span>“{search}” için sonuçlar</span><button type="button" className="button secondary" onClick={() => { setSearchInput(''); setSearch('') }}>Aramayı temizle</button></p>}
    </div>
    {!resource.data ? <ResourceProblem error={resource.error} refresh={resource.refresh} /> : <>
      {resource.data.posts.length === 0 && <p className="card article">
        {search || category ? 'Aramana uygun gönderi bulunamadı.' : scope === 'saved' ? 'Kaydedilmiş gönderin yok.' : scope === 'following' ? 'Takip ettiğin kişilerden gösterilecek gönderi yok.' : 'Henüz gönderi yok.'}
      </p>}
      <div className="community-list">{resource.data.posts.map(post => <PostCard key={post.id} post={post} onUpdate={updated => {
        resource.update(page => ({ ...page, posts: page.posts.flatMap(item => item.id !== updated.id ? [item] : scope === 'saved' && !updated.saved ? [] : [updated]) }))
      }} />)}</div>
      {resource.data.nextCursor != null && <button type="button" className="button secondary community-more" disabled={busy} onClick={() => void run(async () => {
        const previous = resource.data?.nextCursor
        if (previous === null || previous === undefined) return
        const next = await api<PostPage>(endpoint + '&before=' + encodeURIComponent(previous))
        resource.update(page => ({ nextCursor: next.nextCursor, posts: [...page.posts, ...next.posts.filter(post => !page.posts.some(current => current.id === post.id))] }))
      })}>Daha fazla gönderi</button>}
      <ErrorMessage message={error} />
    </>}
  </>
}

function CommentForm({ label, action, initial = '', submit, cancel }: {
  label: string; action: string; initial?: string; submit: (body: string) => Promise<void>; cancel?: () => void
}) {
  const [body, setBody] = useState(initial)
  const { run, busy, error } = useAction()
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!body.trim()) return
    void run(async () => {
      await submit(body.trim())
      setBody('')
    })
  }
  return <form className="community-inline-form" onSubmit={send}>
    <label className="field">{label}<textarea autoFocus={!!cancel} required value={body} disabled={busy} maxLength={4000} rows={3}
      onChange={event => setBody(event.target.value)} /></label>
    <ErrorMessage message={error} />
    <div className="toolbar"><button className="button primary" disabled={busy || !body.trim()}>{action}</button>
      {cancel && <button type="button" className="button secondary" disabled={busy} onClick={cancel}>Vazgeç</button>}</div>
  </form>
}

function PostDetail({ postId }: { postId: string }) {
  const endpoint = '/posts/' + encodeURIComponent(postId)
  const resource = useResource<PostDetails>(endpoint)
  const { run, busy, error } = useAction()
  const [edit, setEdit] = useState(false)
  const [replyTo, setReplyTo] = useState<number | null>(null)
  const [editComment, setEditComment] = useState<number | null>(null)
  const [remove, setRemove] = useState<'post' | number | null>(null)
  const [status, setStatus] = useState('')
  const data = resource.data

  function updatePost(post: Post) {
    resource.update(current => ({ ...current, post }))
  }
  async function addComment(body: string, parentId?: number) {
    const { comment } = await api<{ comment: Comment }>(endpoint + '/comments', { method: 'POST', body: { body, parentId } })
    resource.update(current => ({ ...current, post: { ...current.post, commentCount: current.post.commentCount + 1 }, comments: [...current.comments, comment] }))
    setReplyTo(null)
    setStatus('Yorum gönderildi.')
  }
  async function updateComment(commentId: number, body: string) {
    const { comment } = await api<{ comment: Comment }>('/comments/' + commentId, { method: 'PATCH', body: { body } })
    resource.update(current => ({ ...current, comments: current.comments.map(item => item.id === comment.id ? comment : item) }))
    setEditComment(null)
    setStatus('Yorum güncellendi.')
  }
  function markSolution(commentId: number, active: boolean) {
    void run(async () => {
      const result = await api<{ post: Post }>(endpoint + '/solution', { method: active ? 'DELETE' : 'POST', body: active ? undefined : { commentId } })
      updatePost(result.post)
      setStatus(active ? 'Çözüm işareti kaldırıldı.' : 'Yanıt çözüm olarak işaretlendi.')
    })
  }

  if (!data) return <ResourceProblem error={resource.error} refresh={resource.refresh} />
  const { post, comments, nextCommentCursor } = data
  return <>
    <a className="text-link community-back" href={post.kind === 'question' ? base + '/soru' : base}><ArrowLeft size={16} aria-hidden="true" /> {post.kind === 'question' ? 'Soru-cevaba dön' : 'Akışa dön'}</a>
    <PostCard post={post} detailed onUpdate={updatePost} />
    <div className="toolbar community-detail-tools">
      {post.isOwner ? <>
        <button type="button" className="button secondary" disabled={busy || edit} onClick={() => { setEdit(true); setRemove(null) }}>Gönderiyi düzenle</button>
        <button type="button" className="button secondary" disabled={busy} onClick={() => { setRemove('post'); setEdit(false) }}>Gönderiyi sil</button>
      </> : <Report target="post" id={post.id} />}
    </div>
    {edit && <Composer post={post} initialKind={post.kind} onCancel={() => setEdit(false)} onSave={updated => {
      updatePost(updated)
      setEdit(false)
      setStatus('Gönderi güncellendi.')
    }} />}
    {remove === 'post' && <div className="notice">
      <p>Gönderi ve yorumları silinsin mi?</p>
      <div className="toolbar"><button type="button" className="button danger" disabled={busy} onClick={() => void run(async () => {
        await api(endpoint, { method: 'DELETE' })
        location.hash = post.kind === 'question' ? base + '/soru' : base
      })}>Gönderiyi silmeyi onayla</button><button type="button" className="button secondary" disabled={busy} onClick={() => setRemove(null)}>Vazgeç</button></div>
    </div>}
    <ErrorMessage message={error} />
    {status && <p role="status" className="community-status">{status}</p>}

    <section className="card article community-comments" aria-labelledby="community-comments-heading">
      <h2 id="community-comments-heading">{post.kind === 'question' ? 'Yanıtlar' : 'Yorumlar'} · {post.commentCount}</h2>
      <CommentForm label="Yorum" action="Yorum gönder" submit={addComment} />
      {comments.length === 0 && <p>Henüz yorum yok.</p>}
      <div className="community-comment-list">{comments.map(comment => {
        const accepted = post.solutionId === comment.id
        const parent = comment.parentId === null ? null : comments.find(item => item.id === comment.parentId)
        return <article className={comment.parentId === null ? 'community-comment' : 'community-comment reply'} key={comment.id}>
          <div className="community-post-top">
            <ProfileName person={comment.author} date={comment.createdAt} />
            {accepted && <span className="community-solved"><Check size={14} aria-hidden="true" /> Kabul edilen çözüm</span>}
          </div>
          {comment.parentId !== null && <p className="community-hint">{parent ? '@' + parent.author.username + ' kullanıcısına yanıt' : 'Bir yoruma yanıt'}</p>}
          <BodyText body={comment.body} />
          <div className="toolbar community-actions">
            <button type="button" className="button secondary" disabled={replyTo === comment.id} onClick={() => {
              setReplyTo(comment.id); setEditComment(null); setRemove(null)
            }}>Yanıtla</button>
            {post.kind === 'question' && post.isOwner && <button type="button" className="button secondary" disabled={busy}
              onClick={() => markSolution(comment.id, accepted)}>{accepted ? 'Çözüm işaretini kaldır' : 'Çözüm olarak işaretle'}</button>}
            {comment.isOwner ? <>
              <button type="button" className="button secondary" disabled={editComment === comment.id} onClick={() => { setEditComment(comment.id); setReplyTo(null); setRemove(null) }}>Yorumu düzenle</button>
              <button type="button" className="button secondary" disabled={busy} onClick={() => { setRemove(comment.id); setReplyTo(null); setEditComment(null) }}>Yorumu sil</button>
            </> : <Report target="comment" id={comment.id} />}
          </div>
          {replyTo === comment.id && <CommentForm key={'reply-' + comment.id} label="Yanıt" action="Yanıtı gönder"
            submit={body => addComment(body, comment.id)} cancel={() => setReplyTo(null)} />}
          {editComment === comment.id && <CommentForm key={'edit-' + comment.id} label="Yorumu düzenle" action="Yorumu kaydet"
            initial={comment.body} submit={body => updateComment(comment.id, body)} cancel={() => setEditComment(null)} />}
          {remove === comment.id && <div className="notice">
            <p>Bu yorum silinsin mi?</p><div className="toolbar">
              <button type="button" className="button danger" disabled={busy} onClick={() => void run(async () => {
                await api('/comments/' + comment.id, { method: 'DELETE' })
                setRemove(null)
                setStatus('Yorum silindi.')
                resource.refresh()
              })}>Yorumu silmeyi onayla</button>
              <button type="button" className="button secondary" disabled={busy} onClick={() => setRemove(null)}>Vazgeç</button>
            </div>
          </div>}
        </article>
      })}</div>
      {nextCommentCursor != null && <button type="button" className="button secondary" disabled={busy} onClick={() => void run(async () => {
        const next = await api<PostDetails>(endpoint + '?commentsAfter=' + encodeURIComponent(nextCommentCursor))
        resource.update(current => ({
          ...next,
          comments: [...current.comments, ...next.comments.filter(comment => !current.comments.some(item => item.id === comment.id))]
            .sort((a, b) => a.id - b.id),
        }))
      })}>Daha fazla yorum</button>}
    </section>
  </>
}

function PeopleList({ people, empty, blocked = false, onUnblock }: {
  people: Profile[]; empty: string; blocked?: boolean; onUnblock?: (username: string) => void
}) {
  return people.length === 0 ? <p className="card article">{empty}</p> : <ul className="community-people">
    {people.map(person => <li className="card article" key={person.id}>
      {blocked ? <>
        <strong>{person.displayName || person.username}</strong><small className="community-handle">@{person.username}</small>
        <Unblock person={person} onUnblock={onUnblock} />
      </> : <><ProfileName person={person} />
        {person.bio && <p>{person.bio}</p>}
        {person.followerCount != null && <small>{person.followerCount} takipçi</small>}
      </>}
    </li>)}
  </ul>
}

function Unblock({ person, onUnblock }: { person: Profile; onUnblock?: (username: string) => void }) {
  const { run, busy, error } = useAction()
  return <>
    <button type="button" className="button secondary" disabled={busy} onClick={() => void run(async () => {
      await api(personApi(person.username) + '/block', { method: 'DELETE' })
      onUnblock?.(person.username)
    })}>Engeli kaldır</button>
    <ErrorMessage message={error} />
  </>
}

function People({ blocked = false }: { blocked?: boolean }) {
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const endpoint = blocked ? '/people?scope=blocked' : '/people?' + new URLSearchParams(query ? { q: query } : { scope: 'suggested' })
  const resource = useResource<{ people: Profile[] }>(endpoint)
  return <>
    <div className="page-heading"><h1>{blocked ? 'Engellenen kullanıcılar' : 'Kullanıcı keşfet'}</h1></div>
    {blocked ? <a className="text-link community-back" href={base + '/kesfet'}><ArrowLeft size={16} aria-hidden="true" /> Keşfete dön</a> :
      <form className="toolbar community-search" role="search" aria-label="Kullanıcı arama" onSubmit={event => {
        event.preventDefault()
        const next = input.trim()
        if (next !== query) setQuery(next)
        else resource.refresh()
      }}>
        <label className="search"><Search size={17} aria-hidden="true" />
          <input aria-label="Kullanıcı ara" placeholder="Ad veya kullanıcı adı" value={input} maxLength={80} onChange={event => setInput(event.target.value)} />
        </label>
        <button className="button primary">Ara</button>
        <a className="text-link" href={base + '/engellenenler'}>Engellenen kullanıcılar <ArrowRight size={15} aria-hidden="true" /></a>
      </form>}
    {!resource.data ? <ResourceProblem error={resource.error} refresh={resource.refresh} /> :
      <PeopleList people={resource.data.people} blocked={blocked} empty={blocked ? 'Engellenen kullanıcı yok.' : query ? 'Aramana uygun kullanıcı bulunamadı.' : 'Şu anda takip önerisi yok. Bir kullanıcı adıyla arayabilirsin.'}
        onUnblock={username => resource.update(current => ({ people: current.people.filter(person => person.username !== username) }))} />}
  </>
}

function ProfileRelations({ username, direction }: { username: string; direction: 'followers' | 'following' }) {
  const resource = useResource<{ people: Profile[] }>(personApi(username) + '/' + direction)
  return <>
    <div className="page-heading"><a className="text-link" href={profileLink(username)}><ArrowLeft size={16} aria-hidden="true" /> Profile dön</a>
      <h1>{direction === 'followers' ? 'Takipçiler' : 'Takip edilenler'}</h1><p>@{username}</p></div>
    {resource.data ? <PeopleList people={resource.data.people} empty="Bu listede gösterilecek kullanıcı yok." /> :
      <ResourceProblem error={resource.error} refresh={resource.refresh} />}
  </>
}

function ProfileBadges({ personId }: { personId: number }) {
  const resource = useResource<{ badges: { label: string; origin: string }[] }>('/badges/' + personId)
  if (resource.error) return <p className="community-status">Rozetler alınamadı. <button className="button secondary" type="button" onClick={resource.refresh}>Tekrar dene</button></p>
  if (!resource.data?.badges.length) return null
  return <section className="community-profile-section" aria-label="Rozetler"><h2>Rozetler</h2>
    <ul className="community-tags">{resource.data.badges.map(badge => <li key={badge.label}>
      <strong>{badge.label}</strong><span className="community-badge-origin">{badge.origin}</span>
    </li>)}</ul>
  </section>
}

function ProfileView({ username }: { username: string }) {
  const endpoint = personApi(username)
  const resource = useResource<ProfileDetails>(endpoint)
  const { run, busy, error } = useAction()
  const [confirm, setConfirm] = useState(false)
  if (!resource.data) return <ResourceProblem error={resource.error} refresh={resource.refresh} />

  const { profile, projects, clans } = resource.data
  const github = httpsLink(profile.github)
  const interests = Array.isArray(profile.interests) ? profile.interests : profile.interests?.split(',').map(item => item.trim()).filter(Boolean)
  const canInteract = !profile.isSelf && !profile.isBlocked
  const canShowLearning = profile.learningLevel != null || profile.lessonCount != null

  return <>
    <div className="card article community-profile">
      <div className="community-profile-head">
        <div className="community-profile-name">
          <AuthorAvatar person={profile} />
          <div><h1>{profile.displayName || profile.username}</h1><p>@{profile.username}</p></div>
        </div>
        <div className="toolbar community-profile-actions">
          {profile.isSelf && <a className="button secondary" href={base + '/ayarlar'}>Profili düzenle</a>}
          {canInteract && <>
            <button type="button" className={'button ' + (profile.isFollowing ? 'secondary' : 'primary')} disabled={busy} aria-pressed={profile.isFollowing} onClick={() => void run(async () => {
              const { following } = await api<{ following: boolean }>(endpoint + '/follow', { method: profile.isFollowing ? 'DELETE' : 'POST' })
              resource.update(current => {
                const count = current.profile.followerCount + Number(following) - Number(current.profile.isFollowing)
                return { ...current, profile: { ...current.profile, isFollowing: following, followerCount: Math.max(0, count) } }
              })
            })}>{profile.isFollowing ? 'Takibi bırak' : 'Takip et'}</button>
            <a className="button secondary" href={'#/mesajlar/' + profile.id}><MessageCircle size={16} aria-hidden="true" /> Mesaj gönder</a>
          </>}
          {!profile.isSelf && profile.isBlocked && <Unblock person={profile} onUnblock={() => resource.refresh()} />}
        </div>
      </div>
      {profile.bio && <p className="community-profile-bio">{profile.bio}</p>}
      {github && new URL(github).hostname === 'github.com' && <ExternalLinkButton url={github}>GitHub profili</ExternalLinkButton>}
      {!!interests?.length && <ul className="community-tags" aria-label="İlgi alanları">{interests.map((interest, index) => <li key={index}>{interest}</li>)}</ul>}
      <div className="community-profile-stats">
        <a href={profileLink(profile.username) + '/takipciler'}><strong>{profile.followerCount}</strong> Takipçi</a>
        <a href={profileLink(profile.username) + '/takip-edilenler'}><strong>{profile.followingCount}</strong> Takip edilen</a>
      </div>
      {canShowLearning && <div className="community-profile-section">
        <h2>Öğrenme özeti</h2>
        {profile.learningLevel != null && <p>Tamamlanan en yüksek seviye: {profile.learningLevel}</p>}
        {profile.lessonCount != null && <p>{profile.lessonCount} ders tamamladı.</p>}
      </div>}
      <ProfileBadges personId={profile.id} />
      {canInteract && <details className="community-profile-safety">
        <summary><Shield size={16} aria-hidden="true" /> Güvenlik seçenekleri <ChevronDown size={14} aria-hidden="true" /></summary>
        <div className="toolbar">
          <button type="button" className="button secondary" disabled={busy || confirm} onClick={() => setConfirm(true)}>Engelle</button>
          <Report key={profile.id} target="profile" id={profile.id} />
        </div>
        {confirm && <div className="notice"><p>{profile.displayName || profile.username} engellensin mi?</p>
          <div className="toolbar">
            <button type="button" className="button danger" disabled={busy} onClick={() => void run(async () => {
              await api(endpoint + '/block', { method: 'POST' })
              location.hash = base + '/engellenenler'
            })}>Engellemeyi onayla</button>
            <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirm(false)}>Vazgeç</button>
          </div>
        </div>}
      </details>}
    </div>
    <ErrorMessage message={error} />
    {!!clans?.length && <section className="card article community-detail-tools"><h2>Klanlar</h2>
      <ul>{clans.map(clan => <li key={clan.id}><a className="text-link" href={'#/klanlar/' + clan.id}>{clan.name} <ArrowRight size={15} aria-hidden="true" /></a></li>)}</ul>
    </section>}
    <section className="community-detail-tools" aria-labelledby="comm-profile-projects">
      <h2 id="comm-profile-projects">Paylaşılan projeler</h2>
      {projects.length > 0 ? <div className="community-list">{projects.map(post => <PostCard post={post} key={post.id}
        onUpdate={updated => resource.update(current => ({ ...current, projects: current.projects.map(item => item.id === updated.id ? updated : item) }))} />)}</div>
        : <p className="card article">Gösterilecek proje yok.</p>}
    </section>
  </>
}

function pathSegment(value?: string) {
  try { return decodeURIComponent(value ?? '') } catch { return '' }
}

export function Community({ path }: { path: string }) {
  const [, section, key, sub] = path.split('/').filter(Boolean)
  let content: ReactNode
  if (section === 'kesfet') content = <People key="explore" />
  else if (section === 'engellenenler') content = <People key="blocked" blocked />
  else if (section === 'gonderi' && /^\d+$/u.test(key ?? '')) content = <PostDetail key={key} postId={key} />
  else if (section === 'profil' && pathSegment(key)) {
    const username = pathSegment(key)
    if (sub === 'takipciler' || sub === 'takip-edilenler') {
      content = <ProfileRelations key={path} username={username} direction={sub === 'takipciler' ? 'followers' : 'following'} />
    } else content = <ProfileView key={username} username={username} />
  } else if (!section || section === 'soru' || section === 'takip' || section === 'kaydedilenler') {
    content = <Feed key={section ?? 'all'} scope={section === 'takip' ? 'following' : section === 'kaydedilenler' ? 'saved' : 'all'} questions={section === 'soru'} />
  } else content = <><h1>Topluluk sayfası bulunamadı</h1><a className="text-link community-back" href={base}>Akışa dön <ArrowRight size={16} aria-hidden="true" /></a></>
  return <div className="community-shell">{content}</div>
}
