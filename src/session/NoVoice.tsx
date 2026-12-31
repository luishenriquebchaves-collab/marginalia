export function NoVoice({ failed = false }: { failed?: boolean }) {
  return (
    <div className="note" role="status">
      <p>
        <strong>{failed ? 'O áudio não começou.' : 'Este aparelho não tem voz em inglês.'}</strong>{' '}
        {failed
          ? 'Confira o volume e o modo silencioso, e toque em ouvir de novo. Se continuar, baixe outra voz:'
          : 'O resto do app funciona normalmente. Para ouvir os textos, baixe uma voz:'}{' '}
        no iPhone, abra Ajustes, Acessibilidade, Conteúdo Falado, Vozes, Inglês. Depois feche e abra o app.
      </p>
    </div>
  )
}
