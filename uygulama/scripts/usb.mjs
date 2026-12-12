// USB sürümü: uygulama derlenip başlatıcı programın içine gömülür.
// Çıktı: ../dagitim/Not Defteri/ (oradaki veri klasörüne dokunulmaz).
// Go gerekir (https://go.dev/dl); PATH'te değilse GO=/yol/go npm run usb
import { execFileSync, execSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const yol = p => fileURLToPath(new URL(p, import.meta.url))
const baslatici = yol('../baslatici')
// HEDEF verilirse başka bir klasöre hazırlanır (ör. denemelik paket)
const hedef = process.env.HEDEF ? resolve(process.env.HEDEF) : yol('../../dagitim/Not Defteri')
const go = process.env.GO ?? 'go'

try {
  execFileSync(go, ['version'], { stdio: 'pipe' })
} catch {
  console.error('Go bulunamadı. https://go.dev/dl adresinden kurun ya da GO=/yol/go npm run usb yazın.')
  process.exit(1)
}

await build({ root: yol('..'), build: { outDir: `${baslatici}/web`, emptyOutDir: true, chunkSizeWarningLimit: 2000 } })
execFileSync(go, ['test', './...'], { cwd: baslatici, stdio: 'inherit' })

const { version } = JSON.parse(readFileSync(yol('../package.json')))

mkdirSync(`${hedef}/app`, { recursive: true })
// go build, ELF olmayan (eski betik gibi) bir dosyanın üstüne yazmaz
rmSync(`${hedef}/Not Defteri (Linux).com`, { force: true })
for (const [GOOS, cikti] of [['windows', 'Not Defteri.exe'], ['linux', 'Not Defteri (Linux).com']]) {
  // Windows'ta uygulama penceresinin yanında siyah konsol açılmaz
  execFileSync(go, ['build', '-trimpath', '-ldflags', `-s -w -X main.surum=${version}${GOOS === 'windows' ? ' -H=windowsgui' : ''}`, '-o', `${hedef}/${cikti}`, '.'],
    { cwd: baslatici, stdio: 'inherit', env: { ...process.env, GOOS, GOARCH: 'amd64', CGO_ENABLED: '0' } })
}

// USB bellekte (FAT32/exFAT) chmod +x işe yaramaz; Linux yalnızca .exe/.com/.bat uzantılı dosyaları
// çalıştırılabilir gösterir (showexec). Bu yüzden Linux programı doğrudan "Not Defteri (Linux).com"
// adıyla derlenir (içi ELF). Dosya yöneticisi (Nautilus, Dolphin...) çift tıklamada onu program
// olarak çalıştırır; betik olsaydı metin düzenleyicide açılırdı. İçeriği ELF olduğundan .com adı
// Windows'ta kimsenin açmayacağı bir dosya olarak kalır.
rmSync(`${hedef}/app/not-defteri-linux`, { force: true })
rmSync(`${hedef}/Not Defteri.sh`, { force: true })

const surum = execSync('git log -1 --format=%h', { cwd: yol('..') }).toString().trim()
const tarih = new Date().toLocaleDateString('tr-TR')
writeFileSync(`${hedef}/app/OKU BENİ.txt`, `NOT DEFTERİ ${version} - USB SÜRÜMÜ (${tarih}, ${surum})

KURULUM
  Bu klasörün tamamını USB belleğe kopyalayın. Kurulum ve internet gerekmez.
  İnternet yalnız güncelleme için kullanılır (aşağıda).
  "Not Defteri.exe" Windows, "Not Defteri (Linux).com" Linux içindir. "app" klasörü
  ikisinin ortak dosyalarıdır; silmeyin.

NASIL AÇILIR
  Windows : "Not Defteri.exe" dosyasına çift tıklayın.
            "Windows bilgisayarınızı korudu" uyarısı çıkarsa:
            Ek bilgi > Yine de çalıştır.
  Linux / Pardus : "Not Defteri (Linux).com" dosyasına çift tıklayın.
            Dosya yöneticisi sorarsa "Çalıştır"ı seçin. Açılmazsa bu klasörde
            uçbirim açıp şunu yazın:
            ./"Not Defteri (Linux).com"
            (USB belleklerde chmod +x çalışmaz; gerek de yoktur.)
  Uygulama kendi penceresinde açılır. Bunun için bilgisayardaki Edge, Chrome,
  Chromium ya da Brave kullanılır (Windows'ta Edge hazır gelir). Hiçbiri
  yoksa varsayılan tarayıcının bir sekmesinde açılır.
  Tarayıcı güncel olmalıdır: Edge ya da Chrome 111 veya daha yeni.

NASIL KAPATILIR
  Pencereyi kapatın ya da "Uygulamayı kapat" düğmesine basın. Birkaç saniye
  sonra USB belleği "güvenle kaldır" ile çıkarın.

GÜNCELLEME
  Program internet varsa yeni sürüm olup olmadığına bakar (Ayarlar >
  Güncelleme: her açılışta, günde bir, haftada bir ya da kapalı). Yeni sürüm
  varsa sorar; onaylarsanız indirip kendini yeniler ve yeniden açılır.
  Güncelleme sürerken belleği çıkarmayın. ".veri" klasörüne dokunulmaz.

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

`.replace(/\n/g, '\r\n'))
console.log(`Hazır: ${hedef}`)
