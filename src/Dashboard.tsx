import { ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, Flag, FlaskConical, Mountain, Route, Users } from 'lucide-react'
import { lessons } from './content.ts'
import { learningHistory, learningPlan, levelProgress, skillGaps } from './learning.ts'
import { levels, practices } from './placement.ts'
import type { Data } from './storage.ts'
import './dashboard.css'

const levelIcons = [Flag, Route, Mountain, ArrowUpRight]
export const lessonLink = (id: string) => '#/ders/' + id

export function LessonRow({ lesson, complete }: { lesson: typeof lessons[number]; complete: boolean }) {
  return <a className="lesson-row" href={lessonLink(lesson.id)} data-level={lesson.level}>
    <span className="lesson-index" aria-hidden="true">{String(lesson.position).padStart(2, '0')}</span>
    <span className="row-text"><strong>{lesson.title}</strong><span>{lesson.summary}</span></span>
    <span className="row-end">
      {complete ? <span className="lesson-done"><Check size={15} /><span>Tamamlandı</span></span> : <span>{lesson.minutes} dk</span>}
      <ChevronRight size={17} aria-hidden="true" />
    </span>
  </a>
}

const shortcuts = [
  { href: '#/laboratuvar', title: 'Uygulama laboratuvarı', icon: FlaskConical, detail: 'Öğrendiklerini gerçek bir göreve uygula.' },
  { href: '#/topluluk', title: 'Topluluk', icon: Users, detail: 'Soru sor, çözüm bul ve fikir paylaş.' },
  { href: '#/klanlar', title: 'Klanlar', icon: Flag, detail: 'Bir ekibe katıl ve birlikte üret.' },
] as const

export function Dashboard({ data }: { data: Data }) {
  const { placement, active, next, checkpoint } = learningPlan(data)
  const last = lessons.find(lesson => lesson.id === data.last && !data.completed.includes(lesson.id))
  const resume = last ?? next
  const started = Boolean(data.last || data.completed.length || data.attempts.length || placement)
  const qualification = levelProgress(data, active.id)
  const gaps = skillGaps(data)
  const history = learningHistory(data)
  let action = { href: '#/kutuphane', title: 'Kütüphaneyi aç', detail: 'Dört seviyenin tüm dersleri' }
  if (resume) action = { href: lessonLink(resume.id), title: started ? 'Derse devam et' : 'İlk derse başla', detail: resume.title + ' · ' + resume.minutes + ' dk' }
  else if (checkpoint) action = { href: '#/uygulama/' + checkpoint, title: 'Bitirme görevine geç', detail: practices[checkpoint].title }

  return <div className="dashboard">
    <section className="dashboard-hero" aria-labelledby="dashboard-title">
      <div className="dashboard-intro">
        <h1 id="dashboard-title">{started ? 'Kaldığın yerden devam et.' : 'Kodlama ajanlarıyla üretmeye başla.'}</h1>
        <p>{started ? action.detail : 'Codex ve Claude Code’u Türkçe dersler, kısa uygulamalar ve gerçek proje örnekleriyle öğren.'}</p>
        <div className="dashboard-actions">
          <a className="button primary" href={action.href}>{action.title} <ArrowRight size={17} /></a>
          <a className="text-link" href={placement ? '#/seviye-testi/sonuc' : '#/seviye-testi'}>
            {placement ? 'Seviye sonucunu gör' : data.draft ? 'Seviye testine devam et' : 'Seviyeni belirle'} <ArrowUpRight size={15} />
          </a>
        </div>
        {!started && <span className="first-lesson-caption"><BookOpen size={16} />{action.detail}</span>}
      </div>
      <img className="dashboard-illustration" src={import.meta.env.BASE_URL + 'identity/ogrenme-rotasi.webp'} alt="" width="1120" height="747" fetchPriority="high" />
    </section>

    <section className="dashboard-route" aria-labelledby="dashboard-route-title">
      <div className="section-heading dashboard-heading">
        <h2 id="dashboard-route-title">Öğrenme rotan</h2>
        <a className="text-link" href="#/kutuphane">Tüm dersler <ArrowUpRight size={16} /></a>
      </div>
      <ol className="dashboard-stages">
        {levels.map((level, index) => {
          const Icon = levelIcons[index]
          const state = level.id === active.id ? qualification : levelProgress(data, level.id)
          const selected = level.id === active.id
          return <li key={level.id} data-level={level.id}>
            <a href={'#/kutuphane/' + level.id} aria-current={selected ? 'step' : undefined}>
              <span className="stage-top"><span className="stage-icon"><Icon size={19} aria-hidden="true" /></span><span className="stage-number">Seviye {level.id}</span></span>
              <strong>{level.name}</strong>
              <span className="stage-status">{state.complete ? 'Tamamlandı' : selected ? state.completed + ' / ' + state.total + ' ders tamamlandı' : state.total + ' ders'}</span>
              {selected && <progress value={state.completed} max={state.total} aria-label={level.name + ' ders ilerlemesi'} />}
            </a>
          </li>
        })}
      </ol>
    </section>

    {(gaps.length > 0 || history.length > 0) && <div className="dashboard-records">
      {gaps.length > 0 && <section className="dashboard-review" aria-labelledby="dashboard-review-title">
        <h2 id="dashboard-review-title">Tekrar edilecek beceriler</h2>
        <ul>{gaps.map((gap, index) => <li key={gap.lesson + index}>
          <a className="text-link" href={lessonLink(gap.lesson)}>{gap.label}</a><small>{gap.detail}</small>
        </li>)}</ul>
      </section>}
      {history.length > 0 && <section className="dashboard-history" aria-labelledby="history-title">
        <h2 id="history-title">Öğrenme geçmişi</h2>
        <History items={history.slice(0, 5)} />
        {history.length > 5 && <details><summary>Daha eski kayıtlar</summary><History items={history.slice(5)} /></details>}
      </section>}
    </div>}

    <section className="dashboard-shortcuts" aria-labelledby="dashboard-shortcuts-title">
      <h2 id="dashboard-shortcuts-title">Dersin ötesinde</h2>
      <div className="dashboard-shortcut-list">{shortcuts.map(({ href, title, icon: Icon, detail }) =>
        <a key={href} href={href}><Icon size={20} aria-hidden="true" /><span><strong>{title}</strong><small>{detail}</small></span><ArrowUpRight size={17} aria-hidden="true" /></a>
      )}</div>
    </section>
  </div>
}

function History({ items }: { items: ReturnType<typeof learningHistory> }) {
  const format = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })
  return <ul className="history-list">{items.map((event, index) => <li key={event.date + event.href + index}>
    <a className="text-link" href={event.href}>{event.label}</a>
    <time dateTime={event.date}>{format.format(new Date(event.date))}</time>
  </li>)}</ul>
}
