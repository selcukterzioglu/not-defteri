import { describe, expect, it } from 'vitest'
import { havuzOku, havuzXlsx } from './projeHavuzu'

describe('konu havuzu', () => {
  it('yazılan şablon aynen geri okunur', async () => {
    const konu = { id: 'a', ders: 'Teknik Resim', birim: 'Çizgiler', konu: 'Norm yazı <A>', calisma: 'Levha çiz', urun: 'Pafta', zorluk: 'Kolay' }
    const [okunan, ...fazla] = await havuzOku(havuzXlsx([konu, { ...konu, id: 'b' }, { ...konu, konu: 'Manuel Proje Konusu 1' }]))
    expect(fazla).toEqual([])
    expect(okunan).toMatchObject({ ...konu, id: okunan.id })
  })

  it('boş şablondan konu çıkmaz', async () => {
    expect(await havuzOku(havuzXlsx([]))).toEqual([])
  })
})
