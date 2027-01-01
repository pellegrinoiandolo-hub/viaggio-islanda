import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { Crash } from './app/Crash'
import './core/install'
import { boot } from './core/store'
import { applyTheme } from './ui/theme'
import '@fontsource-variable/sofia-sans-semi-condensed/wght.css' // incluso nel sito, così c'è anche senza rete
import './ui/tokens.css'
import './ui/base.css'
import './app/shell.css'

// dopo un aggiornamento del sito una pagina già aperta può chiedere un pezzo che non c'è più: si ricarica, una volta sola al minuto
addEventListener('vite:preloadError', (e) => {
  if (Date.now() - Number(sessionStorage.getItem('vg-reload')) < 6e4) return
  e.preventDefault(); sessionStorage.setItem('vg-reload', String(Date.now())); location.reload()
})
applyTheme()
boot()
createRoot(document.getElementById('root')!).render(<StrictMode><Crash><App /></Crash></StrictMode>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))
