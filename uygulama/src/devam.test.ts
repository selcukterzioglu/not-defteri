import { describe, expect, it } from 'vitest'
import { cizelgeKodlari, isaretToplami, VARSAYILAN_GOREVLER, isaretle, kodHatasi, kodKullaniliyor } from './devam'
import { denemeVerisi } from './deneme'

const veri = () => {
  const v = denemeVerisi()
  v.devamKodlari = [{ harf: 'Ö', ad: 'Önlük getirmedi' }]
  // Bu testler temizlik tanımı ve kaydı olmayan dersle başlar
  delete v.temizlikKodlari
  delete v.dersler[0].temizlik
  v.dersler[0].devam = { '2026-10-09': { o0: ['D', 'Ö'] }, '2026-10-02': { o0: ['Ö'], o1: ['G'] }, '2026-10-16': {} }
  return v
}

describe('devamsızlık', () => {
  it('standart işaretler D G R İ F, ardından öğretmeninkiler', () => {
    expect(cizelgeKodlari(veri()).map(k => k.harf)).toEqual(['D', 'G', 'R', 'İ', 'F', 'Ö'])
  })
  it('dönem toplamlarını sayar', () => {
    expect(isaretToplami(veri().dersler[0], 'o0')).toEqual({ D: 1, Ö: 2 })
    expect(isaretToplami(veri().dersler[0], 'o4')).toEqual({})
    expect(isaretToplami(veri().dersler[0], 'o0', t => t === '2026-10-09')).toEqual({ Ö: 1 })
  })
  it('birden çok işaret tanım sırasıyla tutulur', () => {
    const k = cizelgeKodlari(veri())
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

describe('temizlik', () => {
  it('varsayılan görevler geçerli işaretlerdir', () => {
    const v = veri()
    expect(VARSAYILAN_GOREVLER.map(k => [k.harf, k.ad])).toEqual([['M', 'Masa'], ['S', 'Süpürge']])
    for (const k of VARSAYILAN_GOREVLER) expect(kodHatasi(v, k.harf, k.ad, 'temizlik')).toBe('')
  })
  const temizlikli = () => {
    const v = veri()
    v.temizlikKodlari = [{ harf: 'S', ad: 'Süpürge' }, { harf: 'D', ad: 'Depo' }]
    v.dersler[0].temizlik = { '2026-10-02': { o0: ['S'] }, '2026-10-09': { o0: ['S', 'D'] } }
    return v
  }
  it('yalnız öğretmenin tanımladığı değerleri kullanır; devamsızlıktan bağımsızdır', () => {
    expect(cizelgeKodlari(veri(), 'temizlik')).toEqual([])
    expect(cizelgeKodlari(temizlikli(), 'temizlik').map(k => k.harf)).toEqual(['S', 'D'])
    expect(kodHatasi(veri(), 'd', 'Depo', 'temizlik')).toBe('')
    expect(kodHatasi(temizlikli(), 's', 'x', 'temizlik')).not.toBe('')
  })
  it('sayıları ve kullanımı ayrı tutar', () => {
    const v = temizlikli()
    expect(isaretToplami(v.dersler[0], 'o0', undefined, 'temizlik')).toEqual({ S: 2, D: 1 })
    expect(kodKullaniliyor(v, 'S', 'temizlik')).toBe(true)
    expect(kodKullaniliyor(v, 'S')).toBe(false)
  })
})
