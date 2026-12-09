export const maxNoteTags = 8
export const maxTagLength = 32

export function foldTurkish(value: string) {
  return value.normalize('NFC').toLocaleLowerCase('tr').replace(/i\u0307/gu, 'i')
}

function uniqueTags(values: string[]) {
  const tags = values.flatMap(value => value.split(',')).map(value => foldTurkish(value)
    .replace(/\s+/gu, ' ')
    .replace(/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/gu, '')
    .trim()
    .replace(/^[# ]+/u, ''))
  return [...new Set(tags.filter(Boolean))]
}

export function normalizeTags(values: string[]): string[] {
  const clipped = uniqueTags(values).map(tag => Array.from(tag).slice(0, maxTagLength).join('').trimEnd())
  return [...new Set(clipped)].slice(0, maxNoteTags)
}

export function tagInputError(input: string): string | undefined {
  const tags = uniqueTags([input])
  if (tags.length > maxNoteTags) return `En fazla ${maxNoteTags} etiket ekleyebilirsin.`
  if (tags.some(tag => Array.from(tag).length > maxTagLength)) return `Bir etiket en fazla ${maxTagLength} karakter olabilir.`
  return undefined
}
