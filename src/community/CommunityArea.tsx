import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRight, Bell, ChevronDown, FolderKanban, LockKeyhole, MessageCircle, Settings, Shield, UserRound, UserRoundSearch, Users } from 'lucide-react'
import { api, apiMessage, type Account } from './client.ts'
import { Community } from './Community.tsx'
import { Messages } from './Messages.tsx'
import { Clans } from './Clans.tsx'
import { levelProgress } from '../learning.ts'
import { levels } from '../placement.ts'
import { progress, type Data } from '../storage.ts'
import './community.css'

type Session = { account: Account | null; registration: 'closed' | 'open' | 'invite' }
const avatars = [['code','Kod'],['terminal','Terminal'],['book','Kitap'],['spark','Yıldız'],['leaf','Yaprak'],['orbit','Yörünge']]

export function CommunityArea({ path, online, data }: { path: string; online: boolean; data: Data }) {
  const [session, setSession] = useState<Session | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [deactivationAccepted, setDeactivationAccepted] = useState(false)
  const sessionVersion = useRef(0)

  useEffect(() => {
    if (!online) return
    const controller = new AbortController()
    const load = () => {
      const version = ++sessionVersion.current
      void api<Session>('/me', { signal: controller.signal }).then(value => {
        if (!controller.signal.aborted && version === sessionVersion.current) {
          setSession(value)
          setFailed(false)
          if (value.account) setDeactivationAccepted(false)
        }
      }, () => {
        if (!controller.signal.aborted && version === sessionVersion.current) { setSession(null); setFailed(true) }
      })
    }
    load()
    const recheck = () => { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', recheck)
    return () => { controller.abort(); document.removeEventListener('visibilitychange', recheck) }
  }, [online, attempt, path])

  if (!online || failed) return <section className="card article community-gate">
    <span className="tile violet"><Users size={23} /></span><h1>Topluluğa bağlanılamıyor</h1>
    <p>{online ? 'Topluluk sunucusuna erişilemedi.' : 'Topluluk, mesajlar ve klanlar için internet bağlantısı gerekli.'} Eğitim paketindeki dersleri ve defterini kullanabilirsin.</p>
    <div className="toolbar"><a className="button primary" href="#/kutuphane">Academy’ye dön <ArrowRight size={16} /></a>
      {online && <button className="button secondary" onClick={() => { setFailed(false); setAttempt(value => value + 1) }}>Yeniden dene</button>}</div>
  </section>
  if (!session) return <p role="status">Topluluk bağlantısı kuruluyor…</p>
  if (!session.account) return <Auth registration={session.registration} accept={replace} deactivationAccepted={deactivationAccepted} />
  const account = session.account
  function replace(next: Account | null, closed = false) {
    sessionVersion.current++
    setDeactivationAccepted(closed)
    setSession(current => current && { ...current, account: next })
  }
  const sections = [
    ['/topluluk','Akış',Users], ['/klanlar','Klanlar',FolderKanban], ['/mesajlar','Mesajlar',MessageCircle],
  ] as const
  const accountLinks = [
    ['/topluluk/profil/'+encodeURIComponent(account.username),'Profilim',UserRound],
    ['/topluluk/ayarlar','Hesap ayarları',Settings],
    ...(['admin','moderator'].includes(account.role) ? [['/moderasyon','Moderasyon',Shield] as const] : []),
  ] as const
  let view: ReactNode
  if (path === '/topluluk/ayarlar') view = <Profile key={account.id} data={data} account={account} replace={replace} />
  else if (path.startsWith('/mesajlar')) view = <Messages path={path} account={account} />
  else if (path.startsWith('/klanlar')) view = <Clans path={path} account={account} />
  else if (path === '/bildirimler') view = <Notifications />
  else if (path === '/moderasyon') view = ['admin','moderator'].includes(account.role) ? <Moderation account={account} /> : <p className="notice">Bu ekran moderasyon yetkisi gerektiriyor.</p>
  else view = <Community path={path} />

  const active = sections.find(([href]) => href === path || path.startsWith(href + '/'))?.[0]
  const accountActive = accountLinks.some(([href]) => href === path)
  return <div className="community-area" key={account.id}>
    <nav className="community-nav" aria-label="Topluluk bölümleri">
      <div className="community-nav-sections">{sections.map(([href,label,Icon]) => {
        const selected = active === href && !accountActive && path !== '/topluluk/kesfet'
        return <a key={href} href={'#'+href} aria-current={selected ? (href === path ? 'page' : 'location') : undefined}><Icon size={17} aria-hidden="true" />{label}</a>
      })}</div>
      <div className="community-nav-tools">
        <a href="#/topluluk/kesfet" aria-label="Üye bul" title="Üye bul" aria-current={path === '/topluluk/kesfet' ? 'page' : undefined}><UserRoundSearch size={18} aria-hidden="true" /><span className="community-nav-caption">Üye bul</span></a>
        <a href="#/bildirimler" aria-label="Bildirimler" title="Bildirimler" aria-current={path === '/bildirimler' ? 'page' : undefined}><Bell size={18} aria-hidden="true" /><span className="community-nav-caption">Bildirimler</span></a>
        <details className={accountActive ? 'community-account-menu active' : 'community-account-menu'} key={path} onKeyDown={event => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.currentTarget.open = false
            event.currentTarget.querySelector('summary')?.focus()
          }
        }}>
          <summary aria-label="Hesabım" title="Hesabım"><UserRound size={17} aria-hidden="true" /><span className="community-nav-caption">Hesabım</span><ChevronDown size={12} aria-hidden="true" /></summary>
          <div className="community-account-links">{accountLinks.map(([href,label,Icon]) =>
            <a key={href} href={'#'+href} aria-current={path === href ? 'page' : undefined} onClick={event => {
              const menu = event.currentTarget.closest('details')
              if (menu) menu.open = false
            }}><Icon size={16} aria-hidden="true" />{label}</a>)}</div>
        </details>
      </div>
    </nav>
    {view}
  </div>
}

function Auth({ registration, accept, deactivationAccepted }: { registration: Session['registration']; accept: (account: Account) => void; deactivationAccepted: boolean }) {
  const [registering,setRegistering]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const receipt = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (deactivationAccepted) receipt.current?.focus()
  }, [deactivationAccepted])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setError(''); setBusy(true)
    try {
      const result = await api<{account:Account}>(registering ? '/auth/register' : '/auth/login',{
        method:'POST', body:Object.fromEntries(form),
      })
      accept(result.account)
    } catch (reason) { setError(apiMessage(reason)) }
    finally { setBusy(false) }
  }
  return <div className="community-login">
    <section className="community-gate community-intro">
      <h1>Agent Academy Topluluğu</h1>
      {deactivationAccepted && <p ref={receipt} tabIndex={-1} className="notice" role="status">
        Hesabın devre dışı bırakıldı. Veri silme talebin kayda alındı ve yönetici incelemesi bekliyor.
      </p>}
      <p>Başka öğrencilerle teknik soruları tartış, kod paylaş ve bir klanla birlikte çalış.</p>
      <p className="community-privacy-note"><LockKeyhole size={16} aria-hidden="true" /> Eğitim notların ve sınav cevapların cihazında, topluluk etkileşimlerin sunucuda saklanır.</p>
      <div className="toolbar">
        <a href="#/kutuphane" className="text-link">Hesapsız dersleri aç <ArrowRight size={16} /></a>
        <a href="#/gizlilik" className="text-link">Gizlilik ve veriler</a>
      </div>
    </section>
    <form className="card article form community-login-form" onSubmit={submit}>
      <h2>{registering ? 'Hesap oluştur' : 'Topluluğa giriş yap'}</h2>
      {registering && <label className="field">Görünen ad<input name="displayName" autoComplete="nickname" maxLength={60} required /></label>}
      <label className="field">Kullanıcı adı<input name="username" autoComplete="username" minLength={3} maxLength={24} required /></label>
      <label className="field">Parola<input type="password" name="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 12 : 1} maxLength={128} required /></label>
      {registering && registration==='invite' && <label className="field">Kayıt davet kodu<input name="registrationCode" autoComplete="off" type="password" maxLength={128} required /></label>}
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="toolbar"><button className="button primary" disabled={busy}>{registering ? 'Kaydol' : 'Giriş yap'}</button>
      {registration!=='closed' && <button type="button" className="button secondary" onClick={()=>{setRegistering(!registering);setError('')}}>{registering ? 'Girişe dön' : 'Hesap oluştur'}</button>}</div>
      {registration==='closed' && <p>Yeni kayıtlar bu sunucuda kapalı.</p>}
    </form>
  </div>
}

function Profile({ account, data, replace }:{account:Account;data:Data;replace:(value:Account|null,closed?:boolean)=>void}) {
  const [message,setMessage]=useState('')
  const [failed,setFailed]=useState(false)
  const [busy,setBusy]=useState(false)
  const [closing,setClosing]=useState(false)
  const [changingPassword,setChangingPassword]=useState(false)

  async function work(action:()=>Promise<unknown>, success='') {
    if (busy) return
    setBusy(true);setMessage('');setFailed(false)
    try { await action(); setMessage(success) }
    catch (reason) { setFailed(true); setMessage(apiMessage(reason)) }
    finally { setBusy(false) }
  }
  function update(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form=new FormData(event.currentTarget)
    void work(async()=>{
      const result=await api<{account:Account}>('/me',{method:'PATCH',body:{
        displayName:form.get('displayName'),bio:form.get('bio'),github:form.get('github'),avatar:form.get('avatar'),
        interests:String(form.get('interests')).split(',').map(value=>value.trim()).filter(Boolean),
        shareLearning:form.get('shareLearning')==='on',dmPolicy:form.get('dmPolicy'),
      }})
      replace(result.account)
    },'Profil ve gizlilik ayarları kaydedildi.')
  }
  function publishSummary() {
    const verified = [...levels].reverse().find(level => levelProgress(data,level.id).complete)?.id ?? null
    return work(async()=>{
      const result=await api<{account:Account}>('/me/learning',{method:'PUT',body:{level:verified,lessonCount:progress(data).completed}})
      replace(result.account)
    },'Cihazından seçtiğin öğrenme özeti paylaşıldı.')
  }

  return <div className="community-shell community-account-page"><div className="page-heading community-feed-heading"><div><h1>Topluluk hesabı</h1><p>@{account.username}</p></div><a className="button secondary" href={'#/topluluk/profil/'+encodeURIComponent(account.username)}>Profilini gör <ArrowRight size={16} aria-hidden="true" /></a></div>
    {message && <p className={'notice' + (failed ? ' error' : '')} role={failed ? 'alert' : 'status'}>{message}</p>}
    <form className="card article form community-account-form" onSubmit={update}>
      <h2>Profil ve gizlilik</h2>
      <label className="field">Görünen ad<input name="displayName" defaultValue={account.displayName} maxLength={60} required /></label>
      <label className="field">Biyografi<textarea name="bio" defaultValue={account.bio} maxLength={400} rows={3} /></label>
      <label className="field">Avatar<select name="avatar" defaultValue={account.avatar}>{avatars.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label className="field">İlgi alanları (virgülle ayır)<input name="interests" defaultValue={account.interests.join(', ')} maxLength={260} /></label>
      <label className="field">İsteğe bağlı GitHub profil bağlantısı<input name="github" type="url" defaultValue={account.github} maxLength={100} /></label>
      <label className="field">Kimler bana mesaj gönderebilir?
        <select name="dmPolicy" defaultValue={account.dmPolicy}><option value="none">Kimse</option><option value="mutual">Birbirimizi takip ettiğimiz ve mesaj izni veren kişiler</option></select>
      </label>
      <label className="check-field"><input type="checkbox" name="shareLearning" defaultChecked={account.shareLearning} /> Profilimde öğrenme özeti paylaşımına izin ver</label>
      <p className="field-help">Bu seçenek kapatıldığında paylaşılan özet profilden kaldırılır.</p>
      <button className="button primary" disabled={busy}>Ayarları kaydet</button>
    </form>
    <section className="card article community-account-panel"><h2>Öğrenme özeti</h2><p>Yalnızca doğruladığın seviye ve tamamladığın ders sayısı gönderilir. Toplulukta bu bilgi cihazından paylaşılan özet olarak görünür.</p>
      <button className="button secondary" disabled={busy || !account.shareLearning} onClick={publishSummary}>Öğrenme özetini gönder</button></section>
    <section className="card article community-account-panel"><h2>Oturum ve veri talebi</h2>
      <div className="toolbar"><button className="button secondary" disabled={busy} onClick={()=>work(async()=>{await api('/auth/logout',{method:'POST'});replace(null)},'Oturum kapatıldı.')}>Çıkış yap</button>
      {!changingPassword && <button className="button secondary" onClick={()=>{setChangingPassword(true);setClosing(false)}}>Parolayı değiştir</button>}
      {!closing && <button className="button secondary" onClick={()=>setClosing(true)}>Hesabı kapatma talebi</button>}</div>
      {changingPassword && !closing && <form className="form" onSubmit={event=>{
        event.preventDefault()
        const form=new FormData(event.currentTarget)
        void work(async()=>{
          await api('/me/password',{method:'PUT',body:{password:form.get('password'),newPassword:form.get('newPassword')}})
          setChangingPassword(false)
        },'Parola değişti. Diğer oturumlar kapatıldı.')
      }}>
        <label className="field">Mevcut parola<input name="password" type="password" autoComplete="current-password" required maxLength={128} /></label>
        <label className="field">Yeni parola<input name="newPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
        <div className="toolbar"><button className="button primary" disabled={busy}>Yeni parolayı kaydet</button><button className="button secondary" type="button" onClick={()=>setChangingPassword(false)}>Vazgeç</button></div>
      </form>}
      {closing && <form className="form" onSubmit={event=>{
        event.preventDefault()
        const form=new FormData(event.currentTarget)
        void work(async()=>{await api('/me/deactivation',{method:'POST',body:{password:form.get('password')}});replace(null,true)})
      }}><p>Hesap hemen devre dışı kalır ve veri silme talebi yönetici incelemesine iletilir.</p>
      <label className="field">Parolanı doğrula<input name="password" type="password" required autoComplete="current-password" maxLength={128} /></label>
      <div className="toolbar"><button className="button danger" disabled={busy}>Talebi onayla</button><button className="button secondary" type="button" onClick={()=>setClosing(false)}>Vazgeç</button></div></form>}
    </section>
  </div>
}

type Notification = {id:number;kind:string;targetId:number;actor:string;actorUsername:string;seen:number;createdAt:string}
function notificationLink(item:Notification) {
  if (item.kind === 'message') return '#/mesajlar/'+item.targetId
  if (item.kind === 'follow') return '#/topluluk/profil/'+encodeURIComponent(item.actorUsername)
  if (item.kind.startsWith('clan')) return '#/klanlar/'+item.targetId
  return '#/topluluk/gonderi/'+item.targetId
}
const notificationNames:Record<string,string>={
  message:'mesaj gönderdi', follow:'seni takip etti', comment:'gönderine yanıt verdi', like:'gönderini beğendi',
  solution:'cevabını çözüm olarak işaretledi', clan_invite:'seni klana davet etti', clan_join:'klana katıldı',
  clan_request:'klana katılmak istiyor', clan_approved:'klan başvurunu onayladı', clan_declined:'klan başvurunu reddetti',
}

function Notifications() {
  const [items,setItems]=useState<Notification[]|null>(null)
  const [error,setError]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    const update=()=>{if(!document.hidden) void api<{notifications:Notification[]}>('/notifications',{signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted){setItems(result.notifications);setError('')}},reason=>{if(!controller.signal.aborted)setError(apiMessage(reason))})}
    update()
    const interval=setInterval(update,25_000)
    document.addEventListener('visibilitychange',update)
    return ()=>{controller.abort();clearInterval(interval);document.removeEventListener('visibilitychange',update)}
  },[])
  async function read() {
    if (!items?.length) return
    const throughId=Math.max(...items.map(item=>item.id))
    try {
      await api('/notifications/read',{method:'POST',body:{throughId}})
      setItems(current=>current?.map(item=>item.id<=throughId?{...item,seen:1}:item) ?? null)
    } catch(reason) {setError(apiMessage(reason))}
  }
  return <div className="community-shell"><div className="page-heading community-feed-heading"><h1>Bildirimler</h1>
    {items?.some(item=>!item.seen)&&<button className="button secondary" onClick={read}>Görünenleri okundu işaretle</button>}</div>
    {error && <p className="notice error" role="alert">{error}</p>}
    {!items ? <p role="status">Bildirimler yükleniyor…</p> : items.length ? <ul className="card community-notifications">
      {items.map(item=><li key={item.id} data-unread={!item.seen || undefined}>
        <a href={notificationLink(item)}><span><strong>{item.actor}</strong>{' '}{notificationNames[item.kind]??'topluluk güncellemesi yaptı'}</span><ArrowRight size={16} aria-hidden="true" /></a>
        {!item.seen && <small>Okunmadı</small>}
      </li>)}
    </ul> : <p>Henüz bildirim yok.</p>}</div>
}

type Report = { id:number;type:string;excerpt:string;reason:string;status:string;owner:string;reporter:string;action:string|null }
type Deactivation = { username:string;requestedAt:string }
type ReportPage = {reports:Report[];requests:Deactivation[];nextAfter:number|null}
const reportType:Record<string,string> = {profile:'Profil',post:'Gönderi',comment:'Yorum',message:'Özel mesaj',clan:'Klan','clan-post':'Klan gönderisi'}
function Moderation({account}:{account:Account}) {
  const [page,setPage]=useState<ReportPage|null>(null)
  const [status,setStatus]=useState<'open'|'closed'>('open')
  const [after,setAfter]=useState<number|null>(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [reload,setReload]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    const path='/moderation?status='+status+(after===null?'':'&after='+after)
    void api<ReportPage>(path,{signal:controller.signal}).then(result=>{
      if (!controller.signal.aborted) {setPage(result);setError('')}
    },reason=>{if (!controller.signal.aborted) setError(apiMessage(reason))})
    return ()=>controller.abort()
  },[status,after,reload])
  async function action(id:number, value:string) {
    if(busy)return
    setBusy(true)
    try {await api('/moderation/'+id,{method:'PATCH',body:{action:value}});setReload(current=>current+1)}
    catch(reason){setError(apiMessage(reason))}
    finally{setBusy(false)}
  }
  function navigate(nextStatus:typeof status, cursor:number|null) {
    if (status===nextStatus && after===cursor) return
    setPage(null);setError('');setStatus(nextStatus);setAfter(cursor)
  }
  return <div className="community-shell"><div className="page-heading"><h1>Moderasyon</h1><p>Yalnızca kullanıcıların açıkça şikâyet ettiği içerik bölümleri görünür.</p></div>
    <div className="toolbar community-moderation-tabs">
      <button className="button secondary" aria-pressed={status==='open'} disabled={busy} onClick={()=>navigate('open',null)}>Bekleyen şikâyetler</button>
      <button className="button secondary" aria-pressed={status==='closed'} disabled={busy} onClick={()=>navigate('closed',null)}>İncelenen şikâyetler</button>
    </div>
    {error&&<p className="notice error" role="alert">{error}</p>}
    {page===null?(!error&&<p role="status">Şikâyetler yükleniyor…</p>):page.reports.length===0?<p>Bu görünümde şikâyet yok.</p>:page.reports.map(report=><article className="card article" key={report.id}>
      <h2>Şikâyet #{report.id} · {reportType[report.type]??report.type}</h2>
      <p>{report.reporter} → {report.owner}</p><blockquote>{report.excerpt}</blockquote><p>{report.reason}</p>
      {report.status==='open'&&<div className="toolbar">
        <button className="button secondary" disabled={busy} onClick={()=>action(report.id,'resolve')}>İncelendi</button>
        <button className="button secondary" disabled={busy} onClick={()=>action(report.id,'dismiss')}>Uygunsuzluk yok</button>
        {['post','comment','clan','clan-post'].includes(report.type)&&<button className="button secondary" disabled={busy} onClick={()=>action(report.id,'hide')}>İçeriği gizle</button>}
        {account.role==='admin'&&<button className="button danger" disabled={busy} onClick={()=>action(report.id,'suspend')}>Hesabı askıya al</button>}
      </div>}
    </article>)}
    {(after!==null || page?.nextAfter!=null)&&<div className="toolbar">
      {after!==null&&<button className="button secondary" disabled={busy} onClick={()=>navigate(status,null)}>İlk sayfaya dön</button>}
      {page?.nextAfter!=null&&<button className="button secondary" disabled={busy} onClick={()=>navigate(status,page.nextAfter)}>Sonraki şikâyetler</button>}
    </div>}
    {account.role==='admin'&&page&&<section className="card article"><h2>Hesap ve veri talepleri</h2>
      <p>Bu listede veri silme talebi değerlendirme bekleyen ve devre dışı bırakılmış hesaplar var.</p>
      {page.requests.length ? <ul>{page.requests.map(item=><li key={item.username}>{item.username} · {item.requestedAt}</li>)}</ul> : <p>Bekleyen talep yok.</p>}
    </section>}
  </div>
}
