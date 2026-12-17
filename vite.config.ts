import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' para que el build abra igual desde una carpeta o una página privada.
export default defineConfig({ base: './', plugins: [react()] })
