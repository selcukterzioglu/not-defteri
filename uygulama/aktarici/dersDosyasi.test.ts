import { describe, expect, it } from 'vitest'
import { donemNotu, temrinSonucu } from '../src/hesap'
import { yaziliNotu } from '../src/performans'
import { kurtarmaUret, yeniKilit } from '../src/sifre'
import { yedekAc, yedekPaketle } from '../src/yedek'
import type { Sayfa } from '../src/xlsxOku'
import { dersDosyasiCoz, isaretler, tarihCoz, veriOlustur } from './dersDosyasi'

/** Hücreler "B5" → yazı; "=" ile başlayan formüldür ve değeri "|" sonrasıdır. */
function sayfa(ad: string, hucreler: Record<string, string | number>, gizli = false): Sayfa {
  const s: Sayfa = { ad, gizli, satirlar: new Map(), birlesik: [], formuller: new Map() }
  for (const [yer, ham] of Object.entries(hucreler)) {
    const [, c, r] = /^([A-Z]+)(\d+)$/.exec(yer)!
    let deger = String(ham)
    if (deger.startsWith('=')) {
      const [f, v = '0'] = deger.slice(1).split('|')
      s.formuller.set(yer, f)
      deger = v
    }
    s.satirlar.set(Number(r), { ...s.satirlar.get(Number(r)), [c]: deger })
  }
  return s
}

// Uydurma okul dosyası
const dosya = () => [
  sayfa('Not', { B5: 1, C5: 'Gizli Şablon' }, true),
  sayfa('9Z SINIF LİSTESİ', { B4: 'Okul No', B5: 11, C5: 'Ali Örnek', B6: 12, C6: 'Ayşe Deneme', B7: 19, C7: 'Can Sınama' }),
  sayfa('9Z ATÖL NOTUYG', {
    D4: '1. YAZILI', H4: 'UYGULAMA 1', K4: 'TOPLAM', M4: 'Temrin 1', N4: 'Lehimleme', O4: 'Temrin 3',
    Q4: 46280 /* 15.09.2026 */, R4: 46287, S4: 46336,
    U1: 'Lamba devresi\nTEMRİN 1', U3: 40, U4: 'ÖNLÜK', V3: 60, V4: 'DEVRE', W4: 'TOPLAM',
    B5: 11, C5: 'Ali Örnek', D5: 70, M5: '=W5|90', N5: 80, U5: 30, V5: 60, W5: '=SUM(U5:V5)|90', Q5: 'd', R5: 'gö', S5: 'ARA TATİL',
    B6: 12, C6: 'Ayşe Deneme', M6: '=W6|0', N6: 'R', U6: 55, Q6: '+',
    B7: 13, C7: 'Can Sınama', M7: '=W7|0',
  }),
  sayfa('9Z ATÖL SINAV ANALİZİ', {
    D2: 'Atölye Dersi', O4: '1. Dönem 1. Yazılı', E7: 40, F7: 60, E8: '1. SORU', F8: '2. SORU', T8: 'TOPLAM PUAN',
    C9: 11, D9: 'Ali Örnek', E9: 30, F9: 40, C10: 19, D10: 'Can Sınama', E10: 'YOK',
  }),
  sayfa('9Z ATÖL PERFORMANS DERS İÇİ', { D3: 'Katılım', E3: 'Düzen', F3: 'TOPLAM', D4: 50, E4: 50, B5: 11, C5: 'Ali Örnek', D5: '=ROUND(F5)|0', E5: '=F5|0', F5: 80 }),
  sayfa('9Z ATÖL TEMİZLİK', { D4: '15.09.2026', B5: 12, C5: 'Ayşe Deneme', D5: 'cs' }),
]

const hazirla = () => {
  const c = dersDosyasiCoz(dosya())
  const esle = (t: 'devam' | 'temizlik') => Object.fromEntries(isaretler(c, t).map(i => [i.yazi, i.oneri]))
  const takvim = { ...c.takvim, d2: { bas: '2027-02-08', bit: '2027-06-18' } }
  return { c, veri: veriOlustur(c, { ogretmen: 'Deneme Öğretmen', okul: 'Örnek Okul', takvim, dersAdlari: [], esleme: { devam: esle('devam'), temizlik: esle('temizlik') } }) }
}

describe('Excel ders dosyası', () => {
  it('tarih başlıklarını okur', () => {
    expect(tarihCoz('46280')).toBe('2026-09-15')
    expect(tarihCoz('5.10.2026')).toBe('2026-10-05')
    expect(tarihCoz('Temrin 1')).toBeUndefined()
  })
  it('ders, öğrenciler, yıl ve takvim çıkar; gizli sayfalar okunmaz', () => {
    const { c, veri } = hazirla()
    expect(c).toMatchObject({ yil: '2026-2027', donem: 1 })
    expect(c.takvim.d1.bas).toBe('2026-09-14')
    expect(c.takvim.ara1).toEqual({ bas: '2026-11-09', bit: '2026-11-13' })
    expect(veri.dersler[0]).toMatchObject({ ad: 'Atölye Dersi', gun: 2 })
    // 19 ve 13 aynı adlı öğrencidir; not çizelgesindeki numara alınır, sınav onunla eşleşir
    expect(veri.siniflar[0].ogrenciler.map(o => o.no)).toEqual([11, 12, 13])
    expect(c.uyarilar.join()).toContain('13 ve 19')
    expect(veri.dersler[0].sinavlar!.y1!.kodlar).toEqual({ [veri.siniflar[0].ogrenciler[2].id]: 'G' })
  })
  it('yalnız yazılmış puanlar alınır; formül sıfırları girilmemiş sayılır', () => {
    const { c, veri } = hazirla()
    const ders = veri.dersler[0]
    const [ali, ayse, can] = veri.siniflar[0].ogrenciler
    expect(ders.temrinler.map(t => [t.ad, t.olcutler.length])).toEqual([['Lamba devresi', 2], ['Lehimleme', 0]])
    const [lamba, lehim] = ders.temrinler
    expect(temrinSonucu(lamba, ders.kayitlar[lamba.id][ali.id])).toBe(90)
    expect(ders.kayitlar[lamba.id][can.id]).toBeUndefined()
    expect(ders.kayitlar[lamba.id][ayse.id]).toBeUndefined()
    expect(ders.kayitlar[lehim.id][ayse.id]).toEqual({ kod: 'R' })
    expect(c.uyarilar.join()).toContain('"55" (üst sınır 40)')
    expect(yaziliNotu(ders, ali.id, 'y1')).toBe(70)
    // (yazılı 70 + performans 80 + uygulama 85) / 3
    expect(donemNotu(ders, ali.id)).toBeCloseTo((70 + 80 + 85) / 3)
    expect(donemNotu(ders, can.id)).toBe(0)
  })
  it('haftalık işaretler eşlenir; tanınmayan yazım aktarılmaz', () => {
    const { c, veri } = hazirla()
    expect(isaretler(c, 'devam').find(i => i.yazi === '+')!.oneri).toBe('')
    const [ali, ayse] = veri.siniflar[0].ogrenciler
    expect(veri.dersler[0].devam).toEqual({ '2026-09-15': { [ali.id]: ['D'] }, '2026-09-22': { [ali.id]: ['G', 'Ö'] } })
    expect(veri.dersler[0].temizlik).toEqual({ '2026-09-15': { [ayse.id]: ['Ç', 'S'] } })
    expect(veri.temizlikKodlari!.map(k => k.ad)).toEqual(['Çöp', 'Süpürge'])
  })
  it('çıkan dosya programda parolayla açılır', async () => {
    const { veri } = hazirla()
    const { kilit } = await yeniKilit('Deneme-Parola')
    const acilan = await yedekAc(await yedekPaketle(veri, kilit), ['Deneme-Parola'])
    expect(acilan).toMatchObject({ parolali: true, parola: 'Deneme-Parola', veri })
  }, 30_000)
  it('parolasız dosya üretilen anahtarla açılır', async () => {
    const { veri } = hazirla()
    const { kilit, kurtarma } = await yeniKilit(undefined, kurtarmaUret())
    const dosyasi = await yedekPaketle(veri, kilit)
    expect(await yedekAc(dosyasi)).toBe('sir')
    expect(await yedekAc(dosyasi, [kurtarma])).toMatchObject({ parolali: false, kurtarma, veri })
  }, 30_000)
  it('başka bir Excel dosyasını reddeder', () => {
    expect(() => dersDosyasiCoz([sayfa('Sayfa1', { A1: 'x' })])).toThrow()
  })
})
