import { lessons } from './content.ts'
import { placementVersion, practices, questions, rulesVersion, isPracticeId, validAnswers, verifiedPractice, type Answers, type PlacementAttempt, type PracticeEvidence, type PracticeId } from './placement.ts'
import { normalizeTags } from './note-tags.ts'

export const noteTypes = ['Kişisel not', 'Öğrenilen kavram', 'Faydalı prompt', 'Karşılaşılan hata', 'Hatanın çözümü', 'Yeni öğrenme hedefi'] as const
export type Note = { id: string; type: typeof noteTypes[number]; title: string; body: string; lesson?: string; tags?: string[] }
export type Activity = { kind: 'lesson' | 'task'; lesson: string; date: string }
type Attempt = { lesson: string; answers: number[]; date: string }
export type Data = {
  version: 3
  theme: 'light' | 'dark'
  last: string | null
  completed: string[]
  checks: Record<string, number[]>
  attempts: Attempt[]
  notes: Note[]
  activity: Activity[]
  placement: PlacementAttempt[]
  draft: { version: number; index: number; answers: Answers } | null
  evidence: Partial<Record<PracticeId, PracticeEvidence>>
}

export const key = 'agent-academy-v1'
export const initial = (): Data => ({ version: 3, theme: 'light', last: null, completed: [], checks: {}, attempts: [], notes: [], activity: [], placement: [], draft: null, evidence: {} })

export function score(lesson: string, answers: number[]) {
  return lessons.find(item => item.id === lesson)?.quiz.filter((q, index) => q.correct === answers[index]).length ?? 0
}

export function progress(data: Data) {
  const completed = lessons.filter(lesson => data.completed.includes(lesson.id)).length
  const tasks = lessons.filter(lesson => lesson.exercise.checks.every((_, i) => data.checks[lesson.id]?.includes(i))).length
  return { completed, tasks, percentage: Math.round(completed / lessons.length * 100) }
}

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const lessonId = (value: unknown): value is string => lessons.some(lesson => lesson.id === value)
const indexes = (value: unknown, limit: number): value is number[] =>
  Array.isArray(value) && value.every(index => Number.isInteger(index) && index >= 0 && index < limit)

export function parseBackup(json: string): Data {
  if (new TextEncoder().encode(json).length > 2_000_000) throw new Error('Yedek dosyası çok büyük.')
  const value: unknown = JSON.parse(json)
  if (!record(value) || (value.version !== 1 && value.version !== 2 && value.version !== 3) || (value.theme !== 'light' && value.theme !== 'dark') ||
      (value.last !== null && !lessonId(value.last)) || !Array.isArray(value.completed) ||
      !value.completed.every(lessonId) || !record(value.checks) || !Array.isArray(value.attempts) || !Array.isArray(value.notes)) {
    throw new Error('Yedek biçimi veya sürümü desteklenmiyor.')
  }
  const checks: Data['checks'] = {}
  for (const [id, values] of Object.entries(value.checks)) {
    const lesson = lessons.find(item => item.id === id)
    if (!lesson || !indexes(values, lesson.exercise.checks.length)) throw new Error('Görev kaydı geçersiz.')
    checks[id] = [...new Set(values)]
  }
  const attempts = value.attempts.map((item: unknown): Attempt => {
    if (!record(item) || !lessonId(item.lesson) || typeof item.date !== 'string' || !Number.isFinite(Date.parse(item.date))) throw new Error('Sınav kaydı geçersiz.')
    const quiz = lessons.find(lesson => lesson.id === item.lesson)!.quiz
    if (!indexes(item.answers, Math.max(...quiz.map(question => question.options.length))) ||
        item.answers.length !== quiz.length || item.answers.some((answer, index) => answer >= quiz[index].options.length)) throw new Error('Sınav cevapları geçersiz.')
    return { lesson: item.lesson, answers: item.answers, date: item.date }
  })
  const noteIds = new Set<string>()
  const notes = value.notes.map((item: unknown): Note => {
    if (!record(item) || typeof item.id !== 'string' || !item.id || noteIds.has(item.id) ||
        typeof item.title !== 'string' || !item.title.trim() || typeof item.body !== 'string' || !item.body.trim() ||
        !noteTypes.some(type => type === item.type) || (item.lesson !== undefined && !lessonId(item.lesson))) throw new Error('Not kaydı geçersiz.')
    if (item.tags !== undefined && (!Array.isArray(item.tags) || !item.tags.every(tag => typeof tag === 'string'))) throw new Error('Not etiketleri geçersiz.')
    const tags = normalizeTags(item.tags ?? [])
    noteIds.add(item.id)
    return { id: item.id, type: item.type as Note['type'], title: item.title, body: item.body, ...(item.lesson ? { lesson: item.lesson } : {}), ...(tags.length ? { tags } : {}) }
  })
  const base: Data = { ...initial(), theme: value.theme, last: value.last, completed: [...new Set(value.completed)], checks, attempts, notes }
  if (value.version === 1) return base
  if (!Array.isArray(value.placement) || !record(value.evidence)) throw new Error('Yerleştirme kayıtları geçersiz.')
  const ids = new Set<string>()
  const placement = value.placement.map((item: unknown): PlacementAttempt => {
    if (!record(item) || typeof item.id !== 'string' || !item.id || ids.has(item.id) ||
        item.version !== placementVersion || item.rule !== rulesVersion || typeof item.date !== 'string' ||
        !Number.isFinite(Date.parse(item.date)) || !validAnswers(item.answers, questions, true, true) ||
        typeof item.recommended !== 'number' || ![1, 2, 3, 4].includes(item.recommended)) throw new Error('Yerleştirme denemesi geçersiz.')
    ids.add(item.id)
    return { id: item.id, version: item.version, rule: item.rule, answers: item.answers, date: item.date, recommended: item.recommended }
  })
  const draft = value.draft
  if (draft !== null && (!record(draft) || draft.version !== placementVersion || typeof draft.index !== 'number' ||
      !Number.isInteger(draft.index) || draft.index < 0 || draft.index >= questions.length ||
      !validAnswers(draft.answers, questions, false, true))) throw new Error('Yerleştirme taslağı geçersiz.')
  const evidence: Data['evidence'] = {}
  for (const [id, item] of Object.entries(value.evidence)) {
    if (!isPracticeId(id)) throw new Error('Uygulama kaydı geçersiz.')
    const practiceId = id
    if (!record(item) || item.version !== practices[practiceId].version || typeof item.date !== 'string' ||
        !Number.isFinite(Date.parse(item.date)) || !validAnswers(item.answers, practices[practiceId].questions, true)) {
      throw new Error('Uygulama kanıtı geçersiz.')
    }
    const entry = { version: item.version as number, date: item.date, answers: item.answers }
    if (!verifiedPractice(practiceId, entry)) throw new Error('Uygulama ölçütleri karşılanmıyor.')
    evidence[practiceId] = entry
  }
  const events = value.activity === undefined ? [] : value.activity
  if (!Array.isArray(events)) throw new Error('Öğrenme geçmişi geçersiz.')
  const activity = events.map((item: unknown): Activity => {
    if (!record(item) || (item.kind !== 'lesson' && item.kind !== 'task') || !lessonId(item.lesson) ||
        typeof item.date !== 'string' || !Number.isFinite(Date.parse(item.date))) throw new Error('Geçmiş kaydı geçersiz.')
    return { kind: item.kind, lesson: item.lesson, date: item.date }
  })
  return { ...base, placement, draft: draft as Data['draft'], evidence, activity }
}

export function serialize(data: Data) {
  const json = JSON.stringify(data)
  if (new TextEncoder().encode(json).length > 2_000_000) throw new Error('Tarayıcı kaydı çok büyük.')
  return json
}
