// Okulun Excel ders dosyası için ayrı araç: tek bir HTML dosyası, çift tıklayınca açılır.
// Not Defteri programının içinde yer almaz. Çıktı: ../dagitim/Ders Dosyası Aktarıcı.html
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { build } from 'vite'

const yol = p => fileURLToPath(new URL(p, import.meta.url))
const sonuc = await build({
  configFile: false,
  root: yol('../aktarici'),
  base: './',
  plugins: [react()],
  build: { write: false, assetsInlineLimit: 100_000_000, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 2000 },
})
const parcalar = (Array.isArray(sonuc) ? sonuc[0] : sonuc).output
const js = parcalar.filter(p => p.type === 'chunk')
const css = parcalar.filter(p => p.fileName.endsWith('.css'))
let html = parcalar.find(p => p.fileName === 'index.html').source
if (js.length !== 1) throw new Error('Araç tek parça derlenemedi.')
html = html
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/g, '')
  .replace('</head>', () => `<style>${css.map(c => c.source).join('\n')}</style></head>`)
  .replace('</body>', () => `<script type="module">${js[0].code.replaceAll('</script', '<\\/script')}</script></body>`)
mkdirSync(yol('../../dagitim'), { recursive: true })
const hedef = yol('../../dagitim/Ders Dosyası Aktarıcı.html')
writeFileSync(hedef, html)
console.log(`Hazır: ${hedef} (${Math.round(html.length / 1024)} KB)`)
