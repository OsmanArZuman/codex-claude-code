import test from 'node:test'
import assert from 'node:assert/strict'
import { maxNoteTags, maxTagLength, normalizeTags, tagInputError } from '../src/note-tags.ts'

test('normalizes Turkish tags and deduplicates equivalent input', () => {
  const input = ['  #İZİN, git,  IŞIK ', 'i\u0307zİN, # git', '  KOD   İNCELEME ', '#', '# #KOD İNCELEME']
  assert.deepEqual(normalizeTags(input), ['izin', 'git', 'ışık', 'kod inceleme'])
  assert.deepEqual(normalizeTags(normalizeTags(input)), normalizeTags(input))
  assert.deepEqual(normalizeTags(['I\u0307ZİN', 'İZİN']), ['izin'])
})

test('limits tag counts and lengths without splitting Unicode code points', () => {
  const many = Array.from({ length: maxNoteTags + 1 }, (_, index) => `etiket ${index + 1}`)
  assert.deepEqual(normalizeTags(many), many.slice(0, maxNoteTags))
  assert.match(tagInputError(many.join(',')) ?? '', /En fazla/u)
  const long = '🐱'.repeat(maxTagLength + 1)
  assert.deepEqual(normalizeTags([long]), ['🐱'.repeat(maxTagLength)])
  assert.match(tagInputError(long) ?? '', /karakter/u)
  assert.equal(tagInputError(Array(maxNoteTags + 1).fill('İZİN').join(',')), undefined)
})
