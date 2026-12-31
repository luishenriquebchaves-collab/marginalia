import { useLiveQuery } from 'dexie-react-hooks'
import { db, type SessionKind, type Settings } from '../lib/db'
import { allLessons, findLesson } from '../lib/content'
import { dayKey, parseDay } from '../lib/dates'
import { dueCards } from '../lib/srs'
import { backupIsLate, openSession, pickLesson, WEEKLY_GOAL, weekProgress } from '../lib/session'

const LETTERS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
const installed =
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function Home({ settings, onStart, onBackup }: {
  settings: Settings
  onStart: (kind: SessionKind) => void
  onBackup: () => void
}) {
  const today = dayKey()
  const sessions = useLiveQuery(() => db.sessions.toArray())
  const due = useLiveQuery(() => dueCards(db, today), [today])
  if (!sessions || !due) return null

  const week = weekProgress(sessions, today)
  const openFull = openSession(sessions, 'full', allLessons)
  const openShort = openSession(sessions, 'short', allLessons)
  const { book, lesson, index } = (openFull && findLesson(openFull.lessonId)) || pickLesson(allLessons, sessions)
  const again = sessions.some((s) => s.kind === 'full' && s.finishedDay && s.lessonId === lesson.id)
  const doneToday = sessions.some((s) => s.finishedDay === today)
  const date = parseDay(today).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <>
      <p className="date">{date}</p>

      {isIOS && !installed && (
        <div className="note">
          <p>
            <strong>Instale antes de começar.</strong> No Safari, toque em Compartilhar (o quadrado com a seta; em
            iPhones mais novos, toque antes em •••) e depois em “Adicionar à Tela de Início”. O que você fizer aqui no
            Safari não passa para o app instalado.
          </p>
        </div>
      )}

      <section className="titlepage">
        <p className="author">{book.author}</p>
        <h1 lang="en">{book.title}</h1>
        <p className="chapter">
          Lição {index + 1} de {book.lessons.length}: <span lang="en">{lesson.title}</span>
        </p>
        {again && <p className="muted">Você já leu todas as lições. Esta é uma releitura, até chegarem novas.</p>}
      </section>

      {doneToday && <p className="done-line">Sessão de hoje feita.</p>}
      <button className={doneToday && !openFull ? 'secondary wide' : 'primary wide'} onClick={() => onStart('full')}>
        {openFull ? 'Continuar a sessão' : doneToday ? 'Fazer mais uma sessão' : 'Começar a sessão de hoje'}
      </button>
      <p className="muted center">
        {due.length
          ? `Cerca de 25 minutos, com ${due.length} ${due.length === 1 ? 'palavra' : 'palavras'} para revisar`
          : 'Cerca de 25 minutos'}
      </p>
      <button className="link center-block" onClick={() => onStart('short')}>
        {openShort ? 'Continuar a sessão curta' : 'Dia corrido? Faça a de 8 minutos'}
      </button>

      <section className="week" aria-label="Esta semana">
        <h2>Esta semana</h2>
        <ol>
          {week.days.map((d, i) => (
            <li key={d.day} className={`${d.done ? 'done' : ''} ${d.day === today ? 'today' : ''}`}>
              <span aria-hidden>{LETTERS[i]}</span>
              <i aria-hidden>{d.done ? '✓' : ''}</i>
              <span className="sr">
                {parseDay(d.day).toLocaleDateString('pt-BR', { weekday: 'long' })}: {d.done ? 'feito' : 'sem sessão'}
              </span>
            </li>
          ))}
        </ol>
        <p>
          {week.count >= WEEKLY_GOAL
            ? `Meta da semana cumprida: ${week.count} dias.`
            : `${week.count} de ${WEEKLY_GOAL} dias. Seu plano: quarta, quinta e mais um (terça ou sexta).`}
        </p>
      </section>

      {backupIsLate(sessions, settings.lastBackupAt, today) && (
        <div className="note">
          <p>Já faz uma semana desde a última cópia dos seus dados. Leva dez segundos.</p>
          <button className="link" onClick={onBackup}>Fazer o backup</button>
        </div>
      )}
    </>
  )
}
