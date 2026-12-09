import assert from 'node:assert/strict'
import test from 'node:test'
import { measure, practices, questions, subjects, unknown, validAnswers, type PracticeId } from '../src/placement.ts'

const stamp = '2026-12-03T10:00:00Z'
const bankAnswers = Object.fromEntries(questions.map(q => [q.id, q.correct]))
const miss = (...ids: string[]) => ({ ...bankAnswers, ...Object.fromEntries(ids.map(id => [id, unknown])) })
const proof = (id: PracticeId) => ({ version: practices[id].version, date: stamp, answers: Object.fromEntries(practices[id].questions.map(q => [q.id, q.correct])) })
const evidence = { advanced: proof('advanced'), expert: proof('expert') }

test('the 20 questions cover six topics and 8/6/6 difficulty quotas', () => {
  assert.equal(questions.length, 20)
  assert.equal(new Set(questions.map(q => q.id)).size, 20)
  assert.deepEqual(measure(bankAnswers, {}).byDifficulty.map(q => q.correct), [8, 6, 6])
  assert.equal(measure(bankAnswers, {}).bySubject.length, subjects.length)
  assert.ok(questions.every(q => q.options[q.correct] && q.explanation))
  assert.equal(validAnswers(bankAnswers, questions, true), true)
})

test('high totals cannot bypass foundational difficulty and topic thresholds', () => {
  const high = measure(miss('codex-scope', 'git-branch', 'git-commit'), evidence)
  assert.equal(high.total, 17)
  assert.equal(high.recommended, 1)
  assert.equal(measure(miss('codex-scope', 'codex-report'), evidence).recommended, 1)
  const basic = miss('git-commit','software-event','git-review','software-bug', ...questions.filter(q => q.difficulty === 'Zor').map(q => q.id))
  assert.deepEqual(measure(basic, {}).byDifficulty.map(q => q.correct), [6, 4, 0])
  assert.equal(measure(basic, {}).recommended, 2)
})

test('advanced and expert placement require both scores and validated practice', () => {
  assert.equal(measure(bankAnswers, {}).recommended, 2)
  assert.equal(measure(bankAnswers, {}).pending, 'advanced')
  assert.equal(measure(bankAnswers, { advanced: { ...evidence.advanced, version: 0 } }).recommended, 2)
  assert.equal(measure(bankAnswers, { advanced: { ...evidence.advanced, answers: {} } }).recommended, 2)
  assert.equal(measure(bankAnswers, { expert: evidence.expert }).recommended, 2)
  const advanced = miss('codex-report','codex-permission','claude-unexpected','git-hidden-changes')
  assert.equal(measure(advanced, evidence).recommended, 2)
  const advancedMinimum = miss('codex-report','claude-unexpected','git-hidden-changes','software-regression')
  assert.deepEqual(measure(advancedMinimum, evidence).byDifficulty.map(q => q.correct), [8, 5, 3])
  assert.equal(measure(advancedMinimum, evidence).recommended, 3)
  assert.equal(measure(bankAnswers, { advanced: evidence.advanced }).pending, 'expert')
  assert.equal(measure(miss('terminal-test-code'), evidence).recommended, 4)
  assert.equal(measure(miss('terminal-test-code', 'git-hidden-changes'), evidence).recommended, 3)
})

test('unknown answers are valid, distinct from unanswered, and score zero', () => {
  const allUnknown = Object.fromEntries(questions.map(q => [q.id, unknown]))
  assert.equal(validAnswers(allUnknown, questions, true, true), true)
  assert.equal(validAnswers({}, questions, true, true), false)
  assert.equal(measure(allUnknown, {}).unknown, 20)
  assert.equal(measure(allUnknown, {}).recommended, 1)
})
