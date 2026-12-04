// Kurulum istemeyen sürüm: tüm uygulama tek bir HTML dosyasında toplanır ve çift tıklayınca açılır.
// Çıktı: ../dagitim/Not Defteri/
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const yol = p => fileURLToPath(new URL(p, import.meta.url))
const gecici = yol('../dist-usb')
const hedef = yol('../../dagitim/Not Defteri')

await build({
  root: yol('..'),
  base: './',
  resolve: { alias: [{ find: /^\.\/pdfYukle$/, replacement: yol('../src/pdfYukle.usb.ts') }] },
  build: {
    outDir: gecici,
    emptyOutDir: true,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 10000,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})

const oku = p => readFileSync(`${gecici}/${p.replace(/^\.\//, '')}`, 'utf8')
let html = readFileSync(`${gecici}/index.html`, 'utf8')
let betik = ''
html = html.replace(/<script[^>]*\ssrc="([^"]+)"[^>]*><\/script>/g, (_, kaynak) => {
  // Kodun içindeki metinler HTML ayrıştırıcısının etiketi erken kapatmasına yol açmasın
  betik += `<script type="module">${oku(kaynak).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}</script>\n`
  return ''
})
html = html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, kaynak) => `<style>${oku(kaynak)}</style>`)
if (!betik || /\s(src|href)="\.\//.test(html)) throw new Error('Tek dosyaya toplanamayan bağlantı kaldı.')
html = html.replace('</body>', () => `${betik}</body>`)

const surum = execSync('git log -1 --format=%h', { cwd: yol('..') }).toString().trim()
const tarih = new Date().toLocaleDateString('tr-TR')
rmSync(hedef, { recursive: true, force: true })
mkdirSync(hedef, { recursive: true })
writeFileSync(`${hedef}/Not Defteri.html`, html)
writeFileSync(`${hedef}/OKU BENİ.txt`, `NOT DEFTERİ - DENEME SÜRÜMÜ (${tarih}, ${surum})

NASIL AÇILIR
  "Not Defteri.html" dosyasına çift tıklayın. Kurulum ve internet gerekmez.
  Güncel bir Chrome, Edge, Brave ya da Firefox yeterlidir.
  İlk açılışta adınızı yazıp giriş yapın.
  Denemek için: Ayarlar > Deneme verisi yükle (uydurma örnek sınıf ve ders).

VERİLER NEREDE DURUR
  Girdikleriniz bu dosyaya ya da USB belleğe DEĞİL, açtığınız bilgisayarın
  tarayıcısına kaydedilir. USB belleği başka bilgisayara takınca veriler gelmez.
  Taşımak ya da saklamak için: Ayarlar > Yedeği indir; diğer bilgisayarda
  Ayarlar > Yedek dosyası seç.
  Tarayıcı verileri temizlenirse girilenler silinir. Gizli pencerede açmayın.
  Dosyayı başka klasöre taşırsanız ya da adını değiştirirseniz bazı tarayıcılar
  eski verileri göstermeyebilir; önce yedek alın.

DİKKAT
  Bu bir deneme sürümüdür. Gerçek öğrenci bilgisi girmeyin.
  Şifre yoktur: aynı bilgisayarı kullanan herkes profilleri açabilir.

GÖRÜŞ BİLDİRİRKEN
  Ne yaptığınızı, ne beklediğinizi, ne olduğunu yazın; ekran görüntüsü ekleyin.
`.replace(/\n/g, '\r\n'))
rmSync(gecici, { recursive: true, force: true })
console.log(`Hazır: ${hedef}`)
