import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, saveSettings, type Settings } from '../lib/db'
import { backupFileName, eraseAll, exportBackup, importBackup, parseBackup, type Backup } from '../lib/backup'
import { useSpeaker, useVoices } from '../lib/speech'
import { NoVoice } from '../session/NoVoice'

const THEMES = [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']] as const
const SIZES = ['Pequena', 'Média', 'Grande', 'Maior', 'Máxima']

export function SettingsScreen({ settings }: { settings: Settings }) {
  const voices = useVoices()
  const speaker = useSpeaker(voices, settings.voiceURI, settings.rate)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    navigator.serviceWorker?.ready.then(() => setOffline(true))
  }, [])

  return (
    <>
      <h1>Ajustes</h1>
      <BackupSection settings={settings} />

      <section>
        <h2>Leitura</h2>
        <fieldset>
          <legend>Tamanho da letra: {SIZES[settings.fontSize]}</legend>
          <input
            type="range" min={0} max={4} step={1} value={settings.fontSize} aria-label="Tamanho da letra"
            onChange={(e) => saveSettings({ fontSize: Number(e.target.value) })}
          />
          <p className="sample reading" lang="en">He worked hard, and people respected him.</p>
        </fieldset>
        <fieldset>
          <legend>Cor da página</legend>
          <div className="choices">
            {THEMES.map(([id, label]) => (
              <button key={id} aria-pressed={settings.theme === id} onClick={() => saveSettings({ theme: id })}>{label}</button>
            ))}
          </div>
        </fieldset>
      </section>

      <section>
        <h2>Voz em inglês</h2>
        {voices === null && <p className="muted">Procurando vozes no aparelho…</p>}
        {voices?.length === 0 && <NoVoice />}
        {!!voices?.length && (
          <>
            <select
              aria-label="Voz" value={settings.voiceURI ?? ''}
              onChange={(e) => saveSettings({ voiceURI: e.target.value || null })}
            >
              <option value="">Escolher a melhor automaticamente ({voices[0].name})</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang}){v.localService ? '' : ', precisa de internet'}</option>
              ))}
            </select>
            <button className="secondary" onClick={() => speaker.speak(['He worked hard, and people respected him.'])}>
              Ouvir um exemplo
            </button>
            {speaker.failed && <NoVoice failed />}
            <p className="muted">
              Para uma voz mais natural no iPhone, abra Ajustes, Acessibilidade, Conteúdo Falado, Vozes, Inglês, e baixe
              uma voz marcada como “Aprimorada” ou “Premium”. Os nomes podem mudar um pouco conforme a versão do iOS.
            </p>
          </>
        )}
      </section>

      <p className="muted">{offline ? 'Pronto para usar sem internet.' : 'Preparando o uso sem internet…'}</p>
    </>
  )
}

function BackupSection({ settings }: { settings: Settings }) {
  // O arquivo fica pronto antes do toque: o iPhone só abre o menu de compartilhar se for na hora.
  const ready = useLiveQuery(() => exportBackup(db))
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<Backup | null>(null)
  const [erasing, setErasing] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const doExport = async () => {
    if (!ready) return
    const now = Date.now()
    // o próprio backup já leva a data dele, para o lembrete continuar certo depois de restaurar
    const current = ready.data.settings[0] ?? settings
    const backup: Backup = {
      ...ready,
      exportedAt: now,
      data: { ...ready.data, settings: [{ ...current, lastBackupAt: now }] },
    }
    const file = new File([JSON.stringify(backup, null, 1)], backupFileName(), { type: 'application/json' })
    const touch = matchMedia('(pointer: coarse)').matches
    try {
      if (touch && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
      } else {
        const url = URL.createObjectURL(file)
        const a = document.createElement('a')
        a.href = url
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 60_000)
      }
      await saveSettings({ lastBackupAt: now })
      setMessage('Backup criado. Confira se o arquivo está onde você escolheu.')
    } catch (e) {
      setMessage(
        (e as Error).name === 'AbortError' ? 'Backup cancelado. Nada foi salvo.' : 'Não consegui criar o arquivo. Tente de novo.',
      )
    }
  }

  const choose = async (file?: File) => {
    setMessage('')
    setPending(null)
    if (!file) return
    try {
      setPending(parseBackup(await file.text()))
    } catch (e) {
      setMessage((e as Error).message)
    }
    if (input.current) input.current.value = ''
  }

  const doImport = async () => {
    if (!pending) return
    try {
      await importBackup(db, pending)
      setMessage('Backup restaurado. Está tudo de volta.')
    } catch {
      setMessage('Não consegui restaurar. Seus dados atuais não foram alterados.')
    }
    setPending(null)
  }

  const done = (b: Backup) => b.data.sessions.filter((s) => s.finishedDay).length
  const summary = (b: Backup) => `${done(b)} sessões feitas e ${b.data.cards.length} palavras`

  return (
    <section>
      <h2>Backup</h2>
      <p>
        Seus dados ficam só neste aparelho. Uma vez por semana, exporte uma cópia e escolha “Salvar em Arquivos”.
      </p>
      <p className="muted">
        {settings.lastBackupAt
          ? `Último backup: ${new Date(settings.lastBackupAt).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`
          : 'Você ainda não fez um backup.'}
      </p>
      <div className="row">
        <button className="primary" disabled={!ready} onClick={doExport}>Exportar backup</button>
        <button className="secondary" onClick={() => input.current?.click()}>Importar backup</button>
        <input ref={input} type="file" accept=".json,application/json" hidden onChange={(e) => choose(e.target.files?.[0])} />
      </div>
      {message && <p className="note" role="status">{message}</p>}

      {pending && (
        <div className="note">
          <p>
            Este backup é de {new Date(pending.exportedAt).toLocaleDateString('pt-BR')} e tem {summary(pending)}. Ele
            vai substituir o que está no app agora{ready ? ` (${summary(ready)})` : ''}.
          </p>
          <div className="row">
            <button className="primary" onClick={doImport}>Substituir</button>
            <button className="link" onClick={() => setPending(null)}>Cancelar</button>
          </div>
        </div>
      )}

      {erasing ? (
        <div className="note">
          <p>Isto apaga suas palavras, sessões e respostas deste aparelho. Sem um backup, não há como recuperar.</p>
          <div className="row">
            <button
              className="secondary danger"
              onClick={async () => {
                await eraseAll(db)
                setErasing(false)
                setMessage('Tudo apagado.')
              }}
            >
              Apagar tudo
            </button>
            <button className="link" onClick={() => setErasing(false)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <button className="link small" onClick={() => { setMessage(''); setErasing(true) }}>Apagar todos os dados</button>
      )}
    </section>
  )
}
