// Aydınlık / karanlık tema ve ana renk. Seçim bu tarayıcıda saklanır; giriş ekranında da geçerlidir.
import { useSyncExternalStore } from 'react'

export type Tema = 'acik' | 'koyu'
/** [anahtar, ad, örnek renk]; renk tonları stil.css'tedir. */
export const VURGULAR = [
  ['mavi', 'Mavi', '#007aff'], ['indigo', 'İndigo', '#5856d6'], ['mor', 'Mor', '#8944ab'], ['pembe', 'Pembe', '#d30f45'],
  ['turuncu', 'Turuncu', '#c45a00'], ['yesil', 'Yeşil', '#248a3d'], ['turkuaz', 'Turkuaz', '#0b7a8a'],
] as const
export type Vurgu = (typeof VURGULAR)[number][0]
export interface Gorunum { tema: Tema; vurgu: Vurgu }

const ANAHTAR = 'not-defteri-gorunum'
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

/** Uygulama çizilmeden önce çağrılır. */
export const gorunumBaslat = () => uygula(gorunumCoz(localStorage.getItem(ANAHTAR)))

export function gorunumSec(degisen: Partial<Gorunum>) {
  const yeni = { ...simdiki, ...degisen }
  localStorage.setItem(ANAHTAR, JSON.stringify(yeni))
  uygula(yeni)
}

export const useGorunum = () => useSyncExternalStore(
  d => {
    dinleyenler.add(d)
    return () => void dinleyenler.delete(d)
  },
  () => simdiki,
)
