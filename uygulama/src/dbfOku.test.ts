// Uydurma bir ders bilgi formu: sayfalar, PDF'ten okunan yazı ve çizgiler olarak kurulur.
import { describe, expect, it } from 'vitest'
import { dbfCoz } from './dbfOku'
import type { TabloSayfasi } from './pdfOku'

const yaz = (x: number, y: number, s: string, kalin = false) => ({ x, y, en: s.length * 4, s, ...(kalin && { kalin }) })
/** Verilen sütun sınırlarında, verilen yüksekliklerde yatay çizgili tablo. */
const cizgiler = (xs: number[], ys: number[]) => ({
  yatay: ys.map(y => ({ y, x0: xs[0], x1: xs.at(-1)! })),
  dikey: xs.map(x => ({ x, y0: ys.at(-1)!, y1: ys[0] })),
})
const sayfa = (parcalar: TabloSayfasi['parcalar'], ...tablolar: ReturnType<typeof cizgiler>[]): TabloSayfasi =>
  ({ parcalar, yatay: tablolar.flatMap(t => t.yatay), dikey: tablolar.flatMap(t => t.dikey) })

const form: TabloSayfasi[] = [
  sayfa([
    yaz(200, 800, 'DERS BİLGİ FORMU'),
    yaz(55, 750, 'DERSİN ADI'), yaz(160, 750, 'DENEME DERSİ'),
    yaz(55, 720, 'DERSİN SINIFI'), yaz(160, 720, '9. Sınıf'),
    yaz(55, 690, 'DERSİN SÜRESİ'), yaz(160, 690, 'Haftalık 2 Ders Saati'),
    yaz(55, 660, 'ÖĞRENME ÇIKTILARI'), yaz(160, 665, 'Kesme işlemlerini yapabilme'), yaz(160, 653, 'Delme işlemlerini yapabilme'),
    yaz(55, 620, 'EĞİLİMLER'), yaz(160, 620, 'E1.1. Merak'),
  ], cizgiler([50, 150, 545], [770, 735, 705, 675, 635, 600])),
  sayfa([
    yaz(55, 780, 'Öğrenme Birimi'), yaz(450, 780, 'Süre'),
    yaz(160, 750, 'Kesme İşlemleri'), yaz(450, 750, '40 / 16'),
    yaz(160, 720, 'Delme İşlemleri'), yaz(450, 720, '40/56'),
  ], cizgiler([50, 156, 432, 545], [795, 765, 735, 705])),
  sayfa([
    yaz(55, 780, 'BİRİM'), yaz(150, 780, 'ÇIKTI'), yaz(230, 780, 'AÇIKLAMA'), yaz(440, 780, 'İÇERİK ÇERÇEVESİ'),
    yaz(55, 730, 'Kesme'), yaz(55, 718, 'İşlemleri'),
    yaz(150, 730, 'Kesme işlemlerini yapabil'), yaz(150, 718, 'me'),
    yaz(230, 740, 'Testereyle keser.', true), yaz(230, 728, 'Testere türleri'), yaz(230, 716, 'açıklanır.'), yaz(230, 704, 'Makasla keser.', true),
    yaz(440, 740, 'Testere'), yaz(440, 715, 'Makas'),
    yaz(55, 660, 'Delme İşlemleri'), yaz(150, 660, 'Delme işlemlerini yapabilme'), yaz(230, 660, 'Matkapla deler.', true), yaz(440, 660, 'Matkap'),
    yaz(55, 600, 'UYGULAMA FAALİYETLERİ / TEMRİNLER'),
    yaz(55, 570, 'BİRİM'), yaz(150, 570, 'TEMRİNLER'), yaz(360, 570, 'İLİŞKİLİ BİLEŞENLER'),
    yaz(55, 530, 'Kesme İşlemleri'), yaz(150, 540, 'Sac kesmek.'), yaz(150, 528, 'Boru kesmek.'), yaz(360, 540, 'E1.1. Merak'),
  ], cizgiler([50, 148, 223, 432, 545], [795, 765, 690, 630]), cizgiler([50, 148, 354, 545], [585, 555, 500])),
  // Sayfa sonunda bölünen temrin hücresi ve sonraki birim
  sayfa([
    yaz(150, 770, 'Profil kesmek.'),
    yaz(55, 730, 'Delme İşlemleri'), yaz(150, 730, 'Delik delmek.'),
  ], cizgiler([50, 148, 354, 545], [790, 750, 710])),
]

describe('ders bilgi formu', () => {
  const bilgi = dbfCoz(form)!
  it('ders kimliğini ve süreleri okur', () => {
    expect(bilgi).toMatchObject({ ad: 'DENEME DERSİ', sinif: '9. Sınıf', haftalikSaat: 2, egilimler: ['E1.1. Merak'] })
    expect(bilgi.birimler.map(b => [b.ad, b.toplamSaat, b.saat])).toEqual([['Kesme İşlemleri', 40, 16], ['Delme İşlemleri', 40, 56]])
  })
  it('süreç bileşenlerini kalın yazıdan ayırır, bölünen çıktıyı düzeltir', () => {
    expect(bilgi.birimler[0].cikti).toBe('Kesme işlemlerini yapabilme')
    expect(bilgi.birimler[0].kazanimlar).toEqual([{ ad: 'Testereyle keser.', alt: ['Testere türleri açıklanır.'] }, { ad: 'Makasla keser.', alt: [] }])
    expect(bilgi.birimler[0].icerik).toEqual(['Testere', 'Makas'])
    expect(bilgi.birimler[1].kazanimlar.map(k => k.ad)).toEqual(['Matkapla deler.'])
  })
  it('sayfaya bölünen temrinleri doğru birime yazar', () => {
    expect(bilgi.birimler[0].temrinler).toEqual(['Sac kesmek.', 'Boru kesmek.', 'Profil kesmek.'])
    expect(bilgi.birimler[1].temrinler).toEqual(['Delik delmek.'])
  })
  it('eski tip formu süre tablosu, konu, kazanım ve temrinleriyle okur', () => {
    const klasik: TabloSayfasi[] = [
      sayfa([
        yaz(200, 800, 'DERS BİLGİ FORMU'),
        yaz(55, 750, 'DERSİN ADI'), yaz(176, 750, 'ESKİ DERS'),
        yaz(55, 720, 'DERSİN SINIFI'), yaz(176, 720, '10. Sınıf'),
        yaz(55, 690, 'DERSİN SÜRESİ'), yaz(176, 690, 'Haftalık 8 Ders Saati'),
        yaz(55, 660, 'ORTAM VE DONANIM'), yaz(176, 660, 'Ortam: Atölye'), yaz(176, 648, 'Donanım: Multimetre'),
        yaz(55, 600, 'KAZANIM SAYISI'), yaz(250, 600, 'ÖĞRENME BİRİMİ'), yaz(390, 600, 'SAYISI'), yaz(450, 600, 'SAATİ'),
        yaz(180, 570, 'RÖLE UYGULAMALARI'), yaz(400, 570, '2'), yaz(457, 570, '16'),
        yaz(180, 540, 'SENSÖR UYGULAMALARI'), yaz(400, 540, '1'), yaz(457, 540, '8'),
        yaz(180, 510, 'TOPLAM'), yaz(400, 510, '3'), yaz(457, 510, '24'),
      ], cizgiler([50, 170, 383, 440, 489, 545], [770, 735, 705, 675, 630, 590, 555, 525, 500])),
      sayfa([
        yaz(85, 760, 'ÖĞRENME BİRİMİ'), yaz(192, 755, 'KONULAR'), yaz(290, 760, 'KAZANIMLARI ve KAZANIM'), yaz(320, 748, 'AÇIKLAMALARI'),
        yaz(62, 730, 'RÖLE'), yaz(62, 718, 'UYGULAMALARI'),
        yaz(168, 730, '1. Röle Yapısı'), yaz(168, 700, '2. Röle Devreleri'),
        yaz(282, 730, '1. Rölenin yapısını açıklar.'), yaz(300, 718, '\uf0b7 Uçlar tespit'), yaz(318, 706, 'edilir.'), yaz(282, 690, '2. Röle devresi kurar.'),
        yaz(62, 650, 'SENSÖR UYGULAMALARI'), yaz(168, 650, '1. Isı Sensörü'), yaz(282, 650, '1. Isı sensörü bağlar.'),
        yaz(190, 600, 'UYGULAMA FAALİYETLERİ/TEMRİNLER'),
        yaz(62, 540, 'RÖLE UYGULAMALARI'), yaz(180, 550, 'Röle ile yük kontrolü'), yaz(180, 538, 'Zamanlayıcı yapımı.'),
        yaz(62, 500, 'SENSÖR UYGULAMALARI'), yaz(180, 500, 'NTC uygulaması'),
      ], cizgiler([56, 163, 276, 539], [771, 744, 670, 620]), cizgiler([56, 170, 539], [565, 520, 480])),
    ]
    const b = dbfCoz(klasik)!
    expect(b).toMatchObject({ klasik: true, ad: 'ESKİ DERS', haftalikSaat: 8, formToplami: 24 })
    expect(b.arac).toContain('Multimetre')
    expect(b.birimler.map(x => [x.ad, x.saat, x.kazanimSayisi])).toEqual([['RÖLE UYGULAMALARI', 16, 2], ['SENSÖR UYGULAMALARI', 8, 1]])
    expect(b.birimler[0].kazanimlar).toEqual([{ ad: 'Rölenin yapısını açıklar.', alt: ['Uçlar tespit edilir.'] }, { ad: 'Röle devresi kurar.', alt: [] }])
    expect(b.birimler[0].icerik).toEqual(['Röle Yapısı', 'Röle Devreleri'])
    expect(b.birimler[0].temrinler).toEqual(['Röle ile yük kontrolü', 'Zamanlayıcı yapımı.'])
    expect(b.birimler[1].temrinler).toEqual(['NTC uygulaması'])
  })
  it('başka bir belgeyi tanımaz', () => {
    expect(dbfCoz([sayfa([yaz(10, 10, 'Başka belge')])])).toBeUndefined()
  })
})
