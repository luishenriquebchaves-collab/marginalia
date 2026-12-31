import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { dictionary } from '../lib/content'
import { segment, type Segment } from '../lib/text'
import { cardId, MAX_NEW_WORDS, recordTap, removeCard, saveWord } from '../lib/session'
import { NoVoice } from './NoVoice'
import type { StepProps } from './SessionScreen'

interface Picked {
  seg: Segment
  sentence: string
  at: string
}

export function ReadStep({ session, ref_: { book, lesson }, speaker, voicesLoading, next }: StepProps) {
  const [picked, setPicked] = useState<Picked | null>(null)
  const [full, setFull] = useState(false)
  const saved = useLiveQuery(() => db.cards.where('lessonId').equals(lesson.id).primaryKeys(), [lesson.id])
  const paragraphs = useMemo(
    () =>
      (session.excerpt === null ? lesson.paragraphs : [lesson.paragraphs[session.excerpt]]).map((p) =>
        p.map((sentence) => ({ sentence, segs: segment(sentence, lesson.glossary, dictionary, lesson.names) })),
      ),
    [lesson, session.excerpt],
  )

  const pick = (p: Picked, el: HTMLElement) => {
    setPicked(p)
    setFull(false)
    recordTap(db, session.id, p.seg.key!)
    // se a ficha for cobrir a palavra, sobe o texto
    requestAnimationFrame(() => {
      const sheet = document.querySelector('.sheet')?.getBoundingClientRect()
      const word = el.getBoundingClientRect()
      if (sheet && word.bottom > sheet.top - 12) window.scrollBy({ top: word.bottom - sheet.top + 40 })
    })
  }

  const g = picked?.seg.gloss
  const pickedId = picked ? cardId(lesson.id, picked.seg.key!) : ''
  const isSaved = !!saved?.includes(pickedId)

  const toggle = async () => {
    if (!picked || !g) return
    if (isSaved) return removeCard(db, pickedId)
    const result = await saveWord(db, session.id, picked.seg.key!, g, picked.sentence, picked.seg.text)
    setFull(result === 'limit')
  }

  return (
    <div className={picked ? 'step with-sheet' : 'step'}>
      <p className="author">{book.author}, <span lang="en">{book.title}</span></p>
      <h1 lang="en">{lesson.title}</h1>
      {session.excerpt !== null && (
        <p className="muted">Um trecho: parte {session.excerpt + 1} de {lesson.paragraphs.length}.</p>
      )}
      <p className="muted">
        Toque em qualquer palavra para ver o que ela quer dizer. {session.savedCardIds.length} de {MAX_NEW_WORDS} guardadas.
      </p>

      <div className="reading text" lang="en">
        {paragraphs.map((p, pi) => (
          <p key={pi}>
            {p.map(({ sentence, segs }, si) => (
              <span key={si}>
                {segs.map((seg, k) => {
                  if (!seg.key) return seg.text
                  const at = `${pi}-${si}-${k}`
                  const choose = (el: HTMLElement) => pick({ seg, sentence, at }, el)
                  return (
                    <span
                      key={k}
                      role="button"
                      tabIndex={0}
                      className={`w ${picked?.at === at ? 'picked' : ''} ${saved?.includes(cardId(lesson.id, seg.key)) ? 'saved' : ''}`}
                      onClick={(e) => choose(e.currentTarget)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          choose(e.currentTarget)
                        }
                      }}
                    >
                      {seg.text}
                    </span>
                  )
                })}{' '}
              </span>
            ))}
          </p>
        ))}
      </div>

      {session.kind === 'short' ? (
        <>
          {speaker.available && (
            <button className="secondary wide" onClick={() => (speaker.playing ? speaker.stop() : speaker.speak(paragraphs.flat().map((s) => s.sentence)))}>
              {speaker.playing ? 'Parar o áudio' : 'Ouvir o trecho'}
            </button>
          )}
          {!voicesLoading && !speaker.available && <NoVoice />}
        </>
      ) : (
        <aside className="grammar">
          <p className="muted">Ponto de gramática</p>
          <h2>{lesson.grammar.title}</h2>
          <p>{lesson.grammar.explanation}</p>
          <ul>
            {lesson.grammar.examples.map((e) => (
              <li key={e.en}><strong lang="en">{e.en}</strong><span>{e.pt}</span></li>
            ))}
          </ul>
        </aside>
      )}
      {speaker.failed && <NoVoice failed />}
      <p className="muted source">{book.sourceNote}</p>
      <button className="primary wide" onClick={next}>{session.kind === 'short' ? 'Terminar' : 'Ir para a escuta'}</button>

      {picked && g && (
        <div className="sheet" role="dialog" aria-label={`Significado de ${picked.seg.text}`}>
          <div className="row between top">
            <p className="translation">{g.pt}</p>
            <button className="link" onClick={() => setPicked(null)}>Fechar</button>
          </div>
          <p className="muted">
            <strong lang="en">{picked.seg.text}</strong> {g.ipa && <span className="ipa">/{g.ipa}/</span>}{' '}
            {picked.seg.source !== 'name' && g.pos}
            {g.base && g.base !== g.term && <>, de <em lang="en">{g.base}</em></>}
            {picked.seg.source === 'dictionary' && ' (sentido geral)'}
          </p>
          {g.falseFriend && <p className="false-friend"><strong>Falso cognato.</strong> {g.falseFriend}</p>}
          {g.note && <p>{g.note}</p>}
          <div className="row">
            {speaker.available && (
              <button className="secondary" onClick={() => speaker.speak([picked.seg.text])}>Ouvir</button>
            )}
            {picked.seg.source !== 'name' && (
              <button className={isSaved ? 'secondary' : 'primary'} aria-pressed={isSaved} onClick={toggle}>
                {isSaved ? 'Guardada (tocar para tirar)' : 'Guardar'}
              </button>
            )}
          </div>
          {full && !isSaved && (
            <p role="status">Você já guardou {MAX_NEW_WORDS} palavras nesta sessão, que é o máximo. Para guardar esta, tire outra.</p>
          )}
        </div>
      )}
    </div>
  )
}
