import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import '@fontsource-variable/archivo/wdth.css' // fonts ship with the site, so they work offline
import '@fontsource-variable/literata/opsz.css'
import './styles.css'

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)

// Offline support and "install app": the service worker exists only in the built site.
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installEvent = e })
