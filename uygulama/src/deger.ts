import type { Deger } from './model'

/** Puan girilmiş olsa da ortalamaya katılmayan kodlar: raporlu, izinli, faaliyette. */
export const katilmaz = (k: unknown) => k === 'R' || k === 'İ' || k === 'F'

/** Puan girilmemişse 0 sayılan kodlar: devamsız, deney yapmadı (temrin). */
export const sifirSayilir = (k: unknown) => k === 'D' || k === 'DY'

/** null: ortalamaya katılmaz. */
export function degerPuani(d: Deger | undefined): number | null {
  if (d === undefined) return null
  if (typeof d === 'number') return d
  return d === 'D' ? 0 : null
}
