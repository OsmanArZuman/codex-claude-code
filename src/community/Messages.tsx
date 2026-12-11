import { ArrowLeft, ArrowRight, Flag, MessageSquare, RefreshCw, Search, Send, Shield } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, type Account } from './client.ts'
import './teams.css'

type Peer = { id: number; username: string; displayName: string }
type ThreadSummary = { peer: Peer; updatedAt: string; unread: number }
type Message = { id: number; senderId: number; body: string; createdAt: string }
type History = { peer: Peer; messages: Message[]; nextBefore: number | null; canSend: boolean }
type Inbox = { threads: ThreadSummary[]; unread: number; nextBefore: number | null }
type ReportType = 'message' | 'clan' | 'clan-post'
const dateFormat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' })

export function timeLabel(value: string) {
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? dateFormat.format(date) : ''
}

function PeerAvatar({ peer }: { peer: Peer }) {
  const name = peer.displayName.trim() || peer.username
  const initials = name.split(/\s+/u).slice(0, 2).map(part => Array.from(part)[0]).join('')
  return <span className="team-peer-avatar" aria-hidden="true">{initials.toLocaleUpperCase('tr-TR')}</span>
}

function useVisibleRefresh(key: string, interval: number, load: (signal: AbortSignal) => Promise<void>) {
  const latest = useRef(load)
  useEffect(() => { latest.current = load }, [load])
  useEffect(() => {
    let active = true
    let inFlight: AbortController | null = null
    let timer: number | undefined

    async function refresh() {
      if (!active || document.visibilityState !== 'visible' || inFlight) return
      const controller = new AbortController()
      inFlight = controller
      try {
        await latest.current(controller.signal)
      } finally {
        if (inFlight === controller) inFlight = null
        if (active && document.visibilityState === 'visible' && !controller.signal.aborted) {
          timer = window.setTimeout(refresh, interval)
        }
      }
    }

    function visibility() {
      window.clearTimeout(timer)
      inFlight?.abort()
      inFlight = null
      if (document.visibilityState === 'visible') void refresh()
    }

    document.addEventListener('visibilitychange', visibility)
    void refresh()
    return () => {
      active = false
      inFlight?.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [key, interval])
}

export function ReportControl({ type, id, label }: { type: ReportType; id: number; label: string }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || done || reason.trim().length < 8) return
    setBusy(true)
    setError('')
    try {
      await api('/reports', { method: 'POST', body: { type, id, reason: reason.trim() } })
      setReason('')
      setDone(true)
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Bildirim gönderilemedi.')
    } finally {
      setBusy(false)
    }
  }

  return <details className="team-report">
    <summary><Flag size={13} aria-hidden="true" /> {label}</summary>
    {done ? <p role="status">Bildirim gönderildi.</p> : <form className="team-form" onSubmit={submit}>
      <label>Bildirim nedeni <textarea required minLength={8} maxLength={500} rows={2} value={reason} onChange={event => setReason(event.target.value)} /></label>
      {type === 'message' && <small>Bu mesajın bir bölümü ve bildirim nedeni moderasyon ekibiyle paylaşılır.</small>}
      {error && <p role="alert" className="notice error">{error}</p>}
      <button className="button secondary" disabled={busy || reason.trim().length < 8}>{busy ? 'Gönderiliyor…' : 'Bildirimi gönder'}</button>
    </form>}
  </details>
}

function mergeMessages(...pages: Message[][]) {
  return [...new Map(pages.flat().map(message => [message.id, message])).values()].sort((left, right) => left.id - right.id)
}

function Conversation({ peerId, account, refreshInbox }: { peerId: number; account: Account; refreshInbox: () => void }) {
  const [history, setHistory] = useState<History | null>(null)
  const [failure, setFailure] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [confirmBlock, setConfirmBlock] = useState(false)
  const [blocking, setBlocking] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [operationError, setOperationError] = useState('')
  const [reload, setReload] = useState(0)
  const [bottomVisible, setBottomVisible] = useState(true)
  const olderLoaded = useRef(false)
  const receipt = useRef(0)
  const scrollList = useRef<HTMLOListElement>(null)
  const keepBottom = useRef(true)
  const restoreScroll = useRef<{ top: number; height: number } | null>(null)
  const authorized = useRef(true)
  const mutation = useRef(new AbortController())
  const [visibility, setVisibility] = useState(document.visibilityState)
  const lastIncoming = history?.messages.reduce((id, message) => message.senderId !== account.id ? message.id : id, 0) ?? 0
  const endpoint = '/messages/' + peerId

  useEffect(() => {
    const controller = new AbortController()
    mutation.current = controller
    const observe = () => setVisibility(document.visibilityState)
    document.addEventListener('visibilitychange', observe)
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', observe)
    }
  }, [])

  useVisibleRefresh(account.id + ':' + peerId + ':' + reload, 8_000, async signal => {
    try {
      const page = await api<History>(endpoint, { signal })
      if (signal.aborted) return
      authorized.current = true
      setHistory(current => ({
        ...page,
        messages: olderLoaded.current ? mergeMessages(current?.messages ?? [], page.messages) : mergeMessages(page.messages),
        nextBefore: olderLoaded.current && current ? current.nextBefore : page.nextBefore,
      }))
      setFailure('')
    } catch (issue) {
      if (signal.aborted) return
      const status = issue && typeof issue === 'object' && 'status' in issue ? issue.status : null
      if (status === 401 || status === 403 || status === 404) {
        authorized.current = false
        olderLoaded.current = false
        setHistory(null)
      }
      setFailure(issue instanceof Error ? issue.message : 'Sohbet alınamadı.')
    }
  })

  useEffect(() => {
    const list = scrollList.current
    if (!list) return
    if (restoreScroll.current) {
      const previous = restoreScroll.current
      list.scrollTop = previous.top + (list.scrollHeight - previous.height)
      restoreScroll.current = null
    } else if (keepBottom.current) {
      list.scrollTop = list.scrollHeight
    }
  }, [history?.messages])

  useEffect(() => {
    if (failure || visibility !== 'visible' || !bottomVisible || lastIncoming <= receipt.current) return
    const controller = new AbortController()
    api<{ readThroughId: number }>(endpoint + '/read', {
      method: 'POST', body: { throughId: lastIncoming }, signal: controller.signal,
    }).then(result => {
      if (controller.signal.aborted) return
      receipt.current = Math.max(receipt.current, result.readThroughId)
      refreshInbox()
    }).catch(() => {})
    return () => controller.abort()
  }, [endpoint, failure, visibility, bottomVisible, lastIncoming, refreshInbox])

  async function loadOlder() {
    const before = history?.nextBefore
    const signal = mutation.current.signal
    if (!before || loadingOlder || failure) return
    setLoadingOlder(true)
    setOperationError('')
    try {
      const page = await api<History>(endpoint + '?before=' + before, { signal })
      if (signal.aborted || !authorized.current) return
      const list = scrollList.current
      if (list) restoreScroll.current = { top: list.scrollTop, height: list.scrollHeight }
      olderLoaded.current = true
      setHistory(current => current && ({
        ...current, messages: mergeMessages(page.messages, current.messages), nextBefore: page.nextBefore,
      }))
    } catch (issue) {
      if (!signal.aborted) setOperationError(issue instanceof Error ? issue.message : 'Önceki mesajlar alınamadı.')
    } finally {
      if (!signal.aborted) setLoadingOlder(false)
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    const signal = mutation.current.signal
    if (!body || Array.from(body).length > 1000 || sending || blocking || failure || !history?.canSend) return
    setSending(true)
    setOperationError('')
    try {
      const { message } = await api<{ message: Message }>(endpoint, { method: 'POST', body: { body }, signal })
      if (signal.aborted || !authorized.current) return
      keepBottom.current = true
      setBottomVisible(true)
      setDraft('')
      setHistory(current => current && ({
        ...current, messages: mergeMessages(current.messages, [message]),
      }))
      refreshInbox()
      setReload(value => value + 1)
    } catch (issue) {
      if (!signal.aborted) setOperationError(issue instanceof Error ? issue.message : 'Mesaj gönderilemedi.')
    } finally {
      if (!signal.aborted) setSending(false)
    }
  }

  async function block() {
    const username = history?.peer.username
    const signal = mutation.current.signal
    if (!username || blocking || sending) return
    setBlocking(true)
    setOperationError('')
    try {
      await api('/people/' + encodeURIComponent(username) + '/block', { method: 'POST', signal })
      if (signal.aborted) return
      authorized.current = false
      setHistory(null)
      refreshInbox()
      location.hash = '#/mesajlar'
    } catch (issue) {
      if (!signal.aborted) setOperationError(issue instanceof Error ? issue.message : 'Kullanıcı engellenemedi.')
    } finally {
      if (!signal.aborted) setBlocking(false)
    }
  }

  const draftLength = Array.from(draft.trim()).length
  return <section className="team-conversation" aria-labelledby="team-conversation">
    <header className="team-chat-header team-between">
      <div className="team-person">
        {history && <PeerAvatar peer={history.peer} />}
        <div>
          <h2 id="team-conversation">{history?.peer.displayName || history?.peer.username || 'Sohbet'}</h2>
          {history && <a className="text-link" href={'#/topluluk/profil/' + encodeURIComponent(history.peer.username)}>@{history.peer.username} profilini aç</a>}
        </div>
      </div>
      <div className="team-actions team-chat-tools">
        <button type="button" className="icon-button" onClick={() => setReload(value => value + 1)} aria-label="Sohbeti yenile" title="Sohbeti yenile"><RefreshCw size={16} aria-hidden="true" /></button>
        {history && !confirmBlock && <button type="button" className="button secondary" disabled={sending} onClick={() => setConfirmBlock(true)}><Shield size={15} aria-hidden="true" /> Engelle</button>}
      </div>
    </header>
    <div className="team-chat-content">
    {history && confirmBlock && <div className="notice team-section">
      <p>Engelleme sonrasında takip bağlantıları kaldırılır ve sohbet listenden gizlenir.</p>
      <div className="team-actions">
        <button type="button" className="button danger" disabled={blocking || sending} onClick={block}>Engellemeyi onayla</button>
        <button type="button" className="button secondary" disabled={blocking} onClick={() => setConfirmBlock(false)}>Vazgeç</button>
      </div>
    </div>}
    {failure && <p className="notice error" role="alert">{failure}</p>}
    {!history && !failure && <p role="status">Sohbet açılıyor…</p>}
    {history && <>
      {history.nextBefore !== null && <button type="button" className="button secondary team-older" disabled={loadingOlder || !!failure} onClick={loadOlder}>{loadingOlder ? 'Yükleniyor…' : 'Önceki mesajları göster'}</button>}
      {history.messages.length ? <ol className="team-chat-log" ref={scrollList} tabIndex={0} aria-label="Mesaj geçmişi" onScroll={event => {
        const element = event.currentTarget
        const atBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 48
        keepBottom.current = atBottom
        setBottomVisible(atBottom)
      }}>
        {history.messages.map(message => {
          const own = message.senderId === account.id
          return <li key={message.id} className={own ? 'team-message team-message-own' : 'team-message'}>
            <div className="team-message-meta"><strong>{own ? 'Sen' : history.peer.displayName || history.peer.username}</strong><time dateTime={message.createdAt}>{timeLabel(message.createdAt)}</time></div>
            <p className="team-preserve">{message.body}</p>
            {!own && <ReportControl type="message" id={message.id} label="Mesajı bildir" />}
          </li>
        })}
      </ol> : <p className="team-chat-empty">Bu sohbette henüz mesaj yok.</p>}
      {!bottomVisible && <button className="button secondary team-older" onClick={() => {
        if (scrollList.current) scrollList.current.scrollTop = scrollList.current.scrollHeight
        setBottomVisible(true)
      }}>Son mesajlara dön</button>}
      {history.canSend ? <form className="team-form team-chat-composer" onSubmit={send}>
        <label>Mesaj <textarea rows={2} required maxLength={2000} value={draft} onChange={event => setDraft(event.target.value)} /></label>
        <div className="team-between">
          <small>{draftLength} / 1000 karakter</small>
          <button className="button primary" disabled={sending || blocking || !!failure || !draftLength || draftLength > 1000}><Send size={16} aria-hidden="true" /> {sending ? 'Gönderiliyor…' : 'Mesaj gönder'}</button>
        </div>
      </form> : <p className="notice"><Shield size={16} aria-hidden="true" /> Bu kullanıcıya şu anda mesaj gönderilemiyor. <a className="text-link" href="#/topluluk/ayarlar">Mesaj gizliliği</a></p>}
    </>}
    {operationError && <p role="alert" className="notice error">{operationError}</p>}
    </div>
  </section>
}

export function Messages({ path, account }: { path: string; account: Account }) {
  const [inbox, setInbox] = useState<Inbox | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [pages, setPages] = useState<number[]>([])
  const [search, setSearch] = useState('')
  const refreshInbox = useRef(() => setReload(value => value + 1)).current
  const [, , raw] = path.split('/')
  const parsed = raw && /^[1-9]\d*$/.test(raw) ? Number(raw) : NaN
  const peerId = Number.isSafeInteger(parsed) && parsed !== account.id ? parsed : null
  const before = pages.at(-1)
  const nameQuery = search.trim().toLocaleLowerCase('tr-TR')
  const usernameQuery = search.trim().toLowerCase().replace(/^@/u, '')
  const visibleThreads = inbox?.threads.filter(({ peer }) => (
    peer.displayName.toLocaleLowerCase('tr-TR').includes(nameQuery) || peer.username.includes(usernameQuery)
  )) ?? []

  useVisibleRefresh(account.id + ':' + reload + ':' + (before ?? ''), 16_000, async signal => {
    try {
      const result = await api<Inbox>(before ? '/messages?before=' + before : '/messages', { signal })
      if (signal.aborted) return
      setInbox(result)
      setError('')
    } catch (issue) {
      if (signal.aborted) return
      setInbox(null)
      setError(issue instanceof Error ? issue.message : 'Mesaj listen alınamadı.')
    }
  })

  function changePage(cursor?: number) {
    setInbox(null)
    setError('')
    setPages(current => cursor ? [...current, cursor] : current.slice(0, -1))
  }

  return <div className={'team-chat-page' + (peerId ? ' team-chat-page-open' : '')}>
    <header className="page-heading team-between team-chat-heading">
      <div>
        {peerId && <a className="text-link team-chat-back" href="#/mesajlar"><ArrowLeft size={15} aria-hidden="true" /> Mesaj listesi</a>}
        <h1>Özel mesajlar</h1>
      </div>
      <a className="text-link team-chat-privacy" href="#/topluluk/ayarlar"><Shield size={15} aria-hidden="true" /> Mesaj gizliliği</a>
    </header>
    <div className={'card team-chat-grid' + (peerId ? ' team-chat-open' : '')}>
      <aside className="team-inbox" aria-labelledby="team-inbox-title">
        <div className="team-between"><h2 id="team-inbox-title"><MessageSquare size={17} aria-hidden="true" /> Sohbetler</h2>{!!inbox?.unread && <span className="team-count" aria-label={inbox.unread + ' okunmamış mesaj'}>{inbox.unread}</span>}</div>
        {error && <p className="notice error" role="alert">{error}</p>}
        {error && <button type="button" className="button secondary" onClick={refreshInbox}>Tekrar dene</button>}
        {!inbox && !error && <p role="status">Sohbetler yükleniyor…</p>}
        {inbox?.threads.length === 0 && <p>{before ? 'Bu sayfada sohbet bulunamadı.' : 'Henüz bir sohbetin yok. İletişime geçmek için bir üyenin profilini aç.'}</p>}
        {!!inbox?.threads.length && <label className="team-chat-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Sohbetlerde ara</span><input type="search" placeholder="Sohbetlerde ara" value={search} onChange={event => setSearch(event.target.value)} /></label>}
        {!!inbox?.threads.length && !visibleThreads.length && <p role="status">Bu sayfada eşleşen sohbet yok.</p>}
        {!!visibleThreads.length && <ul className="team-list team-thread-list">
          {visibleThreads.map(thread => <li key={thread.peer.id}>
            <a href={'#/mesajlar/' + thread.peer.id} aria-current={thread.peer.id === peerId ? 'page' : undefined}>
              <PeerAvatar peer={thread.peer} /><span className="team-thread-name"><strong>{thread.peer.displayName || thread.peer.username}</strong><small>@{thread.peer.username}</small><time dateTime={thread.updatedAt}>{timeLabel(thread.updatedAt)}</time></span>
              {!!thread.unread && <span className="team-count" aria-label={thread.unread + ' okunmamış mesaj'}>{thread.unread}</span>}
            </a>
          </li>)}
        </ul>}
        {(before || inbox?.nextBefore) && <div className="team-actions">
          {before && <button type="button" className="button secondary" onClick={() => changePage()}>Yeni sohbetler</button>}
          {inbox?.nextBefore && <button type="button" className="button secondary" onClick={() => changePage(inbox.nextBefore ?? undefined)}>Eski sohbetler</button>}
        </div>}
        <a className="text-link team-find-person" href="#/topluluk/kesfet">Kullanıcı bul <ArrowRight size={15} aria-hidden="true" /></a>
      </aside>
      {peerId ? <Conversation key={account.id + ':' + peerId} peerId={peerId} account={account} refreshInbox={refreshInbox} /> :
        <section className={'team-chat-selection' + (raw ? '' : ' team-chat-placeholder')} aria-labelledby="choose-thread"><span className="team-peer-avatar" aria-hidden="true"><MessageSquare size={23} /></span><h2 id="choose-thread">{raw ? 'Sohbet bulunamadı' : 'Bir sohbet seç'}</h2><p>Mesaj geçmişini görüntülemek için bir sohbet aç.</p></section>}
    </div>
  </div>
}
