import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { ConfirmProvider } from './components/ConfirmDialog.jsx'
import './styles.css'

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}), { once: true })
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode><ConfirmProvider><App /></ConfirmProvider></React.StrictMode>,
)
