import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

/** Her derlemeyi ayırt eden numara: tarih, saat ve (varsa) depo sürümü. */
function yapimNo() {
  const s = new Date()
  const iki = (n: number) => String(n).padStart(2, '0')
  const an = `${s.getFullYear()}${iki(s.getMonth() + 1)}${iki(s.getDate())}.${iki(s.getHours())}${iki(s.getMinutes())}${iki(s.getSeconds())}`
  try {
    return `${an}-${execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()}`
  } catch {
    return an
  }
}

export default defineConfig({
  plugins: [react()],
  define: { __SURUM__: JSON.stringify(version), __YAPIM__: JSON.stringify(yapimNo()) },
  // Yazılması bitmemiş dosyanın okunup önbellekte kalmasını önler
  server: { watch: { awaitWriteFinish: { stabilityThreshold: 200 } } },
})
