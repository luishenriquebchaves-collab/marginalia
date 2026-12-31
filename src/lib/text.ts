export interface Gloss {
  term: string
  pt: string
  ipa: string
  pos: string
  base?: string
  falseFriend?: string
  note?: string
}
export type Dictionary = Record<string, { pt: string; ipa: string; pos: string }>

export type GlossSource = 'glossary' | 'dictionary' | 'name' | 'missing'

export interface Segment {
  text: string
  /** null = pontuação ou espaço */
  key: string | null
  gloss?: Gloss
  source?: GlossSource
}

const WORD = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g
export const normalize = (w: string) => w.toLowerCase().replace(/’/g, "'")
const withoutPossessive = (w: string) => w.replace(/'s$/, '')

export function words(text: string): string[] {
  return text.match(WORD) ?? []
}

/** Divide a frase em pedaços tocáveis, preferindo a expressão mais longa do glossário. */
export function segment(
  sentence: string,
  glossary: Gloss[],
  dictionary: Dictionary,
  names: string[],
): Segment[] {
  const tokens = [...sentence.matchAll(WORD)].map((m) => ({
    word: normalize(m[0]),
    start: m.index,
    end: m.index + m[0].length,
  }))
  const entries = glossary
    .map((gloss) => ({ gloss, parts: gloss.term.split(' ').map(normalize) }))
    .sort((a, b) => b.parts.length - a.parts.length)
  const nameSet = new Set(names.map(normalize))

  const out: Segment[] = []
  let cursor = 0
  let i = 0
  while (i < tokens.length) {
    const first = tokens[i]
    if (first.start > cursor) out.push({ text: sentence.slice(cursor, first.start), key: null })

    const hit = entries.find(({ parts }) =>
      parts.every((p, k) => {
        const t = tokens[i + k]
        if (!t || (t.word !== p && withoutPossessive(t.word) !== p)) return false
        // uma expressão não atravessa vírgula nem ponto
        return k === 0 || sentence.slice(tokens[i + k - 1].end, t.start).trim() === ''
      }),
    )
    const length = hit ? hit.parts.length : 1
    const end = tokens[i + length - 1].end
    const text = sentence.slice(first.start, end)
    const bare = withoutPossessive(first.word)

    if (hit) {
      out.push({ text, key: normalize(hit.gloss.term), gloss: hit.gloss, source: 'glossary' })
    } else if (nameSet.has(first.word) || nameSet.has(bare)) {
      out.push({
        text,
        key: bare,
        gloss: { term: text, pt: 'nome próprio', ipa: '', pos: 'nome' },
        source: 'name',
      })
    } else {
      const key = Object.hasOwn(dictionary, first.word) ? first.word : bare
      const entry = Object.hasOwn(dictionary, key) ? dictionary[key] : undefined
      out.push(
        entry
          ? { text, key, gloss: { term: key, ...entry }, source: 'dictionary' }
          : { text, key: first.word, source: 'missing' },
      )
    }
    cursor = end
    i += length
  }
  if (cursor < sentence.length) out.push({ text: sentence.slice(cursor), key: null })
  return out
}
