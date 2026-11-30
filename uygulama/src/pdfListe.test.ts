import { describe, expect, it } from 'vitest'
import { pdfListeCoz } from './pdfListe'
import { satirMetni } from './pdfOku'

// Uydurma veri, e-Okul çıktısının satır düzeninde
const baslik = 'AMP - 11. Sınıf / AE Şubesi (ÖRNEK ALANI (SINAVLI)) Sınıf Listesi'

describe('e-Okul sınıf listesi', () => {
  it('sınıf adını, öğrencileri ve toplamı okur', () => {
    const [s] = pdfListeCoz([[
      baslik,
      'Sınıf Öğretmeni: DENEME ÖĞRETMEN Sınıf Başkanı: ALİ ÖRNEK',
      'S.No Öğrenci No Adı Soyadı Cinsiyeti Pansiyon Durum',
      '1 101 ALİ CAN ÖRNEK Erkek',
      '2 102 AYŞE DENEME Kız Yatılı',
      'Kız Öğrenci Sayısı : 1 Erkek Öğrenci Sayısı : 1 Toplam Öğrenci Sayısı : 2',
      '30/11/2026 21:20:59 1',
    ]])
    expect(s).toEqual({ ad: '11AE', beklenen: 2, ogrenciler: [{ no: 101, ad: 'ALİ CAN ÖRNEK' }, { no: 102, ad: 'AYŞE DENEME' }] })
  })
  it('çok sayfalı ve çok sınıflı dosyayı ayırır', () => {
    const s = pdfListeCoz([
      [baslik, '1 101 ALİ ÖRNEK Erkek'],
      [baslik, '2 102 CAN SINAMA Erkek'],
      ['AMP - 10. Sınıf / B Şubesi Sınıf Listesi', '1 101 ELİF TASLAK Kız'],
    ])
    expect(s.map(x => [x.ad, x.ogrenciler.length])).toEqual([['11AE', 2], ['10B', 1]])
  })
  it('sınıf listesi olmayan metinden sınıf çıkarmaz', () => {
    expect(pdfListeCoz([['1 101 ALİ ÖRNEK Erkek']])).toEqual([])
  })
})

it('ayrı parça gelen Türkçe harfleri kelimeye birleştirir', () => {
  const parcalar = [{ x: 0, en: 10, s: 'AL' }, { x: 10, en: 3, s: 'İ' }, { x: 40, en: 10, s: 'ÖRNEK' }]
  expect(satirMetni(parcalar)).toBe('ALİ ÖRNEK')
})
