// USB sürümü: uygulama derlenip başlatıcı programın içine gömülür.
// Çıktı: ../dagitim/Not Defteri/ (oradaki veri klasörüne dokunulmaz).
// Go gerekir (https://go.dev/dl); PATH'te değilse GO=/yol/go npm run usb
import { execFileSync, execSync } from 'node:child_process'
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const yol = p => fileURLToPath(new URL(p, import.meta.url))
const baslatici = yol('../baslatici')
const hedef = yol('../../dagitim/Not Defteri')
const go = process.env.GO ?? 'go'

try {
  execFileSync(go, ['version'], { stdio: 'pipe' })
} catch {
  console.error('Go bulunamadı. https://go.dev/dl adresinden kurun ya da GO=/yol/go npm run usb yazın.')
  process.exit(1)
}

await build({ root: yol('..'), build: { outDir: `${baslatici}/web`, emptyOutDir: true, chunkSizeWarningLimit: 2000 } })
execFileSync(go, ['test', './...'], { cwd: baslatici, stdio: 'inherit' })

mkdirSync(`${hedef}/program`, { recursive: true })
// Önceki tek dosyalık sürümün sayfası kalmasın
rmSync(`${hedef}/Not Defteri.html`, { force: true })
for (const [GOOS, cikti] of [['windows', 'Not Defteri.exe'], ['linux', 'program/not-defteri-linux']]) {
  // Windows'ta uygulama penceresinin yanında siyah konsol açılmaz
  execFileSync(go, ['build', '-trimpath', '-ldflags', `-s -w${GOOS === 'windows' ? ' -H=windowsgui' : ''}`, '-o', `${hedef}/${cikti}`, '.'],
    { cwd: baslatici, stdio: 'inherit', env: { ...process.env, GOOS, GOARCH: 'amd64', CGO_ENABLED: '0' } })
}

// USB bellekte (FAT32) dosyaya çalıştırma izni verilemez; program geçici klasöre kopyalanır
writeFileSync(`${hedef}/Baslat-Linux.sh`, `#!/bin/sh
klasor=$(cd "$(dirname "$0")" && pwd)
gecici=$(mktemp) || exit 1
trap 'rm -f "$gecici"' EXIT
cp "$klasor/program/not-defteri-linux" "$gecici" && chmod 700 "$gecici" && "$gecici" -klasor "$klasor"
`)
chmodSync(`${hedef}/Baslat-Linux.sh`, 0o755)

const surum = execSync('git log -1 --format=%h', { cwd: yol('..') }).toString().trim()
const tarih = new Date().toLocaleDateString('tr-TR')
writeFileSync(`${hedef}/OKU BENİ.txt`, `NOT DEFTERİ ${JSON.parse(readFileSync(yol('../package.json'))).version} - USB SÜRÜMÜ (${tarih}, ${surum})

KURULUM
  Bu klasörün tamamını USB belleğe kopyalayın. Kurulum ve internet gerekmez.

NASIL AÇILIR
  Windows : "Not Defteri.exe" dosyasına çift tıklayın.
            "Windows bilgisayarınızı korudu" uyarısı çıkarsa:
            Ek bilgi > Yine de çalıştır.
  Linux / Pardus : bu klasörde uçbirim açıp şunu yazın:
            sh Baslat-Linux.sh
  Uygulama kendi penceresinde açılır. Bunun için bilgisayardaki Edge, Chrome,
  Chromium ya da Brave kullanılır (Windows'ta Edge hazır gelir). Hiçbiri
  yoksa varsayılan tarayıcının bir sekmesinde açılır.

NASIL KAPATILIR
  Pencereyi kapatın ya da "Uygulamayı kapat" düğmesine basın. Birkaç saniye
  sonra USB belleği "güvenle kaldır" ile çıkarın.

VERİLER NEREDE DURUR
  Bu klasördeki gizli ".veri" klasöründe. Her kullanıcının dosyası ayrıdır.
  ".veri/yedekler" içinde her dosyanın son günlere ait kopyaları tutulur.
  Klasörü görmek için dosya yöneticisinde "gizli dosyaları göster" açılır.
  Buluta yedek: Ayarlar > Yedeği indir; inen dosyayı istediğiniz yere yükleyin.
  Yeni sürüme geçerken ".veri" klasörünü SİLMEYİN.
  Eski sürümün "veri" klasörü ilk açılışta kendiliğinden ".veri" olur.

ŞİFRELEME
  Tüm kullanıcı dosyaları ve yedekler şifrelidir. Kullanıcı eklerken bir dosya
  (kurtarma) anahtarı verilir; kâğıda yazıp bellekten ayrı saklayın.
  Parolalı kullanıcı: en az 8 karakter, büyük harf, küçük harf, özel karakter.
  Parolasız kullanıcının anahtarı programın ayrı bir dosyasında tutulur; USB
  belleği eline geçiren kişi programı açıp bu kullanıcıya girebilir.
  Yedek zip dosyasının parolası dosya anahtarıdır.
  Program silinse de yedekten kurtarma: giriş ekranında "Yedekten oturum aç".
  Kullanıcı adları ve okul adı şifresizdir.
  İndirilen Excel ve PDF çıktıları şifrelenmez.

ESKİ (TEK DOSYALIK) SÜRÜMDEN GEÇİŞ
  Eski sürümde Ayarlar > Yedeği indir; yeni sürümde kullanıcı oluşturup
  Ayarlar > Yedek dosyası seç.
`.replace(/\n/g, '\r\n'))
console.log(`Hazır: ${hedef}`)
