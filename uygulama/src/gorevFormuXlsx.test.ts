import { describe, expect, it } from 'vitest'
import { gorevFormuAdi, gorevFormuXlsx } from './gorevFormuXlsx'
import { bosVeri, type Veri, type Yil } from './model'
import { xlsxOku } from './xlsxOku'
import { crc32 } from './xlsxYaz'

const yil: Yil = {
  ad: '2026-2027', donem: 1,
  ziyaretler: [
    { id: 'a', isletme: 'Deneme <Klima> & Servis', gun: 2, bas: '09:00', bit: '11:30' },
    { id: 'b', isletme: 'İkinci İşletme', gun: 3, bas: '12:00', bit: '13:00' },
  ],
}
const veri: Veri = {
  ...bosVeri(), yillar: [yil],
  ayarlar: { okul: 'Örnek Lisesi', ogretmen: 'Deneme Öğretmen', mudur: 'Deneme Müdür' },
  koordinatorluk: { mudurYrd: 'Deneme Yardımcı', plan: { '11-1': 'İlk iş\nİkinci iş' }, duzeltmeler: { '2026-11-10': 'Elle yazı' } },
}

describe('aylık görev formu Excel çıktısı', () => {
  it('okunabilir dosyada tarih, saat, iş ve imzaları verir', async () => {
    const [sayfa] = await xlsxOku(gorevFormuXlsx(veri, yil, '2026-11'))
    const h = (satir: number) => sayfa.satirlar.get(satir)
    expect(sayfa.ad).toBe('KASIM')
    expect(h(1)).toEqual({ A: 'ÖRNEK LİSESİ' })
    expect(h(3)).toMatchObject({ D: 'Deneme Öğretmen', H: 'KASIM' })
    // 46329: 03.11.2026
    expect(h(6)).toEqual({ A: '46329', B: 'Deneme <Klima> & Servis', D: '0.375', E: String(11.5 / 24), F: 'İlk iş\nİkinci iş' })
    expect(h(7)).toEqual({ A: '46330', B: 'İkinci İşletme', D: '0.5', E: String(13 / 24) })
    expect(h(8)!.F).toBe('Elle yazı')
    expect(sayfa.birlesik).toEqual(expect.arrayContaining(['A1:H1', 'B4:C5', 'F4:G5', 'B6:C6', 'F6:G7', 'F8:G9']))
    const metinler = [...sayfa.satirlar.values()].flatMap(Object.values)
    expect(metinler).toEqual(expect.arrayContaining(['Deneme Yardımcı', 'Olur', 'Deneme Müdür', 'Okul Müdürü']))
  })
  it('zip denetim toplamı standarda uyar', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })
  it('dosya adında ay ve yıl bulunur', () => {
    expect(gorevFormuAdi('2027-01')).toBe('Aylık Görev Formu Ocak 2027.xlsx')
  })
})
