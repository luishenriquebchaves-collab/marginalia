import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Session, type Settings } from '../lib/db'
import { findLesson, type LessonRef } from '../lib/content'
import { nextStep, previousStep, STEPS } from '../lib/session'
import { useSpeaker, useVoices } from '../lib/speech'
import { ReviewStep } from './ReviewStep'
import { ReadStep } from './ReadStep'
import { ListenStep } from './ListenStep'
import { TestStep } from './TestStep'
import { WriteStep } from './WriteStep'
import { DoneScreen, FeedbackStep } from './FinishSteps'

const LABEL = {
  review: ['Revisão', '5 min'],
  read: ['Leitura', '8 min'],
  listen: ['Escuta', '4 min'],
  test: ['Teste', '4 min'],
  write: ['Escrita', '4 min'],
  feedback: ['Para terminar', '1 min'],
} as const
const SHORT_TIME: Partial<Record<Session['step'], string>> = { review: '4 min', read: '3 min' }

export interface StepProps {
  session: Session
  ref_: LessonRef
  settings: Settings
  speaker: ReturnType<typeof useSpeaker>
  voicesLoading: boolean
  next: () => void
}

export function SessionScreen({ id, settings, onLeave }: { id: string; settings: Settings; onLeave: () => void }) {
  const session = useLiveQuery(() => db.sessions.get(id), [id])
  const voices = useVoices()
  const speaker = useSpeaker(voices, settings.voiceURI, settings.rate)
  const step = session?.step
  const finished = !!session?.finishedDay
  const { stop, setIndex } = speaker
  useEffect(() => {
    window.scrollTo(0, 0)
    stop()
    setIndex(0)
  }, [step, finished, stop, setIndex])

  if (!session) return null
  const ref = findLesson(session.lessonId)
  if (!ref) return null
  if (finished) return <DoneScreen session={session} onLeave={onLeave} />

  const steps = STEPS[session.kind]
  const at = steps.indexOf(session.step)
  const [name, time] = LABEL[session.step]
  const props: StepProps = {
    session, ref_: ref, settings, speaker,
    voicesLoading: voices === null,
    next: () => nextStep(db, session),
  }

  return (
    <div className="session">
      <header>
        <div className="row between">
          <button className="link" onClick={onLeave}>Pausar</button>
          <p><strong>{name}</strong> <span className="muted">{(session.kind === 'short' && SHORT_TIME[session.step]) || time}</span></p>
          {at > 0 ? (
            <button className="link" onClick={() => previousStep(db, session)}>Voltar</button>
          ) : (
            <span className="spacer" />
          )}
        </div>
        <div className="progress" role="img" aria-label={`Etapa ${at + 1} de ${steps.length}`}>
          {steps.map((s, i) => <i key={s} className={i <= at ? 'on' : ''} />)}
        </div>
      </header>
      <main className="page">
        {session.step === 'review' && <ReviewStep {...props} />}
        {session.step === 'read' && <ReadStep {...props} />}
        {session.step === 'listen' && <ListenStep {...props} />}
        {session.step === 'test' && <TestStep {...props} />}
        {session.step === 'write' && <WriteStep {...props} />}
        {session.step === 'feedback' && <FeedbackStep session={session} />}
      </main>
    </div>
  )
}
