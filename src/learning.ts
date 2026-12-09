import { lessons, lessonsForLevel, type LevelId } from './content.ts'
import { isPracticeId, levels, measure, practices, reviewTargets, verifiedPractice } from './placement.ts'
import { score, type Activity, type Data } from './storage.ts'

export const levelInfo = (level: LevelId) => levels[level - 1]

export function passingScore(lesson: typeof lessons[number]) {
  return Math.ceil(lesson.quiz.length * levelInfo(lesson.level).passRate / 100)
}

export function levelProgress(data: Data, level: LevelId) {
  const curriculum = lessonsForLevel(level)
  const completed = curriculum.filter(lesson => data.completed.includes(lesson.id)).length
  const quizzes = curriculum.filter(lesson => passedQuiz(data, lesson)).length
  const pending = levelInfo(level).practiceIds.filter(id => !verifiedPractice(id, data.evidence[id]))
  const total = curriculum.length
  return { completed, quizzes, total, pending, complete: total > 0 && completed === total && quizzes === total && pending.length === 0 }
}

function passedQuiz(data: Data, lesson: typeof lessons[number]) {
  return data.attempts.some(item => item.lesson === lesson.id && score(lesson.id, item.answers) >= passingScore(lesson))
}

export function learningPlan(data: Data) {
  const attempt = data.placement.at(-1)
  const placement = attempt ? measure(attempt.answers, data.evidence) : null
  const preferred = placement?.recommended ?? 1
  const active = levels.find(level => level.id >= preferred && !levelProgress(data, level.id).complete)
    ?? levels.find(level => !levelProgress(data, level.id).complete)
    ?? levels[levels.length - 1]
  const next = lessonsForLevel(active.id).find(lesson => !data.completed.includes(lesson.id) || !passedQuiz(data, lesson))
  const checkpoint = !next ? levelProgress(data, active.id).pending[0] : undefined
  return { placement, active, next, checkpoint }
}

export function skillGaps(data: Data) {
  const attempt = data.placement.at(-1)
  const diagnosis = attempt ? measure(attempt.answers, data.evidence) : null
  const subjects = (diagnosis?.bySubject ?? []).filter(result => result.correct < 2).map(result => ({
    label: result.subject, lesson: reviewTargets[result.subject], detail: (result.total - result.correct) + ' soru tekrar edilebilir',
  }))
  const quizzes = lessons.flatMap(lesson => {
    const latest = data.attempts.filter(attempt => attempt.lesson === lesson.id).at(-1)
    if (!latest || score(lesson.id, latest.answers) >= passingScore(lesson)) return []
    return [{ label: lesson.objectives[0], lesson: lesson.id, detail: 'Son quizde tekrar öneriliyor' }]
  })
  return [...subjects, ...quizzes]
}

export function recordActivity(data: Data, kind: Activity['kind'], lesson: string, date: string) {
  return [...data.activity, { kind, lesson, date }]
}

export function learningHistory(data: Data) {
  const title = (id: string) => lessons.find(lesson => lesson.id === id)?.title ?? id
  const milestones = data.activity.map(event => ({
    date: event.date, label: (event.kind === 'lesson' ? 'Ders tamamlandı · ' : 'Görev tamamlandı · ') + title(event.lesson),
    href: (event.kind === 'lesson' ? '#/ders/' : '#/laboratuvar/') + event.lesson,
  }))
  const quizzes = data.attempts.map((attempt, index) => {
    const total = lessons.find(lesson => lesson.id === attempt.lesson)?.quiz.length ?? 0
    return {
      date: attempt.date, label: 'Quiz · ' + title(attempt.lesson) + ' · ' + score(attempt.lesson, attempt.answers) + '/' + total,
      href: '#/ders/' + attempt.lesson + '/quiz/' + index,
    }
  })
  const placements = data.placement.map(attempt => ({
    date: attempt.date, label: 'Seviye belirleme · Seviye ' + attempt.recommended, href: '#/seviye-testi/sonuc/' + encodeURIComponent(attempt.id),
  }))
  const evidence = Object.entries(data.evidence).flatMap(([id, item]) => item && isPracticeId(id) ? [{
    date: item.date, label: 'Uygulama doğrulandı · ' + practices[id].title, href: '#/uygulama/' + id,
  }] : [])
  return [...milestones, ...quizzes, ...placements, ...evidence].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
}
