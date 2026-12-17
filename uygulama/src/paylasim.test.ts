import { describe, expect, it } from 'vitest'
import { temrinSonucu, uygulama } from './hesap'
import type { Ders, Sinif, Veri } from './model'
import { ayrilanOlarakEkle, aktarimParcalari, ogrencileriEsle, paylasilabilir, paylasimCoz, paylasimHazirla, paylasimMetni, paylasimUygula } from './paylasim'
import { performansNotu, yaziliNotu } from './performans'

const sinif = (on: string, adlar: [number, string][]): Sinif => ({ id: 's', yil: '2026-2027', ad: '10-A', ogrenciler: adlar.map(([no, ad]) => ({ id: `${on}${no}`, no, ad })) })
const ders = (d: Partial<Ders> = {}): Ders => ({ id: 'd', yil: '2026-2027', donem: 2, sinifId: 's', ad: 'Atölye', temrinler: [], notlar: {}, kayitlar: {}, ...d })
const veri = (s: Sinif, d: Ders): Veri => ({ ayarlar: { okul: 'Okul', ogretmen: 'Ayşe', mudur: '' }, yillar: [], siniflar: [s], dersler: [d] })

const benimSinif = sinif('a', [[1, 'Ali Kaya'], [2, 'Can Er'], [3, 'Deniz Ak']])
const onunSinif = sinif('b', [[1, 'ALİ KAYA'], [2, 'Can Er'], [3, 'Deniz Ak']])

function aktar(kaynak: Ders, hedef: Ders, parcalar: string[], ogrenciler = ['a1', 'a2', 'a3']) {
  const dosya = paylasimCoz(paylasimMetni(paylasimHazirla(veri(benimSinif, kaynak), kaynak, parcalar, ogrenciler)))
  if (typeof dosya === 'string') throw new Error(dosya)
  const eslesme = ogrencileriEsle(dosya, onunSinif)
  const bolumler = aktarimParcalari(dosya, hedef, eslesme)
  paylasimUygula(hedef, dosya, eslesme, bolumler.map(b => b.anahtar))
  return { dosya, eslesme, bolumler }
}

describe('not paylaşımı', () => {
  it('yalnız seçilen öğrencilerin temrin notları gider ve yeni temrin eklenir', () => {
    const kaynak = ders({
      temrinler: [{ id: 't1', ad: 'Kare', tarih: '2026-10-01', grup: 2, olcutler: [{ id: 'o1', ad: 'Ölçü', puan: 60 }, { id: 'o2', ad: 'Yüzey', puan: 40 }] }],
      kayitlar: { t1: { a1: { olcut: { o1: 50, o2: 30 } }, a2: { kod: 'D' }, a3: { olcut: { o1: 10 } } } },
    })
    const hedef = ders()
    const { bolumler } = aktar(kaynak, hedef, ['temrin:t1'], ['a1', 'a2'])
    expect(bolumler[0].ogrenci).toBe(2)
    expect(hedef.ikiUygulama).toBe(true)
    expect(temrinSonucu(hedef.temrinler[0], hedef.kayitlar.t1.b1)).toBe(80)
    expect(hedef.kayitlar.t1.b2).toEqual({ kod: 'D' })
    expect(hedef.kayitlar.t1.b3).toBeUndefined()
    expect(uygulama(hedef, 'b1', 2)).toBe(80)
  })

  it('aynı ad ve ölçütlü temrinde kendi ölçüt kimliklerini kullanır, diğer öğrencilere dokunmaz', () => {
    const kaynak = ders({
      temrinler: [{ id: 't1', ad: 'Kare', tarih: '', grup: 1, olcutler: [{ id: 'o1', ad: 'Ölçü', puan: 100 }] }],
      kayitlar: { t1: { a1: { olcut: { o1: 70 } } } },
    })
    const hedef = ders({
      temrinler: [{ id: 'x', ad: 'kare', tarih: '', grup: 1, olcutler: [{ id: 'y', ad: 'ölçü', puan: 100 }] }],
      kayitlar: { x: { b1: { olcut: { y: 20 } }, b3: { olcut: { y: 90 } } } },
    })
    aktar(kaynak, hedef, ['temrin:t1'])
    expect(hedef.temrinler).toHaveLength(1)
    expect(hedef.kayitlar.x).toEqual({ b1: { olcut: { y: 70 } }, b3: { olcut: { y: 90 } } })
  })

  it('daha önce paylaşılmış temrinin değişen ölçütleri güncellenir ve kaybolacak puanlar için uyarır', () => {
    const kaynak = ders({
      temrinler: [{ id: 't1', ad: 'Kare', tarih: '', grup: 1, olcutler: [{ id: 'o9', ad: 'Yeni', puan: 100 }] }],
      kayitlar: { t1: { a1: { olcut: { o9: 40 } } } },
    })
    const hedef = ders({
      temrinler: [{ id: 't1', ad: 'Kare', tarih: '', grup: 1, olcutler: [{ id: 'o1', ad: 'Eski', puan: 100 }] }],
      kayitlar: { t1: { b3: { olcut: { o1: 50 } } } },
    })
    const { bolumler } = aktar(kaynak, hedef, ['temrin:t1'])
    expect(bolumler[0].uyari).toMatch(/1 öğrencinin/)
    expect(hedef.temrinler[0].olcutler[0].id).toBe('o9')
    expect(temrinSonucu(hedef.temrinler[0], hedef.kayitlar.t1.b1)).toBe(40)
  })

  it('elle yazılı, kazanım bazlı yazılı, performans ve proje aktarılır', () => {
    const kaynak = ders({
      notlar: { a1: { y1: 75, projeAldi: true, proje: 90, projeGorevi: 'Dolap' }, a2: { y1: 'R' } },
      sinavlar: { y2: { olcutler: [{ id: 's1', ad: 'Soru 1', puan: 100 }], puanlar: { a1: { s1: 65 } }, kodlar: { a2: 'G' } } },
      performans: { dersIci: { hedef: 'p2', olcutler: [{ id: 'p', ad: 'Katılım', puan: 100 }], puanlar: { a3: { p: 88 } } } },
    })
    const hedef = ders({ performans: { uygulama: { hedef: 'p2', olcutler: [], puanlar: {} } } })
    aktar(kaynak, hedef, ['y1', 'y2', 'dersIci', 'proje'])
    expect(yaziliNotu(hedef, 'b1', 'y1')).toBe(75)
    expect(hedef.notlar.b2.y1).toBe('R')
    expect(yaziliNotu(hedef, 'b1', 'y2')).toBe(65)
    expect(yaziliNotu(hedef, 'b2', 'y2')).toBe(0)
    // Uygulama performansı 2. notu doldurduğu için ders içi 1. nota yazılır
    expect(hedef.performans!.dersIci!.hedef).toBe('p1')
    expect(performansNotu(hedef, 'b3', 'p1')).toBe(88)
    expect(hedef.notlar.b1).toMatchObject({ projeAldi: true, proje: 90, projeGorevi: 'Dolap' })
  })

  it('numarası tutup adı farklı olanı bildirir, bulunamayanı atlar', () => {
    const kaynak = ders({ notlar: { a1: { y1: 50 }, a2: { y1: 60 } } })
    const hedefSinif = sinif('b', [[1, 'Ali Kaya'], [7, 'Can Er'], [3, 'Başka Biri']])
    const dosya = paylasimHazirla(veri(benimSinif, kaynak), kaynak, ['y1'], ['a1', 'a2', 'a3'])
    const e = ogrencileriEsle(dosya, hedefSinif)
    expect(e.ogrenci.get('2')).toBe('b7') // numara yoksa adla
    expect(e.adiFarkli).toEqual([{ no: 3, dosyada: 'Deniz Ak', burada: 'Başka Biri' }])
    expect(e.bulunamayan).toEqual([])
  })

  it('seçenekler yalnız not girilmiş bölümleri içerir; yedek dosyası reddedilir', () => {
    const d = ders({ notlar: { a1: { y2: 40 } }, temrinler: [{ id: 't', ad: 'T', tarih: '', grup: 1, olcutler: [] }] })
    expect(paylasilabilir(d, ['a1']).map(p => p.anahtar)).toEqual(['y2', 'temrin:t'])
    expect(paylasimCoz('{"tur":"not-defteri-yedek"}')).toMatch(/yedek dosyası/)
    expect(paylasimCoz('çöp')).toMatch(/değil/)
  })
})

describe('sınıfta olmayanlar', () => {
  it('ayrıldı işaretli eklenir, ikinci kez eklenmez', () => {
    const sinif = { id: 's', yil: 'y', ad: '10AE', ogrenciler: [{ id: 'a', no: 5, ad: 'A' }] }
    const dosya = { ogrenciler: [{ no: 5, ad: 'A' }, { no: 3, ad: 'B' }] } as Parameters<typeof ayrilanOlarakEkle>[1]
    ayrilanOlarakEkle(sinif, dosya, '2026-12-14')
    ayrilanOlarakEkle(sinif, dosya, '2026-12-15')
    expect(sinif.ogrenciler).toMatchObject([{ no: 3, ad: 'B', ayrildi: '2026-12-14' }, { no: 5 }])
    expect(sinif.ogrenciler).toHaveLength(2)
    expect(ogrencileriEsle(dosya, sinif).bulunamayan).toHaveLength(1)
    expect(ogrencileriEsle(dosya, sinif, true).bulunamayan).toHaveLength(0)
  })
})
