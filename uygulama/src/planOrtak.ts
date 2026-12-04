// Excel ve PDF yıllık plan okumanın ortak parçaları. Plan: "ay-hafta" → o hafta forma yazılacak iş.
import { AYLAR } from './koordinator'

const buyuk = (s: string) => s.trim().toLocaleUpperCase('tr')
const AY_NO = new Map(AYLAR.map((ad, i) => [buyuk(ad), i + 1]))

/** "EKİM", "Ekim 2026" → 10 */
export const ayNo = (s: string) => AY_NO.get(buyuk(s).replace(/\s*\d{4}$/, ''))
/** "3", "3.", "3. Hafta" → 3 */
export function haftaNo(s: string) {
  const m = /^([1-5])(?:[.,]0*)?\s*(?:HAFTA)?$/.exec(buyuk(s))
  return m ? Number(m[1]) : undefined
}

export const satirlara = (metin: string) => metin.split(/\r?\n|\s{6,}/)
  .map(s => s.replace(/\s+/g, ' ').trim().replace(/\s*,$/, '')).filter(Boolean)

export function planKur() {
  const plan: Record<string, string[]> = {}
  return {
    ekle: (anahtar: string, satirlar: string[]) => void (plan[anahtar] ??= []).push(...satirlar),
    sonuc: () => Object.fromEntries(Object.entries(plan).filter(([, s]) => s.length).map(([k, s]) => [k, s.join('\n')])),
  }
}
