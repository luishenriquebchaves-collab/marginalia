import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { db, getSettings, type SessionKind } from './lib/db'
import { allLessons } from './lib/content'
import { startOrResume } from './lib/session'
import { Home } from './screens/Home'
import { Words } from './screens/Words'
import { SettingsScreen } from './screens/Settings'
import { SessionScreen } from './session/SessionScreen'

type Tab = 'home' | 'words' | 'settings'
const TABS: [Tab, string][] = [
  ['home', 'Hoje'],
  ['words', 'Palavras'],
  ['settings', 'Ajustes'],
]

export function App() {
  const [tab, setTab] = useState<Tab>('home')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const settings = useLiveQuery(() => getSettings())
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  const theme = settings?.theme
  const fontSize = settings?.fontSize
  useEffect(() => {
    if (theme === undefined || fontSize === undefined) return
    const root = document.documentElement
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      root.dataset.theme = theme === 'auto' ? (media.matches ? 'dark' : 'light') : theme
      root.dataset.size = String(fontSize)
      document
        .querySelector('meta[name=theme-color]')
        ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--paper').trim())
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme, fontSize])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab, sessionId])

  if (!settings) return null
  if (sessionId)
    return <SessionScreen key={sessionId} id={sessionId} settings={settings} onLeave={() => setSessionId(null)} />

  const start = async (kind: SessionKind) => setSessionId(await startOrResume(db, allLessons, kind))

  return (
    <>
      <main className="page">
        {needRefresh && (
          <div className="note">
            <p>Há uma versão nova do app. Seus dados continuam aqui.</p>
            <button className="link" onClick={() => updateServiceWorker(true)}>Atualizar agora</button>
          </div>
        )}
        {tab === 'home' && <Home settings={settings} onStart={start} onBackup={() => setTab('settings')} />}
        {tab === 'words' && <Words />}
        {tab === 'settings' && <SettingsScreen settings={settings} />}
      </main>
      <nav className="tabs" aria-label="Telas">
        {TABS.map(([id, label]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>
    </>
  )
}
