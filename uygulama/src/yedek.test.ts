import { bosVeri } from './model'
import { describe, expect, it } from 'vitest'
import { denemeVerisi } from './deneme'
import { ayniKullanici, yedekAdi, yedekCoz, yedekMetni } from './yedek'

describe('yedek', () => {
  it('yedeklenen veri aynen geri yüklenir', () => {
    const veri = denemeVerisi()
    expect(yedekCoz(yedekMetni(veri))?.veri).toEqual(veri)
  })
  it.each([
    'bozuk',
    '{}',
    'null',
    JSON.stringify(denemeVerisi()),
    '{"tur":"not-defteri-yedek","veri":{"ayarlar":{},"siniflar":[{"id":"s"}],"dersler":[]}}',
    '{"tur":"not-defteri-yedek","veri":{"ayarlar":{},"siniflar":[],"dersler":[null]}}',
  ])('geçersiz dosyayı reddeder: %s', metin => {
    expect(yedekCoz(metin)).toBeUndefined()
  })
  it('dosya adında öğretmen adı geçer', () => {
    expect(yedekAdi(denemeVerisi())).toMatch(/^not-defteri-yedek-Deneme-Öğretmen-\d{4}-\d\d-\d\d\.zip$/)
  })
})

it('aynı kullanıcı öğretmen adından anlaşılır', () => {
  const ile = (ogretmen: string) => ({ ...bosVeri(), ayarlar: { ...bosVeri().ayarlar, ogretmen } })
  expect(ayniKullanici(ile('İpek IŞIK'), ile(' ipek  ışık '))).toBe(true)
  expect(ayniKullanici(ile(''), ile('İpek Işık'))).toBe(true)
  expect(ayniKullanici(ile('İpek Işık'), ile('Başka Öğretmen'))).toBe(false)
})
