import { useRef, useState } from 'react'
import { db } from '../lib/db'
import { claudePrompt } from '../lib/session'
import type { StepProps } from './SessionScreen'

export function WriteStep({ session, ref_, next }: StepProps) {
  const { writing } = ref_.lesson
  const [text, setText] = useState(session.writing)
  const [copied, setCopied] = useState<'no' | 'yes' | 'manual'>('no')
  const box = useRef<HTMLTextAreaElement>(null)
  const prompt = claudePrompt(ref_, text)

  const change = (value: string) => {
    setText(value)
    setCopied('no')
    db.sessions.update(session.id, { writing: value })
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied('yes')
    } catch {
      setCopied('manual')
      requestAnimationFrame(() => box.current?.select())
    }
  }

  return (
    <>
      <h1 className="question" lang="en">{writing.prompt}</h1>
      <p className="muted">{writing.promptPt}</p>
      <label htmlFor="writing">Escreva de 2 a 4 frases em inglês. Errar aqui faz parte.</label>
      <textarea id="writing" lang="en" rows={6} value={text} onChange={(e) => change(e.target.value)} />
      <p className="muted">Se travar, comece com:</p>
      <ul className="starters" lang="en">
        {writing.starters.map((s) => <li key={s}>{s}</li>)}
      </ul>

      <button className="secondary wide" onClick={copy}>Discutir com o Claude</button>
      {copied === 'yes' && (
        <div className="note" role="status">
          <p>Texto copiado. Abra o Claude, cole em uma conversa nova e envie. Depois volte aqui para terminar.</p>
          <a className="link" href="https://claude.ai/new" target="_blank" rel="noreferrer">Abrir o Claude</a>
        </div>
      )}
      {copied === 'manual' && (
        <div className="note" role="status">
          <p>O aparelho não deixou copiar sozinho. Selecione o texto abaixo, copie e cole no Claude.</p>
          <textarea ref={box} readOnly rows={5} value={prompt} aria-label="Texto para o Claude" />
        </div>
      )}
      <button className="primary wide" onClick={next}>Terminar</button>
    </>
  )
}
