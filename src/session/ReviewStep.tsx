import { useEffect, useState } from 'react'
import { db, type Card } from '../lib/db'
import { dayKey, describeDay } from '../lib/dates'
import { dueCards, Rating, reviewCard, schedule, type Grade } from '../lib/srs'
import { Marked } from './Marked'
import type { StepProps } from './SessionScreen'

const GRADES: [Grade, string][] = [
  [Rating.Again, 'Errei'],
  [Rating.Hard, 'Difícil'],
  [Rating.Good, 'Lembrei'],
  [Rating.Easy, 'Fácil'],
]
const LIMIT = { full: 20, short: 12 }

export function ReviewStep({ session, speaker, next }: StepProps) {
  const [queue, setQueue] = useState<{ card: Card; graded: boolean }[] | null>(null)
  const [total, setTotal] = useState(0)
  const [waiting, setWaiting] = useState(0)
  const [shown, setShown] = useState(false)
  const today = dayKey()

  useEffect(() => {
    let alive = true
    dueCards(db, dayKey()).then((cards) => {
      if (!alive) return
      const now = cards.slice(0, LIMIT[session.kind])
      setQueue(now.map((card) => ({ card, graded: false })))
      setTotal(now.length)
      setWaiting(cards.length - now.length)
    })
    return () => {
      alive = false
    }
  }, [session.kind])

  if (!queue) return null
  if (queue.length === 0)
    return (
      <>
        <h1>{total ? 'Revisão feita' : 'Nada para revisar hoje'}</h1>
        <p>
          {total
            ? waiting
              ? `Você revisou ${total}. As outras ${waiting} ficam para a próxima sessão.`
              : 'Você passou por todas as palavras de hoje.'
            : 'As palavras que você guardar na leitura aparecem aqui a partir de amanhã, sempre com a frase de onde vieram.'}
        </p>
        <button className="primary wide" onClick={next}>Ir para a leitura</button>
      </>
    )

  const { card, graded } = queue[0]
  const advance = (repeat: boolean) => {
    speaker.stop()
    setShown(false)
    const [first, ...rest] = queue
    setQueue(repeat ? [...rest, { ...first, graded: true }] : rest)
  }
  const grade = async (g: Grade) => {
    advance(g === Rating.Again)
    await reviewCard(db, card.id, g)
  }

  return (
    <>
      <p className="muted">{queue.length === 1 ? 'Último cartão' : `Faltam ${queue.length} cartões`}</p>
      <article className="flashcard">
        <p className="reading" lang="en"><Marked sentence={card.sentence} surface={card.surface} /></p>
        {speaker.available && (
          <button className="link" onClick={() => speaker.speak([card.sentence])}>Ouvir a frase</button>
        )}
        {shown && (
          <div className="back">
            <p className="translation">{card.pt}</p>
            <p className="muted">
              <span lang="en">{card.term}</span> <span className="ipa">/{card.ipa}/</span> {card.pos}
              {card.base && card.base !== card.term && <>, de <em lang="en">{card.base}</em></>}
            </p>
            {card.falseFriend && <p className="false-friend"><strong>Falso cognato.</strong> {card.falseFriend}</p>}
            {card.note && <p>{card.note}</p>}
          </div>
        )}
      </article>

      {!shown ? (
        <>
          <p className="center">O que significa a parte marcada?</p>
          <button className="primary wide" onClick={() => setShown(true)}>Mostrar a resposta</button>
        </>
      ) : graded ? (
        <div className="grades two">
          <button onClick={() => advance(true)}>Ainda não</button>
          <button onClick={() => advance(false)}>Agora sim</button>
        </div>
      ) : (
        <div className="grades">
          {GRADES.map(([g, label]) => (
            <button key={g} onClick={() => grade(g)}>
              {label}
              <small>{describeDay(schedule(card, g, today).due, today)}</small>
            </button>
          ))}
        </div>
      )}
    </>
  )
}
