import { beforeEach, expect, test } from 'vitest'
import { AppDB } from '../src/lib/db'
import { addDays, weekOf } from '../src/lib/dates'
import { dueCards, newSrs, Rating, reviewCard, schedule, type Grade } from '../src/lib/srs'
import { saveWord, startOrResume } from '../src/lib/session'
import { allLessons } from '../src/lib/content'

const today = '2027-01-06'
let db: AppDB
beforeEach(() => {
  db = new AppDB(`t-${crypto.randomUUID()}`)
})
const gloss = { term: 'ladder', pt: 'escada', ipa: 'x', pos: 'substantivo' }

test('palavra nova vence no dia seguinte, não antes', async () => {
  const id = await startOrResume(db, allLessons, 'full')
  expect(await saveWord(db, id, 'ladder', gloss, 'He climbed a ladder.', 'ladder', today)).toBe('saved')
  expect(await dueCards(db, today)).toHaveLength(0)
  const due = await dueCards(db, '2027-01-07')
  expect(due).toHaveLength(1)
  expect(due[0].sentence).toBe('He climbed a ladder.')
})

test('quem acerta espera mais; quem erra vê no dia seguinte', () => {
  const first = '2027-01-07'
  const by = (g: Grade) => schedule(newSrs(today), g, first).due
  expect(by(Rating.Again)).toBe('2027-01-08')
  expect(by(Rating.Again) <= by(Rating.Hard)).toBe(true)
  expect(by(Rating.Hard) <= by(Rating.Good)).toBe(true)
  expect(by(Rating.Good) < by(Rating.Easy)).toBe(true)
})

test('intervalos crescem a cada acerto e encolhem depois de um erro', () => {
  let s = newSrs(today)
  let previous = 0
  for (let i = 0; i < 5; i++) {
    s = schedule(s, Rating.Good, s.due)
    expect(s.scheduledDays).toBeGreaterThan(previous)
    previous = s.scheduledDays
  }
  const wrong = schedule(s, Rating.Again, s.due)
  expect(wrong.scheduledDays).toBeLessThan(previous)
  expect(wrong.lapses).toBe(1)
})

test('responder atrasado e certo rende um intervalo maior', () => {
  const s = schedule(newSrs(today), Rating.Good, '2027-01-07')
  const onTime = schedule(s, Rating.Good, s.due)
  const late = schedule(s, Rating.Good, addDays(s.due, 10))
  expect(late.scheduledDays).toBeGreaterThan(onTime.scheduledDays)
})

test('toque duplo na nota conta uma vez só', async () => {
  const id = await startOrResume(db, allLessons, 'full')
  await saveWord(db, id, 'ladder', gloss, 's', 'ladder', today)
  const [card] = await dueCards(db, '2027-01-07')
  await Promise.all([1, 2].map(() => reviewCard(db, card.id, Rating.Good, '2027-01-07')))
  expect(await db.reviews.count()).toBe(1)
  expect(await dueCards(db, '2027-01-07')).toHaveLength(0)
})

test('semana vai de segunda a domingo, inclusive na virada do ano', () => {
  expect(weekOf('2027-01-01')).toEqual([
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
  ])
  expect(weekOf('2027-01-03')[0]).toBe('2026-12-28')
})
