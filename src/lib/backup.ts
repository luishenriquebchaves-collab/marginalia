import { z } from 'zod'
import type { AppDB } from './db'
import { dayKey } from './dates'

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const srs = {
  due: day,
  lastReview: day.nullable(),
  stability: z.number(),
  difficulty: z.number(),
  scheduledDays: z.number(),
  reps: z.number(),
  lapses: z.number(),
  state: z.number().int().min(0).max(3),
}

const backupSchema = z.object({
  app: z.literal('marginalia'),
  version: z.literal(1),
  exportedAt: z.number(),
  data: z.object({
    cards: z.array(
      z.object({
        ...srs,
        id: z.string(),
        term: z.string(),
        base: z.string().optional(),
        pt: z.string(),
        ipa: z.string(),
        pos: z.string(),
        falseFriend: z.string().optional(),
        note: z.string().optional(),
        sentence: z.string(),
        surface: z.string(),
        bookId: z.string(),
        lessonId: z.string(),
        createdDay: day,
      }),
    ),
    reviews: z.array(z.object({ id: z.string(), cardId: z.string(), day, rating: z.number() })),
    sessions: z.array(
      z.object({
        id: z.string(),
        kind: z.enum(['full', 'short']),
        bookId: z.string(),
        lessonId: z.string(),
        excerpt: z.number().nullable(),
        step: z.enum(['review', 'read', 'listen', 'test', 'write', 'feedback']),
        startedAt: z.number(),
        finishedDay: day.nullable(),
        finishedAt: z.number().nullable(),
        tapped: z.array(z.string()),
        savedCardIds: z.array(z.string()),
        answers: z.record(z.string(), z.number()),
        writing: z.string(),
        liking: z.enum(['more', 'same', 'less']).nullable(),
        difficulty: z.enum(['easy', 'right', 'hard']).nullable(),
      }),
    ),
    errors: z.array(
      z.object({
        id: z.string(),
        day,
        bookId: z.string(),
        lessonId: z.string(),
        questionId: z.string(),
        category: z.string(),
        prompt: z.string(),
        chosen: z.string(),
        correct: z.string(),
      }),
    ),
    settings: z.array(
      z.object({
        id: z.literal('me'),
        theme: z.enum(['auto', 'light', 'dark']),
        fontSize: z.number().int().min(0).max(4),
        voiceURI: z.string().nullable(),
        rate: z.number().min(0.5).max(1.5),
        lastBackupAt: z.number().nullable(),
      }),
    ),
  }),
})
export type Backup = z.infer<typeof backupSchema>

const tables = (db: AppDB) => [db.cards, db.reviews, db.sessions, db.errors, db.settings]

export async function exportBackup(db: AppDB): Promise<Backup> {
  return db.transaction('r', tables(db), async () => ({
    app: 'marginalia' as const,
    version: 1 as const,
    exportedAt: Date.now(),
    data: {
      cards: await db.cards.toArray(),
      reviews: await db.reviews.toArray(),
      sessions: await db.sessions.toArray(),
      errors: await db.errors.toArray(),
      settings: await db.settings.toArray(),
    },
  }))
}

export function parseBackup(text: string): Backup {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error('Este arquivo não é um backup do app.')
  }
  const result = backupSchema.safeParse(json)
  if (!result.success) throw new Error('Este arquivo não é um backup válido do app, ou está danificado.')
  return result.data
}

/** Troca tudo pelo conteúdo do backup. Se algo falhar no meio, nada muda. */
export async function importBackup(db: AppDB, backup: Backup) {
  await db.transaction('rw', tables(db), async () => {
    await Promise.all(tables(db).map((t) => t.clear()))
    await db.cards.bulkAdd(backup.data.cards)
    await db.reviews.bulkAdd(backup.data.reviews)
    await db.sessions.bulkAdd(backup.data.sessions)
    await db.errors.bulkAdd(backup.data.errors)
    await db.settings.bulkAdd(backup.data.settings)
  })
}

export async function eraseAll(db: AppDB) {
  await db.transaction('rw', tables(db), async () => {
    await Promise.all(tables(db).map((t) => t.clear()))
  })
}

export const backupFileName = (now = new Date()) => `marginalia-backup-${dayKey(now)}.json`
