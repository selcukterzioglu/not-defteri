import { describe, expect, it } from 'vitest'
import { devamKodlari, devamToplami, isaretle, kodHatasi, kodKullaniliyor } from './devam'
import { denemeVerisi } from './deneme'

const veri = () => {
  const v = denemeVerisi()
  v.devamKodlari = [{ harf: 'Ö', ad: 'Önlük getirmedi' }]
  v.dersler[0].devam = { '2026-10-09': { o0: ['D', 'Ö'] }, '2026-10-02': { o0: ['Ö'], o1: ['G'] }, '2026-10-16': {} }
  return v
}

describe('devamsızlık', () => {
  it('standart işaretler D G R İ F, ardından öğretmeninkiler', () => {
    expect(devamKodlari(veri()).map(k => k.harf)).toEqual(['D', 'G', 'R', 'İ', 'F', 'Ö'])
  })
  it('dönem toplamlarını sayar', () => {
    expect(devamToplami(veri().dersler[0], 'o0')).toEqual({ D: 1, Ö: 2 })
    expect(devamToplami(veri().dersler[0], 'o4')).toEqual({})
    expect(devamToplami(veri().dersler[0], 'o0', t => t === '2026-10-09')).toEqual({ Ö: 1 })
  })
  it('birden çok işaret tanım sırasıyla tutulur', () => {
    const k = devamKodlari(veri())
    expect(isaretle(['Ö'], 'D', k)).toEqual(['D', 'Ö'])
    expect(isaretle(['D', 'Ö'], 'D', k)).toEqual(['Ö'])
  })
  it('yeni işareti denetler', () => {
    const v = veri()
    expect(kodHatasi(v, 'm', 'Malzeme getirmedi')).toBe('')
    for (const harf of ['d', 'i', 'ö', '', '1', 'ABC']) expect(kodHatasi(v, harf, 'x')).not.toBe('')
    expect(kodHatasi(v, 'M', ' ')).not.toBe('')
  })
  it('kullanılan işareti bilir', () => {
    expect(kodKullaniliyor(veri(), 'Ö')).toBe(true)
    expect(kodKullaniliyor(veri(), 'M')).toBe(false)
  })
})
