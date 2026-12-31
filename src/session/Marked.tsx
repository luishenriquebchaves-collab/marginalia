/** A frase com a palavra estudada marcada, como quem sublinha o livro. */
export function Marked({ sentence, surface }: { sentence: string; surface: string }) {
  const escaped = surface.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const at = sentence.search(new RegExp(`\\b${escaped}\\b`))
  if (at < 0) return <>{sentence}</>
  return (
    <>
      {sentence.slice(0, at)}
      <mark>{surface}</mark>
      {sentence.slice(at + surface.length)}
    </>
  )
}
