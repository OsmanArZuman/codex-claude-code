import { ArrowDownToLine, ArrowLeftRight, ArrowRight, BookOpen, Check, ChevronRight, CircleCheck, CodeXml, FileText, FlaskConical, GitBranch, GraduationCap, Layers3, Play, ScanSearch, Sparkles, Terminal, Trophy } from 'lucide-react'
import { lessons, lessonsForLevel } from './content.ts'
import { levelInfo, learningHistory, learningPlan, levelProgress, skillGaps } from './learning.ts'
import { practices } from './placement.ts'
import { progress, type Data } from './storage.ts'

const icons = [Sparkles, GitBranch, Terminal, CodeXml, FileText, ScanSearch, ArrowLeftRight]
const colors = ['violet', 'blue', 'amber', 'green', 'rose', 'blue', 'violet']
export const lessonLink = (id: string) => '#/ders/' + id

export function LessonRow({ lesson, complete }: { lesson: typeof lessons[number]; complete: boolean }) {
  const index = (lesson.position + lesson.level - 2) % icons.length
  const Icon = icons[index]
  return <a className="lesson-row" href={lessonLink(lesson.id)}>
    <span className={'tile ' + colors[index]}><Icon size={20} /></span>
    <span className="row-text"><small>SEVİYE {lesson.level} · DERS {lesson.position}</small><strong>{lesson.title}</strong><span>{lesson.summary}</span></span>
    <span className="row-end">{complete ? <Check size={17} aria-label="Tamamlandı" /> : lesson.minutes + ' dk'}<ChevronRight size={17} aria-hidden="true" /></span>
  </a>
}

export function Dashboard({ data }: { data: Data }) {
  const totals = progress(data)
  const { placement, active, next, checkpoint } = learningPlan(data)
  const last = lessons.find(lesson => lesson.id === data.last)
  const resume = last ?? next
  const recommendation = placement && levelInfo(placement.recommended)
  const qualification = levelProgress(data, active.id)
  const gaps = skillGaps(data)
  const history = learningHistory(data)
  const pathway = '#/kutuphane/' + active.id
  return <>
    <div className="welcome"><div className="eyebrow"><span /> ÖĞRENME PANELİ</div><h1>Öğrenmeye hoş geldin!</h1><p>Kodlama ajanlarını keşfet, öğrendiklerini kendi projelerinde uygula.</p></div>
    <section className="hero">
      <div className="hero-content">
        <div className="hero-kicker"><Sparkles size={15} /> ÖĞRENME YOLUN</div>
        <h2>{last ? <>Öğrenmeye<br />devam et</> : <>İlk ajan görevine<br />hazır mısın?</>}</h2>
        <p>{last ? <>Son çalıştığın ders: <strong>{last.title}</strong></> : 'Codex ve Claude Code ile küçük adımlarla gerçek geliştirme becerileri kazan.'}</p>
        <a className="button hero-button" href={resume ? lessonLink(resume.id) : '#/kutuphane'}><Play size={16} fill="currentColor" />{last ? 'Kaldığın yerden devam et' : next ? 'İlk derse başla' : 'Dersleri gözden geçir'}<ArrowRight size={16} /></a>
        {!placement && <a className="hero-link" href="#/seviye-testi">{data.draft ? 'Seviye testine devam et' : 'Seviyeni belirle'} <ArrowRight size={15} /></a>}
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="orbit orbit-a" /><div className="orbit orbit-b" />
        <span className="art-spark one">✦</span><span className="art-spark two">✧</span>
        <div className="terminal-art"><div className="terminal-top"><i /><i /><i /><span>agent-academy</span></div>
          <div className="terminal-code"><span className="code-muted"># İlk ajan görevin</span><span><b>›</b> incele <em>README.md</em></span><span className="terminal-result">✓ Dosya incelendi</span><span><b>›</b> <i className="cursor" /></span></div>
        </div>
        <div className="floating-code"><CodeXml size={25} /></div>
      </div>
    </section>
    <section className="card path-strip" aria-label="Kişisel öğrenme durumu">
      <span className="tile violet"><Layers3 size={20} /></span>
      <div><strong>{recommendation ? 'Önerilen seviye · ' + recommendation.name : 'Dört seviyeli öğrenme yolu'}</strong>
        <p>{active.name + ' · ' + qualification.completed + '/' + qualification.total + ' ders'}{placement?.pending ? ' · Yerleştirme uygulaması bekliyor' : ''}</p></div>
      <a className="text-link" href={placement ? '#/seviye-testi/sonuc' : '#/kutuphane'}>{placement ? 'Sonucu aç' : 'Seviyeleri incele'} <ArrowRight size={15} /></a>
    </section>
    <section className="stats" aria-label="Öğrenme istatistikleri">
      <div className="stat"><span className="tile violet"><BookOpen size={20} /></span><div><span>Tamamlanan ders</span><strong>{totals.completed}<small> / {lessons.length}</small></strong></div></div>
      <div className="stat"><span className="tile green"><FlaskConical size={20} /></span><div><span>Tamamlanan görev</span><strong>{totals.tasks}<small> / {lessons.length}</small></strong></div></div>
      <div className="stat"><span className="tile amber"><Trophy size={20} /></span><div><span>Sınav denemesi</span><strong>{data.attempts.length}</strong></div></div>
    </section>
    <div className="dashboard-grid">
      <section>
        <div className="section-heading"><div><h2>Öğrenme yolun</h2><p>Seviye {active.id} · {active.name}</p></div><a className="text-link" href={pathway}>Seviyeyi aç <ArrowRight size={15} /></a></div>
        <div className="lesson-list">{lessonsForLevel(active.id).map(lesson => <LessonRow key={lesson.id} lesson={lesson} complete={data.completed.includes(lesson.id)} />)}</div>
        <section className="dashboard-history" aria-labelledby="history-title">
          <div className="section-heading"><h2 id="history-title">Öğrenme geçmişi</h2></div>
          <div className="card article">
            {history.length ? <><History items={history.slice(0, 5)} />{history.length > 5 && <details><summary>Daha eski kayıtlar</summary><History items={history.slice(5)} /></details>}</>
              : <p>Tarihli kayıtların burada görünecek.</p>}
          </div>
        </section>
      </section>
      <aside className="dashboard-side" aria-label="İlerleme ve hızlı erişim">
        <div className="section-heading"><div><h2>İlerlemen</h2><p>Seviye {active.id} · {active.name}</p></div></div>
        <div className="card progress-card">
          <div className="progress-top"><span className="tile violet"><Layers3 size={20} /></span><strong>%{Math.round(100 * qualification.completed / qualification.total)}</strong></div>
          <progress max={qualification.total} value={qualification.completed} aria-label="Seviye ilerlemesi" />
          <p>{qualification.completed}/{qualification.total} ders · {qualification.quizzes}/{qualification.total} quiz ölçütü</p>
          <div className="next"><CircleCheck size={17} /><div>
            <small>{next || checkpoint ? 'SIRADAKİ ÖNERİ' : 'ÖĞRENME YOLU TAMAMLANDI'}</small>
            {next && <a href={lessonLink(next.id)}>{next.title}</a>}
            {checkpoint && <a href={'#/uygulama/' + checkpoint}>{practices[checkpoint].title}</a>}
          </div></div>
        </div>
        <section className="card article gap-card"><h2>Tekrar edilecek beceriler</h2>
          {gaps.length ? <ul>{gaps.map((gap, index) => <li key={gap.lesson + index}><a className="text-link" href={lessonLink(gap.lesson)}>{gap.label}</a><small>{gap.detail}</small></li>)}</ul> :
            <p>{data.placement.length || data.attempts.length ? 'Son değerlendirmelerinde belirgin bir tekrar alanı görünmüyor.' : 'Seviye testi veya bir ders quizi çözdüğünde öneriler burada görünecek.'}</p>}
        </section>
        <div className="card quick">
          <h3>Hızlı erişim</h3>
          <a href="#/laboratuvar"><FlaskConical /> Uygulama laboratuvarı <ChevronRight /></a>
          <a href="#/defter"><FileText /> Öğrenme defteri <ChevronRight /></a>
          <a href="#/ayarlar"><ArrowDownToLine /> Verilerini yedekle <ChevronRight /></a>
        </div>
        <div className="tip"><GraduationCap size={20} /><p>Bir görevi bitirdiğinde, sonucu kendi sözlerinle defterine yaz.</p></div>
      </aside>
    </div>
  </>
}

function History({ items }: { items: ReturnType<typeof learningHistory> }) {
  const format = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })
  return <ul className="history-list">{items.map((event, index) => <li key={event.date + event.href + index}>
    <a className="text-link" href={event.href}>{event.label}</a>
    <time dateTime={event.date}>{format.format(new Date(event.date))}</time>
  </li>)}</ul>
}
