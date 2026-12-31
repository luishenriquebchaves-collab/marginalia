import Dexie, { type EntityTable } from 'dexie'

export interface SrsState {
  /** dia da próxima revisão, AAAA-MM-DD */
  due: string
  lastReview: string | null
  stability: number
  difficulty: number
  scheduledDays: number
  reps: number
  lapses: number
  state: number
}

export interface Card extends SrsState {
  id: string
  term: string
  base?: string
  pt: string
  ipa: string
  pos: string
  falseFriend?: string
  note?: string
  /** frase de onde a palavra veio e o trecho exato a destacar */
  sentence: string
  surface: string
  bookId: string
  lessonId: string
  createdDay: string
}

export interface Review {
  id: string
  cardId: string
  day: string
  rating: number
}

export type SessionKind = 'full' | 'short'
export type Step = 'review' | 'read' | 'listen' | 'test' | 'write' | 'feedback'
export type Liking = 'more' | 'same' | 'less'
export type Difficulty = 'easy' | 'right' | 'hard'

export interface Session {
  id: string
  kind: SessionKind
  bookId: string
  lessonId: string
  /** na sessão curta, qual parágrafo ler */
  excerpt: number | null
  step: Step
  startedAt: number
  finishedDay: string | null
  finishedAt: number | null
  tapped: string[]
  savedCardIds: string[]
  answers: Record<string, number>
  writing: string
  liking: Liking | null
  difficulty: Difficulty | null
}

export interface ErrorEntry {
  id: string
  day: string
  bookId: string
  lessonId: string
  questionId: string
  category: string
  prompt: string
  chosen: string
  correct: string
}

export interface Settings {
  id: 'me'
  theme: 'auto' | 'light' | 'dark'
  fontSize: number
  voiceURI: string | null
  rate: number
  lastBackupAt: number | null
}

export const defaultSettings: Settings = {
  id: 'me',
  theme: 'auto',
  fontSize: 1,
  voiceURI: null,
  rate: 0.85,
  lastBackupAt: null,
}

export class AppDB extends Dexie {
  cards!: EntityTable<Card, 'id'>
  reviews!: EntityTable<Review, 'id'>
  sessions!: EntityTable<Session, 'id'>
  errors!: EntityTable<ErrorEntry, 'id'>
  settings!: EntityTable<Settings, 'id'>
  constructor(name = 'marginalia') {
    super(name)
    this.version(1).stores({
      cards: 'id, due, lessonId',
      reviews: 'id, cardId, day',
      sessions: 'id, finishedDay, startedAt',
      errors: 'id, day, category',
      settings: 'id',
    })
  }
}

export const db = new AppDB()

export async function getSettings(d: AppDB = db): Promise<Settings> {
  return { ...defaultSettings, ...(await d.settings.get('me')) }
}
export async function saveSettings(patch: Partial<Settings>, d: AppDB = db) {
  await d.transaction('rw', d.settings, async () => {
    await d.settings.put({ ...(await getSettings(d)), ...patch, id: 'me' })
  })
}
