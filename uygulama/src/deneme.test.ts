import { describe, expect, it } from 'vitest'
import { denemeVerisi } from './deneme'
import { donemNotu } from './hesap'
import { aylikForm, ziyaretHatasi } from './koordinator'
import { eskiKodlariTasi } from './tasima'
import { arsivde, guncelYil } from './yil'

describe('deneme verisi', () => {
  const v = denemeVerisi()
  it('yüklendiği gibi kalır ve başvuruları tutarlıdır', () => {
    expect(eskiKodlariTasi(denemeVerisi())).toEqual(v)
    for (const d of v.dersler) {
      const sinif = v.siniflar.find(s => s.id === d.sinifId)!
      expect(sinif.yil).toBe(d.yil)
      for (const id of Object.keys(d.notlar)) expect(sinif.ogrenciler.some(o => o.id === id)).toBe(true)
    }
  })
  it('güncel yıl, arşiv, ders türleri ve atölyenin bütün bölümleri doludur', () => {
    expect(guncelYil(v)!.ad).toBe('2026-2027')
    expect(v.dersler.some(d => arsivde(v, d))).toBe(true)
    expect(v.dersler.some(d => d.mesem) && v.dersler.some(d => d.kultur)).toBe(true)
    const d = v.dersler[0]
    for (const bolum of [d.temrinler, d.performans, d.sinavlar, d.devam, d.temizlik, d.kontroller]) expect(Object.keys(bolum!).length).toBeGreaterThan(0)
    expect(donemNotu(d, 'o0')).toBeGreaterThan(0)
  })
  it('aylık görev formu dolu hazırlanır', () => {
    const yil = guncelYil(v)!
    expect(ziyaretHatasi(yil.ziyaretler!)).toBeFalsy()
    const bloklar = aylikForm(yil, v.koordinatorluk, '2026-12')
    expect(bloklar.length).toBeGreaterThan(3)
    expect(bloklar.every(b => b.yazi)).toBe(true)
  })
})
