import { expect, it } from 'vitest'
import { raporSayfasi } from './raporXlsx'

it('başlık, tablo ve imzalar alt alta yazılır', () => {
  const s = raporSayfasi('11-X/Not', [
    { tur: 'baslik', metin: 'Örnek Lise' },
    { tur: 'tablo', satirlar: [
      [{ metin: 'No', baslik: true }, { metin: 'Ad Soyad', baslik: true }, { metin: 'Not', baslik: true }],
      [{ metin: '101' }, { metin: 'Ali Örnek', sol: true }, { metin: '61,8' }],
    ] },
    { tur: 'imzalar', kisiler: [['Bir', 'Ders Öğretmeni'], ['İki', 'Ders Öğretmeni'], ['Üç', 'Ders Öğretmeni'], ['Müdür', 'Okul Müdürü']] },
  ], false)
  expect(s.ad).toBe('11-X Not')
  expect(s.satirlar[2].hucreler.map(h => h.deger)).toEqual([101, 'Ali Örnek', 61.8])
  const imza = s.satirlar.find(r => r.hucreler.some(h => h.deger === 'Bir'))!
  expect(imza.hucreler.map(h => h.deger).filter(Boolean)).toEqual(['Bir', 'İki', 'Üç', 'Müdür'])
})
