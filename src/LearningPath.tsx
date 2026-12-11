import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardList } from 'lucide-react'
import { levels, measure, placementVersion, practices, questions, reviewTargets, rulesVersion, unknown, validAnswers, verifiedPractice, type Answers, type PlacementAttempt, type PracticeId } from './placement.ts'
import type { LevelId } from './content.ts'
import { levelInfo, levelProgress } from './learning.ts'
import type { Data } from './storage.ts'
import type { Save } from './database.ts'

export function LevelTracks({ data }: { data: Data }) {
  const result = data.placement.at(-1)
  const recommendation = result && measure(result.answers, data.evidence).recommended
  return <section aria-labelledby="tracks-title" className="tracks">
    <div className="section-heading"><h2 id="tracks-title">Öğrenme rotası</h2></div>
    <ol className="level-route" role="list">
      {levels.map(level => {
        const { completed, total, complete } = levelProgress(data, level.id)
        return <li key={level.id} id={'seviye-' + level.id} className="level-stop" data-level={level.id}>
          <div className="level-stop-label"><span className="level-number"><span className="sr-only">Seviye </span>{level.id}</span><span>{completed} / {total} ders</span></div>
          <h3>{level.name}</h3>
          <p>{level.summary}</p>
          <progress max={total} value={completed} aria-label={level.name + ' ders ilerlemesi'} />
          {complete ? <p className="track-status"><CheckCircle2 size={16} /> Seviye doğrulandı</p> : recommendation === level.id && <p className="track-status">Önerilen seviye</p>}
          <details className="level-details">
            <summary>Modüller ve ölçütler</summary>
            <p><strong>Ön koşul.</strong> {level.prerequisite}</p>
            <ul>{level.modules.map(name => <li key={name}>{name}</li>)}</ul>
            <p><strong>Uygulama.</strong> {level.evidence}</p>
            <p><strong>Tamamlama.</strong> {level.completion}</p>
          </details>
          <a className="text-link track-link" href={'#/kutuphane/' + level.id} aria-label={level.name + ' derslerini gör'}>Dersleri gör <ArrowRight size={16} /></a>
        </li>
      })}
    </ol>
  </section>
}

export function LevelRequirements({ level, data }: { level: LevelId; data: Data }) {
  const { completed, total, quizzes, pending, complete } = levelProgress(data, level)
  const track = levelInfo(level)
  return <section className="card article requirements level-requirements" data-level={level} aria-labelledby="level-progress-title">
    <div className="level-requirements-row"><div><h2 id="level-progress-title">Seviye ilerlemesi</h2><p>{track.summary}</p></div><p className="level-requirements-count"><strong>{completed}/{total} ders</strong> <span>{quizzes}/{total} quiz</span></p></div>
    <progress max={total} value={completed} aria-label="Tamamlanan ders sayısı" />
    {complete && <p className="level-marker"><CheckCircle2 size={17} /> Seviye doğrulandı</p>}
    <details className="level-details">
      <summary>Seviye ölçütleri ve uygulamalar</summary>
      <p>Quiz geçme eşiği %{track.passRate}.</p>
      <ul>{track.practiceIds.map(id => <li key={id}><a className="text-link" href={'#/uygulama/' + id}>{practices[id].title} <ArrowRight size={15} /></a>{pending.includes(id) ? ' · Bekliyor' : ' · Doğrulandı'}</li>)}</ul>
    </details>
  </section>
}

const emptyDraft = () => ({ version: placementVersion, index: 0, answers: {} as Answers })
const date = () => new Date().toISOString()

export function Assessment({ data, save, showResult, resultId }: {
  data: Data; save: Save; showResult: boolean; resultId?: string
}) {
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const draft = showResult ? null : data.draft
  const latest = data.placement.at(-1)
  const result = resultId ? data.placement.find(attempt => encodeURIComponent(attempt.id) === resultId) : latest
  const item = draft && questions[draft.index]
  useEffect(() => { if (item) heading.current?.focus({ preventScroll: true }) }, [item])
  async function perform(action: () => Promise<boolean>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try { await action() }
    finally { lock.current = false; setBusy(false) }
  }
  function start() {
    return perform(async () => {
      const saved = await save(current => ({ ...current, draft: current.draft ?? emptyDraft() }))
      if (saved && showResult) location.hash = '/seviye-testi'
      return saved
    })
  }
  function update(index: number, id?: string, answer?: number) {
    return perform(() => save(current => {
      if (!current.draft) return current
      return {
        ...current,
        draft: {
          ...current.draft, index,
          answers: id !== undefined && answer !== undefined ? { ...current.draft.answers, [id]: answer } : current.draft.answers,
        },
      }
    }))
  }
  function finish(event: FormEvent) {
    event.preventDefault()
    return perform(() => save(current => {
      const answers = current.draft?.answers
      if (!validAnswers(answers, questions, true, true)) return current
      const recommended = measure(answers, current.evidence).recommended
      const stamp = date()
      const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : stamp + '-' + Math.random().toString(36).slice(2)
      return { ...current, draft: null, placement: [...current.placement, { id, version: placementVersion, rule: rulesVersion, answers, date: stamp, recommended }] }
    }))
  }
  const missing = draft ? questions.findIndex(question => draft.answers[question.id] === undefined) : -1
  const atEnd = draft?.index === questions.length - 1

  return <div className="assessment-flow">
    <div className="page-heading"><h1>Seviye belirleme</h1><p>20 soru · 6 konu</p></div>
    {draft && item ? <form className="card article assessment quiz placement-question" onSubmit={finish}>
      <div className="assessment-meta"><span>Soru {draft.index + 1} / {questions.length}</span><span>{item.subject} · {item.difficulty}</span></div>
      <progress max={questions.length} value={Object.keys(draft.answers).length} aria-label="Yanıtlanan soru sayısı" />
      <h2 ref={heading} tabIndex={-1} id="question-heading">{item.text}</h2>
      <fieldset aria-labelledby="question-heading" aria-busy={busy}>
        {[...item.options.map((label, value) => ({ label, value })), { label: 'Bilmiyorum', value: unknown }].map(({ label, value }) =>
          <label className="choice" key={value}><input type="radio" name={item.id} checked={draft.answers[item.id] === value} onChange={() => update(draft.index, item.id, value)} />{label}</label>
        )}
      </fieldset>
      <div className="toolbar">
        <button type="button" className="button secondary" disabled={busy || draft.index === 0} onClick={() => update(draft.index - 1)}><ArrowLeft size={16} /> Önceki</button>
        {!atEnd && <button type="button" className="button primary" disabled={busy} onClick={() => update(draft.index + 1)}>Sonraki <ArrowRight size={16} /></button>}
        {atEnd && missing !== -1 && <button type="button" className="button primary" disabled={busy} onClick={() => update(missing)}>Yanıtsız soruya git</button>}
        {atEnd && missing === -1 && <button className="button primary" disabled={busy}>Testi değerlendir</button>}
        <a href="#/" className="text-link">Panele dön</a>{latest && <a href="#/seviye-testi/sonuc" className="text-link">Son sonucu gör</a>}
      </div>
    </form> : result ? <>
      <PlacementResult data={data} attempt={result} />
      {result !== latest && <a className="text-link" href="#/seviye-testi/sonuc">Son sonucu aç <ArrowRight size={16} /></a>}
      <div className="toolbar"><button className="button primary" disabled={busy} onClick={start}>{data.draft ? 'Taslağa devam et' : 'Tekrar dene'}</button><a href="#/kutuphane" className="button secondary">Seviyelere göz at</a></div>
    </> : resultId ? <section className="card article assessment"><h2>Deneme bulunamadı</h2>
      <a className="text-link" href="#/seviye-testi">Seviye belirlemeye dön <ArrowRight size={16} /></a>
    </section> : <section className="card article assessment assessment-intro">
      <div className="assessment-intro-body">
        <h2>Hangi seviyeden başlamalısın?</h2>
        <p>Codex, Claude Code, Git ve GitHub, terminal, prompt ve yazılım temellerindeki güçlü yanlarını gör. İstediğin zaman ara verebilir, emin olmadığın sorularda <strong>Bilmiyorum</strong> seçeneğini kullanabilirsin.</p>
        <div className="toolbar"><button disabled={busy} className="button primary" onClick={start}>Teste başla <ArrowRight size={16} /></button><a href="#/kutuphane" className="text-link">Derslere göz at <ArrowRight size={15} /></a></div>
      </div>
      <div className="assessment-intro-aside" aria-hidden="true"><ClipboardList size={34} strokeWidth={1.4} /></div>
    </section>}
  </div>
}

function PlacementResult({ data, attempt }: { data: Data; attempt: PlacementAttempt }) {
  const current = data.placement.at(-1)?.id === attempt.id
  const result = measure(attempt.answers, current ? data.evidence : {})
  const level = levels[(current ? result.recommended : attempt.recommended) - 1]
  return <>
    <section className="card article assessment placement-result" data-level={level.id}>
      <div className="assessment-meta"><span>{current ? 'Önerilen seviye' : 'Gönderim anındaki öneri'}</span><span>{result.total} / 20 doğru · {result.unknown} bilmiyorum</span></div>
      <h2>Seviye {level.id} · {level.name}</h2>
      <p>{level.summary}</p>
      <div className="subject-grid">
        {result.bySubject.map((subject) => <div key={subject.subject}><strong>{subject.subject}</strong><span>{subject.correct} / {subject.total}</span><progress value={subject.correct} max={subject.total} aria-label={subject.subject + ' başarısı'} />{subject.correct < 2 && <a href={'#/ders/' + reviewTargets[subject.subject]} className="text-link">Tekrar dersi <ArrowRight size={13} /></a>}</div>)}
      </div>
      <p>{result.byDifficulty.map(item => item.difficulty + ' ' + item.correct + '/' + item.total).join(' · ')}</p>
      {current && result.pending && <a className="button primary" href={'#/uygulama/' + result.pending}>{practices[result.pending].title} <ArrowRight size={16} /></a>}
      <details className="level-details"><summary>Seviye nasıl belirleniyor?</summary><p>Seviye 2 için kolayda 6/8 ve her konuda bir temel doğru, Seviye 3 için ayrıca ortada 5/6, zorda 3/6, konu başına iki doğru ve ileri uygulama gerekir. Seviye 4, ortada 6/6, zorda 5/6 ve uzmanlaşma uygulamasını gerektirir.</p></details>
      <a className="text-link" href={'#/kutuphane/' + level.id}>Önerilen dersleri aç <ArrowRight size={16} /></a>
    </section>
    <section className="card article assessment"><h2>Cevap açıklamaları</h2>
      <ol className="explanations">{questions.map(item => {
        const chosen = attempt.answers[item.id]
        const correct = chosen === item.correct
        return <li key={item.id}><strong>{item.text}</strong><p className={'result-answer ' + (correct ? 'result-correct' : 'result-review')}>{correct ? 'Doğru' : 'Tekrar et'} · Yanıtın: {chosen === unknown ? 'Bilmiyorum' : item.options[chosen]}. Doğru cevap: {item.options[item.correct]}.</p><p>{item.explanation}</p></li>
      })}</ol>
    </section>
    <section className="card article assessment"><h2>Deneme geçmişi</h2>
      <ol>{[...data.placement].reverse().map(attempt => <li key={attempt.id}><a className="text-link" href={'#/seviye-testi/sonuc/' + encodeURIComponent(attempt.id)}>{new Date(attempt.date).toLocaleString('tr-TR')} · {measure(attempt.answers, {}).total}/20 · Gönderim önerisi: Seviye {attempt.recommended}</a></li>)}</ol>
    </section>
  </>
}

export function Practice({ id, data, save }: { id: PracticeId; data: Data; save: Save }) {
  const [answers, setAnswers] = useState<Answers>({})
  const [graded, setGraded] = useState(false)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const practice = practices[id]
  const track = levels.find(level => level.practiceIds.some(key => key === id))
  const back = track ? '#/kutuphane/' + track.id : '#/seviye-testi/sonuc'
  const backLabel = track ? track.name + ' dersleri' : 'Yerleştirme sonucuna dön'
  const passed = verifiedPractice(id, data.evidence[id])
  const correct = practice.questions.filter(item => answers[item.id] === item.correct).length
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending.current || graded || !validAnswers(answers, practice.questions, true)) return
    if (correct !== practice.questions.length) { setGraded(true); return }
    pending.current = true
    setBusy(true)
    try {
      if (await save(current => ({
        ...current, evidence: { ...current.evidence, [id]: { version: practice.version, answers, date: date() } },
      }))) setGraded(true)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return <div className="assessment-flow">
    <div className="page-heading"><a className="text-link" href={back}><ArrowLeft size={16} />{track ? backLabel : 'Seviye belirleme'}</a>
      <h1>{practice.title}</h1><p>Hazır vaka · Çevrimdışı kullanılabilir</p></div>
    <form className="card article assessment quiz practice-question" onSubmit={submit}>
      <h2>Vaka</h2><p>{practice.scenario}</p>
      {passed && <p className="notice" role="status">Tüm uygulama ölçütleri doğrulandı.</p>}
      {!graded && <div className="quiz-progress"><span>{Object.keys(answers).length} / {practice.questions.length} ölçüt yanıtlandı</span><progress value={Object.keys(answers).length} max={practice.questions.length} aria-label="Yanıtlanan ölçüt sayısı" /></div>}
      {practice.questions.map(item => <fieldset key={item.id} disabled={graded || busy}><legend>{item.text}</legend>
        {item.options.map((label, value) => <label className="choice" key={value}><input type="radio" name={item.id} required checked={answers[item.id] === value} onChange={() => setAnswers(current => ({ ...current, [item.id]: value }))} />{label}</label>)}
        {graded && <p className={'feedback ' + (answers[item.id] === item.correct ? 'correct' : 'incorrect')}>{answers[item.id] === item.correct ? 'Doğru. ' : 'Yanlış. Doğru cevap: ' + item.options[item.correct] + '. '}{item.explanation}</p>}
      </fieldset>)}
      {graded && <p role="status">{correct} / {practice.questions.length} ölçüt karşılandı.</p>}
      <div className="toolbar">{graded ? <button type="button" className="button primary" onClick={() => { setAnswers({}); setGraded(false) }}>Uygulamayı tekrar dene</button> :
        <button className="button primary" disabled={busy}>Uygulamayı değerlendir</button>}
        <a href={back} className="text-link">{backLabel} <ArrowRight size={16} /></a></div>
    </form>
  </div>
}
