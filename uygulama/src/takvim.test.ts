import { describe, expect, it } from 'vitest'
import { bosVeri, type Ders, type Takvim, type Yil } from './model'
import { eskiKodlariTasi } from './tasima'
import { dersGunuNe, dersHaftalari, gunDegistir, haftaninGunu, kapanma, resmiTatil, takvimHatasi, yarimGun } from './takvim'

const takvim: Takvim = { d1: { bas: '2026-10-19', bit: '2026-11-20' }, d2: { bas: '2027-02-08', bit: '2027-06-25' }, ara1: { bas: '2026-11-09', bit: '2026-11-13' } }
const yil: Yil = { ad: '2026-2027', donem: 1, takvim }
const ders = (ek: Partial<Ders> = {}): Ders => ({ id: 'x', yil: yil.ad, donem: 1, sinifId: 's', ad: 'D', temrinler: [], notlar: {}, kayitlar: {}, gun: 4, ...ek })
const ozet = (d: Ders, y = yil) => dersHaftalari(y, d).map(h => [h.no, h.tarih, h.kapali?.tur])

describe('tatiller', () => {
  it('sabit ve dini bayramları tanır', () => {
    expect(resmiTatil('2026-10-29')).toBe('Cumhuriyet Bayramı')
    expect(['2027-03-09', '2027-03-11', '2027-05-19', '2027-05-16'].map(t => !!resmiTatil(t))).toEqual([true, true, true, true])
    expect(['2027-03-08', '2027-03-12', '2026-10-28'].map(resmiTatil)).toEqual([undefined, undefined, undefined])
  })
  it('arife ve 28 Ekim yarım gündür', () => {
    expect(['2027-03-08', '2026-05-26', '2026-10-28', '2026-10-27'].map(yarimGun)).toEqual([true, true, true, false])
  })
  it('idari tatil ve ara tatil günü kapatır', () => {
    expect(kapanma({ ...yil, idari: [{ tarih: '2026-10-22' }] }, '2026-10-22')).toEqual({ tur: 'idari', ad: 'İdari tatil' })
    expect(kapanma({ ...yil, idari: [{ tarih: '2026-10-22', aciklama: 'Kar tatili' }] }, '2026-10-22')?.ad).toBe('İdari tatil: Kar tatili')
    expect(kapanma(yil, '2026-11-12')?.tur).toBe('ara')
    expect(kapanma(yil, '2026-10-22')).toBeUndefined()
  })
})

describe('dönem haftaları', () => {
  it('dönemin tüm ders günlerini tatilleriyle listeler', () => {
    expect(haftaninGunu('2026-10-29')).toBe(4)
    expect(ozet(ders())).toEqual([
      [1, '2026-10-22', undefined], [2, '2026-10-29', 'resmi'], [3, '2026-11-05', undefined],
      [4, '2026-11-12', 'ara'], [5, '2026-11-19', undefined],
    ])
  })
  it('ders günü istenen tarihten itibaren değişir', () => {
    const d = ders()
    gunDegistir(d, '2026-11-02', 1)
    expect(dersHaftalari(yil, d).map(h => h.tarih)).toEqual(['2026-10-22', '2026-10-29', '2026-11-02', '2026-11-09', '2026-11-16'])
    expect([dersGunuNe(d, '2026-11-01'), dersGunuNe(d, '2026-11-02')]).toEqual([4, 1])
    gunDegistir(d, '2026-11-01', 2)
    expect(d.gunDegisimleri).toEqual([{ tarih: '2026-11-01', gun: 2 }])
  })
  it('girilmiş kayıt gün değişse de listede kalır', () => {
    const d = ders({ devam: { '2026-10-22': {} } })
    d.gun = 5
    const ilk = dersHaftalari(yil, d)[0]
    expect([ilk.tarih, ilk.kayitli, ilk.programDisi]).toEqual(['2026-10-22', true, true])
  })
  it('takvim ya da ders günü yoksa yalnız kayıtlar görünür', () => {
    const d = ders({ devam: { '2026-10-22': {} } })
    expect(ozet(d, { ad: yil.ad, donem: 1 })).toEqual([[undefined, '2026-10-22', undefined]])
    expect(dersHaftalari(yil, ders({ gun: undefined }))).toEqual([])
  })
})

describe('takvim denetimi', () => {
  it('geçerli takvimi kabul eder', () => {
    expect(takvimHatasi('2026-2027', takvim)).toBe('')
  })
  it.each([
    { d1: { bas: '', bit: '' } },
    { d1: { bas: '2026-11-20', bit: '2026-10-19' } },
    { d2: { bas: '2026-11-01', bit: '2027-06-25' } },
    { d1: { bas: '2025-10-19', bit: '2026-11-20' } },
    { ara1: { bas: '2026-11-09', bit: '' } },
    { ara2: { bas: '2027-01-01', bit: '2027-01-05' } },
  ])('hatayı bildirir %o', ek => {
    expect(takvimHatasi('2026-2027', { ...takvim, ...ek })).not.toBe('')
  })
})

describe('eski idari tatil kaydı', () => {
  it('yalnız tarih tutan kayıt taşınır, ikinci taşımada değişmez', () => {
    const v = { ...bosVeri(), yillar: [{ ...yil, idari: ['2026-10-22'] as unknown as Yil['idari'] }] }
    expect(eskiKodlariTasi(eskiKodlariTasi(v)).yillar[0].idari).toEqual([{ tarih: '2026-10-22' }])
  })
})
