import { describe, expect, it } from 'vitest'
import type { Sinif } from './model'
import { fotoEslestir, listeyiIsle } from './sinifListesi'

const sinif = (): Sinif => ({ id: 's', yil: '2026-2027', ad: '11-X', ogrenciler: [
  { id: 'a', no: 102, ad: 'Eski Ad', foto: 'eski' },
  { id: 'b', no: 105, ad: 'Listede Yok' },
] })
const liste = [{ no: 102, ad: 'AYŞE DENEME', foto: 'yeni' }, { no: 101, ad: 'ALİ ÖRNEK', foto: 'ali' }]

describe('PDF listesini sınıfa işleme', () => {
  it('adı günceller, yeniyi ekler, kimseyi silmez, mevcut fotoğrafı korur', () => {
    const s = sinif()
    listeyiIsle(s, liste, false)
    expect(s.ogrenciler.map(o => [o.no, o.ad, o.foto])).toEqual([[101, 'ALİ ÖRNEK', 'ali'], [102, 'AYŞE DENEME', 'eski'], [105, 'Listede Yok', undefined]])
    expect(s.ogrenciler[1].id).toBe('a')
  })

  it('istenirse mevcut fotoğrafı değiştirir; fotoğrafsız satır fotoğrafı silmez', () => {
    const s = sinif()
    listeyiIsle(s, liste, true)
    expect(s.ogrenciler[1].foto).toBe('yeni')
    listeyiIsle(s, [{ no: 102, ad: 'AYŞE DENEME' }], true)
    expect(s.ogrenciler[1].foto).toBe('yeni')
  })
})

describe('resimli liste', () => {
  const ogrenciler = [
    { id: 'a', no: 1, ad: 'A' },
    { id: 'b', no: 2, ad: 'B', foto: 'eski' },
    { id: 'c', no: 3, ad: 'C' },
    { id: 'd', no: 4, ad: 'D', ayrildi: '2026-10-01' },
  ]

  it('numarayla eşler, eksik ve fazlayı bildirir', () => {
    const e = fotoEslestir(ogrenciler, [
      { no: 1, ad: 'başka yazım', foto: 'bir' },
      { no: 2, ad: 'B', foto: 'iki' },
      { no: 9, ad: 'Z', foto: 'dokuz' },
    ])
    expect(e.eklenecek.map(o => o.no)).toEqual([1])
    expect(e.degisecek.map(o => o.no)).toEqual([2])
    expect(e.bulunamayan.map(o => o.no)).toEqual([3])
    expect(e.fazla.map(o => o.no)).toEqual([9])
  })
})
