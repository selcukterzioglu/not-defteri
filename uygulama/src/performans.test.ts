import { describe, expect, it } from 'vitest'
import { donemNotu } from './hesap'
import type { Cizelge, Ders } from './model'
import { katildi } from './analiz'
import { eskiKodlariTasi } from './tasima'
import { yeniPuan, dagit, ogrencininSorulari, perfSonucu, performansMetni, performansNotu, yaziliNotu, yuzMu, elleGirilmis, perfToplami, varsayilanCizelge } from './performans'

const topla = (r: Record<string, number>) => Math.round(Object.values(r).reduce((a, b) => a + b, 0) * 100) / 100

describe.each(['dersIci', 'uygulama'] as const)('%s dağıtımı', tur => {
  const olcutler = varsayilanCizelge[tur].olcutler
  it('0-100 arası her toplamda tutar ve hiçbir ölçüt sınırı aşmaz', () => {
    for (let toplam = 0; toplam <= 100; toplam += 0.5) {
      const d = dagit(toplam, olcutler)
      expect(topla(d)).toBe(toplam)
      for (const o of olcutler) {
        expect(d[o.id]).toBeLessThanOrEqual(o.puan)
        // ağırlıklı paydan en çok 1 puan sapar
        expect(Math.abs(d[o.id] - (toplam * o.puan) / 100)).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('performans', () => {
  const olcutler = varsayilanCizelge.dersIci.olcutler
  it('Excel ile aynı sonucu verir (60 puan)', () => {
    expect(Object.values(dagit(60, olcutler))).toEqual([3, 6, 6, 3, 3, 3, 3, 3, 30])
  })
  it('97-99 toplamlarında son ölçüt 50 puanı aşmaz (Excel hatası)', () => {
    for (const t of [97, 98, 99]) expect(dagit(t, olcutler).di8).toBeLessThanOrEqual(50)
  })
  it('elle değişikliği fark eder', () => {
    const d = dagit(60, olcutler)
    expect(elleGirilmis(olcutler, d)).toBe(false)
    expect(elleGirilmis(olcutler, { ...d, di0: 5, di8: 28 })).toBe(true)
    expect(perfToplami(olcutler, {})).toBeNull()
  })
  const ders = (kodlar = {}): Ders => ({
    id: 'd', yil: '', donem: 1, sinifId: 's', ad: '', temrinler: [], kayitlar: {}, notlar: {},
    performans: { dersIci: { ...varsayilanCizelge.dersIci, puanlar: { a: dagit(80, olcutler), c: dagit(70, olcutler) }, kodlar } },
  })
  it('not çizelgeden gelir; puansız öğrencide boştur', () => {
    expect([donemNotu(ders(), 'a'), donemNotu(ders(), 'b'), performansNotu(ders(), 'a', 'p1')]).toEqual([80, null, null])
  })
  it('D, R ve İ temrindeki gibi işler', () => {
    const d = ders({ a: 'R', b: 'D', c: 'D' })
    expect(['a', 'b', 'c'].map(o => performansNotu(d, o, 'p2'))).toEqual([null, 0, 70])
    expect(['a', 'b', 'c'].map(o => performansMetni(d, o, 'p2'))).toEqual(['R', 'D', '70 (D)'])
  })
})

describe('kazanım bazlı yazılı', () => {
  const sorular = [10, 10, 20, 20, 15, 10, 15].map((puan, i) => ({ id: `s${i}`, ad: 'Kazanım', puan }))
  const ders: Ders = {
    id: 'd', yil: '', donem: 1, sinifId: 's', ad: '', temrinler: [], kayitlar: {},
    notlar: { a: { y1: 5, y2: 60 }, b: { y1: 90 } },
    sinavlar: { y1: { olcutler: sorular, puanlar: { a: { s0: 10, s3: 15, s6: 15 } }, kodlar: { c: 'G' } } },
  }
  it('not sorulardan gelir, elle girilen yok sayılır', () => {
    expect(['a', 'b', 'c'].map(o => yaziliNotu(ders, o, 'y1'))).toEqual([40, null, 0])
    expect(donemNotu(ders, 'a')).toBe(50)
  })
  it('kazanım bazlı olmayan yazılı elle girilen değerdir', () => expect(yaziliNotu(ders, 'a', 'y2')).toBe(60))
  it('100 kontrolü', () => {
    expect(yuzMu(sorular)).toBe(true)
    expect(yuzMu(sorular.slice(1))).toBe(false)
    expect(yuzMu([{ id: '1', ad: '', puan: 33.3 }, { id: '2', ad: '', puan: 33.3 }, { id: '3', ad: '', puan: 33.4 }])).toBe(true)
  })
})

it('yazılıdaki eski D/R/İ kodları notları değiştirmeden taşınır', () => {
  const olcutler = [{ id: 's', ad: 'K', puan: 100 }]
  const ders: Ders = {
    id: 'd', yil: '', donem: 1, sinifId: 's', ad: '', temrinler: [], kayitlar: {}, notlar: {},
    sinavlar: { y1: { olcutler, puanlar: { b: { s: 70 }, c: { s: 50 } }, kodlar: { a: 'D', b: 'D', c: 'R' } } },
  }
  const once = ['a', 'b', 'c'].map(o => yaziliNotu(ders, o, 'y1'))
  const [sonra] = eskiKodlariTasi({ ayarlar: { okul: '', ogretmen: '', mudur: '' }, yillar: [], siniflar: [], dersler: [ders] }).dersler
  expect(['a', 'b', 'c'].map(o => yaziliNotu(sonra, o, 'y1'))).toEqual(once)
  expect(sonra.sinavlar!.y1!.kodlar).toEqual({ a: 'G' })
})

it('yeni ölçütün puanı 100\'ü aşmaz', () => {
  const o = (puan: number) => [{ id: '1', ad: '', puan }]
  expect([[], o(95), o(100), o(120)].map(yeniPuan)).toEqual([10, 5, 0, 0])
})

describe('BEP öğrencisinin yazılısı', () => {
  const sinav: Cizelge = {
    olcutler: [{ id: 's1', ad: 'A', puan: 50 }, { id: 's2', ad: 'B', puan: 50 }],
    bepOlcutler: [{ id: 'b1', ad: 'Basit A', puan: 60 }, { id: 'b2', ad: 'Basit B', puan: 40 }],
    puanlar: { a: { s1: 40, s2: 30 }, bep: { b1: 60, b2: 20 } },
    kodlar: { g: 'G' },
  }
  it('notu kendi sorularından hesaplanır', () => {
    expect(perfSonucu(sinav, 'a')).toBe(70)
    expect(perfSonucu(sinav, 'bep')).toBe(80)
    expect(perfSonucu(sinav, 'g')).toBe(0)
  })
  it('öğrencinin cevapladığı sorular', () => {
    expect(ogrencininSorulari(sinav, {}).map(s => s.id)).toEqual(['s1', 's2'])
    expect(ogrencininSorulari(sinav, { bep: true }).map(s => s.id)).toEqual(['b1', 'b2'])
    expect(ogrencininSorulari({ ...sinav, bepOlcutler: undefined }, { bep: true })).toEqual([])
  })
  it('BEP öğrencisi sınıf analizine sınava girmiş sayılmaz', () => {
    expect(katildi(sinav, 'a')).toBe(true)
    expect(katildi(sinav, 'bep')).toBe(false)
  })
})
