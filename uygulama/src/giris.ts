import type { Deger, Kod, Ogrenci } from './model'
import { yeniId } from './model'

const KODLAR: Record<string, Kod> = { d: 'D', D: 'D', r: 'R', R: 'R', i: 'İ', İ: 'İ', ı: 'İ', I: 'İ', f: 'F', F: 'F', '-': '-', '–': '-' }

export type Cozum = { tamam: true; deger: Deger | undefined } | { tamam: false; hata: string }

export function degerCoz(metin: string, enFazla = 100, kodlar = true): Cozum {
  const m = metin.trim()
  if (m === '') return { tamam: true, deger: undefined }
  if (kodlar && Object.hasOwn(KODLAR, m)) return { tamam: true, deger: KODLAR[m] }
  if (!/^\d+([.,]\d+)?$/.test(m))
    return { tamam: false, hata: kodlar ? 'Puan ya da D, R, İ, F, - yazın' : 'Puan yazın' }
  const sayi = Number(m.replace(',', '.'))
  if (sayi > enFazla) return { tamam: false, hata: `En fazla ${enFazla} girilebilir` }
  return { tamam: true, deger: sayi }
}

/** Her satır "okul no  ad soyad" ya da "sıra no  okul no  ad soyad" biçimindedir (Excel'den yapıştırma dahil). */
export function listeCoz(metin: string, mevcut: Ogrenci[]) {
  const eklenen: Ogrenci[] = []
  const atlanan: string[] = []
  const numaralar = new Set(mevcut.map(o => o.no))
  for (const satir of metin.split('\n').map(s => s.trim()).filter(Boolean)) {
    const e = satir.match(/^(?:\d+[\s;]+)??(\d+)[\s;]+(\D.*)$/)
    if (!e) {
      atlanan.push(`${satir} (okunamadı)`)
      continue
    }
    const no = Number(e[1])
    if (numaralar.has(no)) {
      atlanan.push(`${satir} (bu numara zaten var)`)
      continue
    }
    numaralar.add(no)
    eklenen.push({ id: yeniId(), no, ad: e[2].replace(/[\s;]+/g, ' ').trim() })
  }
  return { eklenen, atlanan }
}
