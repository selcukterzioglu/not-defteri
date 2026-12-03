import { beforeEach, describe, expect, it } from 'vitest'
import { cikisYap, girisYap, oku, oturum, profilEkle, profiller, profilSil, yaz } from './depo'
import { bosVeri } from './model'

function bellek() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as Storage
}
beforeEach(() => {
  globalThis.localStorage = bellek()
  globalThis.sessionStorage = bellek()
})

const eski = () => {
  const v = bosVeri()
  v.siniflar.push({ id: 's', yil: '2026-2027', ad: '11-X', ogrenciler: [] })
  localStorage.setItem('not-defteri-deneme', JSON.stringify(v))
}

describe('profiller', () => {
  it('ilk kullanımda liste boştur', () => {
    expect(profiller()).toEqual([])
    expect(oturum()).toBeUndefined()
  })
  it('girişten önceki veri ilk profil olarak korunur', () => {
    eski()
    expect(profiller().map(p => p.id)).toEqual(['ilk'])
    profilEkle('Yeni Öğretmen', '')
    expect(profiller()).toHaveLength(2)
    expect(oku('ilk').siniflar).toHaveLength(1)
  })
  it('her profilin verisi ayrıdır', () => {
    const a = profilEkle('A', 'Okul'), b = profilEkle('B', '')
    const v = oku(a)
    v.siniflar.push({ id: 's', yil: '2026-2027', ad: '9-A', ogrenciler: [] })
    yaz(a, v)
    expect(oku(a).ayarlar.ogretmen).toBe('A')
    expect(oku(b).siniflar).toEqual([])
  })
  it('çıkış oturumu kapatır, profil listede kalır', () => {
    const a = profilEkle('A', '')
    expect(oturum()).toBe(a)
    cikisYap()
    expect(oturum()).toBeUndefined()
    girisYap(a)
    expect(oturum()).toBe(a)
  })
  it('silinen profilin verisi de silinir ve geri gelmez', () => {
    eski()
    profilSil('ilk')
    expect(profiller()).toEqual([])
    expect(oku('ilk').siniflar).toEqual([])
  })
})
