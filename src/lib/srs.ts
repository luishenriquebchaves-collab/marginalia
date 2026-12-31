import { createEmptyCard, fsrs, Rating, type Card as FsrsCard, type Grade } from 'ts-fsrs'
import type { AppDB, Card, SrsState } from './db'
import { addDays, dayKey, parseDay } from './dates'

export { Rating }
export type { Grade }

// Sem passos de minutos: todo intervalo é de pelo menos 1 dia, pois o app é usado uma vez por dia.
const scheduler = fsrs({ enable_short_term: false, enable_fuzz: false, request_retention: 0.9 })

// O FSRS conta dias em UTC. Usar sempre o meio-dia local faz o dia dele coincidir com o do usuário.
const noon = (day: string) => {
  const d = parseDay(day)
  d.setHours(12)
  return d
}

/** Palavra nova: a primeira revisão é no dia seguinte. */
export function newSrs(today: string): SrsState {
  const c = createEmptyCard(noon(today))
  return {
    due: addDays(today, 1),
    lastReview: null,
    stability: c.stability,
    difficulty: c.difficulty,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    state: c.state,
  }
}

export function schedule(s: SrsState, grade: Grade, today: string): SrsState {
  const card: FsrsCard = {
    ...createEmptyCard(noon(s.due)),
    stability: s.stability,
    difficulty: s.difficulty,
    scheduled_days: s.scheduledDays,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state,
    last_review: s.lastReview ? noon(s.lastReview) : undefined,
  }
  const next = scheduler.next(card, noon(today), grade).card
  const interval = Math.max(1, next.scheduled_days)
  return {
    due: addDays(today, interval),
    lastReview: today,
    stability: next.stability,
    difficulty: next.difficulty,
    scheduledDays: interval,
    reps: next.reps,
    lapses: next.lapses,
    state: next.state,
  }
}

export async function dueCards(db: AppDB, today = dayKey()): Promise<Card[]> {
  return db.cards.where('due').belowOrEqual(today).sortBy('due')
}

export async function reviewCard(db: AppDB, cardId: string, grade: Grade, today = dayKey()) {
  await db.transaction('rw', db.cards, db.reviews, async () => {
    const card = await db.cards.get(cardId)
    if (!card || card.due > today) return // já revisado: um toque duplo não conta duas vezes
    await db.cards.update(cardId, schedule(card, grade, today))
    await db.reviews.add({ id: crypto.randomUUID(), cardId, day: today, rating: grade })
  })
}
