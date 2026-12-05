import { beforeEach, describe, expect, it } from 'vitest'
import { adGuncelle, anahtarlaGir, cikisYap, girisYap, kurtarmaylaGir, oturumuSurdur, parolaylaGir, profilEkle, profiller, profilSil, profilYukle, veriYaz } from './depo'
import { bosVeri } from './model'
import { parolaKurali, sifrele, yeniKilit } from './sifre'
import { yedekAc, yedekMetni, yedekPaketle } from './yedek'

let depo: Map<string, string>
function bellek(m = new Map<string, string>()) {
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as Storage
}
beforeEach(() => {
  depo = new Map()
  globalThis.localStorage = bellek(depo)
  globalThis.sessionStorage = bellek()
})

const eski = () => {
  const v = bosVeri()
  v.siniflar.push({ id: 's', yil: '2026-2027', ad: '11-X', ogrenciler: [] })
  localStorage.setItem('not-defteri-deneme', JSON.stringify(v))
}

describe('profiller', () => {
  it('ilk kullanımda liste boştur', async () => {
    expect(await profiller()).toEqual([])
    expect(await oturumuSurdur()).toBeUndefined()
  })
  it('girişten önceki veri ilk profil olarak korunur', async () => {
    eski()
    expect((await profiller()).map(p => p.id)).toEqual(['ilk'])
    await profilEkle('Yeni Öğretmen', '')
    expect(await profiller()).toHaveLength(2)
    const ilk = (await girisYap('ilk'))!
    expect(ilk.veri.siniflar).toHaveLength(1)
    // Eski düz veri ilk girişte şifrelenir ve anahtarı bir kez gösterilir
    expect(ilk.yeniAnahtar).toMatch(/^(\w{4}-){4}\w{4}$/)
    expect(depo.get('not-defteri-deneme')).not.toContain('11-X')
    expect((await girisYap('ilk'))!.yeniAnahtar).toBeUndefined()
    expect((await profiller()).map(p => p.id)).toContain('ilk')
  })
  it('adı olmayan eski liste verinin içinden tamamlanır', async () => {
    const v = bosVeri()
    v.ayarlar.ogretmen = 'Eski Öğretmen'
    await veriYaz('abc', v)
    localStorage.setItem('not-defteri-profiller', JSON.stringify([{ id: 'abc', sonGiris: 1 }]))
    expect(await profiller()).toMatchObject([{ id: 'abc', ad: 'Eski Öğretmen' }])
  })
  it('her profilin verisi ayrıdır', async () => {
    const a = (await profilEkle('A', 'Okul')).oturum, b = (await profilEkle('B', '')).oturum
    a.veri.siniflar.push({ id: 's', yil: '2026-2027', ad: '9-A', ogrenciler: [] })
    await veriYaz(a.id, a.veri, a.kilit)
    expect((await girisYap(a.id))!.veri.siniflar).toHaveLength(1)
    expect((await girisYap(b.id))!.veri.siniflar).toEqual([])
  })
  it('çıkış oturumu kapatır, profil listede kalır; adı ayarlardan güncellenir', async () => {
    const a = (await profilEkle('A', '')).oturum
    expect((await oturumuSurdur())?.id).toBe(a.id)
    cikisYap()
    expect(await oturumuSurdur()).toBeUndefined()
    a.veri.ayarlar.ogretmen = 'Yeni Ad'
    await adGuncelle(a)
    expect((await profiller())[0].ad).toBe('Yeni Ad')
  })
  it('silinen profilin verisi de silinir', async () => {
    const a = (await profilEkle('A', '')).oturum
    await profilSil(a.id)
    expect(await profiller()).toEqual([])
    expect(depo.has(`not-defteri-veri-${a.id}`)).toBe(false)
  })
  it('bozuk liste ya da veri boş sayılıp üzerine yazılmaz', async () => {
    localStorage.setItem('not-defteri-profiller', 'yarım [')
    await expect(profiller()).rejects.toThrow()
    await expect(profilEkle('A', '')).rejects.toThrow()
    expect(depo.get('not-defteri-profiller')).toBe('yarım [')
  })
  it('yazılamazsa hata verir ve yarım profil bırakmaz', async () => {
    localStorage.setItem = () => { throw new Error('dolu') }
    await expect(profilEkle('A', '')).rejects.toThrow('dolu')
    expect(await profiller()).toEqual([])
  })
})

describe('parolasız profil', () => {
  const sinifli = async () => {
    const { oturum, kurtarma } = await profilEkle('Açık Öğretmen', '')
    oturum.veri.siniflar.push({ id: 's', yil: '2026-2027', ad: 'GIZLI-SINIF', ogrenciler: [] })
    await veriYaz(oturum.id, oturum.veri, oturum.kilit)
    return { oturum, kurtarma }
  }
  it('dosyalar şifreli yazılır; anahtar dosyasıyla sorulmadan açılır', async () => {
    const { oturum, kurtarma } = await sinifli()
    for (const m of depo.values()) expect(m.includes('GIZLI-SINIF') || m.includes(kurtarma)).toBe(false)
    expect((await girisYap(oturum.id))!.veri.siniflar).toHaveLength(1)
    expect((await oturumuSurdur())!.veri.siniflar).toHaveLength(1)
  }, 30_000)
  it('anahtar dosyası kaybolursa anahtar bir kez istenir', async () => {
    const { oturum, kurtarma } = await sinifli()
    depo.delete('not-defteri-veri-anahtarlar')
    expect(await girisYap(oturum.id)).toBeUndefined()
    expect(await anahtarlaGir(oturum.id, 'AAAA-AAAA-AAAA-AAAA-AAAA')).toBeUndefined()
    expect(await anahtarlaGir(oturum.id, kurtarma.toLowerCase())).toBeDefined()
    expect(await girisYap(oturum.id)).toBeDefined()
  }, 30_000)
  it('zip yedeği boş programda anahtarla açılır', async () => {
    const { oturum, kurtarma } = await sinifli()
    const zip = await yedekPaketle(oturum.veri, oturum.kilit)
    expect(new TextDecoder().decode(zip)).not.toContain('GIZLI-SINIF')
    depo.clear()
    expect(await yedekAc(zip)).toBe('sir')
    expect(await yedekAc(zip, ['yanlis'])).toBe('sir')
    const yedek = await yedekAc(zip, [kurtarma.toLowerCase().replaceAll('-', '')])
    if (typeof yedek === 'string') throw new Error(yedek)
    expect(yedek.parolali).toBe(false)
    const yeni = await profilYukle(yedek)
    expect(yeni.kurtarma).toBe(kurtarma)
    expect((await girisYap(yeni.oturum.id))!.veri.siniflar[0].ad).toBe('GIZLI-SINIF')
  }, 30_000)
  it('eski .json yedekleri de açılır', async () => {
    const v = bosVeri()
    const metin = (m: string) => new TextEncoder().encode(m)
    expect(await yedekAc(metin(yedekMetni(v)))).toMatchObject({ parolali: false })
    const { kilit } = await yeniKilit('Eski-Parola1')
    expect(await yedekAc(metin(await sifrele(kilit, yedekMetni(v))), ['Eski-Parola1'])).toMatchObject({ parolali: true, parola: 'Eski-Parola1' })
    expect(await yedekAc(metin('bozuk'))).toBe('gecersiz')
  }, 30_000)
})

describe('parola kuralı', () => {
  it.each(['Ab1!x', 'kucukharf!1', 'BUYUKHARF!1', 'OzelYok123'])('reddeder: %s', p => expect(parolaKurali(p)).not.toBe(''))
  it.each(['Şifre-iyi', 'Abcdef!g'])('kabul eder: %s', p => expect(parolaKurali(p)).toBe(''))
})

describe('parolalı profil', () => {
  it('zip yedeği parola ya da anahtarla açılır', async () => {
    const { oturum, kurtarma } = await profilEkle('A', '', 'Dogru-Parola')
    const zip = await yedekPaketle(oturum.veri, oturum.kilit)
    expect(await yedekAc(zip, ['Dogru-Parola'])).toMatchObject({ parolali: true, parola: 'Dogru-Parola', kurtarma })
    expect(await yedekAc(zip, [kurtarma])).toMatchObject({ parolali: true, kurtarma })
    expect(await yedekAc(zip, ['Yanlis-Parola'])).toBe('sir')
    expect(depo.get('not-defteri-veri-anahtarlar') ?? '').toBe('')
  }, 30_000)
  it('yalnız parolası ya da kurtarma anahtarıyla silinir', async () => {
    const a = await profilEkle('A', '', 'dogru-parola'), b = await profilEkle('B', '', 'baska-parola')
    expect(await profilSil(a.oturum.id)).toBe(false)
    expect(await profilSil(a.oturum.id, 'baska-parola')).toBe(false)
    expect(await profiller()).toHaveLength(2)
    expect(await profilSil(a.oturum.id, 'dogru-parola')).toBe(true)
    expect(await profilSil(b.oturum.id, b.kurtarma)).toBe(true)
    expect(await profiller()).toEqual([])
  }, 30_000)
  it('veri şifreli yazılır; parola ya da kurtarma anahtarıyla açılır', async () => {
    const { oturum, kurtarma } = await profilEkle('Gizli Öğretmen', '', 'dogru-parola')
    oturum.veri.siniflar.push({ id: 's', yil: '2026-2027', ad: 'GIZLI-SINIF', ogrenciler: [] })
    await veriYaz(oturum.id, oturum.veri, oturum.kilit)
    const dosya = () => depo.get(`not-defteri-veri-${oturum.id}`)!
    expect(dosya()).not.toContain('GIZLI-SINIF')
    expect(dosya()).not.toContain('dogru-parola')
    expect(dosya()).not.toContain(kurtarma!)
    expect(await oturumuSurdur()).toBeUndefined()
    expect(await girisYap(oturum.id)).toBeUndefined()
    expect(await parolaylaGir(oturum.id, 'yanlis-parola')).toBeUndefined()
    expect((await parolaylaGir(oturum.id, 'dogru-parola'))!.veri.siniflar[0].ad).toBe('GIZLI-SINIF')

    expect(await kurtarmaylaGir(oturum.id, 'AAAA-AAAA-AAAA-AAAA-AAAA', 'yeni-parola')).toBeUndefined()
    const kurtarilan = await kurtarmaylaGir(oturum.id, kurtarma!.toLowerCase().replaceAll('-', ' '), 'yeni-parola')
    expect(kurtarilan!.veri.siniflar).toHaveLength(1)
    expect(await parolaylaGir(oturum.id, 'dogru-parola')).toBeUndefined()
    expect(await parolaylaGir(oturum.id, 'yeni-parola')).toBeDefined()
  }, 30_000)
})
