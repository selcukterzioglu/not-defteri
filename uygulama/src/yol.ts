// Uygulamanın sayfa, ders ve sekme durumunu adres çubuğuna yansıtan hash yolları.

export const YOL_SAYFALARI = ['genel', 'dersler', 'siniflar', 'projeler', 'plan', 'koordinatorluk', 'arsiv', 'ayarlar'] as const
export type YolSayfa = (typeof YOL_SAYFALARI)[number]
export const YOL_SEKMELERI = ['notlar', 'devam', 'temrinler', 'performans', 'temizlik', 'kontrol'] as const
export type YolSekme = (typeof YOL_SEKMELERI)[number]

export type Yol = { sayfa: YolSayfa } | { dersId: string; sekme: YolSekme }

const coz = (s: string) => { try { return decodeURIComponent(s) } catch { return s } }

/** Bilinmeyen ya da geçersiz yollar güvenli başlangıç sayfasına döner. */
export function yolOku(hash: string, dersler: { id: string }[]): Yol {
  const parca = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(coz)
  if (parca[0] === 'ders' && parca[1] && dersler.some(d => d.id === parca[1])) {
    return { dersId: parca[1], sekme: YOL_SEKMELERI.includes(parca[2] as YolSekme) ? parca[2] as YolSekme : 'notlar' }
  }
  if (YOL_SAYFALARI.includes(parca[0] as YolSayfa)) return { sayfa: parca[0] as YolSayfa }
  return { sayfa: 'genel' }
}

export function yolMetni(yol: Yol) {
  return 'sayfa' in yol ? `#/${yol.sayfa}` : `#/ders/${encodeURIComponent(yol.dersId)}/${yol.sekme}`
}

/** Adres ile geçmişi aynı anda günceller; k launcher parametresi korunur. */
export function yolYaz(yol: Yol, mod: 'push' | 'replace' = 'push') {
  const metin = yolMetni(yol)
  if (location.hash === metin) return
  const adres = `${location.pathname}${location.search}${metin}`
  if (mod === 'replace') history.replaceState(null, '', adres)
  else history.pushState(null, '', adres)
}
