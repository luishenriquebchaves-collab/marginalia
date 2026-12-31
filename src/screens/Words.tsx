import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { describeDay } from '../lib/dates'
import { removeCard } from '../lib/session'
import { Marked } from '../session/Marked'

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export function Words() {
  const cards = useLiveQuery(() => db.cards.orderBy('due').toArray())
  const [query, setQuery] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)
  if (!cards) return null
  const q = plain(query.trim())
  const shown = cards.filter((c) => plain(`${c.term} ${c.base ?? ''} ${c.pt}`).includes(q))

  return (
    <>
      <h1>Palavras</h1>
      {cards.length === 0 ? (
        <p className="empty">
          Nenhuma palavra guardada ainda. Durante a leitura, toque em uma palavra e depois em “Guardar”. Ela aparece
          aqui e volta como flashcard no dia seguinte.
        </p>
      ) : (
        <>
          <input
            type="search"
            placeholder="Buscar em inglês ou português"
            aria-label="Buscar palavra"
            autoCapitalize="none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <p className="muted">{cards.length} {cards.length === 1 ? 'palavra guardada' : 'palavras guardadas'}</p>
          {shown.length === 0 && <p className="empty">Nada encontrado para “{query}”.</p>}
          <ul className="words">
            {shown.map((c) => (
              <li key={c.id}>
                <div className="wordline">
                  <strong lang="en">{c.term}</strong>
                  <span className="when">revisar {describeDay(c.due)}</span>
                </div>
                <p>{c.pt}</p>
                <p className="context" lang="en"><Marked sentence={c.sentence} surface={c.surface} /></p>
                {confirming === c.id ? (
                  <p className="row">
                    <button className="link danger" onClick={() => removeCard(db, c.id)}>Remover mesmo</button>
                    <button className="link" onClick={() => setConfirming(null)}>Cancelar</button>
                  </p>
                ) : (
                  <button className="link small" onClick={() => setConfirming(c.id)} aria-label={`Remover ${c.term}`}>
                    Remover
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
