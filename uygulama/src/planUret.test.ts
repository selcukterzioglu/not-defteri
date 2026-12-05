import { describe, expect, it } from 'vitest'
import { bosVeri, type DersBilgi, type OgrenmeBirimi, type Yil } from './model'
import { gunlukPlan, haftaGunleri, planTablosu, sureler, yillikPlanXlsx } from './planCikti'
import { BELIRLI_GUN, ETKINLIK_HAFTASI, KLASIK, haftaDagit, haftaPayi, planUret, satirDuzelt, SUREC, uretilenPlaniEkle, yilHaftalari } from './planUret'
import { yedekCoz, yedekMetni } from './yedek'

const yil: Yil = {
  ad: '2026-2027', donem: 1,
  takvim: { d1: { bas: '2026-09-14', bit: '2026-10-09' }, d2: { bas: '2026-10-19', bit: '2026-11-06' }, ara1: { bas: '2026-09-28', bit: '2026-10-02' } },
}
const birim = (ad: string, saat: number, n: number): OgrenmeBirimi => ({
  ad, saat, toplamSaat: 40, cikti: `${ad} yapabilme`, icerik: [`${ad} konusu`], uygulama: '', temrinler: [], bilesenler: [],
  kazanimlar: Array.from({ length: n }, (_, i) => ({ ad: `${ad} ${i + 1}`, alt: [] })),
})
const bilgi: DersBilgi = {
  ad: 'DENEME', sinif: '9. Sınıf', haftalikSaat: 2, amac: '', egilimler: ['E1'], sdb: [], degerler: [], okuryazarlik: [], disiplinler: '', beceriler: [],
  olcme: 'gözlem', kabuller: '', onDegerlendirme: '', kopru: '', ortam: '', birimler: [birim('Kesme', 4, 3), birim('Delme', 6, 1)],
}

describe('takvimden yıllık plan', () => {
  it('ders ve tatil haftalarını çıkarır', () => {
    expect(yilHaftalari(yil).map(h => h.tatil ?? '-')).toEqual(['-', '-', '1. Dönem Ara Tatili', '-', 'Yarıyıl Tatili', '-', '-', '-'])
    expect(yilHaftalari({ ad: 'x', donem: 1 })).toEqual([])
  })
  it('haftaları ders saatine göre dağıtır', () => {
    // 8,25 → 8 · 5 · 5,25 → 5 · 5 · 12,5 → 13: toplam 36
    expect(haftaDagit([66, 40, 42, 40, 100], 8)).toEqual([8, 5, 5, 5, 13])
    expect(haftaDagit([16, 16, 24, 24, 64, 32, 64, 48], 8)).toEqual([2, 2, 3, 3, 8, 4, 8, 6])
    // Fazlaysa en uzun birim azalır, eksikse artar
    expect(haftaDagit([20, 100, 28], 4, 36)).toEqual([5, 24, 7])
    expect(haftaDagit([20, 80, 28], 4, 36)).toEqual([5, 24, 7])
    const dar = haftaDagit([20, 2, 20], 2, 10)
    expect(dar.reduce((a, b) => a + b)).toBe(10)
    expect(Math.min(...dar)).toBeGreaterThan(0)
  })
  it('TYMM olmayan formdan plan ve günlük plan kurar', () => {
    const { plan } = planUret({ ...bilgi, klasik: true, yontem: 'anlatım', arac: 'tahta' }, yil, { alan: 'Elektrik', dal: 'Haberleşme', kod: '' })!
    expect(plan.sutunlar).toContain(KLASIK.konu)
    const konu = plan.sutunlar.indexOf(KLASIK.konu)
    expect(plan.satirlar.slice(0, 2).map(s => plan.metinler[s.h[konu]])).toEqual(['Kesme\n1. Kesme konusu', '1. Kesme konusu'])
    const g = gunlukPlan({ ...bosVeri(), ayarlar: { okul: 'Deneme Lisesi', ogretmen: '', mudur: '' } }, { id: 'k', ad: 'K', dosya: 'k.pdf', ...plan }, 0)!
    expect(g.basliklar).toEqual(['DENEME LİSESİ', 'ELEKTRİK ALANI', 'HABERLEŞME DALI'])
    expect(g.kimlik).toContainEqual(['Süre', '80 Dakika (2 Ders Saati)'])
    expect(g.bolumler[0].alanlar[0][1]).toBe('Kesme 1\nKesme 2')
    expect(sureler(9)).toMatchObject({ toplam: 360, giris: 60, ana: 240, aciklama: 80, uygulama: 120, tartisma: 40, kapanis: 60 })
  })
  it('36 haftadan sonrasına konu yazmaz', () => {
    const uzun: Yil = { ad: '2026-2027', donem: 1, takvim: { d1: { bas: '2026-09-07', bit: '2027-01-22' }, d2: { bas: '2027-02-08', bit: '2027-06-25' } } }
    const { plan, paylar, uyarilar } = planUret({ ...bilgi, birimler: [birim('Kesme', 36, 1), birim('Delme', 36, 1)] }, uzun, { alan: '', kod: '' })!
    expect(plan.satirlar.filter(s => !s.tatil)).toHaveLength(36)
    expect(paylar).toEqual([18, 18])
    expect(plan.satirlar.at(-1)!.tatil).toBe(ETKINLIK_HAFTASI)
    expect(uyarilar).toHaveLength(1)
  })
  it('maddeleri haftalara böler', () => {
    expect([0, 1, 2].map(h => haftaPayi([1, 2, 3, 4, 5, 6, 7], h, 3))).toEqual([[1, 2, 3], [4, 5], [6, 7]])
    expect([0, 1, 2].map(h => haftaPayi([1, 2], h, 3))).toEqual([[1], [2], [2]])
  })
  const { plan, uyarilar } = planUret(bilgi, yil, { alan: 'Alan', kod: 'DNM', belirliGunler: new Map([['2026-09-14', 'Açılış']]) })!
  const tam = { id: 'p', ad: 'Deneme', dosya: 'x.pdf', ...plan }
  it('planı kurar ve eksik haftayı en uzun birime ekler', () => {
    expect(plan.satirlar.filter(s => !s.tatil).map(s => s.birim)).toEqual([0, 0, 1, 1, 1, 1])
    expect(plan.metinler[plan.satirlar[0].h[plan.sutunlar.indexOf(SUREC)]]).toBe('a) Kesme 1\nb) Kesme 2')
    expect(plan.metinler[plan.satirlar[0].h[plan.sutunlar.indexOf(BELIRLI_GUN)]]).toBe('Açılış')
    // Yuvarlama farkı ve takvimin 36 haftadan kısa olması
    expect(uyarilar).toHaveLength(2)
  })
  it('günlük planı haftadan çıkarır', () => {
    const g = gunlukPlan(bosVeri(), tam, 3)!
    expect(g.kimlik).toContainEqual(['Hafta / Tarih', '3. Hafta (05-09 Ekim)'])
    expect(g.bolumler[0].alanlar[0][1]).toBe('DNM.2 Delme yapabilme')
    expect(gunlukPlan(bosVeri(), tam, 2)).toBeUndefined()
    expect(haftaGunleri('2026-11-30')).toBe('30 Kasım-04 Aralık')
  })
  it('tabloda birim içinde yinelenen hücreleri birleştirir ve Excel üretir', () => {
    const t = planTablosu(tam)
    expect(t.birlesikler[t.sutunlar.indexOf('ÖLÇME DEĞERLENDİRME')]).toEqual([[0, 1], [2, 2], [3, 3], [4, 4], [5, 7]])
    expect(new TextDecoder().decode(yillikPlanXlsx(bosVeri(), tam))).toContain('_xlnm.Print_Titles')
  })
  it('elle düzeltilen haftayı saklar ve yedekten geri okur', () => {
    const veri = bosVeri()
    uretilenPlaniEkle(veri, structuredClone(plan), 'Deneme', 'x.pdf', [], 'p')
    const p = veri.planlar![0]
    satirDuzelt(p, 1, p.sutunlar.map(() => 'yeni'))
    expect(p.satirlar[1].h.map(n => p.metinler[n])).toEqual(p.sutunlar.map(() => 'yeni'))
    expect(p.metinler[p.satirlar[0].h[p.sutunlar.indexOf(BELIRLI_GUN)]]).toBe('Açılış')
    expect(yedekCoz(yedekMetni(veri))?.veri.planlar?.[0].kaynak?.kod).toBe('DNM')
  })
})
