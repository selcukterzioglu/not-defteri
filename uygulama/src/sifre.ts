// Kullanıcı verileri AES-256-GCM ile şifrelenir. Veriyi şifreleyen rastgele anahtar, paroladan ve
// dosya (kurtarma) anahtarından türetilen anahtarlarla ayrı ayrı sarılıp dosyada saklanır. Parolasız
// kullanıcıda parola yerine de dosya anahtarı kullanılır; o anahtar ayrı bir dosyada tutulur (depo.ts).

const TUR = 'not-defteri-sifreli'
const TEKRAR = 600_000
export const EN_KISA_PAROLA = 8

/** Yeni belirlenen parolanın ölçütleri; her biri için sağlanıp sağlanmadığı. */
export const parolaOlcutleri = (parola: string) => [
  { tamam: parola.length >= EN_KISA_PAROLA, ad: `en az ${EN_KISA_PAROLA} karakter` },
  { tamam: /\p{Lu}/u.test(parola), ad: 'bir büyük harf' },
  { tamam: /\p{Ll}/u.test(parola), ad: 'bir küçük harf' },
  { tamam: /[^\p{L}\p{N}\s]/u.test(parola), ad: 'bir özel karakter (! ? * . gibi)' },
]

/** Parolanın eksiği; uygunsa boş. Eski parolalar girişte denetlenmez. */
export function parolaKurali(parola: string) {
  const eksik = parolaOlcutleri(parola).filter(o => !o.tamam).map(o => o.ad)
  return eksik.length ? `Parolada ${eksik.join(', ')} olmalı.` : ''
}

interface Sarili { tuz: string; iv: string; anahtar: string }
interface Baslik {
  tur: typeof TUR; surum: 1; parola: Sarili; kurtarma: Sarili
  /** Dosya anahtarının veri anahtarıyla şifreli kopyası; yedek zip'inin parolası bundan alınır. */
  anahtarKaydi?: { iv: string; kapali: string }
  parolasiz?: true
}
type Zarf = Baslik & { iv: string; veri: string }

/** Açılmış bir kullanıcının bellekte duran şifreleme bilgisi. */
export interface Kilit { anahtar: CryptoKey; ham: Uint8Array<ArrayBuffer>; baslik: Baslik; kurtarma?: string }
export type Yontem = 'parola' | 'kurtarma'

function b64(b: Uint8Array) {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
const coz = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const rastgele = (n: number) => crypto.getRandomValues(new Uint8Array(n))
const metinBayt = (s: string) => new TextEncoder().encode(s)

async function turet(sir: string, tuz: Uint8Array<ArrayBuffer>) {
  const temel = await crypto.subtle.importKey('raw', metinBayt(sir), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: tuz, iterations: TEKRAR }, temel,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
const aes = (ham: Uint8Array<ArrayBuffer>) => crypto.subtle.importKey('raw', ham, 'AES-GCM', false, ['encrypt', 'decrypt'])
const kapa = async (anahtar: CryptoKey, acik: Uint8Array<ArrayBuffer>) => {
  const iv = rastgele(12)
  return { iv: b64(iv), kapali: b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, anahtar, acik))) }
}
const ac = async (anahtar: CryptoKey, iv: string, kapali: string) =>
  new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: coz(iv) }, anahtar, coz(kapali)))

async function sar(sir: string, ham: Uint8Array<ArrayBuffer>): Promise<Sarili> {
  const tuz = rastgele(16)
  const { iv, kapali } = await kapa(await turet(sir, tuz), ham)
  return { tuz: b64(tuz), iv, anahtar: kapali }
}

// Karıştırılan I, O, 0 ve 1 kullanılmaz
const HARFLER = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const dortlu = (s: string) => s.match(/.{1,4}/g)?.join('-') ?? ''
export const kurtarmaUret = () => dortlu([...rastgele(20)].map(b => HARFLER[b % 32]).join(''))
const sadelestir = (yontem: Yontem, sir: string) =>
  yontem === 'kurtarma' ? sir.toUpperCase().replace(/[^A-Z0-9]/g, '') : sir.normalize('NFC')
/** Elle yazılan anahtarın tireli, büyük harfli biçimi. */
export const anahtarBicimi = (sir: string) => dortlu(sadelestir('kurtarma', sir))

/** Dosya anahtarını kilide yazar; önceki anahtarın yerini alır. */
export async function anahtarKaydet(kilit: Kilit, kurtarma: string): Promise<Kilit> {
  const bicimli = anahtarBicimi(kurtarma)
  const sarili = await sar(sadelestir('kurtarma', bicimli), kilit.ham)
  const anahtarKaydi = await kapa(kilit.anahtar, metinBayt(bicimli))
  return { ...kilit, kurtarma: bicimli, baslik: { ...kilit.baslik, kurtarma: sarili, anahtarKaydi, ...(kilit.baslik.parolasiz && { parola: sarili }) } }
}

/** Parola verilmezse parolasız kullanıcının kilidi olur. Anahtar verilmezse yenisi üretilir. */
export async function yeniKilit(parola?: string, anahtar = kurtarmaUret()): Promise<{ kilit: Kilit; kurtarma: string }> {
  const ham = rastgele(32)
  const kurtarma = anahtarBicimi(anahtar)
  const sarili = await sar(sadelestir('kurtarma', kurtarma), ham)
  const baslik: Baslik = {
    tur: TUR, surum: 1, kurtarma: sarili,
    parola: parola ? await sar(sadelestir('parola', parola), ham) : sarili,
    ...(!parola && { parolasiz: true as const }),
  }
  const veriAnahtari = await aes(ham)
  baslik.anahtarKaydi = await kapa(veriAnahtari, metinBayt(kurtarma))
  return { kilit: { anahtar: veriAnahtari, ham, baslik, kurtarma }, kurtarma }
}

/** Yazılanın bu kullanıcının parolası ya da dosya anahtarı olup olmadığı. */
export async function sirDogruMu(kilit: Kilit, sir: string) {
  for (const yontem of ['kurtarma', 'parola'] as const) {
    const s = kilit.baslik[yontem]
    try {
      await ac(await turet(sadelestir(yontem, sir), coz(s.tuz)), s.iv, s.anahtar)
      return true
    } catch { /* öbür yöntem denenir */ }
  }
  return false
}

export const parolaDegistir = async (kilit: Kilit, yeni: string): Promise<Kilit> =>
  ({ ...kilit, baslik: { ...kilit.baslik, parola: await sar(sadelestir('parola', yeni), kilit.ham) } })

export async function sifrele(kilit: Kilit, metin: string) {
  const { iv, kapali } = await kapa(kilit.anahtar, metinBayt(metin))
  return JSON.stringify({ ...kilit.baslik, iv, veri: kapali } satisfies Zarf)
}

export function sifreliMi(metin: string) {
  try {
    return (JSON.parse(metin) as Partial<Zarf>)?.tur === TUR
  } catch {
    return false
  }
}

/** Parola ya da anahtar yanlışsa (veya dosya bozuksa) undefined. */
export async function sifreCoz(metin: string, yontem: Yontem, sir: string) {
  try {
    const { iv, veri, ...baslik } = JSON.parse(metin) as Zarf
    const s = baslik[yontem]
    const ham = await ac(await turet(sadelestir(yontem, sir), coz(s.tuz)), s.iv, s.anahtar)
    const anahtar = await aes(ham)
    const kayit = baslik.anahtarKaydi
    const kurtarma = kayit ? new TextDecoder().decode(await ac(anahtar, kayit.iv, kayit.kapali))
      : yontem === 'kurtarma' ? anahtarBicimi(sir) : undefined
    return { kilit: { anahtar, ham, baslik, kurtarma } as Kilit, metin: new TextDecoder().decode(await ac(anahtar, iv, veri)) }
  } catch {
    return undefined
  }
}

// Anahtar dosyası programa gömülü sözcükle şifrelenir. Dosyaya tek başına bakanı engeller;
// programın kendisini çalıştırabilen ya da inceleyen kişiye karşı koruma sağlamaz.
const GOMULU = 'not-defteri/anahtar-dosyasi/1/q7Wm-2xRk-Lp9c-Ve4t'
const gomuluAnahtar = async () => aes(new Uint8Array(await crypto.subtle.digest('SHA-256', metinBayt(GOMULU))))
export const gomuluSifrele = async (metin: string) => JSON.stringify(await kapa(await gomuluAnahtar(), metinBayt(metin)))
export async function gomuluCoz(dosya: string) {
  const { iv, kapali } = JSON.parse(dosya)
  return new TextDecoder().decode(await ac(await gomuluAnahtar(), iv, kapali))
}
