import { describe, expect, it } from 'vitest'
import { olcutHatasi, turHatasi, turListesi, turOnerisi, ORNEK_TURLER, varsayilanOlcutler } from './proje'
import { havuzOku, havuzXlsx, olcutOku, olcutXlsx } from './projeHavuzu'
import { xlsxYaz } from './xlsxYaz'

describe('konu havuzu', () => {
  it('yazılan şablon aynen geri okunur', async () => {
    const konu = { id: 'a', ders: 'Teknik Resim', birim: 'Çizgiler', konu: 'Norm yazı <A>', calisma: 'Levha çiz', urun: 'Pafta', zorluk: 'Kolay' }
    const [okunan, ...fazla] = await havuzOku(havuzXlsx([konu, { ...konu, id: 'b' }, { ...konu, konu: 'Manuel Proje Konusu 1' }]))
    expect(fazla).toEqual([])
    expect(okunan).toMatchObject({ ...konu, id: okunan.id })
  })

  it('boş şablondan konu çıkmaz', async () => {
    expect(await havuzOku(havuzXlsx([]))).toEqual([])
  })
})

describe('ölçüt şablonu', () => {
  it('program ölçütsüz gelir', () => {
    expect(turListesi({})).toEqual([])
  })

  it('yazılan türler ve ölçütler aynen geri okunur', async () => {
    expect(await olcutOku(olcutXlsx(ORNEK_TURLER))).toEqual(ORNEK_TURLER)
    const kendi = [{ ad: 'Araştırma ve sunum', olcutler: [{ ad: 'İçerik', puan: 100, tavsiye: undefined }] }]
    expect(await olcutOku(olcutXlsx(kendi))).toEqual(kendi)
  })

  it('türlerin yan yana sütun olduğu düzen de okunur', async () => {
    const satirlar = [['Sıra No', 'Uygulamalı', 'Saha çalışması', 'Azami Puan'], ['1', 'a', 'b', '60'], ['2', 'c', 'd', '40']]
    const dosya = xlsxYaz({
      ad: 'Kriter', sutunlar: [8, 20, 20, 12], birlesik: [], satirlar: satirlar.map(s => ({ hucreler: s.map(deger => ({ deger, stil: 0 })) })),
      stiller: '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"/>',
    })
    const okunan = await olcutOku(dosya)
    expect(okunan.map(t => [t.ad, t.olcutler.map(o => `${o.ad}${o.puan}`).join()])).toEqual([['Uygulamalı', 'a60,c40'], ['Saha çalışması', 'b60,d40']])
    expect(turHatasi(okunan)).toBe('')
  })

  it('toplamı 100 olmayan, adsız ya da aynı adlı liste kabul edilmez', () => {
    expect(olcutHatasi(varsayilanOlcutler('Çizim'))).toBe('')
    expect(olcutHatasi([])).not.toBe('')
    expect(olcutHatasi([{ ad: 'a', puan: 99 }])).toContain('99')
    expect(olcutHatasi([{ ad: ' ', puan: 100 }])).not.toBe('')
    expect(olcutHatasi([{ ad: 'a', puan: 100.5 }])).not.toBe('')
    expect(turHatasi([])).not.toBe('')
    expect(turHatasi([ORNEK_TURLER[0], ORNEK_TURLER[0]])).toContain('aynı adlı')
  })

  it('önerilen tür listede yoksa ilk tür seçilir', () => {
    expect(turOnerisi('Teknik Resim')).toBe('Çizim')
    expect(turOnerisi('Teknik Resim', ['Saha çalışması'])).toBe('Saha çalışması')
  })
})
