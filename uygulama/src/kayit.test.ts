import { describe, expect, it, vi } from 'vitest'
import { kaydedici, type KayitDurumu } from './kayit'
import { BozukDosya, dosyaKasasi } from './kasa'

describe('sıralı kayıt', () => {
  it('yazma sürerken gelenlerden yalnız sonuncusu, sırayla yazılır', async () => {
    const yazilan: number[] = []
    let birak = () => {}
    const k = kaydedici<number>(async n => {
      if (n === 1) await new Promise<void>(c => void (birak = c))
      yazilan.push(n)
    }, () => {})
    k.ekle(1)
    await vi.waitFor(() => expect(birak.toString()).toContain('c'))
    k.ekle(2)
    k.ekle(3)
    birak()
    expect(await k.bitir()).toBe(true)
    expect(yazilan).toEqual([1, 3])
  })
  it('hatayı bildirir, sonraki başarılı yazma temizler', async () => {
    const durum: KayitDurumu[] = []
    let bozuk = true
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const k = kaydedici<number>(async () => { if (bozuk) throw new Error('çıkarıldı') }, d => durum.push(d))
    k.ekle(1)
    expect(await k.bitir()).toBe(false)
    expect(durum.at(-1)).toEqual({ bekliyor: false, hata: true })
    bozuk = false
    k.ekle(2)
    expect(await k.bitir()).toBe(true)
    expect(durum.at(-1)).toEqual({ bekliyor: false, hata: false })
  })
})

describe('dosya kasası', () => {
  it('anahtarı gönderir; olmayan dosya null, hata yanıtı hatadır', async () => {
    const istekler: [string, RequestInit][] = []
    let kod = 204
    const k = dosyaKasasi('gizli', async (yol, s) => {
      istekler.push([String(yol), s!])
      return new Response(null, { status: kod })
    })
    expect(await k.oku('abc')).toBeNull()
    expect(istekler[0]).toMatchObject(['/api/dosya/abc', { headers: { 'X-Anahtar': 'gizli' } }])
    kod = 500
    await expect(k.oku('abc')).rejects.toThrow()
    await expect(k.yaz('abc', '{}')).rejects.toThrow()
  })
  it('okunamayan dosyayı yedek zamanıyla bildirir, yedekten açmada başlatıcının açıklamasını verir', async () => {
    const k = dosyaKasasi('gizli', async yol => String(yol).includes('yedekten')
      ? new Response('Okunabilen bir yedek bulunamadı.', { status: 404 })
      : Response.json({ bozuk: true, yedek: '2026-12-10T09:29:00+03:00' }, { status: 409 }))
    const hata = await k.oku('abc').catch(e => e)
    expect(hata).toBeInstanceOf(BozukDosya)
    expect(hata).toMatchObject({ ad: 'abc', yedek: new Date('2026-12-10T06:29:00Z') })
    await expect(k.yedektenAc('abc')).rejects.toThrow('Okunabilen bir yedek bulunamadı.')
  })
})
