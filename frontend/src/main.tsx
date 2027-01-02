import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerServiceWorker } from './lib/pwa.ts'

registerServiceWorker()
// Antes de desenhar a tela, para o tema valer em todas as páginas, inclusive no celular
document.documentElement.classList.toggle('dark', localStorage.getItem('theme') === 'dark')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
