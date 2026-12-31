import type { AppDB, Difficulty, Liking, Session, SessionKind, Step } from './db'
import type { LessonRef } from './content'
import type { Question } from './content-schema'
import type { Gloss } from './text'
import { dayKey, daysBetween, weekOf } from './dates'
import { newSrs } from './srs'

export const WEEKLY_GOAL = 3
export const MAX_NEW_WORDS = 8

export const STEPS: Record<SessionKind, Step[]> = {
  full: ['review', 'read', 'listen', 'test', 'write', 'feedback'],
  short: ['review', 'read', 'feedback'],
}

/** Próxima lição: a primeira que ainda não teve sessão completa; se todas tiveram, a feita há mais tempo. */
export function pickLesson(lessons: LessonRef[], sessions: Session[]): LessonRef {
  const lastDone = new Map<string, number>()
  for (const s of sessions)
    if (s.kind === 'full' && s.finishedAt)
      lastDone.set(s.lessonId, Math.max(lastDone.get(s.lessonId) ?? 0, s.finishedAt))
  return (
    lessons.find((l) => !lastDone.has(l.lesson.id)) ??
    [...lessons].sort((a, b) => lastDone.get(a.lesson.id)! - lastDone.get(b.lesson.id)!)[0]
  )
}

export function openSession(sessions: Session[], kind: SessionKind, lessons: LessonRef[]) {
  return sessions.find(
    (s) => s.kind === kind && !s.finishedDay && lessons.some((l) => l.lesson.id === s.lessonId),
  )
}

/** Continua a sessão aberta desse tipo ou cria uma nova. Devolve o id. */
export async function startOrResume(db: AppDB, lessons: LessonRef[], kind: SessionKind): Promise<string> {
  return db.transaction('rw', db.sessions, async () => {
    const sessions = await db.sessions.toArray()
    const open = openSession(sessions, kind, lessons)
    if (open) return open.id
    const { book, lesson } = pickLesson(lessons, sessions)
    const shortsDone = sessions.filter((s) => s.kind === 'short' && s.lessonId === lesson.id).length
    const session: Session = {
      id: crypto.randomUUID(),
      kind,
      bookId: book.id,
      lessonId: lesson.id,
      excerpt: kind === 'short' ? shortsDone % lesson.paragraphs.length : null,
      step: 'review',
      startedAt: Date.now(),
      finishedDay: null,
      finishedAt: null,
      tapped: [],
      savedCardIds: [],
      answers: {},
      writing: '',
      liking: null,
      difficulty: null,
    }
    await db.sessions.add(session)
    return session.id
  })
}

export async function nextStep(db: AppDB, session: Session) {
  const steps = STEPS[session.kind]
  const next = steps[steps.indexOf(session.step) + 1]
  if (next) await db.sessions.update(session.id, { step: next })
}
export async function previousStep(db: AppDB, session: Session) {
  const steps = STEPS[session.kind]
  const prev = steps[steps.indexOf(session.step) - 1]
  if (prev) await db.sessions.update(session.id, { step: prev })
}

export async function finishSession(
  db: AppDB,
  id: string,
  liking: Liking,
  difficulty: Difficulty,
  now = new Date(),
) {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(id)
    if (!s || s.finishedDay) return
    await db.sessions.update(id, { liking, difficulty, finishedDay: dayKey(now), finishedAt: now.getTime() })
  })
}

export async function recordTap(db: AppDB, sessionId: string, key: string) {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId)
    if (s && !s.tapped.includes(key)) await db.sessions.update(sessionId, { tapped: [...s.tapped, key] })
  })
}

export const cardId = (lessonId: string, key: string) => `${lessonId}:${key}`

export async function saveWord(
  db: AppDB,
  sessionId: string,
  key: string,
  gloss: Gloss,
  sentence: string,
  surface: string,
  today = dayKey(),
): Promise<'saved' | 'exists' | 'limit'> {
  return db.transaction('rw', db.sessions, db.cards, async () => {
    const s = await db.sessions.get(sessionId)
    if (!s) return 'exists'
    const id = cardId(s.lessonId, key)
    if (await db.cards.get(id)) return 'exists'
    if (s.savedCardIds.length >= MAX_NEW_WORDS) return 'limit'
    await db.cards.add({
      ...gloss,
      ...newSrs(today),
      id,
      sentence,
      surface,
      bookId: s.bookId,
      lessonId: s.lessonId,
      createdDay: today,
    })
    await db.sessions.update(sessionId, { savedCardIds: [...s.savedCardIds, id] })
    return 'saved'
  })
}

/** Apaga o cartão e libera a vaga dele nas sessões ainda abertas. */
export async function removeCard(db: AppDB, id: string) {
  await db.transaction('rw', db.sessions, db.cards, db.reviews, async () => {
    await db.cards.delete(id)
    await db.reviews.where('cardId').equals(id).delete()
    await db.sessions
      .filter((s) => !s.finishedDay && s.savedCardIds.includes(id))
      .modify((s) => {
        s.savedCardIds = s.savedCardIds.filter((c) => c !== id)
      })
  })
}

/** Só a primeira resposta vale. Erro vai para o registro com a categoria. */
export async function answerQuestion(db: AppDB, sessionId: string, q: Question, choice: number, today = dayKey()) {
  await db.transaction('rw', db.sessions, db.errors, async () => {
    const s = await db.sessions.get(sessionId)
    if (!s || q.id in s.answers) return
    await db.sessions.update(sessionId, { answers: { ...s.answers, [q.id]: choice } })
    if (choice !== q.answer)
      await db.errors.add({
        id: crypto.randomUUID(),
        day: today,
        bookId: s.bookId,
        lessonId: s.lessonId,
        questionId: q.id,
        category: q.category,
        prompt: q.prompt,
        chosen: q.options[choice],
        correct: q.options[q.answer],
      })
  })
}

export function weekProgress(sessions: Session[], today = dayKey()) {
  const days = weekOf(today)
  const done = new Set(sessions.map((s) => s.finishedDay).filter((d): d is string => !!d))
  return {
    days: days.map((day) => ({ day, done: done.has(day) })),
    // duas sessões no mesmo dia contam como um dia de estudo
    count: days.filter((d) => done.has(d)).length,
  }
}

export function backupIsLate(sessions: Session[], lastBackupAt: number | null, today = dayKey()): boolean {
  const finished = sessions.filter((s) => s.finishedDay)
  if (!finished.length) return false
  const since = lastBackupAt
    ? dayKey(new Date(lastBackupAt))
    : finished.map((s) => s.finishedDay!).sort()[0]
  return daysBetween(since, today) >= 7
}

export function claudePrompt({ book, lesson }: LessonRef, writing: string): string {
  return `Sou brasileiro, adulto, e estou aprendendo inglês. Meu nível atual é ${lesson.level}.

Acabei de ler este resumo de "${book.title}", de ${book.author} (lição "${lesson.title}"):

"""
${lesson.paragraphs.map((p) => p.join(' ')).join('\n\n')}
"""

O tema de escrita era: ${lesson.writing.prompt}

Minhas frases:

"""
${writing.trim() || '(não escrevi desta vez; me ajude a começar)'}
"""

O que eu quero de você:
1. Corrija minhas frases uma a uma. Mostre a versão corrigida e explique cada erro em português simples, em uma linha, dizendo o tipo do erro (tempo verbal, preposição, falso cognato, ordem das palavras etc.).
2. Mostre como um falante nativo diria a mesma coisa, sem subir muito o nível.
3. Depois, converse comigo em inglês sobre a ideia do livro, passo a passo: faça uma pergunta por vez e espere minha resposta. Use frases curtas, do nível ${lesson.level}, e corrija meus erros importantes antes da próxima pergunta.
4. O ponto de gramática da lição foi "${lesson.grammar.title}". Dê atenção especial a ele.

Comece pela correção.`
}
