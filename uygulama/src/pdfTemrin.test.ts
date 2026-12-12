// @ts-expect-error testler Node'da çalışır; Node türleri projede yok
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { docxOku } from './docxOku'
import { docxTemrinSatirlari, pdfTemrinCoz, solSutunuAt } from './pdfTemrin'

describe('temrin PDF\'i', () => {
  it('adı ve ölçütleri okur, TOPLAM satırını ölçüt saymaz', () => {
    const [t] = pdfTemrinCoz([['Temrin adı Deneme ölçümü', 'Ölçütler ÖNLÜK:40,', 'MALZEME (ÖLÇÜ ALETİ):50,', 'SÜRE:10, TOPLAM:100']])
    expect(t).toEqual({
      ad: 'Deneme ölçümü', uyarilar: [],
      olcutler: [{ ad: 'ÖNLÜK', puan: 40 }, { ad: 'MALZEME (ÖLÇÜ ALETİ)', puan: 50 }, { ad: 'SÜRE', puan: 10 }],
    })
  })
  it('birden çok temrini, taşan adı ve sayfa geçişini okur', () => {
    const s = pdfTemrinCoz([
      ['Temrin adı Uzun bir', 'ölçme işi', 'Ölçütler 2 BÖLGE KULLANMA:60,'],
      ['RAPORUN ZAMANINDA', 'TESLİMİ:40', 'Temrin adı İkinci', 'Ölçütler SÜRE:100'],
    ])
    expect(s.map(t => t.ad)).toEqual(['Uzun bir ölçme işi', 'İkinci'])
    expect(s[0].olcutler).toEqual([{ ad: '2 BÖLGE KULLANMA', puan: 60 }, { ad: 'RAPORUN ZAMANINDA TESLİMİ', puan: 40 }])
  })
  it('toplam tutmuyorsa ve okunamayan metin varsa uyarır', () => {
    const [t] = pdfTemrinCoz([['Temrin adı X', 'Ölçütler ÖNLÜK:5, SÜRE, TOPLAM:100']])
    expect(t.uyarilar.length).toBeGreaterThan(1)
  })
  it('"Temrin No" satırlı tablo düzenini uyarısız okur', () => {
    const s = pdfTemrinCoz([[
      'Temrin No 1', 'Temrin adı Birinci', 'Ölçütler ÖNLÜK:40', 'SÜRE:60', 'TOPLAM:100',
      'Temrin No 3', 'Temrin adı Üçüncü', 'Ölçütler ÖNLÜK:40', 'SÜRE:60, TOPLAM:100',
    ]])
    expect(s.map(t => [t.ad, t.olcutler.length, t.uyarilar])).toEqual([['Birinci', 2, []], ['Üçüncü', 2, []]])
  })
  it('sol sütunu atar', () => {
    const p = (x: number, s: string) => ({ x, y: 0, en: 10, s })
    expect(solSutunuAt([[p(60, 'Temrin No:'), p(128, 'Temrin adı'), p(193, 'ÖNLÜK:5')]])[0].map(x => x.s))
      .toEqual(['Temrin adı', 'ÖNLÜK:5'])
  })
})

describe('temrin Word dosyası', () => {
  it('boş şablondaki temrinleri ve ölçütleri okur', async () => {
    const veri = new Uint8Array(readFileSync(new URL('./temrin-sablonu.docx', import.meta.url)))
    const t = pdfTemrinCoz(docxTemrinSatirlari(await docxOku(veri)))
    expect(t.map(x => x.ad)).toEqual(['1. temrinin adını buraya yazın', '2. temrinin adını buraya yazın'])
    expect(t[0].olcutler).toHaveLength(10)
    expect(t[0].uyarilar).toEqual([])
  })
})
