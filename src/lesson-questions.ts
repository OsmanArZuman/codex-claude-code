export type LessonQuestion = { text: string; options: string[]; correct: number; explanation: string }

export const q = (text: string, options: string[], correct: number, explanation: string): LessonQuestion =>
  ({ text, options, correct, explanation })

export const tf = (text: string, correct: boolean, explanation: string) =>
  q(text, ['Doğru', 'Yanlış'], correct ? 0 : 1, explanation)
