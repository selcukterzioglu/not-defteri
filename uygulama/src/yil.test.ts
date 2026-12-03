import { describe, expect, it } from 'vitest'
import { degerCoz } from './giris'
import { donemNotu, kilitleriKoru, kilitliMi, uygulama } from './hesap'
import { bosVeri, type Ders, type Veri } from './model'
import { perfSonucu } from './performans'
import { eskiKodlariTasi } from './tasima'
import { arsivde, guncelYil, ikinciDonemiAc, numarayaGore, ogrenciSirasi, yilSil } from './yil'

const ders = (id: string, yil = '2026-2027', donem: 1 | 2 = 1): Ders =>
  ({ id, yil, donem, sinifId: 's', ad: 'Mikro', temrinler: [], notlar: {}, kayitlar: {} })
const veri = (...dersler: Ders[]): Veri => ({
  ...bosVeri(), yillar: [{ ad: '2026-2027', donem: 1 }], dersler,
  siniflar: [{ id: 's', yil: '2026-2027', ad: '11-X', ogrenciler: [{ id: 'b', no: 20, ad: 'B' }, { id: 'a', no: 5, ad: 'A', ayrildi: '2026-11-02' }, { id: 'c', no: 7, ad: 'C' }] }],
})

describe('eğitim yılı', () => {
  it('yeni yıl açılınca önceki yılın dersleri arşive geçer', () => {
    const v = veri(ders('x'))
    expect(arsivde(v, v.dersler[0])).toBe(false)
    v.yillar.push({ ad: '2027-2028', donem: 0 })
    expect(guncelYil(v)?.ad).toBe('2027-2028')
    expect(arsivde(v, v.dersler[0])).toBe(true)
  })
  it('dersi olan yıl silinmez, boş yıl sınıflarıyla silinir', () => {
    const v = veri(ders('x'))
    yilSil(v, '2026-2027')
    expect(v.yillar).toHaveLength(1)
    v.dersler = []
    yilSil(v, '2026-2027')
    expect([v.yillar, v.siniflar]).toEqual([[], []])
  })
})

describe('2. dönemi açma', () => {
  it('dersleri boş notlarla aktarır, proje ve performans ölçütlerini taşır, 1. dönemi kilitler', () => {
    const d = ders('x')
    d.notlar = { b: { y1: 90, projeAldi: true, projeGorevi: 'Robot' }, c: { y1: 50 } }
    d.performans = { dersIci: { hedef: 'p2', olcutler: [{ id: 'k', ad: 'K', puan: 100 }], puanlar: { b: { k: 80 } } } }
    const v = veri(d)
    ikinciDonemiAc(v, '2026-2027')
    ikinciDonemiAc(v, '2026-2027')
    expect(v.dersler).toHaveLength(2)
    const ikinci = v.dersler[1]
    expect(ikinci.notlar).toEqual({ b: { projeAldi: true, projeGorevi: 'Robot' } })
    expect(ikinci.performans?.dersIci).toEqual({ hedef: 'p2', olcutler: [{ id: 'k', ad: 'K', puan: 100 }], puanlar: {} })
    expect(kilitliMi(v.dersler, v.dersler[0])).toBe(true)
    expect(kilitliMi(v.dersler, ikinci)).toBe(false)
  })
})

describe('bu ders bende değil', () => {
  it('işaretliyken değiştirilemez ve silinemez; işaret kaldırılınca açılır', () => {
    const eski = veri({ ...ders('x'), bendeDegil: true })
    const degisik = structuredClone(eski)
    degisik.dersler[0].notlar = { b: { y1: 10 } }
    expect(kilitleriKoru(eski, degisik).dersler[0].notlar).toEqual({})
    const silinmis = { ...structuredClone(eski), dersler: [] }
    expect(kilitleriKoru(eski, silinmis).dersler).toHaveLength(1)
    const acik = structuredClone(eski)
    delete acik.dersler[0].bendeDegil
    expect(kilitliMi(kilitleriKoru(eski, acik).dersler, acik.dersler[0])).toBe(false)
  })
})

describe('proje ve F kodu', () => {
  it('proje yalnız 2. dönem notuna katılır', () => {
    const n = { b: { y1: 50, projeAldi: true, proje: 100 } }
    expect(donemNotu({ ...ders('x'), notlar: n }, 'b')).toBe(50)
    expect(donemNotu({ ...ders('y', '2026-2027', 2), notlar: n }, 'b')).toBe(75)
  })
  it('F puan girilmiş olsa da temrin ve performans ortalamasına katılmaz', () => {
    const t = (id: string) => ({ id, ad: id, tarih: '', grup: 1 as const, olcutler: [] })
    const d = { ...ders('x'), temrinler: [t('1'), t('2')], kayitlar: { '1': { b: { puan: 80 } }, '2': { b: { kod: 'F' as const, puan: 0 } } } }
    expect(uygulama(d, 'b', 1)).toBe(80)
    expect(perfSonucu({ olcutler: [], puanlar: {}, kodlar: { b: 'F' } }, 'b')).toBeNull()
    expect(degerCoz('f')).toEqual({ tamam: true, deger: 'F' })
  })
})

describe('öğrenci sırası', () => {
  it('numaraya göre sıralar, ayrılanlar altta kalır', () => {
    const v = numarayaGore(veri())
    expect(v.siniflar[0].ogrenciler.map(o => o.no)).toEqual([5, 7, 20])
    expect(ogrenciSirasi(v.siniflar[0]).map(o => o.no)).toEqual([7, 20, 5])
  })
})

describe('eski verinin taşınması', () => {
  it('yılları çıkarır, iki yılda kullanılan sınıfı ayırır, projeyi 2. döneme geçirir', () => {
    const bir = ders('x', '2025-2026'), iki = ders('y', '2025-2026', 2), yeni = ders('z', '2026-2027')
    bir.notlar = { b: { proje: 70, projeGorevi: 'Robot' } }
    const eski = veri(bir, iki, yeni) as unknown as Record<string, unknown>
    delete eski.yillar
    const v = eskiKodlariTasi(eski as unknown as Veri)
    expect(v.yillar).toEqual([{ ad: '2025-2026', donem: 2 }, { ad: '2026-2027', donem: 1 }])
    expect(v.siniflar.map(s => [s.id, s.yil])).toEqual([['s', '2026-2027'], ['s@2025-2026', '2025-2026']])
    expect(v.dersler.map(d => d.sinifId)).toEqual(['s@2025-2026', 's@2025-2026', 's'])
    expect(v.dersler[1].notlar.b).toEqual({ projeAldi: true, projeGorevi: 'Robot', proje: 70 })
  })
})
