import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Yazılması bitmemiş dosyanın okunup önbellekte kalmasını önler
  server: { watch: { awaitWriteFinish: { stabilityThreshold: 200 } } },
})
