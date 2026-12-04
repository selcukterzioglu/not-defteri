// Aydınlık / karanlık tema ve ana renk. Seçim verilerle aynı yerde saklanır; giriş ekranında da geçerlidir.
import { useSyncExternalStore } from 'react'
import { kasa } from './kasa'

export type Tema = 'acik' | 'koyu'
/** [anahtar, ad, örnek renk]; renk tonları stil.css'tedir. */
export const VURGULAR = [
  ['mavi', 'Mavi', '#007aff'], ['indigo', 'İndigo', '#5856d6'], ['mor', 'Mor', '#8944ab'], ['sari', 'Sarı', '#ffcc00'],
  ['turuncu', 'Turuncu', '#c45a00'], ['yesil', 'Yeşil', '#248a3d'], ['turkuaz', 'Turkuaz', '#0b7a8a'],
] as const
export type Vurgu = (typeof VURGULAR)[number][0]
export interface Gorunum { tema: Tema; vurgu: Vurgu }

export const VARSAYILAN: Gorunum = { tema: 'acik', vurgu: 'mavi' }

/** Bozuk ya da eski kayıtta tanınmayan alanlar varsayılana döner. */
export function gorunumCoz(metin: string | null): Gorunum {
  try {
    const g = JSON.parse(metin ?? '') as Partial<Gorunum>
    return {
      tema: g.tema === 'koyu' ? 'koyu' : 'acik',
      vurgu: VURGULAR.some(([v]) => v === g.vurgu) ? g.vurgu! : VARSAYILAN.vurgu,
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

export const useGorunum = () => useSyncExternalStore(
  d => {
    dinleyenler.add(d)
    return () => void dinleyenler.delete(d)
  },
  () => simdiki,
)
