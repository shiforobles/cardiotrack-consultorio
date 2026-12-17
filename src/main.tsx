import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './base.css'
import ConsultorioApp from './consultorio/ConsultorioApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConsultorioApp />
  </StrictMode>,
)
