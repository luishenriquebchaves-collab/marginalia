import { useState } from 'react'
import { db } from '../lib/db'
import { answerQuestion } from '../lib/session'
import type { StepProps } from './SessionScreen'

export function TestStep({ session, ref_: { lesson }, next }: StepProps) {
  const { questions } = lesson
  const firstOpen = questions.findIndex((q) => !(q.id in session.answers))
  const [at, setAt] = useState(firstOpen < 0 ? questions.length : firstOpen)

  if (at >= questions.length) {
    const right = questions.filter((q) => session.answers[q.id] === q.answer).length
    return (
      <>
        <h1>{right} de {questions.length} certas</h1>
        <p>{right === questions.length ? 'Tudo certo desta vez.' : 'Os erros ficaram anotados. Eles vão ajudar o app a escolher o que treinar.'}</p>
        <button className="primary wide" onClick={next}>Ir para a escrita</button>
        <button className="link center-block" onClick={() => setAt(0)}>Rever as respostas</button>
      </>
    )
  }

  const q = questions[at]
  const choice = session.answers[q.id]
  const answered = choice !== undefined

  return (
    <>
      <p className="muted">
        Pergunta {at + 1} de {questions.length}, {q.type === 'grammar' ? 'gramática' : 'compreensão'}
      </p>
      <h1 className="question" lang="en">{q.prompt}</h1>
      <div className="options" lang="en">
        {q.options.map((o, i) => {
          const state = !answered ? '' : i === q.answer ? 'right' : i === choice ? 'wrong' : 'off'
          return (
            <button key={o} className={state} disabled={answered} onClick={() => answerQuestion(db, session.id, q, i)}>
              <span>{o}</span>
              {state === 'right' && <em lang="pt-BR">certa</em>}
              {state === 'wrong' && <em lang="pt-BR">sua resposta</em>}
            </button>
          )
        })}
      </div>
      {answered ? (
        <>
          <div className="note" role="status">
            <p><strong>{choice === q.answer ? 'Certo.' : 'Ainda não.'}</strong> {q.explanation}</p>
          </div>
          <button className="primary wide" onClick={() => { setAt(at + 1); window.scrollTo(0, 0) }}>
            {at + 1 < questions.length ? 'Próxima pergunta' : 'Ver o resultado'}
          </button>
        </>
      ) : (
        q.type === 'comprehension' && (
          <details key={q.id}>
            <summary>Rever o texto</summary>
            <div className="reading text" lang="en">
              {lesson.paragraphs.map((p, i) => <p key={i}>{p.join(' ')}</p>)}
            </div>
          </details>
        )
      )}
    </>
  )
}
