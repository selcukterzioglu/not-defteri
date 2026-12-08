import { describe, expect, it } from 'vitest'
import { bosVeri, type Ders, type Veri } from './model'
import { dersAdlari, dersOrtalamalari, etiketleri, genelOrtalama, tekil } from './profil'
import { yedekCoz, yedekMetni } from './yedek'

const ders = (id: string, donem: 1 | 2, ad: string, not: Record<string, number>, yil = '2026-2027'): Ders =>
  ({ id, yil, donem, sinifId: 's', ad, temrinler: [], kayitlar: {}, notlar: { o: not } })

function veri(donem: 1 | 2, dersler: Ders[]): Veri {
  return { ...bosVeri(), yillar: [{ ad: '2026-2027', donem }], siniflar: [{ id: 's', yil: '2026-2027', ad: '11-X', ogrenciler: [] }], dersler }
}

describe('profildeki ders ortalamaları', () => {
  it('1. dönemde sınıfın her dersini gösterir', () => {
    const v = veri(1, [ders('a', 1, 'Atölye', { y1: 60, y2: 80 }), ders('b', 1, 'Resim', {})])
    const o = dersOrtalamalari(v, v.siniflar[0], 'o')
    expect(o.donem).toBe(1)
    expect(o.satirlar.map(s => [s.ad, s.birinci])).toEqual([['Atölye', 70], ['Resim', null]])
  })

  it('2. dönemde 1. dönemi kayıttan ya da elle girilenden alıp yıl sonunu hesaplar', () => {
    const v = veri(2, [
      ders('a1', 1, 'Atölye', { y1: 70, y2: 90 }), ders('a2', 2, 'Atölye', { y1: 60, y2: 70 }),
      ders('e', 2, 'Elle', { y1: 80, y2: 90, birinciDonem: 75 }), ders('y', 2, 'Kayıtsız', { y1: 50, y2: 60 }),
    ])
    expect(dersOrtalamalari(v, v.siniflar[0], 'o').satirlar.map(s => [s.birinci, s.ikinci, s.yilSonu]))
      .toEqual([[80, 65, 72.5], [75, 85, 80], [null, 55, null]])
  })

  it('geçmiş yılın sınıfında o yılın son dönemini gösterir', () => {
    const v = veri(1, [ders('a', 2, 'Eski ders', { y1: 50, y2: 70 }, '2025-2026')])
    v.siniflar[0].yil = '2025-2026'
    const o = dersOrtalamalari(v, v.siniflar[0], 'o')
    expect([o.donem, o.satirlar[0].ikinci]).toEqual([2, 60])
  })
})

describe('profil bilgileri', () => {
  it('yedeğe girer ve yedekten geri gelir', () => {
    const v = veri(1, [])
    const ogrenci = { id: 'o', no: 1, ad: 'Ali Örnek', foto: 'data:image/jpeg;base64,AAAA', gozlemler: [{ id: 'g', tarih: '2026-12-08', etiketler: ['Disiplin', 'Proje'], metin: 'deneme' }] }
    v.siniflar[0].ogrenciler.push(ogrenci)
    v.etiketler = ['Proje']
    const yedekten = yedekCoz(yedekMetni(v))?.veri
    expect(yedekten?.siniflar[0].ogrenciler[0]).toEqual(ogrenci)
    expect(yedekten?.etiketler).toEqual(['Proje'])
  })
})

describe('not etiketleri', () => {
  it('eski türlü notlar etikete çevrilir', () => {
    expect(etiketleri({ id: 'g', tarih: '2026-12-08', metin: 'a', tur: 'disiplin' })).toEqual(['Disiplin'])
    expect(etiketleri({ id: 'g', tarih: '2026-12-08', metin: 'a', tur: 'not' })).toEqual([])
  })

  it('ders adları ve etiketler bir kez yer alır', () => {
    const v = veri(2, [ders('a1', 1, 'Atölye', {}), ders('a2', 2, 'Atölye', {})])
    expect(dersAdlari(v, v.siniflar[0])).toEqual(['Atölye'])
    expect(tekil(['İş Güvenliği', 'iş güvenliği', 'Proje'])).toEqual(['İş Güvenliği', 'Proje'])
  })

  it('genel ortalama girilmemiş dersi saymaz', () => {
    expect(genelOrtalama([70, null, 80])).toBe(75)
    expect(genelOrtalama([null])).toBeNull()
  })
})
