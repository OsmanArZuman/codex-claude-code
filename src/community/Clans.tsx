import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardList, ExternalLink, Megaphone, Plus, RefreshCw, Search, Target, Users } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { api, type Account } from './client.ts'
import { ReportControl, timeLabel } from './Messages.tsx'
import './teams.css'

type JoinMode = 'open' | 'request' | 'invite'
type Role = 'owner' | 'admin' | 'moderator' | 'member'
type Membership = { role: Role; status: 'active' | 'pending'; joinedAt: string | null } | null
type Person = { id: number; username: string; displayName: string }
type Cover = 'indigo' | 'teal' | 'rose' | 'amber'
type ClanFields = {
  name: string
  slug?: string
  avatar?: string
  cover?: Cover
  description: string
  interest?: string
  joinMode: JoinMode
  rules?: string
  goal: string
  projectUrl: string
}
type Clan = ClanFields & { id: number; ownerId: number; memberCount: number; createdAt: string; joinRestricted: boolean }
type Invitation = { id: number; clanId: number; clanName: string; inviter: Person; createdAt: string }
type Discovery = { clans: (Clan & { membership: Membership })[]; invitations: Invitation[] }
type Member = { profile: Person; role: Role; joinedAt: string }
type JoinRequest = { profile: Person; requestedAt: string }
type Restriction = { userId: number; username: string; removedAt: string; canLift: boolean }
type ClanPost = { id: number; author: Person; body: string; kind: 'post' | 'announcement'; createdAt: string }
type ClanTask = { id: number; title: string; description: string; completed: boolean; createdAt: string; completedAt: string | null; completedBy: number | null }
type ClanState = { clan: Clan; membership: Membership; members: Member[]; requests: JoinRequest[]; restrictions?: Restriction[]; posts: ClanPost[]; tasks: ClanTask[] }
type Action = (suffix: string, method: 'POST' | 'PATCH' | 'DELETE', body: unknown, success: string) => Promise<boolean>

const joinLabels: Record<JoinMode, string> = { open: 'Herkese açık', request: 'Başvuru ile', invite: 'Davet ile' }
const roles: Record<Role, string> = { owner: 'Kurucu', admin: 'Yönetici', moderator: 'Moderatör', member: 'Üye' }
const roleRank: Record<Role, number> = { member: 1, moderator: 2, admin: 3, owner: 4 }
const coverLabels: Record<Cover, string> = { indigo: 'Kobalt', teal: 'Yeşil', rose: 'Gül', amber: 'Toprak' }

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

function profileLabel(profile: Person) {
  return profile.displayName || profile.username
}

function profileLink(profile: Person) {
  return '#/topluluk/profil/' + encodeURIComponent(profile.username)
}

function allowedProject(url: string) {
  try {
    const value = new URL(url)
    return value.protocol === 'https:' && !value.username && !value.password ? value.href : null
  } catch {
    return null
  }
}

function clanInitials(clan: Clan) {
  return clan.avatar?.trim() || Array.from(clan.name.trim()).slice(0, 2).join('').toLocaleUpperCase('tr-TR')
}

function ConfirmAction({ label, prompt, busy, onConfirm }: { label: string; prompt: string; busy: boolean; onConfirm: () => Promise<boolean> }) {
  const [open, setOpen] = useState(false)
  const confirm = useRef<HTMLButtonElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open) confirm.current?.focus()
  }, [open])

  return open ? <div className="team-confirm">
    <p>{prompt}</p>
    <div className="team-actions">
      <button ref={confirm} className="button danger" type="button" disabled={busy} onClick={async () => {
        if (await onConfirm()) setOpen(false)
      }}>Onayla</button>
      <button className="button secondary" type="button" disabled={busy} onClick={() => {
        setOpen(false)
        requestAnimationFrame(() => trigger.current?.focus())
      }}>Vazgeç</button>
    </div>
  </div> : <button ref={trigger} className="button secondary" type="button" disabled={busy} onClick={() => setOpen(true)}>{label}</button>
}

function readClan(form: HTMLFormElement): ClanFields {
  const data = new FormData(form)
  const text = (name: string) => String(data.get(name) ?? '').trim()
  return {
    name: text('name'), slug: text('slug'), description: text('description'), interest: text('interest'),
    avatar: text('avatar'), cover: text('cover') as Cover, joinMode: text('joinMode') as JoinMode,
    rules: text('rules'), goal: text('goal'), projectUrl: text('projectUrl'),
  }
}

function ClanInputs({ clan }: { clan?: Clan }) {
  const formId = useId()
  return <>
    <label>Klan adı <input name="name" defaultValue={clan?.name} required minLength={3} maxLength={80} autoComplete="off" /></label>
    <div>
      <label>Kısa ad <input name="slug" defaultValue={clan?.slug} required={!!clan} placeholder="ornek-takim" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" minLength={3} maxLength={40} autoComplete="off" aria-describedby={formId + '-slug-help'} /></label>
      <small id={formId + '-slug-help'}>Küçük Latin harfleri, rakamlar ve kelime aralarında tire kullan.{!clan && ' Boş bırakırsan kısa ad klan adından üretilir.'}</small>
    </div>
    <label>Açıklama <textarea name="description" defaultValue={clan?.description} rows={3} maxLength={1200} /></label>
    <div className="team-form-grid">
      <label><span id={formId + '-join-mode'}>Üyelik türü</span><select name="joinMode" aria-labelledby={formId + '-join-mode'} defaultValue={clan?.joinMode ?? 'request'}>{Object.entries(joinLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>İlgi alanı <input name="interest" defaultValue={clan?.interest} maxLength={60} /></label>
      <label>Avatar <input name="avatar" defaultValue={clan?.avatar} maxLength={8} placeholder="AA" /></label>
      <label><span id={formId + '-cover'}>Kapak rengi</span><select name="cover" aria-labelledby={formId + '-cover'} defaultValue={clan?.cover ?? 'indigo'}>{Object.entries(coverLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    </div>
    <label>Klan kuralları <textarea name="rules" defaultValue={clan?.rules} rows={3} maxLength={1800} /></label>
    <label>Ortak öğrenme hedefi <textarea name="goal" defaultValue={clan?.goal} rows={2} maxLength={600} /></label>
    <label>Ortak proje bağlantısı <input name="projectUrl" type="url" defaultValue={clan?.projectUrl} pattern="https://.+" maxLength={500} placeholder="https://…" /></label>
  </>
}

function ClanCreate() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const mutation = useRef(new AbortController())
  useEffect(() => {
    const controller = new AbortController()
    mutation.current = controller
    return () => controller.abort()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const signal = mutation.current.signal
    setError('')
    setBusy(true)
    try {
      const fields = readClan(event.currentTarget)
      const result = await api<{ id?: number; clan: Clan }>('/clans', { method: 'POST', body: fields, signal })
      if (!signal.aborted) location.hash = '#/klanlar/' + (result.id ?? result.clan.id)
    } catch (issue) {
      if (!signal.aborted) setError(errorText(issue, 'Klan oluşturulamadı.'))
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }

  return <>
    <header className="page-heading">
      <a className="text-link" href="#/klanlar"><ArrowLeft size={15} aria-hidden="true" /> Klanlara dön</a>
      <h1>Klan oluştur</h1>
    </header>
    <form className="card team-section team-form team-wide-form" onSubmit={submit}>
      <ClanInputs />
      {error && <p className="notice error" role="alert">{error}</p>}
      <button className="button primary" disabled={busy}><Plus size={16} aria-hidden="true" /> {busy ? 'Oluşturuluyor…' : 'Klan oluştur'}</button>
    </form>
  </>
}

function ClanDiscovery() {
  const [result, setResult] = useState<Discovery | null>(null)
  const [filters, setFilters] = useState({ q: '', mode: '', revision: 0 })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [invitationMessage, setInvitationMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const mutation = useRef(new AbortController())
  useEffect(() => {
    const controller = new AbortController()
    mutation.current = controller
    return () => controller.abort()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    const query = new URLSearchParams()
    if (filters.q) query.set('q', filters.q)
    if (filters.mode) query.set('joinMode', filters.mode)
    setLoading(true)
    setError('')
    api<Discovery>('/clans?' + query, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResult(data)
    }).catch(issue => {
      if (!controller.signal.aborted) {
        setResult(null)
        setError(errorText(issue, 'Klanlar alınamadı.'))
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [filters])

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setFilters(previous => ({ q: String(data.get('q') ?? '').trim(), mode: String(data.get('mode') ?? ''), revision: previous.revision + 1 }))
  }

  async function decide(invitation: Invitation, decision: 'accept' | 'decline') {
    if (busy) return
    const signal = mutation.current.signal
    setBusy(true)
    setError('')
    setInvitationMessage('')
    try {
      await api('/clans/' + invitation.clanId + '/invitations/' + invitation.id, { method: 'POST', body: { decision }, signal })
      if (signal.aborted) return
      if (decision === 'accept') location.hash = '#/klanlar/' + invitation.clanId
      else {
        setInvitationMessage('Davet reddedildi.')
        setFilters(previous => ({ ...previous, revision: previous.revision + 1 }))
      }
    } catch (issue) {
      if (!signal.aborted) setError(errorText(issue, 'Davet güncellenemedi.'))
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }

  return <>
    <header className="page-heading team-between">
      <div><h1>Klanlar</h1><p>Ortak öğrenme hedefi olan ekipleri keşfet.</p></div>
      <a href="#/klanlar/yeni" className="button primary"><Plus size={17} aria-hidden="true" /> Klan oluştur</a>
    </header>
    <form className="team-form team-filters" onSubmit={search}>
      <label>Klan ara <input name="q" type="search" maxLength={80} placeholder="Ada veya ilgi alanına göre ara" /></label>
      <label><span id="team-discovery-mode">Üyelik türü</span><select name="mode" aria-labelledby="team-discovery-mode"><option value="">Tüm türler</option>{Object.entries(joinLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <button className="button secondary"><Search size={16} aria-hidden="true" /> Ara</button>
    </form>
    {loading && <p role="status">Klanlar yükleniyor…</p>}
    {error && <p role="alert" className="notice error">{error}</p>}
    {invitationMessage && <p role="status" className="notice">{invitationMessage}</p>}
    {!!result?.invitations.length && <section className="card team-section" aria-labelledby="team-invitations-title">
      <h2 id="team-invitations-title">Klan davetleri</h2>
      <ul className="team-list team-rows">
        {result.invitations.map(invitation => <li key={invitation.id} className="team-between">
          <div><strong>{invitation.clanName}</strong><p>{profileLabel(invitation.inviter)} · {timeLabel(invitation.createdAt)}</p></div>
          <div className="team-actions">
            <button className="button primary" type="button" disabled={busy} onClick={() => decide(invitation, 'accept')}>Daveti kabul et</button>
            <button className="button secondary" type="button" disabled={busy} onClick={() => decide(invitation, 'decline')}>Reddet</button>
          </div>
        </li>)}
      </ul>
    </section>}
    {!loading && result?.clans.length === 0 && <p className="notice">{filters.q || filters.mode ? 'Aramana uyan klan bulunamadı.' : 'Henüz klan oluşturulmadı.'}</p>}
    {!!result?.clans.length && <div className="team-clan-grid">
      {result.clans.map(clan => <article key={clan.id} className={'card team-clan-card team-cover-' + (clan.cover ?? 'indigo')}>
        <div className="team-clan-copy">
          <div className="team-person team-clan-title">
            <span className="team-avatar" aria-hidden="true">{clanInitials(clan)}</span>
            <div><h2><a href={'#/klanlar/' + clan.id}>{clan.name} <ArrowRight size={16} aria-hidden="true" /></a></h2>{clan.slug && <small>@{clan.slug}</small>}</div>
          </div>
          {clan.description && <p className="team-preserve">{clan.description}</p>}
          <div className="team-clan-facts"><span><Users size={15} aria-hidden="true" /> {clan.memberCount} üye</span><span>{joinLabels[clan.joinMode]}</span>{clan.interest && <span>{clan.interest}</span>}</div>
          <div className="team-between team-clan-footer">
            {clan.membership?.status === 'active' && <span className="team-pill">{roles[clan.membership.role]}</span>}
            {clan.membership?.status === 'pending' && <span className="team-pill">Başvuru bekliyor</span>}
            {clan.joinRestricted && <span className="team-pill">Katılım kısıtlandı</span>}
          </div>
        </div>
      </article>)}
    </div>}
  </>
}

function MembershipActions({ clan, membership, act, busy }: { clan: Clan; membership: Membership; act: Action; busy: boolean }) {
  if (clan.joinRestricted) return <p>Bu klana katılımın kısıtlandı.</p>
  if (membership?.status === 'active') {
    return membership.role === 'owner' ? null :
      <ConfirmAction label="Klandan ayrıl" prompt="Üyeliğin sonlandırılacak." busy={busy} onConfirm={() => act('/leave', 'POST', undefined, 'Klandan ayrıldın.')} />
  }
  if (membership?.status === 'pending') {
    return <ConfirmAction label="Başvuruyu geri çek" prompt="Katılım başvurun geri çekilecek." busy={busy} onConfirm={() => act('/leave', 'POST', undefined, 'Başvurun geri çekildi.')} />
  }
  if (clan.joinMode === 'invite') return <p>Bu klana davet ile katılabilirsin.</p>
  return <button type="button" className="button primary" disabled={busy} onClick={() => act('/join', 'POST', undefined, clan.joinMode === 'open' ? 'Klana katıldın.' : 'Katılım başvurun gönderildi.')}>
    {clan.joinMode === 'open' ? 'Klana katıl' : 'Katılım başvurusu yap'}
  </button>
}

function MemberActions({ member, currentRole, busy, act }: { member: Member; currentRole: Role; busy: boolean; act: Action }) {
  const id = member.profile.id
  const name = profileLabel(member.profile)
  const allowedRoles: Role[] = currentRole === 'owner' ? ['member', 'moderator', 'admin'] : ['member', 'moderator']
  const canManage = roleRank[currentRole] >= roleRank.moderator && roleRank[currentRole] > roleRank[member.role]
  if (!canManage) return null

  return <details className="team-report team-role-actions">
    <summary>Üyeyi yönet<span className="sr-only">: {name}</span></summary>
    <div className="team-membership-actions">
    {(currentRole === 'owner' || currentRole === 'admin') && <form className="team-actions" onSubmit={event => {
      event.preventDefault()
      const role = String(new FormData(event.currentTarget).get('role'))
      if (role !== member.role) void act('/members/' + id, 'POST', { role }, 'Üye rolü güncellendi.')
    }}>
      <select name="role" aria-label={name + ' için rol'} defaultValue={member.role} key={member.role}>
        {allowedRoles.map(role => <option key={role} value={role}>{roles[role]}</option>)}
      </select>
      <button className="button secondary" disabled={busy}>Rolü güncelle</button>
    </form>}
    <ConfirmAction label="Üyeyi çıkar" prompt={name + ' klan üyeliğinden çıkarılacak. Katılım kısıtlaması kaldırılana kadar yeniden katılamaz.'} busy={busy} onConfirm={() => act('/members/' + id, 'DELETE', undefined, 'Üye çıkarıldı ve katılımı kısıtlandı.')} />
    {currentRole === 'owner' && <ConfirmAction label="Kurucu rolünü devret" prompt={name + ' klanın yeni kurucusu olacak.'} busy={busy} onConfirm={() => act('/owner', 'POST', { userId: id }, 'Kurucu rolü devredildi.')} />}
    </div>
  </details>
}

function ClanMembers({ data, account, busy, act }: { data: ClanState; account: Account; busy: boolean; act: Action }) {
  const role = data.membership?.role
  return <section className="card team-section" aria-labelledby="team-clan-members">
    <div className="team-between team-section-title"><h2 id="team-clan-members"><Users size={18} aria-hidden="true" /> Üyeler</h2><span className="team-detail-count">{data.clan.memberCount}</span></div>
    <ul className="team-list team-rows">
      {data.members.map(member => <li key={member.profile.id}>
        <div className="team-between">
          <div className="team-person">
            <span className="team-roster-avatar" aria-hidden="true">{Array.from(profileLabel(member.profile))[0]?.toLocaleUpperCase('tr-TR')}</span>
            <div><a className="text-link" href={profileLink(member.profile)}>{profileLabel(member.profile)}</a><small>@{member.profile.username}</small></div>
          </div>
          <span className={'team-pill team-role-' + member.role}>{roles[member.role]}</span>
        </div>
        {role && member.profile.id !== account.id && <MemberActions member={member} currentRole={role} busy={busy} act={act} />}
      </li>)}
    </ul>
  </section>
}

function ClanRequests({ requests, busy, act }: { requests: JoinRequest[]; busy: boolean; act: Action }) {
  return <section className="card team-section" aria-labelledby="team-clan-requests">
    <h2 id="team-clan-requests">Katılım başvuruları</h2>
    {requests.length ? <ul className="team-list team-rows">
      {requests.map(request => <li key={request.profile.id} className="team-between">
        <div><a className="text-link" href={profileLink(request.profile)}>{profileLabel(request.profile)}</a><p>{timeLabel(request.requestedAt)}</p></div>
        <div className="team-actions">
          <button className="button primary" type="button" disabled={busy} onClick={() => act('/requests/' + request.profile.id, 'POST', { decision: 'approve' }, 'Başvuru onaylandı.')}>Onayla</button>
          <button className="button secondary" type="button" disabled={busy} onClick={() => act('/requests/' + request.profile.id, 'POST', { decision: 'reject' }, 'Başvuru reddedildi.')}>Reddet</button>
        </div>
      </li>)}
    </ul> : <p>Bekleyen başvuru yok.</p>}
  </section>
}

function ClanRestrictions({ restrictions, busy, act }: { restrictions: Restriction[]; busy: boolean; act: Action }) {
  return <section className="card team-section" aria-labelledby="team-clan-restrictions">
    <h2 id="team-clan-restrictions">Katılım kısıtlamaları</h2>
    <ul className="team-list team-rows">
      {restrictions.map(restriction => <li className="team-between" key={restriction.userId}>
        <div><strong>@{restriction.username}</strong> · <time dateTime={restriction.removedAt}>{timeLabel(restriction.removedAt)}</time></div>
        {restriction.canLift && <ConfirmAction label="Kısıtlamayı kaldır" prompt="Kullanıcı tekrar katılabilecek. Üyeliği yeniden başlatmak için klanın katılım kuralları geçerli." busy={busy}
          onConfirm={() => act('/restrictions/' + restriction.userId, 'DELETE', undefined, 'Katılım kısıtlaması kaldırıldı.')} />}
      </li>)}
    </ul>
  </section>
}

function ClanPosts({ data, role, account, busy, act }: { data: ClanState; role: Role; account: Account; busy: boolean; act: Action }) {
  const moderates = roleRank[role] >= roleRank.moderator
  const memberRoles = new Map(data.members.map(member => [member.profile.id, member.role]))
  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const body = String(data.get('body') ?? '').trim()
    if (body && await act('/posts', 'POST', { body, kind: data.get('kind') === 'announcement' ? 'announcement' : 'post' }, 'Gönderi paylaşıldı.')) form.reset()
  }
  return <section className="card team-section team-clan-posts" aria-labelledby="team-clan-posts">
    <h2 id="team-clan-posts"><Megaphone size={19} aria-hidden="true" /> Gönderiler ve duyurular</h2>
    <form className="team-form team-clan-composer" onSubmit={publish}>
      {moderates && <label><span id="team-post-kind">Gönderi türü</span><select name="kind" aria-labelledby="team-post-kind"><option value="post">Gönderi</option><option value="announcement">Duyuru</option></select></label>}
      <label>Klan gönderisi <textarea required name="body" rows={2} maxLength={2000} /></label>
      <button className="button primary" disabled={busy}>Gönderi paylaş</button>
    </form>
    {data.posts.length ? <ul className="team-list team-rows">
      {data.posts.map(post => <li key={post.id} className={post.kind === 'announcement' ? 'team-announcement' : undefined}>
        <div className="team-between">
          <a className="text-link" href={profileLink(post.author)}>{profileLabel(post.author)}</a>
          <time dateTime={post.createdAt}>{timeLabel(post.createdAt)}</time>
        </div>
        {post.kind === 'announcement' && <span className="team-announcement-label"><Megaphone size={15} aria-hidden="true" /> Duyuru</span>}
        <p className="team-preserve">{post.body}</p>
        {post.author.id !== account.id && <ReportControl type="clan-post" id={post.id} label="Gönderiyi bildir" />}
        {(post.author.id === account.id || moderates && roleRank[role] > roleRank[memberRoles.get(post.author.id) ?? 'member']) && <ConfirmAction label="Gönderiyi kaldır" prompt="Gönderi klandan kaldırılacak." busy={busy} onConfirm={() => act('/posts/' + post.id, 'DELETE', undefined, 'Gönderi kaldırıldı.')} />}
      </li>)}
    </ul> : <p>Henüz klan gönderisi yok.</p>}
  </section>
}

function ClanTasks({ tasks, moderates, account, busy, act }: { tasks: ClanTask[]; moderates: boolean; account: Account; busy: boolean; act: Action }) {
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const title = String(data.get('title') ?? '').trim()
    const description = String(data.get('description') ?? '').trim()
    if (title && await act('/tasks', 'POST', { title, description }, 'Görev eklendi.')) form.reset()
  }
  const done = tasks.filter(task => task.completed).length
  return <section className="card team-section team-clan-tasks" aria-labelledby="team-clan-tasks">
    <div className="team-between team-section-title"><h2 id="team-clan-tasks"><ClipboardList size={18} aria-hidden="true" /> Takım görevleri</h2>{!!tasks.length && <span className="team-detail-count" aria-label={`${tasks.length} görevden ${done} tamamlandı`}>{done}/{tasks.length}</span>}</div>
    {moderates && <details className="team-report">
      <summary><Plus size={15} aria-hidden="true" /> Yeni görev</summary>
      <form className="team-form" onSubmit={create}>
        <label>Görev başlığı <input name="title" required maxLength={120} /></label>
        <label>Görev açıklaması <textarea name="description" rows={2} maxLength={1200} /></label>
        <button className="button secondary" disabled={busy}>Görev ekle</button>
      </form>
    </details>}
    {tasks.length ? <ul className="team-list team-rows">
      {tasks.map(task => <li key={task.id}>
        <div className="team-between">
          <h3>{task.title}</h3>
          {task.completed && <span className="team-task-complete"><CheckCircle2 size={15} aria-hidden="true" /> Tamamlandı</span>}
        </div>
        {task.description && <p className="team-preserve">{task.description}</p>}
        {(!task.completed || moderates || task.completedBy === account.id) && <button type="button" className="button secondary" disabled={busy}
          onClick={() => act('/tasks/' + task.id, 'PATCH', { completed: !task.completed }, task.completed ? 'Görev yeniden açıldı.' : 'Görev tamamlandı.')}>
          {task.completed ? 'Yeniden aç' : 'Görevi tamamla'}
        </button>}
      </li>)}
    </ul> : <p>Henüz takım görevi yok.</p>}
  </section>
}

function ClanSettings({ clan, busy, act }: { clan: Clan; busy: boolean; act: Action }) {
  function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void act('', 'PATCH', readClan(event.currentTarget), 'Klan ayarları kaydedildi.')
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const username = String(new FormData(form).get('username') ?? '').trim().replace(/^@/, '')
    if (username && await act('/invitations', 'POST', { username }, 'Klan daveti gönderildi.')) form.reset()
  }

  return <section className="card team-section" aria-labelledby="team-clan-settings">
    <h2 id="team-clan-settings">Klan yönetimi</h2>
    <details className="team-report">
      <summary>Klan ayarlarını düzenle</summary>
      <form className="team-form" onSubmit={update} key={JSON.stringify(clan)}>
        <ClanInputs clan={clan} />
        <button className="button primary" disabled={busy}>Klan ayarlarını kaydet</button>
      </form>
    </details>
    <form className="team-form" onSubmit={invite}>
      <label>Davet edilecek kullanıcı adı <input name="username" required maxLength={40} autoComplete="off" /></label>
      <button className="button secondary" disabled={busy}>Klan daveti gönder</button>
    </form>
  </section>
}

function ClanDetail({ id, account }: { id: number; account: Account }) {
  const [data, setData] = useState<ClanState | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const endpoint = '/clans/' + id
  const mutation = useRef(new AbortController())
  const currentRequest = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    mutation.current = controller
    return () => controller.abort()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    currentRequest.current = controller
    setError('')
    api<ClanState>(endpoint, { signal: controller.signal }).then(state => {
      if (!controller.signal.aborted) setData(state)
    }).catch(issue => {
      if (!controller.signal.aborted) {
        setData(null)
        setError(errorText(issue, 'Klan bilgisi alınamadı.'))
      }
    })
    return () => controller.abort()
  }, [endpoint, reload])

  const act: Action = async (suffix, method, body, success) => {
    if (busy) return false
    const signal = mutation.current.signal
    currentRequest.current?.abort()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await api(endpoint + suffix, { method, body, signal })
      if (signal.aborted) return false
    } catch (issue) {
      if (!signal.aborted) {
        setError(errorText(issue, 'İşlem tamamlanamadı.'))
        setBusy(false)
      }
      return false
    }
    try {
      const state = await api<ClanState>(endpoint, { signal })
      if (!signal.aborted) {
        setData(state)
        setMessage(success)
      }
    } catch {
      if (!signal.aborted) {
        setData(null)
        setError('İşlem tamamlandı, fakat klan görünümü güncellenemedi. Yeniden yükle.')
      }
    } finally {
      if (!signal.aborted) setBusy(false)
    }
    return !signal.aborted
  }

  const clan = data?.clan
  const membership = data?.membership ?? null
  const member = membership?.status === 'active'
  const manages = member && (membership.role === 'owner' || membership.role === 'admin')
  const moderates = manages || member && membership.role === 'moderator'
  const projectUrl = clan && allowedProject(clan.projectUrl)

  return <>
    <div className="team-between team-clan-toolbar">
      <a className="text-link" href="#/klanlar"><ArrowLeft size={15} aria-hidden="true" /> Klanlara dön</a>
      <button className="icon-button" type="button" aria-label="Klana ait bilgileri yenile" title="Klana ait bilgileri yenile" disabled={busy} onClick={() => setReload(value => value + 1)}><RefreshCw size={16} aria-hidden="true" /></button>
    </div>
    {error && <p role="alert" className="notice error">{error}</p>}
    {message && <p role="status" className="notice">{message}</p>}
    {!clan && <h1>Klan</h1>}
    {!clan && !error && <p role="status">Klan yükleniyor…</p>}
    {data && clan && <>
      <section className={'card team-clan-card team-clan-hero team-cover-' + (clan.cover ?? 'indigo')} aria-label="Klan bilgileri">
        <div className="team-clan-copy">
          <div className="team-between team-clan-head">
            <div className="team-person team-clan-title">
              <span className="team-avatar" aria-hidden="true">{clanInitials(clan)}</span>
              <div><h1>{clan.name}</h1>{clan.slug && <small>@{clan.slug}</small>}</div>
            </div>
            <div className="team-actions"><MembershipActions clan={clan} membership={membership} act={act} busy={busy} /></div>
          </div>
          <div className="team-clan-facts">
            <span><Users size={16} aria-hidden="true" /> {clan.memberCount} üye</span>
            <span>{joinLabels[clan.joinMode]}</span>
            {clan.interest && <span>{clan.interest}</span>}
            {member && <span className={'team-pill team-role-' + membership.role}>{roles[membership.role]}</span>}
            {membership?.status === 'pending' && <span className="team-pill">Başvuru bekliyor</span>}
          </div>
          {clan.description && <p className="team-preserve">{clan.description}</p>}
          {clan.goal && <div className="team-clan-goal"><Target size={19} aria-hidden="true" /><div><h2>Ortak öğrenme hedefi</h2><p className="team-preserve">{clan.goal}</p></div></div>}
          <div className="team-clan-links">
            {clan.rules && <details className="team-report" open={!member}><summary>Klan kuralları</summary><p className="team-preserve">{clan.rules}</p></details>}
            {projectUrl && <a className="text-link" href={projectUrl} target="_blank" rel="noopener noreferrer">Ortak proje bağlantısını aç <ExternalLink size={15} aria-hidden="true" /></a>}
            {clan.ownerId !== account.id && <ReportControl type="clan" id={clan.id} label="Klanı bildir" />}
          </div>
        </div>
      </section>
      {member && <div className="team-clan-content">
        <ClanPosts data={data} role={membership.role} account={account} busy={busy} act={act} />
        <div className="team-clan-side">
          <ClanTasks tasks={data.tasks} moderates={moderates} account={account} busy={busy} act={act} />
          <ClanMembers data={data} account={account} busy={busy} act={act} />
          {moderates && <ClanRequests requests={data.requests} busy={busy} act={act} />}
          {moderates && !!data.restrictions?.length && <ClanRestrictions restrictions={data.restrictions} busy={busy} act={act} />}
          {manages && <ClanSettings clan={clan} busy={busy} act={act} />}
        </div>
      </div>}
    </>}
  </>
}

export function Clans({ path, account }: { path: string; account: Account }) {
  const [, , item] = path.split('/')
  if (item === 'yeni') return <ClanCreate key={account.id} />
  if (!item) return <ClanDiscovery key={account.id} />
  const id = /^[1-9]\d*$/.test(item) ? Number(item) : NaN
  if (Number.isSafeInteger(id)) return <ClanDetail key={account.id + ':' + id} id={id} account={account} />
  return <section className="card team-section"><h1>Klan bulunamadı</h1><a className="text-link" href="#/klanlar">Klanlara dön</a></section>
}
