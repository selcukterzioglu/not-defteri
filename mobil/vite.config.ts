import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Hesaplama kodu ../uygulama/src içinden okunur
  server: { fs: { allow: ['..'] } },
  resolve: {
    alias: { '@ortak': fileURLToPath(new URL('../uygulama/src', import.meta.url)) },
    dedupe: ['react', 'react-dom'],
  },
})
