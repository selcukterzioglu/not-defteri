// Parolalı zip (WinZip AES-256, AE-2): 7-Zip gibi programlar da açabilir.
import { crc32 } from './xlsxYaz'

export interface ZipGirdisi { ad: string; metin: string; parola?: string }

const bayt = (...alanlar: [number, 2 | 4][]) => alanlar.flatMap(([d, n]) => Array.from({ length: n }, (_, i) => (d >>> (8 * i)) & 255))
const kodla = (s: string) => new TextEncoder().encode(s)
const akit = async (veri: Uint8Array<ArrayBuffer>, islem: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([veri]).stream().pipeThrough(islem)).arrayBuffer())

async function anahtarlar(parola: string, tuz: Uint8Array<ArrayBuffer>) {
  const temel = await crypto.subtle.importKey('raw', kodla(parola), 'PBKDF2', false, ['deriveBits'])
  const t = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-1', salt: tuz, iterations: 1000 }, temel, 66 * 8))
  return {
    aes: await crypto.subtle.importKey('raw', t.slice(0, 32), 'AES-CBC', false, ['encrypt']),
    mac: await crypto.subtle.importKey('raw', t.slice(32, 64), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']),
    denetim: t.slice(64),
  }
}

/** WinZip sayacı küçük uçludur; tarayıcının CTR kipi uymadığından her blok ayrı şifrelenir. */
async function sayacla(aes: CryptoKey, veri: Uint8Array) {
  const cikti = new Uint8Array(veri.length)
  const iv = new Uint8Array(16)
  const blok = async (i: number) => {
    const sayac = new Uint8Array(16)
    new DataView(sayac.buffer).setUint32(0, i + 1, true)
    // İlk bloğu sıfır başlangıçlı CBC, doğrudan AES şifrelemesine eşittir
    const akis = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, aes, sayac))
    for (let k = 0; k < 16 && i * 16 + k < veri.length; k++) cikti[i * 16 + k] = veri[i * 16 + k] ^ akis[k]
  }
  const adet = Math.ceil(veri.length / 16)
  for (let i = 0; i < adet; i += 512) await Promise.all(Array.from({ length: Math.min(512, adet - i) }, (_, k) => blok(i + k)))
  return cikti
}
const imza = async (mac: CryptoKey, veri: Uint8Array<ArrayBuffer>) => new Uint8Array(await crypto.subtle.sign('HMAC', mac, veri)).slice(0, 10)

export async function zipYaz(girdiler: ZipGirdisi[]): Promise<Uint8Array<ArrayBuffer>> {
  const govde: Uint8Array[] = []
  const dizin: Uint8Array[] = []
  let konum = 0
  for (const g of girdiler) {
    const ad = kodla(g.ad)
    const acik = kodla(g.metin)
    let icerik = await akit(acik, new CompressionStream('deflate-raw'))
    let ek: number[] = []
    let crc = crc32(acik)
    if (g.parola) {
      const tuz = crypto.getRandomValues(new Uint8Array(16))
      const a = await anahtarlar(g.parola, tuz)
      const kapali = await sayacla(a.aes, icerik)
      icerik = new Uint8Array([...tuz, ...a.denetim, ...kapali, ...await imza(a.mac, kapali)])
      // AE-2: bütünlüğü imza korur, CRC yazılmaz · 8: şifre altındaki sıkıştırma
      ek = [...bayt([0x9901, 2], [7, 2], [2, 2]), 0x41, 0x45, 3, ...bayt([8, 2])]
      crc = 0
    }
    // 0x800: adlar UTF-8 · 1: şifreli · 99: AES · 0x21: 1 Ocak 1980
    const ortak = bayt([g.parola ? 51 : 20, 2], [g.parola ? 0x801 : 0x800, 2], [g.parola ? 99 : 8, 2], [0, 2], [0x21, 2], [crc, 4], [icerik.length, 4], [acik.length, 4], [ad.length, 2], [ek.length, 2])
    const yerel = new Uint8Array([...bayt([0x04034b50, 4]), ...ortak, ...ad, ...ek])
    dizin.push(new Uint8Array([...bayt([0x02014b50, 4], [51, 2]), ...ortak, ...bayt([0, 2], [0, 2], [0, 2], [0, 4], [konum, 4]), ...ad, ...ek]))
    govde.push(yerel, icerik)
    konum += yerel.length + icerik.length
  }
  const boy = dizin.reduce((t, d) => t + d.length, 0)
  const son = new Uint8Array(bayt([0x06054b50, 4], [0, 4], [girdiler.length, 2], [girdiler.length, 2], [boy, 4], [konum, 4], [0, 2]))
  return new Uint8Array(await new Blob([...govde, ...dizin, son] as BlobPart[]).arrayBuffer())
}

export const zipMi = (veri: Uint8Array) => veri[0] === 0x50 && veri[1] === 0x4b

export interface ZipDosyasi { ad: string; sifreli: boolean; /** Parola yanlışsa ya da girdi bozuksa undefined. */ ac(parola?: string): Promise<string | undefined> }

export function zipOku(veri: Uint8Array<ArrayBuffer>): ZipDosyasi[] {
  const g = new DataView(veri.buffer, veri.byteOffset, veri.byteLength)
  let son = veri.length - 22
  while (son >= 0 && g.getUint32(son, true) !== 0x06054b50) son--
  if (son < 0) return []
  const liste: ZipDosyasi[] = []
  let p = g.getUint32(son + 16, true)
  for (let i = g.getUint16(son + 10, true); i > 0; i--) {
    const bicim = g.getUint16(p + 10, true), boy = g.getUint32(p + 20, true), adBoyu = g.getUint16(p + 28, true)
    const ekBoyu = g.getUint16(p + 30, true), yer = g.getUint32(p + 42, true)
    const ad = new TextDecoder().decode(veri.subarray(p + 46, p + 46 + adBoyu))
    let sikistirma = bicim, guc = 0
    for (let e = p + 46 + adBoyu; e < p + 46 + adBoyu + ekBoyu; e += 4 + g.getUint16(e + 2, true)) {
      if (g.getUint16(e, true) !== 0x9901) continue
      guc = veri[e + 8]
      sikistirma = g.getUint16(e + 9, true)
    }
    const bas = yer + 30 + g.getUint16(yer + 26, true) + g.getUint16(yer + 28, true)
    const ham = veri.slice(bas, bas + boy)
    liste.push({
      ad,
      sifreli: bicim === 99,
      async ac(parola) {
        try {
          let icerik = ham
          if (bicim === 99) {
            if (!parola || guc !== 3) return undefined
            const a = await anahtarlar(parola, ham.slice(0, 16))
            const kapali = ham.slice(18, -10)
            if (ham[16] !== a.denetim[0] || ham[17] !== a.denetim[1]) return undefined
            if ((await imza(a.mac, kapali)).join() !== ham.slice(-10).join()) return undefined
            icerik = await sayacla(a.aes, kapali)
          }
          return new TextDecoder().decode(sikistirma === 8 ? await akit(icerik, new DecompressionStream('deflate-raw')) : icerik)
        } catch {
          return undefined
        }
      },
    })
    p += 46 + adBoyu + ekBoyu + g.getUint16(p + 32, true)
  }
  return liste
}
