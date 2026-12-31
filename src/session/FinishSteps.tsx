import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Difficulty, type Liking, type Session } from '../lib/db'
import { findLesson } from '../lib/content'
import { describeDay } from '../lib/dates'
import { finishSession, WEEKLY_GOAL, weekProgress } from '../lib/session'

const LIKING: [Liking, string][] = [['more', 'Mais disso'], ['same', 'Tanto faz'], ['less', 'Menos disso']]
const DIFFICULTY: [Difficulty, string][] = [['easy', 'Fácil'], ['right', 'Certo'], ['hard', 'Difícil']]

export function FeedbackStep({ session }: { session: Session }) {
  const [liking, setLiking] = useState<Liking | null>(session.liking)
  const [difficulty, setDifficulty] = useState<Difficulty | null>(session.difficulty)
  return (
    <>
      <h1>Duas perguntas rápidas</h1>
      <fieldset>
        <legend>Gostou do tema?</legend>
        <div className="choices">
          {LIKING.map(([id, label]) => (
            <button key={id} aria-pressed={liking === id} onClick={() => setLiking(id)}>{label}</button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Como estava o nível?</legend>
        <div className="choices">
          {DIFFICULTY.map(([id, label]) => (
            <button key={id} aria-pressed={difficulty === id} onClick={() => setDifficulty(id)}>{label}</button>
          ))}
        </div>
      </fieldset>
      <button
        className="primary wide"
        disabled={!liking || !difficulty}
        onClick={() => liking && difficulty && finishSession(db, session.id, liking, difficulty)}
      >
        Concluir a sessão
      </button>
    </>
  )
}

export function DoneScreen({ session, onLeave }: { session: Session; onLeave: () => void }) {
  const sessions = useLiveQuery(() => db.sessions.toArray())
  const cards = useLiveQuery(() => db.cards.orderBy('due').toArray())
  if (!sessions || !cards) return null
  const week = weekProgress(sessions, session.finishedDay!)
  const questions = findLesson(session.lessonId)?.lesson.questions ?? []
  const right = questions.filter((q) => session.answers[q.id] === q.answer).length
  const saved = session.savedCardIds.length
  return (
    <main className="page done">
      <h1>Sessão concluída</h1>
      <dl>
        <div><dt>Esta semana</dt><dd>{week.count} de {WEEKLY_GOAL} dias</dd></div>
        {session.kind === 'full' && <div><dt>Teste</dt><dd>{right} de {questions.length} certas</dd></div>}
        <div><dt>Palavras novas</dt><dd>{saved || 'nenhuma'}</dd></div>
        {cards[0] && <div><dt>Próxima revisão</dt><dd>{describeDay(cards[0].due)}</dd></div>}
      </dl>
      <button className="primary wide" onClick={onLeave}>Voltar ao início</button>
    </main>
  )
}
