import { beforeEach, expect, test } from 'vitest'
import { AppDB, saveSettings } from '../src/lib/db'
import { allLessons, books, dictionary } from '../src/lib/content'
import { checkBook } from '../src/lib/content-schema'
import { segment } from '../src/lib/text'
import { eraseAll, exportBackup, importBackup, parseBackup } from '../src/lib/backup'
import {
  answerQuestion, backupIsLate, finishSession, MAX_NEW_WORDS, nextStep, removeCard, saveWord, startOrResume, weekProgress,
} from '../src/lib/session'
import { rankVoice } from '../src/lib/speech'

let db: AppDB
beforeEach(() => {
  db = new AppDB(`t-${crypto.randomUUID()}`)
})
const gloss = { term: 'x', pt: 'x', ipa: 'x', pos: 'verbo' }
const finish = async (kind: 'full' | 'short', at: Date) => {
  const id = await startOrResume(db, allLessons, kind)
  await finishSession(db, id, 'more', 'right', at)
  return (await db.sessions.get(id))!
}

test('sessão aberta é retomada na mesma etapa', async () => {
  const id = await startOrResume(db, allLessons, 'full')
  await nextStep(db, (await db.sessions.get(id))!)
  expect(await startOrResume(db, allLessons, 'full')).toBe(id)
  expect((await db.sessions.get(id))!.step).toBe('read')
})

test('lições seguem em ordem e a curta conta sem consumir a lição', async () => {
  const wed = new Date(2027, 0, 6, 6)
  const short = await finish('short', wed)
  expect(short.lessonId).toBe(allLessons[0].lesson.id)
  const full = await finish('full', new Date(2027, 0, 7, 6))
  expect(full.lessonId).toBe(allLessons[0].lesson.id)
  const next = await finish('full', new Date(2027, 0, 8, 6))
  expect(next.lessonId).toBe(allLessons[1].lesson.id)
  await finish('full', new Date(2027, 0, 9, 6))
  expect((await finish('full', new Date(2027, 0, 10, 6))).lessonId).toBe(allLessons[0].lesson.id)
  expect(weekProgress(await db.sessions.toArray(), '2027-01-06').count).toBe(5)
})

test('no máximo 8 palavras novas; remover libera a vaga', async () => {
  const id = await startOrResume(db, allLessons, 'full')
  for (let i = 0; i < MAX_NEW_WORDS; i++) expect(await saveWord(db, id, `w${i}`, gloss, 's', 's')).toBe('saved')
  expect(await saveWord(db, id, 'extra', gloss, 's', 's')).toBe('limit')
  await removeCard(db, `${allLessons[0].lesson.id}:w0`)
  expect(await saveWord(db, id, 'extra', gloss, 's', 's')).toBe('saved')
})

test('erro fica registrado com categoria; segunda resposta não vale', async () => {
  const id = await startOrResume(db, allLessons, 'full')
  const q = allLessons[0].lesson.questions[3]
  await answerQuestion(db, id, q, 0)
  await answerQuestion(db, id, q, q.answer)
  const errors = await db.errors.toArray()
  expect(errors).toHaveLength(1)
  expect(errors[0]).toMatchObject({ category: 'tempo verbal', chosen: 'finded', correct: 'found' })
})

test('exportar, apagar e importar devolve tudo como estava', async () => {
  await saveSettings({ theme: 'dark', fontSize: 3 }, db)
  const id = await startOrResume(db, allLessons, 'full')
  await saveWord(db, id, 'ladder', { ...gloss, falseFriend: 'nota' }, 'frase', 'ladder')
  await answerQuestion(db, id, allLessons[0].lesson.questions[0], 0)
  await finish('full', new Date())
  const before = await exportBackup(db)
  const file = JSON.stringify(before)
  await eraseAll(db)
  expect(await db.cards.count()).toBe(0)
  await importBackup(db, parseBackup(file))
  expect((await exportBackup(db)).data).toEqual(before.data)
})

test('arquivo errado é recusado e não mexe nos dados', async () => {
  await saveSettings({ theme: 'dark' }, db)
  expect(() => parseBackup('oi')).toThrow(/não é um backup/)
  expect(() => parseBackup('{"app":"outro"}')).toThrow(/não é um backup válido/)
  const b = await exportBackup(db)
  const twice = { ...b, data: { ...b.data, reviews: Array(2).fill({ id: 'a', cardId: 'c', day: '2027-01-01', rating: 3 }) } }
  await expect(importBackup(db, twice)).rejects.toThrow()
  expect(await db.settings.count()).toBe(1)
})

test('lembrete de backup aparece depois de 7 dias', async () => {
  const s = [await finish('full', new Date(2027, 0, 6, 6))]
  expect(backupIsLate([], null, '2027-01-20')).toBe(false)
  expect(backupIsLate(s, null, '2027-01-12')).toBe(false)
  expect(backupIsLate(s, null, '2027-01-13')).toBe(true)
  expect(backupIsLate(s, new Date(2027, 0, 12).getTime(), '2027-01-13')).toBe(false)
})

test('conteúdo publicado passa no verificador; conteúdo com falha não', () => {
  for (const b of books) expect(checkBook(b, dictionary)).toEqual([])
  const bad = structuredClone(books[0])
  bad.lessons[0].paragraphs[0][0] = 'Ivan was a zookeeper.'
  expect(checkBook(bad, dictionary).join()).toMatch(/zookeeper/)
})

test('expressão vence a palavra solta e o texto não muda', () => {
  const { lesson } = allLessons[0]
  for (const s of lesson.paragraphs.flat())
    expect(segment(s, lesson.glossary, dictionary, lesson.names).map((x) => x.text).join('')).toBe(s)
  const segs = segment('The house looked like a house.', lesson.glossary, dictionary, [])
  expect(segs.find((s) => s.key === 'looked like')?.gloss?.pt).toMatch(/pareciam/)
})

test('voz boa e local vence voz de efeito', () => {
  const v = (name: string, lang = 'en-US', localService = true) => ({ name, lang, localService })
  const order = [v('Zarvox'), v('Daniel', 'en-GB'), v('Samantha'), v('Ava (Premium)')].sort((a, b) => rankVoice(b) - rankVoice(a))
  expect(order.map((x) => x.name)).toEqual(['Ava (Premium)', 'Samantha', 'Daniel', 'Zarvox'])
})
