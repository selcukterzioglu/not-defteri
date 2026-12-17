import { describe, expect, it } from 'vitest'
import { degerCoz, listeCoz } from './giris'
import { temrinAsimi, takvimYili, yilGecerli, yillaraGore, birinciDonemDersi, donemNotu, ikiUygulamaVar, kilitleriKoru, kilitliMi, seneSonu, sinifOzeti, temrinSonucu, uygulama } from './hesap'
import type { Ders, Temrin, TemrinKaydi } from './model'
import { eskiKodlariTasi } from './tasima'

const dogrudan = (id: string, grup: 1 | 2 = 1): Temrin => ({ id, ad: id, tarih: '', grup, olcutler: [] })
const ders = (temrinler: Temrin[], kayit: Record<string, TemrinKaydi>, notlar: Ders['notlar'] = {}): Ders => ({
  id: 'x', yil: '2026-2027', donem: 1, sinifId: 's', ad: 'Deneme', temrinler, notlar,
  kayitlar: Object.fromEntries(Object.entries(kayit).map(([t, k]) => [t, { a: k }])),
})
const bes = ['1', '2', '3', '4', '5', '6', '7'].map(i => dogrudan(i))

describe('uygulama ortalaması', () => {
  it('girilmemiş temrinleri saymaz (Excel hatası)', () => {
    expect(uygulama(ders(bes, { '6': { puan: 90 }, '7': { puan: 95 } }), 'a', 1)).toBe(92.5)
  })
  it('puansız D ve 0 sıfır olarak katılır', () => {
    expect(uygulama(ders(bes, { '1': { puan: 90 }, '2': { kod: 'D' }, '3': { puan: 0 } }), 'a', 1)).toBe(30)
  })
  it('puansız DY (deney yapmadı) sıfır olarak katılır, puan girilmişse puan geçerlidir', () => {
    expect(uygulama(ders(bes, { '1': { puan: 90 }, '2': { kod: 'DY' } }), 'a', 1)).toBe(45)
    expect(uygulama(ders(bes, { '1': { puan: 90 }, '2': { kod: 'DY', puan: 70 } }), 'a', 1)).toBe(80)
  })
  it('D olup puan girilmişse puan geçerlidir', () => {
    expect(uygulama(ders(bes, { '1': { puan: 90 }, '2': { kod: 'D', puan: 70 } }), 'a', 1)).toBe(80)
  })
  it.each(['R', 'İ', '-'] as const)('%s ortalamaya katılmaz', kod => {
    expect(uygulama(ders(bes, { '1': { puan: 80 }, '2': { kod } }), 'a', 1)).toBe(80)
  })
  it('hiç kayıt yoksa boştur', () => {
    expect(uygulama(ders(bes, {}), 'a', 1)).toBeNull()
  })
  it('grupları ayrı hesaplar', () => {
    const d = ders([dogrudan('1'), dogrudan('2', 2)], { '1': { puan: 60 }, '2': { puan: 100 } })
    expect([uygulama(d, 'a', 1), uygulama(d, 'a', 2)]).toEqual([60, 100])
  })
})

describe('2. uygulama seçeneği', () => {
  it('varsayılan olarak kapalıdır', () => expect(ikiUygulamaVar(ders(bes, {}))).toBe(false))
  it('seçilince açılır', () => expect(ikiUygulamaVar({ ...ders(bes, {}), ikiUygulama: true })).toBe(true))
  it('2. grupta temrin varsa açıktır', () => expect(ikiUygulamaVar(ders([dogrudan('1', 2)], {}))).toBe(true))
  it('iki uygulama notu dönem notuna ayrı ayrı katılır', () => {
    const d = ders([dogrudan('1'), dogrudan('2'), dogrudan('3', 2)], { '1': { puan: 40 }, '2': { puan: 60 }, '3': { puan: 100 } })
    expect(donemNotu(d, 'a')).toBe(75)
  })
})

describe('temrin sonucu', () => {
  const t: Temrin = { ...dogrudan('t'), olcutler: [{ id: 'o1', ad: 'Önlük', puan: 40 }, { id: 'o2', ad: 'Süre', puan: 60 }] }
  it('girilen ölçütleri toplar', () => expect(temrinSonucu(t, { olcut: { o1: 30 } })).toBe(30))
  it('ölçüt girilmemişse boştur', () => expect(temrinSonucu(t, { olcut: {} })).toBeNull())
  it('D ölçüt puanlarını geçersiz kılmaz', () => expect(temrinSonucu(t, { kod: 'D', olcut: { o1: 30 } })).toBe(30))
  it('puansız D sıfırdır', () => expect(temrinSonucu(t, { kod: 'D', olcut: {} })).toBe(0))
  it('R puan olsa da katılmaz', () => expect(temrinSonucu(t, { kod: 'R', olcut: { o1: 30 } })).toBeNull())
})

describe('dönem notu', () => {
  it('yalnız dolu kalemlerin ortalamasıdır', () => {
    // Proje yalnız 2. dönemde hesaba katılır
    const d: Ders = { ...ders(bes, { '1': { puan: 90 } }, { a: { y1: 24, proje: 73, y2: 'R' } }), donem: 2 }
    expect(donemNotu(d, 'a')).toBeCloseTo((24 + 73 + 90) / 3)
  })
  it('sene sonu iki dönem ister', () => {
    expect(seneSonu(60, 80)).toBe(70)
    expect(seneSonu(undefined, 80)).toBeNull()
  })
})

describe('giriş', () => {
  it('üst sınırı aşan puanı reddeder', () => expect(degerCoz('10', 5).tamam).toBe(false))
  it('kodları büyük harfe çevirir, g kabul etmez', () => {
    expect(degerCoz('d')).toEqual({ tamam: true, deger: 'D' })
    expect(degerCoz('-')).toEqual({ tamam: true, deger: '-' })
    expect(degerCoz('g').tamam).toBe(false)
  })
  it('kodları ve virgüllü sayıyı okur', () => {
    expect(degerCoz('i')).toEqual({ tamam: true, deger: 'İ' })
    expect(degerCoz('r')).toEqual({ tamam: true, deger: 'R' })
    expect(degerCoz('7,5')).toEqual({ tamam: true, deger: 7.5 })
  })
  it('anlamsız girişi reddeder', () => {
    for (const m of ['x', '-5', 'constructor']) expect(degerCoz(m).tamam).toBe(false)
  })
  it('yapıştırılan listeyi okur, yinelenen numarayı atlar', () => {
    const s = listeCoz('1\t100\tAli Örnek\n271 Veli Can Deneme\n3;100;Başka Biri\nbozuk', [])
    expect(s.eklenen.map(o => [o.no, o.ad])).toEqual([[100, 'Ali Örnek'], [271, 'Veli Can Deneme']])
    expect(s.atlanan).toHaveLength(2)
  })
})

it('eski g ve d kodları D olur', () => {
  const d = ders(bes, { '1': { kod: 'g' as never }, '2': { kod: 'R' } }, { a: { y1: 'd' as never, y2: 50 } })
  const [sonra] = eskiKodlariTasi({ ayarlar: { okul: '', ogretmen: '', mudur: '' }, yillar: [], siniflar: [], dersler: [d] }).dersler
  expect([sonra.kayitlar['1'].a.kod, sonra.kayitlar['2'].a.kod, sonra.notlar.a.y1, sonra.notlar.a.y2]).toEqual(['D', 'R', 'D', 50])
})

it('2. dönem dersinin 1. dönem kaydını bulur', () => {
  const bir = { ...ders([], {}), id: '1', ad: 'Mikrodenetleyici  Atölyesi' }
  const iki: Ders = { ...bir, id: '2', donem: 2, ad: 'MİKRODENETLEYİCİ ATÖLYESİ' }
  const baskaSinif = { ...bir, id: '3', sinifId: 'z' }
  expect(birinciDonemDersi([baskaSinif, bir, iki], iki)?.id).toBe('1')
  expect(birinciDonemDersi([baskaSinif, iki], iki)).toBeUndefined()
  expect(birinciDonemDersi([bir, iki], bir)).toBeUndefined()
})

describe('1. dönem kilidi', () => {
  const bir = { ...ders([], {}), id: '1' }
  const iki: Ders = { ...bir, id: '2', donem: 2 }
  const veri = (dersler: Ders[]) => ({ ayarlar: { okul: '', ogretmen: '', mudur: '' }, yillar: [], siniflar: [], dersler })
  it('yalnız 2. dönemi açılmış 1. dönem dersi kilitlidir', () => {
    expect(kilitliMi([bir], bir)).toBe(false)
    expect([bir, iki].map(d => kilitliMi([bir, iki], d))).toEqual([true, false])
  })
  it('kilitli ders değiştirilemez ve silinemez', () => {
    const degisen = veri([{ ...bir, notlar: { a: { y1: 5 } } }, iki])
    expect(kilitleriKoru(veri([bir, iki]), degisen).dersler[0].notlar).toEqual({})
    expect(kilitleriKoru(veri([bir, iki]), veri([iki])).dersler.map(d => d.id)).toEqual(['2', '1'])
  })
  it('2. dönem silinince kilit kalkar; ilk açılışta engel olmaz', () => {
    const degisen = veri([{ ...bir, notlar: { a: { y1: 5 } } }])
    expect(kilitleriKoru(veri([bir, iki]), degisen).dersler[0].notlar).toEqual({ a: { y1: 5 } })
    expect(kilitleriKoru(veri([bir]), veri([bir, iki])).dersler).toHaveLength(2)
  })
})

describe('sınıf özeti', () => {
  it('notu olmayanı saymaz; 50 geçer', () => {
    expect(sinifOzeti([80, 50, 49.5, null])).toEqual({ ortalama: 59.833333333333336, gecen: 2, kalan: 1, sayi: 3 })
  })
  it('hiç not yoksa ortalama boştur', () => {
    expect(sinifOzeti([null])).toEqual({ ortalama: null, gecen: 0, kalan: 0, sayi: 0 })
  })
})

describe('arşiv', () => {
  const d = (id: string, yil: string, donem: 1 | 2): Ders => ({ ...ders([], {}), id, yil, donem })
  const liste = [d('a', '2025-2026', 2), d('b', '2026-2027', 2), d('c', '2025-2026', 1), d('e', '2026-2027', 1)]
  it('yıllar yeniden eskiye, dönemler 1 ve 2 sırasıyla gruplanır', () => {
    expect(yillaraGore(liste).map(y => [y.yil, y.donemler.map(g => g.dersler[0].id)]))
      .toEqual([['2026-2027', ['e', 'b']], ['2025-2026', ['c', 'a']]])
  })
  it('eğitim yılı biçimini denetler', () => {
    expect([' 2026-2027 ', '2026-2028', '26-27', '2026'].map(yilGecerli)).toEqual([true, false, false, false])
  })
  it('takvim yılı eylülde değişir', () => {
    expect(takvimYili(new Date(2027, 7, 31))).toBe('2026-2027')
    expect(takvimYili(new Date(2027, 8, 1))).toBe('2027-2028')
  })
})

describe('puan sınırı', () => {
  const temrin = { id: 't', ad: 't', tarih: '', grup: 1 as const, olcutler: [{ id: 'a', ad: 'a', puan: 40 }, { id: 'b', ad: 'b', puan: 60 }] }
  it('aşan ölçütü ve 100 üstü toplamı bildirir', () => {
    expect(temrinAsimi(temrin, undefined)).toBe(false)
    expect(temrinAsimi(temrin, { olcut: { a: 40, b: 60 } })).toBe(false)
    expect(temrinAsimi(temrin, { olcut: { a: 50, b: 10 } })).toBe(true)
    expect(temrinAsimi({ ...temrin, olcutler: [] }, { puan: 120 })).toBe(true)
  })
})
