import { z } from 'zod'
import { segment, words, type Dictionary } from './text'

export const ERROR_CATEGORIES = [
  'compreensão',
  'tempo verbal',
  'preposição',
  'falso cognato',
  'ordem das palavras',
  'artigo',
  'pronome',
  'concordância',
  'plural e contáveis',
  'comparação',
  'verbo modal',
  'vocabulário',
] as const

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const

const WORD_RANGE: Record<(typeof LEVELS)[number], [number, number]> = {
  A1: [80, 130],
  A2: [120, 180],
  B1: [200, 300],
  B2: [300, 450],
  C1: [400, 600],
}

const text = z.string().trim().min(1)
const id = z.string().regex(/^[a-z0-9-]+$/)

export const dictionarySchema = z.record(z.string(), z.strictObject({ pt: text, ipa: text, pos: text }))

const glossSchema = z.strictObject({
  term: text,
  pt: text,
  ipa: text,
  pos: z.enum([
    'substantivo', 'verbo', 'adjetivo', 'advérbio', 'pronome', 'preposição',
    'conjunção', 'determinante', 'numeral', 'expressão',
  ]),
  base: text.optional(),
  falseFriend: text.optional(),
  note: text.optional(),
})

const questionSchema = z
  .strictObject({
    id,
    type: z.enum(['comprehension', 'grammar']),
    category: z.enum(ERROR_CATEGORIES),
    prompt: text,
    options: z.array(text).min(3).max(4),
    answer: z.number().int().min(0),
    explanation: text,
  })
  .refine((q) => q.answer < q.options.length, 'answer aponta para uma opção que não existe')
  .refine((q) => new Set(q.options).size === q.options.length, 'opções repetidas')

export const lessonSchema = z.strictObject({
  id,
  title: text,
  level: z.enum(LEVELS),
  names: z.array(text),
  paragraphs: z.array(z.array(text).min(1)).min(1),
  grammar: z.strictObject({
    category: z.enum(ERROR_CATEGORIES),
    title: text,
    explanation: text,
    examples: z.array(z.strictObject({ en: text, pt: text })).min(2),
  }),
  questions: z.array(questionSchema).length(5),
  writing: z.strictObject({ prompt: text, promptPt: text, starters: z.array(text).min(1) }),
  glossary: z.array(glossSchema).min(1),
})

export const bookSchema = z.strictObject({
  id,
  title: text,
  titlePt: text,
  author: text,
  year: z.number().int(),
  publicDomain: z.boolean(),
  sourceNote: text,
  tags: z.array(text).min(1),
  reason: text,
  lessons: z.array(lessonSchema).min(3).max(6),
})

export type Book = z.infer<typeof bookSchema>
export type Lesson = z.infer<typeof lessonSchema>
export type Question = Lesson['questions'][number]

/** Regras que o formato sozinho não garante. Devolve a lista de problemas em português. */
export function checkBook(book: Book, dictionary: Dictionary): string[] {
  const problems: string[] = []
  const lessonIds = new Set<string>()
  for (const lesson of book.lessons) {
    const say = (m: string) => problems.push(`${lesson.id}: ${m}`)
    if (lessonIds.has(lesson.id)) say('id de lição repetido')
    lessonIds.add(lesson.id)

    const sentences = lesson.paragraphs.flat()
    const count = sentences.reduce((n, s) => n + words(s).length, 0)
    const [min, max] = WORD_RANGE[lesson.level]
    if (count < min || count > max) say(`texto com ${count} palavras; ${lesson.level} pede ${min} a ${max}`)

    if (new Set(lesson.questions.map((q) => q.id)).size !== lesson.questions.length) say('pergunta com id repetido')
    const grammar = lesson.questions.filter((q) => q.type === 'grammar')
    if (grammar.length !== 2) say(`tem ${grammar.length} perguntas de gramática; precisa de 2`)
    if (grammar.some((q) => q.category !== lesson.grammar.category))
      say('pergunta de gramática com categoria diferente do ponto da lição')

    const terms = lesson.glossary.map((g) => g.term.toLowerCase())
    const repeated = terms.filter((t, i) => terms.indexOf(t) !== i)
    if (repeated.length) say(`glossário repetido: ${repeated.join(', ')}`)

    const used = new Set<string>()
    const missing = new Set<string>()
    for (const s of sentences)
      for (const seg of segment(s, lesson.glossary, dictionary, lesson.names)) {
        if (seg.source === 'missing') missing.add(seg.text)
        if (seg.source === 'glossary') used.add(seg.key!)
      }
    if (missing.size) say(`palavras sem tradução: ${[...missing].join(', ')}`)
    const unused = terms.filter((t) => !used.has(t))
    if (unused.length) say(`glossário não aparece no texto: ${unused.join(', ')}`)
  }
  return problems
}
