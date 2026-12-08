// Telefonla eşitleme: bilgisayarın gösterdiği QR'daki tek kullanımlık sır iki tarafta da şifreleme
// anahtarıdır. Telefon QR'ı okuyup bekler, bilgisayarın başlatıcısı ağda onu bulur ve her seferinde
// şifreli tek satır gönderip şifreli tek satır alır.

const ONEK = 'NDE1:'

const b64 = (b: Uint8Array) => {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
const coz = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))

export const yeniSir = () => ONEK + b64(crypto.getRandomValues(new Uint8Array(32)))

/** Okutulan QR Not Defteri'nin eşitleme kodu değilse undefined. */
export async function sifreleyici(qr: string) {
  if (!qr.startsWith(ONEK)) return undefined
  let anahtar: CryptoKey
  try {
    const ham = coz(qr.slice(ONEK.length))
    if (ham.length !== 32) return undefined
    anahtar = await crypto.subtle.importKey('raw', ham, 'AES-GCM', false, ['encrypt', 'decrypt'])
  } catch {
    return undefined
  }
  return {
    async kapa(ileti: unknown) {
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const kapali = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, anahtar, new TextEncoder().encode(JSON.stringify(ileti))))
      const hepsi = new Uint8Array(12 + kapali.length)
      hepsi.set(iv)
      hepsi.set(kapali, 12)
      return b64(hepsi)
    },
    /** Başka sırla şifrelenmiş ya da bozuk satırda undefined. */
    async ac<T>(satir: string): Promise<T | undefined> {
      try {
        const b = coz(satir)
        const acik = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, anahtar, b.subarray(12))
        return JSON.parse(new TextDecoder().decode(acik)) as T
      } catch {
        return undefined
      }
    },
  }
}

/** Bilgisayarın istekleri. yedek: yedekMetni çıktısı. */
export type Istek = { is: 'selam' } | { is: 'al' } | { is: 'ver'; yedek: string; anahtar: string }
export interface Ozet { ogretmen: string; sinif: number; ders: number }
export type Yanit = { ozet: Ozet; yedek?: string } | { hata: string }

export const ozetle = (v: { ayarlar: { ogretmen: string }; siniflar: unknown[]; dersler: unknown[] }): Ozet =>
  ({ ogretmen: v.ayarlar.ogretmen, sinif: v.siniflar.length, ders: v.dersler.length })
