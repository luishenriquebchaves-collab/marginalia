import { readFileSync, readdirSync } from 'node:fs'
import { bookSchema, checkBook, dictionarySchema } from '../src/lib/content-schema'

const read = (p: string) => JSON.parse(readFileSync(new URL(`../content/${p}`, import.meta.url), 'utf8'))
const dictionary = dictionarySchema.parse(read('a1-dictionary.json'))
const files = readdirSync(new URL('../content/books/', import.meta.url)).filter((f) => f.endsWith('.json'))
const seen = new Set<string>()
let failed = files.length === 0

for (const file of files) {
  let problems: string[]
  try {
    const parsed = bookSchema.safeParse(read(`books/${file}`))
    problems = parsed.success
      ? checkBook(parsed.data, dictionary)
      : parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
    if (parsed.success)
      for (const id of [parsed.data.id, ...parsed.data.lessons.map((l) => l.id)]) {
        if (seen.has(id)) problems.push(`id já usado em outro lugar: ${id}`)
        seen.add(id)
      }
  } catch (e) {
    problems = [`não é um JSON válido: ${(e as Error).message}`]
  }
  console.log(`${problems.length ? '✗' : '✓'} ${file}`)
  problems.forEach((p) => console.log(`   ${p}`))
  failed ||= problems.length > 0
}
if (failed) process.exit(1)
