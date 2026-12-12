// "Temrin adı … / Ölçütler  AD:puan, AD:puan, TOPLAM:100" düzenindeki PDF'i çözer.
import type { Ayikla } from './pdfOku'
import type { Sayfa } from './xlsxOku'

export interface PdfTemrin {
  ad: string
  olcutler: { ad: string; puan: number }[]
  /** Öğretmenin gözden geçirmesi gereken noktalar. */
  uyarilar: string[]
}

const ETIKET = /^(Temrin\s+ad[ıi]|Ölçütler)/i

/** Soldaki birleşik "Temrin No" hücresi ölçüt satırlarına karışmasın diye o sütun atılır. */
export const solSutunuAt: Ayikla = sayfalar => {
  const kenarlar = sayfalar.flat().filter(p => ETIKET.test(p.s.trim())).map(p => p.x)
  if (!kenarlar.length) return sayfalar
  const sinir = Math.min(...kenarlar) - 2
  return sayfalar.map(s => s.filter(p => p.x >= sinir))
}

/** Şablonun doldurulmuş Word hâli (`docxOku` çıktısı) → PDF'tekiyle aynı satırlar. Etiketten önceki "Temrin No" hücresi atılır. */
export function docxTemrinSatirlari({ sayfalar, baslik }: { sayfalar: Sayfa[]; baslik: string }): string[][] {
  const tablo = sayfalar.flatMap(s => [...s.satirlar.values()].flatMap(satir => {
    const hucreler = Object.values(satir)
    const bas = hucreler.findIndex(h => ETIKET.test(h.trim()))
    return (bas < 0 ? hucreler : hucreler.slice(bas)).join(' ').split('\n')
  }))
  // Tablosuz yazılmış dosyada satırlar doğrudan paragraflardır
  return [(tablo.some(s => ETIKET.test(s.trim())) ? tablo : baslik.split('\n')).map(s => s.trim()).filter(Boolean)]
}

export function pdfTemrinCoz(sayfalar: string[][]): PdfTemrin[] {
  const bloklar: { ad: string; metin: string; olcutte: boolean; bitti?: boolean }[] = []
  for (const satir of sayfalar.flat()) {
    const blok = bloklar.at(-1)
    const ad = satir.match(/^Temrin\s+ad[ıi]\s*:?\s*(.*)$/i)
    const olcut = satir.match(/^Ölçütler\s*:?\s*(.*)$/i)
    if (ad) bloklar.push({ ad: ad[1], metin: '', olcutte: false })
    else if (!blok) continue
    // Ayrı satırdaki "Temrin No" önceki temrinin bittiğini gösterir
    else if (/^Temrin\s+No\s*:?\s*\d*$/i.test(satir)) blok.bitti = true
    else if (blok.bitti) continue
    else if (olcut) {
      blok.olcutte = true
      blok.metin += ' ' + olcut[1]
    } else if (blok.olcutte) blok.metin += ' ' + satir
    else blok.ad += ' ' + satir // iki satıra taşan temrin adı
  }

  return bloklar.map(b => {
    const olcutler: PdfTemrin['olcutler'] = []
    const uyarilar: string[] = []
    let yazanToplam: number | undefined
    const kalan = b.metin.replace(/([^:,;]+?)\s*:\s*(\d+(?:[.,]\d+)?)\s*[,;]?/g, (_, ad: string, p: string) => {
      const puan = Number(p.replace(',', '.'))
      if (ad.trim().toLocaleUpperCase('tr') === 'TOPLAM') yazanToplam = puan
      else olcutler.push({ ad: ad.trim(), puan })
      return ''
    }).trim()
    const toplam = olcutler.reduce((a, o) => a + o.puan, 0)
    if (!olcutler.length) uyarilar.push('Ölçüt bulunamadı; doğrudan puanlı olarak eklenir.')
    else if (toplam !== 100) uyarilar.push(`Ölçüt puanlarının toplamı ${toplam}; 100 olmalı.`)
    if (yazanToplam !== undefined && yazanToplam !== toplam) uyarilar.push(`PDF'te toplam ${yazanToplam} yazıyor, okunan ${toplam}.`)
    if (kalan) uyarilar.push(`Okunamayan bölüm: ${kalan}`)
    return { ad: b.ad.trim(), olcutler, uyarilar }
  }).filter(t => t.ad)
}
