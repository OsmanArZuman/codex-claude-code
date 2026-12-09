import assert from 'node:assert/strict'
import test from 'node:test'
import { practices } from '../src/placement.ts'
import { lessons, lessonsForLevel, modules } from '../src/content.ts'
import { initial, parseBackup, progress, score, serialize } from '../src/storage.ts'
import { levelProgress, learningHistory, learningPlan, passingScore, recordActivity, skillGaps } from '../src/learning.ts'

test('19 unique published lessons cover four levels with sources, tasks and graded questions', () => {
  assert.deepEqual(([1,2,3,4] as const).map(level => lessonsForLevel(level).length), [7,4,4,4])
  assert.equal(new Set(lessons.map(lesson => lesson.id)).size, 19)
  assert.equal(new Set(lessons.flatMap(lesson => lesson.categories)).size, modules.length)
  for (const lesson of lessons) {
    assert.ok(lesson.quiz.length >= 5)
    assert.ok(lesson.sections.length >= 3)
    assert.ok(lesson.exercise.steps.length >= 3)
    if (lesson.level > 1) {
      assert.equal(lesson.exercise.mode, 'local')
      assert.ok(lesson.exercise.troubleshoot?.length)
    }
    assert.ok(lesson.sources.length >= 2)
    assert.ok(lesson.exercise.checks.length > 0)
    assert.ok(lesson.quiz.every(question => question.options[question.correct] && question.explanation))
  }
})

test('scores correct, incorrect, and missing answers', () => {
  const lesson = lessons[0]
  assert.equal(score(lesson.id, lesson.quiz.map(question => question.correct)), 5)
  assert.equal(score(lesson.id, lesson.quiz.map(question => (question.correct + 1) % question.options.length)), 0)
  assert.equal(score(lesson.id, [lesson.quiz[0].correct]), 1)
})

test('progress counts catalog lessons once and requires every task check', () => {
  assert.deepEqual(progress(initial()), { completed: 0, tasks: 0, percentage: 0 })
  const data = initial()
  const id = lessons[0].id
  data.completed = [id, id, 'unknown']
  data.checks[id] = [0, 0]
  assert.deepEqual(progress(data), { completed: 1, tasks: 0, percentage: 5 })
  data.checks[id] = [0, 1]
  assert.equal(progress(data).tasks, 1)
})

test('round trips V3 and migrates V1 and V2 notes, progress, and attempts', () => {
  const data = initial()
  const lesson = lessons[0]
  data.last = lesson.id
  data.completed = [lesson.id]
  data.attempts.push({ lesson: lesson.id, answers: lesson.quiz.map(q => q.correct), date: '2026-12-03T10:00:00Z' })
  data.notes.push({ id: 'a', title: 'Dal', body: 'Bir çalışma çizgisi', type: 'Öğrenilen kavram' })
  assert.deepEqual(parseBackup(serialize(data)), data)

  const { placement, draft, evidence, activity, ...legacy } = data
  assert.deepEqual(parseBackup(JSON.stringify({ ...legacy, version: 1 })), data)
  assert.deepEqual(parseBackup(JSON.stringify({ ...legacy, placement, draft, evidence, version: 2 })), data)
})

test('rejects malformed, unsupported, or false evidence without accepting partial data', () => {
  const data = initial()
  for (const invalid of [
    '{', '{"version":4}', JSON.stringify({ ...data, checks: { unknown: [0] } }),
    JSON.stringify({ ...data, draft: { version: 1, index: 20, answers: {} } }),
    JSON.stringify({ ...data, evidence: { beginner: { version: 1, date: '2026-12-03', answers: {} } } }),
  ]) assert.throws(() => parseBackup(invalid))
})

test('lesson and quiz records alone do not qualify the beginner level', () => {
  const data = initial()
  const beginner = lessonsForLevel(1)
  data.completed = beginner.map(lesson => lesson.id)
  data.attempts = beginner.map(lesson => ({ lesson: lesson.id, answers: lesson.quiz.map(q => q.correct), date: '2026-12-03' }))
  assert.deepEqual(levelProgress(data, 1), { completed: 7, quizzes: 7, total: 7, pending: ['beginner'], complete: false })
  assert.equal(learningPlan(data).checkpoint, 'beginner')
  data.evidence.beginner = { version: practices.beginner.version, date: '2026-12-03', answers: Object.fromEntries(practices.beginner.questions.map(q => [q.id, q.correct])) }
  assert.equal(levelProgress(parseBackup(serialize(data)), 1).complete, true)
  assert.equal(learningPlan(data).next?.level, 2)
})


test('each upper level requires its own case evidence and passing grade', () => {
  const data = initial()
  const id = 'level3-regression'
  const date = '2026-12-03T10:00:00Z'
  const upper = lessonsForLevel(3)
  assert.ok(upper.every(lesson => passingScore(lesson) === 6))
  data.attempts = upper.map(lesson => ({ lesson: lesson.id, answers: lesson.quiz.map(q => q.correct), date }))
  data.completed = upper.map(lesson => lesson.id)
  data.evidence[id] = { version: practices[id].version, date, answers: Object.fromEntries(practices[id].questions.map(q => [q.id, q.correct])) }
  assert.deepEqual(levelProgress(data, 3).pending, ['level3-review'])
  assert.equal(levelProgress(data, 3).complete, false)
  const review = practices['level3-review']
  data.evidence['level3-review'] = { version: review.version, date, answers: Object.fromEntries(review.questions.map(q => [q.id, q.correct])) }
  assert.equal(levelProgress(parseBackup(serialize(data)), 3).complete, true)
  assert.equal(levelProgress(data, 4).complete, false)
})

test('tagged notes, timestamped activity and quiz skill gaps survive export', () => {
  const data = initial()
  const lesson = lessons[0]
  data.notes = [{ id: 'etiketli', type: 'Faydalı prompt', title: 'Adım', body: '<script>metin</script>', tags: ['#İZİN', 'git', 'Git'] }]
  data.activity = recordActivity(data, 'task', lesson.id, '2026-12-03T11:00:00Z')
  data.attempts = [{ lesson: lesson.id, answers: lesson.quiz.map(q => (q.correct + 1) % q.options.length), date: '2026-12-03T10:00:00Z' }]
  const restored = parseBackup(serialize(data))
  assert.deepEqual(restored.notes[0].tags, ['izin', 'git'])
  assert.equal(restored.notes[0].body, '<script>metin</script>')
  assert.equal(learningHistory(restored)[0].href, '#/laboratuvar/' + lesson.id)
  assert.equal(skillGaps(restored)[0].lesson, lesson.id)
  assert.deepEqual(parseBackup(JSON.stringify({ ...data, activity: undefined })).activity, [])
  assert.throws(() => parseBackup(JSON.stringify({ ...data, activity: [{ kind: 'task', lesson: 'unknown', date: '2026-12-03' }] })))
})
