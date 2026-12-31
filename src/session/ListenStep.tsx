import { useEffect, useMemo, useRef } from 'react'
import { saveSettings } from '../lib/db'
import { NoVoice } from './NoVoice'
import type { StepProps } from './SessionScreen'

const SPEEDS = [
  [0.6, 'Bem lenta'],
  [0.75, 'Lenta'],
  [0.85, 'Calma'],
  [1, 'Normal'],
] as const

export function ListenStep({ ref_: { lesson }, settings, speaker, voicesLoading, next }: StepProps) {
  const sentences = useMemo(() => lesson.paragraphs.flat(), [lesson])
  const current = useRef<HTMLSpanElement>(null)
  const { index, playing } = speaker

  useEffect(() => {
    if (playing) current.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [index, playing])

  const go = (i: number) => {
    const to = Math.max(0, Math.min(sentences.length - 1, i))
    if (playing) speaker.speak(sentences, to)
    else speaker.setIndex(to)
  }

  let n = -1
  return (
    <div className="step with-player">
      <h1 lang="en">{lesson.title}</h1>
      {!voicesLoading && !speaker.available && <NoVoice />}
      {speaker.failed && <NoVoice failed />}
      {speaker.available && (
        <p className="muted">Ouça e acompanhe. Toque em uma frase para ouvir a partir dela.</p>
      )}
      <div className="reading text" lang="en">
        {lesson.paragraphs.map((p, pi) => (
          <p key={pi}>
            {p.map((s) => {
              const i = ++n
              const on = i === index && speaker.available
              return (
                <span key={i}>
                  <span
                    ref={on ? current : undefined}
                    className={on ? 'now' : ''}
                    aria-current={on || undefined}
                    onClick={() => speaker.speak(sentences, i)}
                  >
                    {s}
                  </span>{' '}
                </span>
              )
            })}
          </p>
        ))}
      </div>
      <button className="primary wide" onClick={next}>Ir para o teste</button>

      {speaker.available && (
        <div className="player">
          <div className="row between">
            <button className="secondary" onClick={() => go(index - 1)} aria-label="Frase anterior">Anterior</button>
            <button className="primary play" onClick={() => (playing ? speaker.stop() : speaker.speak(sentences, index))}>
              {playing ? 'Pausar' : 'Ouvir'}
            </button>
            <button className="secondary" onClick={() => go(index + 1)} aria-label="Próxima frase">Próxima</button>
          </div>
          <div className="choices" role="group" aria-label="Velocidade">
            {SPEEDS.map(([rate, label]) => (
              <button
                key={rate}
                aria-pressed={settings.rate === rate}
                onClick={() => {
                  saveSettings({ rate })
                  if (playing) speaker.speak(sentences, index, rate)
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
