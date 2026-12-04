// Parolalı kullanıcıların verisi AES-256-GCM ile şifrelenir. Veriyi şifreleyen rastgele anahtar,
// paroladan ve kurtarma anahtarından türetilen anahtarlarla ayrı ayrı sarılıp dosyada saklanır.
// Parola da kurtarma anahtarı da hiçbir yere yazılmaz.

const TUR = 'not-defteri-sifreli'
const TEKRAR = 600_000
export const EN_KISA_PAROLA = 8

interface Sarili { tuz: string; iv: string; anahtar: string }
interface Baslik { tur: typeof TUR; surum: 1; parola: Sarili; kurtarma: Sarili }
type Zarf = Baslik & { iv: string; veri: string }

/** Açılmış bir kullanıcının bellekte duran şifreleme bilgisi. */
export interface Kilit { anahtar: CryptoKey; ham: Uint8Array<ArrayBuffer>; baslik: Baslik }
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
function kurtarmaUret() {
  const harfler = [...rastgele(20)].map(b => HARFLER[b % 32]).join('')
  return harfler.match(/.{4}/g)!.join('-')
}
const sadelestir = (yontem: Yontem, sir: string) =>
  yontem === 'kurtarma' ? sir.toUpperCase().replace(/[^A-Z0-9]/g, '') : sir.normalize('NFC')

export async function yeniKilit(parola: string): Promise<{ kilit: Kilit; kurtarma: string }> {
  const ham = rastgele(32)
  const kurtarma = kurtarmaUret()
  const baslik: Baslik = {
    tur: TUR, surum: 1,
    parola: await sar(sadelestir('parola', parola), ham),
    kurtarma: await sar(sadelestir('kurtarma', kurtarma), ham),
  }
  return { kilit: { anahtar: await aes(ham), ham, baslik }, kurtarma }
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

/** Parola ya da kurtarma anahtarı yanlışsa (veya dosya bozuksa) undefined. */
export async function sifreCoz(metin: string, yontem: Yontem, sir: string) {
  try {
    const { iv, veri, ...baslik } = JSON.parse(metin) as Zarf
    const s = baslik[yontem]
    const ham = await ac(await turet(sadelestir(yontem, sir), coz(s.tuz)), s.iv, s.anahtar)
    const anahtar = await aes(ham)
    return { kilit: { anahtar, ham, baslik } as Kilit, metin: new TextDecoder().decode(await ac(anahtar, iv, veri)) }
  } catch {
    return undefined
  }
}
