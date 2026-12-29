// Aydınlık / karanlık tema ve ana renk. Seçim verilerle aynı yerde saklanır; giriş ekranında da geçerlidir.
import { useSyncExternalStore } from 'react'
import { kasa } from './kasa'

export type Tema = 'acik' | 'koyu'
/** [anahtar, ad, aydınlık örnek, karanlık örnek]; renk tonları stil.css'tedir. */
export const VURGULAR = [
  ['mavi', 'Mavi', '#007aff', '#0a84ff'], ['indigo', 'İndigo', '#6366f1', '#818cf8'], ['mor', 'Mor', '#9333ea', '#c084fc'],
  ['sari', 'Sarı', '#d97706', '#facc15'], ['turuncu', 'Turuncu', '#ea580c', '#fb923c'], ['yesil', 'Yeşil', '#10b981', '#34d399'],
  ['turkuaz', 'Turkuaz', '#0e7490', '#148296'], ['pembe', 'Gül / Pembe', '#db2777', '#f472b6'], ['mercan', 'Mercan', '#cc4254', '#f17b87'],
  ['nane', 'Nane', '#0d9488', '#5eead4'], ['lavanta', 'Lavanta', '#7c3aed', '#a78bfa'], ['kaya', 'Kaya / Gri', '#475569', '#94a3b8'],
] as const
export type Vurgu = (typeof VURGULAR)[number][0]
/** kilavuzGizle: açılışta kullanma kılavuzu penceresi "bir daha gösterme" ile kapatılmış. */
export interface Gorunum { tema: Tema; vurgu: Vurgu; kilavuzGizle?: boolean }

export const VARSAYILAN: Gorunum = { tema: 'acik', vurgu: 'mercan' }

/** Bozuk ya da eski kayıtta tanınmayan alanlar varsayılana döner. */
export function gorunumCoz(metin: string | null): Gorunum {
  try {
    const g = JSON.parse(metin ?? '') as Partial<Gorunum>
    return {
      tema: g.tema === 'koyu' ? 'koyu' : 'acik',
      vurgu: VURGULAR.some(([v]) => v === g.vurgu) ? g.vurgu! : VARSAYILAN.vurgu,
      ...(g.kilavuzGizle === true && { kilavuzGizle: true }),
    }
  } catch {
    return VARSAYILAN
  }
}

let simdiki: Gorunum = VARSAYILAN
const dinleyenler = new Set<() => void>()

function uygula(g: Gorunum) {
  simdiki = g
  document.documentElement.dataset.tema = g.tema
  document.documentElement.dataset.vurgu = g.vurgu
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', g.tema === 'koyu' ? '#1c1c1e' : '#eef2f8')
  dinleyenler.forEach(d => d())
}

/** Uygulama çizilmeden önce çağrılır; kayıtlı seçim okununca uygulanır. */
export function gorunumBaslat() {
  uygula(VARSAYILAN)
  kasa.oku('gorunum').then(m => uygula(gorunumCoz(m)), () => {})
}

export function gorunumSec(degisen: Partial<Gorunum>) {
  const yeni = { ...simdiki, ...degisen }
  uygula(yeni)
  // Yazılamazsa seçim yalnız bu oturumda geçerli olur
  kasa.yaz('gorunum', JSON.stringify(yeni)).catch(() => {})
}

/** Kayıt okunana kadar (ya da okunamazsa) false döner. */
export const kilavuzGizliMi = () => simdiki.kilavuzGizle === true

export const useGorunum = () => useSyncExternalStore(
  d => {
    dinleyenler.add(d)
    return () => void dinleyenler.delete(d)
  },
  () => simdiki,
)
