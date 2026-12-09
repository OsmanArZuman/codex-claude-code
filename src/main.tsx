import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { App as NativeApp } from '@capacitor/app'
import { createRoot } from 'react-dom/client'
import { ArrowLeft, ArrowLeftRight, ArrowRight, BookOpen, Check, ChevronRight, ClipboardList, Clock3, CodeXml, Copy, ExternalLink, FileText, FlaskConical, Home, LibraryBig, Menu, Moon, Settings, Sun, Terminal, Users, X } from 'lucide-react'
import { Dashboard, LessonRow, lessonLink } from './Dashboard.tsx'
import { lessons, modules, sources, sourceCheckDate, verifiedSources, type LevelId } from './content.ts'
import { parseBackup, score, serialize, type Data } from './storage.ts'
import { useAcademyState } from './AcademyState.ts'
import type { Save } from './database.ts'
import { Assessment, Practice, LevelRequirements, LevelTracks } from './LearningPath.tsx'
import { Notebook } from './Notebook.tsx'
import { Comparison } from './Comparison.tsx'
import { levelInfo, passingScore, recordActivity } from './learning.ts'
import { isPracticeId, levels, practices } from './placement.ts'
import { Materials } from './Materials.tsx'
import { OfflineControls, useOffline } from './offline.tsx'
import { DocumentButton } from './DocumentButton.tsx'
import { Privacy } from './Privacy.tsx'
import { android, copyText, native, openSource, styleSystemBars } from './native.ts'
import './styles.css'

const CommunityArea = lazy(() => import('./community/CommunityArea.tsx').then(module => ({ default: module.CommunityArea })))

type Lesson = typeof lessons[number]
const nav = [
  ['/', 'Ana panel', Home], ['/topluluk', 'Topluluk ve klanlar', Users], ['/kutuphane', 'Eğitim kütüphanesi', BookOpen],
  ['/seviye-testi', 'Seviye belirleme', ClipboardList], ['/materyaller', 'Materyaller ve sözlük', LibraryBig],
  ['/laboratuvar', 'Uygulama laboratuvarı', FlaskConical], ['/karsilastirma', 'Codex ve Claude Code', ArrowLeftRight],
  ['/defter', 'Öğrenme defteri', FileText], ['/ayarlar', 'Ayarlar ve yedekleme', Settings],
] as const

function route() { return location.hash.slice(1) || '/' }

function App() {
  const [path, setPath] = useState(route)
  const [menuOpen, setMenu] = useState(false)
  const { data, loading, error, writing, save, restore, eraseData } = useAcademyState()
  const offline = useOffline()
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    const onRoute = () => {
      setPath(route())
      setMenu(false)
      window.scrollTo(0, 0)
      requestAnimationFrame(() => main.current?.focus({ preventScroll: true }))
    }
    window.addEventListener('hashchange', onRoute)
    return () => window.removeEventListener('hashchange', onRoute)
  }, [])
  useEffect(() => {
    if (!android) return
    const handle = NativeApp.addListener('backButton', ({ canGoBack }) => {
      if (menuOpen) setMenu(false)
      else if (canGoBack) history.back()
      else if (route() !== '/') location.hash = '/'
      else void NativeApp.exitApp()
    }).catch(() => undefined)
    return () => { void handle.then(listener => listener?.remove()) }
  }, [menuOpen])
  useEffect(() => {
    document.documentElement.dataset.theme = data.theme
    styleSystemBars(data.theme === 'dark')
  }, [data.theme])
  const [, page, id, section, detail] = path.split('/')
  const selectedLevel = levels.find(level => String(level.id) === id)?.id
  const lesson = lessons.find(item => item.id === id)
  useEffect(() => {
    if (loading || page !== 'ders' || !lesson) return
    void save(current => current.last === lesson.id ? current : { ...current, last: lesson.id })
  }, [loading, page, lesson])
  const communityPage = ['topluluk','klanlar','mesajlar','bildirimler','moderasyon'].includes(page)
  const current = nav.find(([href]) => href === path || (href !== '/' && path.startsWith(href + '/')))
  const pageName = page === 'ders' ? 'Ders' : page === 'uygulama' ? 'Beceri doğrulama' : page === 'gizlilik' ? 'Gizlilik' : current?.[1] ?? (communityPage ? 'Topluluk' : 'Sayfa bulunamadı')
  useEffect(() => { document.title = pageName + ' · Agent Academy' }, [pageName])

  let content: ReactNode
  if (loading) content = <p role="status">Öğrenme kayıtların yükleniyor…</p>
  else if (path === '/seviye-testi' || (page === 'seviye-testi' && id === 'sonuc')) content = <Assessment data={data} save={save} showResult={id === 'sonuc'} resultId={section} />
  else if (page === 'uygulama' && id && isPracticeId(id)) content = <Practice key={id} id={id} data={data} save={save} />
  else if (path === '/materyaller') content = <Materials ready={offline.ready} />
  else if (communityPage) content = <Suspense fallback={<p role="status">Topluluk açılıyor…</p>}><CommunityArea path={path} data={data} online={offline.online} /></Suspense>
  else if (path === '/') content = <Dashboard data={data} />
  else if (path === '/kutuphane' || (page === 'kutuphane' && selectedLevel)) content = <Library key={path} data={data} level={selectedLevel} />
  else if (page === 'ders' && lesson) content = <LessonPage key={path} lesson={lesson} data={data} save={save} showQuiz={section === 'quiz'} quizAttempt={section === 'quiz' && /^\d+$/.test(detail ?? '') ? Number(detail) : undefined} />
  else if (path === '/laboratuvar') content = <Lab data={data} />
  else if (page === 'laboratuvar' && lesson) content = <Exercise key={id} lesson={lesson} data={data} save={save} />
  else if (path === '/karsilastirma') content = <Comparison save={save} />
  else if (path === '/defter') content = <Notebook data={data} save={save} />
  else if (path === '/gizlilik') content = <Privacy />
  else if (path === '/ayarlar') content = <Backup data={data} save={save} restore={restore} eraseData={eraseData} offline={offline} writing={writing > 0} />
  else content = <><Heading title="Sayfa bulunamadı" /><a className="text-link" href="#/kutuphane">Kütüphaneye dön <ArrowRight size={16} /></a></>

  return <div className="shell">
    <a className="skip" href="#main-content" onClick={event => { event.preventDefault(); main.current?.focus() }}>İçeriğe geç</a>
    <aside id="sidebar" className={'sidebar' + (menuOpen ? ' open' : '')} onKeyDown={e => { if (e.key === 'Escape') { setMenu(false); document.getElementById('toggle-menu')?.focus() } }}>
      <a href="#/" className="brand" onClick={() => setMenu(false)}><span className="brand-icon"><Terminal size={23} /></span><span>Agent<span className="brand-accent"> Academy</span><small>ÖĞRENME PLATFORMU</small></span></a>
      <nav aria-label="Ana menü">{nav.map(([href, label, Icon]) => {
        const active = current?.[0] === href || (communityPage && href === '/topluluk') || (page === 'ders' && href === '/kutuphane')
        return <a key={href} href={'#' + href} className={active ? 'active' : undefined} aria-current={path === href ? 'page' : undefined} onClick={() => setMenu(false)}><Icon size={19} /><span>{label}</span></a>
      })}</nav>
      <div className="sidebar-foot">{communityPage
        ? <a className="text-link" href="#/gizlilik">Topluluk gizliliği</a>
        : <><span className="local-dot" /><span>{native ? 'Cihazda saklanır' : 'Tarayıcıda saklanır'}<small>{native ? 'Bu uygulamanın yerel kaydı' : 'Bu cihaz ve tarayıcı profili'}</small></span></>}
      </div>
    </aside>
    {menuOpen && <button className="menu-overlay" onClick={() => setMenu(false)} aria-label="Menüyü kapat" />}
    <div className="workspace">
      <header className="topbar">
        <div className="crumb"><button id="toggle-menu" className="icon-button mobile-menu" aria-expanded={menuOpen} aria-controls="sidebar" aria-label={menuOpen ? 'Menüyü kapat' : 'Menüyü aç'} onClick={() => { setMenu(!menuOpen); if (!menuOpen) requestAnimationFrame(() => document.querySelector<HTMLAnchorElement>('.sidebar nav a')?.focus()) }}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button><span>Agent Academy</span><ChevronRight size={14} /><strong>{pageName}</strong></div>
        <div className="topbar-actions">{offline.update && <a className="text-link update-link" href="#/ayarlar">Güncelleme hazır</a>}<span className="network-state" role="status">{offline.online ? 'Çevrimiçi' : 'Çevrimdışı'}{offline.ready && offline.online ? ' · Çevrimdışı hazır' : ''}</span>
        <button className="icon-button" disabled={loading} aria-label={data.theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'} onClick={() => save(current => ({ ...current, theme: current.theme === 'dark' ? 'light' : 'dark' }))}>{data.theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button></div>
      </header>
      <main id="main-content" ref={main} tabIndex={-1} className="main">
        {error && <p role="alert" className="notice error">{error}</p>}
        {content}
      </main>
    </div>
  </div>
}

function Heading({ title, detail, back }: { title: string; detail?: string; back?: [string, string] }) {
  return <div className="page-heading">
    {back && <a className="text-link" href={back[0]}><ArrowLeft size={16} />{back[1]}</a>}
    <h1>{title}</h1>{detail && <p>{detail}</p>}
  </div>
}

function Library({ data, level }: { data: Data; level?: LevelId }) {
  const [category, setCategory] = useState('')
  const matching = lessons.filter(lesson => (!level || lesson.level === level) &&
    (category === '' || lesson.categories.includes(Number(category))))
  return <>
    {level ? <Heading title={'Seviye ' + level + ' · ' + levelInfo(level).name} back={['#/kutuphane', 'Bütün seviyeler']} /> :
      <Heading title="Eğitim kütüphanesi" detail="Konuları keşfet ve kendi hızında ilerle." />}
    {level ? <LevelRequirements level={level} data={data} /> : <LevelTracks data={data} />}
    <section className="card library" aria-labelledby="lesson-list-title">
      <h2 id="lesson-list-title">Dersler</h2>
      <label className="field filter">Kategori<select value={category} onChange={e => setCategory(e.target.value)}><option value="">Tüm kategoriler</option>{modules.map((name, index) => <option key={name} value={index}>{name}</option>)}</select></label>
      {matching.length ? <div className="lesson-list">{matching.map(lesson => <LessonRow key={lesson.id} lesson={lesson} complete={data.completed.includes(lesson.id)} />)}</div> : <p className="notice">Bu kategoride ders yok.</p>}
    </section>
  </>
}

function CopyBlock({ value, label }: { value: string; label: string }) {
  const [message, setMessage] = useState('')
  const code = useRef<HTMLElement>(null)
  const lines = value.split('\n')
  async function copy() {
    try {
      await copyText(value)
      setMessage('Kopyalandı')
    } catch {
      const range = document.createRange()
      range.selectNodeContents(code.current!)
      window.getSelection()?.removeAllRanges()
      window.getSelection()?.addRange(range)
      setMessage('Metin seçildi. Klavyenle kopyalayabilirsin.')
    }
  }
  return <div className="code-block"><div><span><CodeXml size={16} /> {label}</span><button className="code-copy" onClick={copy}><Copy size={15} /> Kopyala</button></div>
    <pre tabIndex={0}><code ref={code}>{lines.map((line, index) => <span key={index} className={line.startsWith('+') ? 'line-add' : line.startsWith('-') ? 'line-remove' : /^(pwd|git\b|\s*<)/.test(line) ? 'line-code' : ''}>{line}{index < lines.length - 1 ? '\n' : ''}</span>)}</code></pre>
    <span className={message ? 'copy-feedback' : 'sr-only'} role="status">{message}</span>
  </div>
}

function SourceLinks({ items }: { items: (keyof typeof sources)[] }) {
  const [error, setError] = useState(false)
  return <><ul className="sources">{items.map(item => <li key={item}>
    <a href={sources[item][1]} target="_blank" rel="noreferrer" onClick={event => {
      if (!native) return
      event.preventDefault()
      setError(false)
      void openSource(sources[item][1]).catch(() => setError(true))
    }}>{sources[item][0]} <ExternalLink size={14} /></a>
    <small>{verifiedSources.some(source => source === item) ? 'Belge kaynağı kontrol edildi' : 'Bağlantı doğrulanamadı'} · {sourceCheckDate}</small>
  </li>)}</ul>{error && <p className="notice error" role="alert">Kaynak tarayıcıda açılamadı.</p>}</>
}

function LessonPage({ lesson, data, save, showQuiz, quizAttempt }: {
  lesson: Lesson; data: Data; save: Save; showQuiz: boolean; quizAttempt?: number
}) {
  const [tab, setTab] = useState(showQuiz ? 2 : 0)
  const next = lessons.find(item => item.level === lesson.level && item.position === lesson.position + 1)
  const complete = data.completed.includes(lesson.id)
  const tabs = ['Konu anlatımı', 'Örnek ve görev', 'Mini sınav', 'Kaynaklar']
  return <>
    <Heading title={lesson.title} detail={lesson.summary} back={['#/kutuphane/' + lesson.level, levelInfo(lesson.level).name + ' dersleri']} />
    <div className="lesson-meta"><span>Seviye {lesson.level} · Ders {lesson.position}</span><span><Clock3 size={16} /> {lesson.minutes} dk</span>{complete && <span><Check size={16} /> Tamamlandı</span>}</div>
    <div className="card lesson-detail">
      <div className="tab-bar" aria-label="Ders bölümleri">{tabs.map((title, i) => <button key={title} type="button" aria-pressed={i === tab} onClick={() => setTab(i)}>{title}</button>)}</div>
      <progress max={4} value={tab + 1} aria-label={'Ders bölümü ' + (tab + 1) + ' / 4'} />
      <div className="article">
        {tab === 0 && <><h2>Öğrenme hedefleri</h2><ul>{lesson.objectives.map(text => <li key={text}>{text}</li>)}</ul><p><strong>Ön bilgi.</strong> {lesson.prerequisite}</p>{lesson.sections.map(([title, body]) => <section key={title}><h2>{title}</h2><p>{body}</p></section>)}</>}
        {tab === 1 && <><h2>Açıklamalı örnek</h2><p>{lesson.example}</p><CopyBlock value={lesson.code} label="Ders örneği" /><h2>Sık yapılan hata</h2><p>{lesson.mistake}</p><h2>{lesson.exercise.title}</h2><p>{lesson.exercise.expected}</p><a className="button primary" href={'#/laboratuvar/' + lesson.id}>Görevi aç <ArrowRight size={16} /></a></>}
        {tab === 2 && <Quiz lesson={lesson} data={data} save={save} attemptIndex={quizAttempt} />}
        {tab === 3 && <><h2>Kaynaklar</h2><SourceLinks items={lesson.sources} /></>}
      </div>
    </div>
    <div className="lesson-actions">
      <button className="button primary" onClick={() => save(current => current.completed.includes(lesson.id)
        ? { ...current, completed: current.completed.filter(id => id !== lesson.id) }
        : { ...current, completed: [...current.completed, lesson.id], activity: recordActivity(current, 'lesson', lesson.id, new Date().toISOString()) })}><Check size={17} /> {complete ? 'Tamamlandı işaretini kaldır' : 'Tamamlandı olarak işaretle'}</button>
      <a className="text-link" href={next ? lessonLink(next.id) : '#/kutuphane/' + lesson.level}>{next ? 'Sonraki ders' : 'Seviye ölçütlerine dön'} <ArrowRight size={16} /></a>
    </div>
  </>
}

function Quiz({ lesson, data, save, attemptIndex }: { lesson: Lesson; data: Data; save: Save; attemptIndex?: number }) {
  const history = data.attempts.filter(attempt => attempt.lesson === lesson.id)
  const selected = attemptIndex === undefined ? undefined : data.attempts[attemptIndex]
  const archived = selected?.lesson === lesson.id ? selected : undefined
  const [viewingHistory, setViewingHistory] = useState(Boolean(archived))
  const lastAnswers = (archived ?? history.at(-1))?.answers
  const [answers, setAnswers] = useState<Record<number, number>>(() => Object.fromEntries(lastAnswers?.entries() ?? []))
  const [submitted, setSubmitted] = useState(Boolean(lastAnswers))
  const submitting = useRef(false)
  const scores = history.map(attempt => score(lesson.id, attempt.answers))
  const passing = passingScore(lesson)
  const label = viewingHistory && archived ? 'Seçilen denemenin puanı: ' + score(lesson.id, archived.answers) : 'Son puan: ' + scores.at(-1)
  async function submit(event: FormEvent) {
    event.preventDefault()
    const choices = lesson.quiz.map((_, i) => answers[i])
    if (choices.some(answer => answer === undefined) || submitted || submitting.current) return
    submitting.current = true
    try {
      if (await save(current => ({ ...current, attempts: [...current.attempts, { lesson: lesson.id, answers: choices, date: new Date().toISOString() }] }))) setSubmitted(true)
    } finally { submitting.current = false }
  }
  return <form onSubmit={submit} className="quiz">
    <h2>Mini sınav</h2>
    <p>Seviye ölçütü: {passing} / {lesson.quiz.length} doğru.</p>
    <p role="status">{scores.length ? label + '/' + lesson.quiz.length + ' · En iyi: ' + Math.max(...scores) + '/' + lesson.quiz.length + ' · ' + scores.length + ' deneme' : 'Her soru için bir seçenek işaretle.'}</p>
    {lesson.quiz.map((q, index) => <fieldset key={q.text} disabled={submitted}>
      <legend>{index + 1}. {q.text}</legend>
      {q.options.map((option, i) => <label className="choice" key={option}><input required type="radio" name={'question-' + index} checked={answers[index] === i} onChange={() => setAnswers({ ...answers, [index]: i })} />{option}</label>)}
      {submitted && <p className={'feedback ' + (answers[index] === q.correct ? 'correct' : 'incorrect')}>{answers[index] === q.correct ? 'Doğru. ' : 'Doğru cevap: ' + q.options[q.correct] + '. '}{q.explanation}</p>}
    </fieldset>)}
    {submitted ? <button type="button" className="button primary" onClick={() => { setAnswers({}); setSubmitted(false); setViewingHistory(false) }}>Tekrar dene</button> : <button className="button primary">Cevapları değerlendir</button>}
  </form>
}

function Lab({ data }: { data: Data }) {
  const [level, setLevel] = useState(0)
  const tasks = lessons.filter(lesson => !level || lesson.level === level)
  return <>
    <Heading title="Uygulama laboratuvarı" detail="Bir görev seç, başlangıç promptunu kopyala ve sonucunu doğrula." />
    <label className="field filter">Seviye<select value={level} onChange={e => setLevel(Number(e.target.value))}><option value={0}>Tüm seviyeler</option>{levels.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <div className="cards-grid">
      {levels.filter(item => !level || item.id === level).flatMap(item => item.practiceIds.map(id =>
        <a className="card task-card" key={id} href={'#/uygulama/' + id}><span className="tile violet"><FlaskConical size={20} /></span><h2>{practices[id].title}</h2><p>Seviye {item.id} · Çevrimdışı vaka{data.evidence[id] ? ' · Doğrulandı' : ''}</p><span className="text-link">Uygulamayı aç <ArrowRight size={16} /></span></a>
      ))}
      {tasks.map(lesson => <a className="card task-card" key={lesson.id} href={'#/laboratuvar/' + lesson.id}><span className="tile green"><FlaskConical size={20} /></span><h2>{lesson.exercise.title}</h2><p>Seviye {lesson.level} · {lesson.exercise.mode === 'local' ? 'Çevrimdışı görev' : lesson.exercise.tool}{data.checks[lesson.id]?.length === lesson.exercise.checks.length ? ' · Tamamlandı' : ''}</p><span className="text-link">Görevi aç <ArrowRight size={16} /></span></a>)}
    </div>
  </>
}

function Exercise({ lesson, data, save }: { lesson: Lesson; data: Data; save: Save }) {
  const task = lesson.exercise
  const checks = data.checks[lesson.id] ?? []
  const inNotebook = data.notes.some(note => note.lesson === lesson.id && note.type === 'Faydalı prompt' && note.body === task.prompt)
  function toggle(index: number, checked: boolean) {
    return save(current => {
      const previous = current.checks[lesson.id] ?? []
      const next = checked ? [...new Set([...previous, index])] : previous.filter(check => check !== index)
      const activity = previous.length < task.checks.length && next.length === task.checks.length
        ? recordActivity(current, 'task', lesson.id, new Date().toISOString()) : current.activity
      return { ...current, activity, checks: { ...current.checks, [lesson.id]: next } }
    })
  }
  function keepPrompt() {
    const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)
    return save(current => current.notes.some(note => note.lesson === lesson.id && note.type === 'Faydalı prompt' && note.body === task.prompt)
      ? current : { ...current, notes: [{ id, type: 'Faydalı prompt', title: task.title, body: task.prompt, lesson: lesson.id }, ...current.notes] })
  }
  return <><Heading title={task.title} detail={task.tool} back={['#/laboratuvar', 'Uygulama laboratuvarı']} />
    <div className="card article">
      {task.mode === 'local' ? <p className="notice">Çevrimdışı görev · Dersin örnek verisiyle çalışabilirsin.</p> : <p className="notice">Gerçek araç görevi · İlgili web aracında internet bağlantısı gerekir. <a href="#/uygulama/beginner" className="text-link">Çevrimdışı uygulamaya git</a></p>}
      <h2>Amaç</h2><p>{lesson.summary}</p><p><strong>Ön koşullar.</strong> {task.prerequisite}</p>
      {task.mode === 'local' && <details className="exercise-data"><summary>Örnek veri ve açıklama</summary><p>{lesson.example}</p><CopyBlock value={lesson.code} label="Çalışma örneği" /></details>}
      <CopyBlock value={task.prompt} label="Başlangıç promptu" />
      {inNotebook ? <a className="text-link" href="#/defter">Prompt defterde kayıtlı <ArrowRight size={16} /></a> : <button className="button secondary" onClick={keepPrompt}>Promptu deftere kaydet</button>}
      <h2>Uygulama adımları</h2><ol>{task.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <h2>Beklenen sonuç</h2><p>{task.expected}</p>
      <h2>Doğrulama kontrol listesi</h2>{task.checks.map((check, index) => <label className="choice" key={check}><input type="checkbox" checked={checks.includes(index)} onChange={event => toggle(index, event.target.checked)} />{check}</label>)}
      <p role="status">{checks.length} / {task.checks.length} kontrol tamamlandı</p>
      <h2>Hata çözme</h2><ul>{(task.troubleshoot ?? [lesson.mistake]).map(item => <li key={item}>{item}</li>)}</ul>
      <h2>Öğrenilen beceriler</h2><ul>{lesson.objectives.map(item => <li key={item}>{item}</li>)}</ul>
      <a className="text-link" href={lessonLink(lesson.id)}>Derse dön <ArrowRight size={16} /></a>
    </div></>
}

function Backup({ data, save, restore, eraseData, offline, writing }: {
  data: Data; save: Save; restore: (json: string) => Promise<boolean>; eraseData: () => Promise<boolean>; offline: ReturnType<typeof useOffline>; writing: boolean
}) {
  const [pending, setPending] = useState<{ data: Data; json: string; name: string } | null>(null)
  const [message, setMessage] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [erase, setErase] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const selection = useRef(0)
  async function select(file?: File) {
    const selected = ++selection.current
    setPending(null)
    setMessage('')
    setInvalid(false)
    if (!file) return
    try {
      if (file.size > 2_000_000) throw new Error('Yedek dosyası çok büyük.')
      const json = await file.text()
      const backup = parseBackup(json)
      if (selected === selection.current) setPending({ data: backup, json, name: file.name })
    } catch (error) {
      if (selected !== selection.current) return
      setInvalid(true)
      setMessage(error instanceof SyntaxError ? 'Dosya geçerli bir JSON yedeği değil.' : error instanceof Error ? error.message : 'Yedek okunamadı.')
    }
  }
  return <><Heading title="Ayarlar ve yedekleme" />
    <div className="card article"><h2>Görünüm</h2><label className="field filter">Tema<select value={data.theme} onChange={e => { const theme = e.target.value as Data['theme']; void save(current => ({ ...current, theme })) }}><option value="light">Açık</option><option value="dark">Koyu</option></select></label></div>
    <OfflineControls offline={offline} writing={writing} />
    <div className="card article"><h2>İlerleme ve notlar</h2><p>Veriler {native ? 'bu uygulamada' : 'bu tarayıcı profilinde'} saklanır. Cihazlar arasında otomatik eşitlenmez. Cihaz değiştirmeden veya {native ? 'uygulamayı kaldırmadan' : 'tarayıcı verilerini silmeden'} önce JSON yedeği al.</p>
      <div className="toolbar"><DocumentButton name="agent-academy-yedek.json" label={native ? 'JSON yedeğini kaydet veya paylaş' : 'JSON yedeğini indir'} contents={() => new Blob([serialize(data)], { type: 'application/json' })} />
        <input type="file" accept=".json,application/json" ref={fileInput} hidden onChange={e => { void select(e.target.files?.[0]); e.target.value = '' }} />
        <button className="button secondary" disabled={writing} onClick={() => fileInput.current?.click()}>Yedek dosyası seç</button>
      </div>
      {pending && <div className="notice"><p><strong>{pending.name}</strong> dosyasında {pending.data.completed.length} tamamlanan ders, {pending.data.attempts.length} sınav denemesi ve {pending.data.notes.length} not var. Geri yüklediğinde mevcut verilerin bu kayıtlarla değişir.</p>
        <div className="toolbar"><button className="button primary" disabled={writing} onClick={async () => { if (await restore(pending.json)) { setPending(null); setMessage('Yedek geri yüklendi.') } }}>Geri yüklemeyi onayla</button><button className="button secondary" onClick={() => setPending(null)}>Vazgeç</button></div></div>}
      {message && <p className={invalid ? 'notice error' : 'notice'} role={invalid ? 'alert' : 'status'}>{message}</p>}
    </div>
    <div className="card article"><h2>Gizlilik ve veri kontrolü</h2>
      <a className="text-link" href="#/gizlilik">Gizlilik ve veriler <ArrowRight size={16} /></a>
      {erase ? <div className="notice">
        <p>Bu profildeki ders ilerlemesi, sınavlar ve notlar silinecek. Gerekirse önce JSON yedeği al.</p>
        <div className="toolbar"><button className="button danger" disabled={writing} onClick={async () => {
          if (await eraseData()) { selection.current++; setPending(null); setErase(false); setMessage('Yerel öğrenme kayıtları silindi.'); setInvalid(false) }
        }}>Yerel kayıtları sil</button><button className="button secondary" onClick={() => setErase(false)}>Vazgeç</button></div>
      </div> : <div className="toolbar"><button className="button secondary" onClick={() => setErase(true)}>Verilerimi sil…</button></div>}
    </div>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
