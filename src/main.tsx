import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

// Pede ao navegador para não apagar os dados quando faltar espaço.
navigator.storage?.persist?.().catch(() => {})
createRoot(document.getElementById('root')!).render(<App />)
