import { describe, expect, it } from 'vitest'
import type { Sinif } from './model'
import { listeyiIsle } from './sinifListesi'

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
