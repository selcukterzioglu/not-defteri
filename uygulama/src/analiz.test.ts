import { describe, expect, it } from 'vitest'
import { ciktiAnalizi, duzey, gucluk, istatistik, katildi, kodAyir, maddeGucluk } from './analiz'
import type { Cizelge } from './model'

// Rehberdeki örnek öğrenci: 19, 15, 10, 0, 8, 5, 0 = 57
const sorular: [string, number][] = [['Gezegen', 20], ['Tutulma', 15], ['Tutulma', 20], ['Kuvvet', 10], ['Kuvvet', 10], ['Hareket', 15], ['Hareket', 10]]
const sinav: Cizelge = {
  olcutler: sorular.map(([ad, puan], i) => ({ id: `s${i}`, ad, puan })),
  puanlar: {
    a: { s0: 19, s1: 15, s2: 10, s3: 0, s4: 8, s5: 5, s6: 0 },
    b: { s0: 11, s1: 15, s2: 20, s3: 10, s4: 10, s5: 15, s6: 10 },
    r: { s0: 20 },
  },
  kodlar: { r: 'G', d: 'G' },
}

describe('sınav analizi', () => {
  it('yalnız sınava girenleri sayar', () => {
    expect(['a', 'b', 'r', 'd', 'yok'].map(o => katildi(sinav, o))).toEqual([true, true, false, false, false])
  })
  it('madde güçlüğü ortalama / en yüksek puandır', () => {
    expect(maddeGucluk(sinav, ['a', 'b'], 's0')).toBe(0.75)
    expect(maddeGucluk(sinav, [], 's0')).toBeNull()
  })
  it('ortalama, en düşük, en yüksek ve dağılım', () => {
    const s = istatistik(sinav, ['a', 'b'])!
    expect([s.ortalama, s.enDusuk, s.enYuksek, s.basariYuzdesi]).toEqual([74, 57, 91, 100])
    expect([s.dagilim[5], s.dagilim[9]]).toEqual([1, 1])
    expect(istatistik(sinav, [])).toBeNull()
  })
  it('rehberdeki öğrenme çıktısı yüzdelerini ve düzeylerini verir', () => {
    const c = ciktiAnalizi(sinav, ['a'])
    expect(c.map(x => [x.soruSayisi, x.enFazla, x.alinan, Math.round(x.yuzde! * 10) / 10, duzey(x.yuzde!)])).toEqual([
      [1, 20, 19, 95, 'Yüksek'], [2, 35, 25, 71.4, 'Orta'], [2, 20, 8, 40, 'Düşük'], [2, 25, 5, 20, 'Düşük'],
    ])
  })
  it('güçlük adları ve kazanım kodu', () => {
    expect([0.29, 0.66, 0.86].map(gucluk)).toEqual(['Zor', 'Orta', 'Kolay'])
    expect(kodAyir('FB.6.1.1. Gezegenleri sınıflandırabilme')).toEqual({ kod: 'FB.6.1.1.', metin: 'Gezegenleri sınıflandırabilme' })
    expect(kodAyir('Sayaç kurabilme')).toEqual({ kod: '', metin: 'Sayaç kurabilme' })
  })
})
