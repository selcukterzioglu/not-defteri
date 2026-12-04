import { describe, expect, it } from 'vitest'
import type { TabloSayfasi } from './pdfOku'
import { pdfdenPlan } from './planPdf'

// Sütunlar: AY 0–50, HAFTA 50–100, faaliyetler 100–500
const yazi = (x: number, y: number, s: string) => ({ x, y, en: s.length * 4, s })
const cizgi = (y: number, x0 = 0) => ({ y, x0, x1: 500 })
const dikey = (y0: number, y1: number) => [0, 50, 100, 500].map(x => ({ x, y0, y1 }))
const baslik = [yazi(20, 705, 'AY'), yazi(65, 705, 'HAFTA'), yazi(150, 705, 'Planlanan Faaliyetler')]

describe('PDF yıllık plan', () => {
  it('birleşik ay ve hafta hücrelerini çizgilerden ayırır, taşan satırı birleştirir', () => {
    const sayfa: TabloSayfasi = {
      parcalar: [...baslik,
        yazi(10, 640, 'EKİM'), yazi(73, 665, '1'), yazi(110, 685, 'Birinci iş uzun bir'), yazi(110, 672, 'cümleyle sürer'),
        yazi(110, 655, 'İkinci iş'), yazi(73, 605, '2'), yazi(110, 605, 'Üçüncü iş'),
        // Tablonun altındaki imza yazıları
        yazi(200, 560, 'Müdür Yardımcısı')],
      yatay: [cizgi(720), cizgi(700), cizgi(670, 100), cizgi(630, 50), cizgi(580)],
      dikey: dikey(580, 720),
    }
    expect(pdfdenPlan([sayfa])).toEqual({ '10-1': 'Birinci iş uzun bir cümleyle sürer\nİkinci iş', '10-2': 'Üçüncü iş' })
  })
  it('sayfaya bölünen haftayı sürdürür', () => {
    const ilk: TabloSayfasi = {
      parcalar: [...baslik, yazi(10, 680, 'KASIM'), yazi(73, 680, '4'), yazi(110, 680, 'Baş')],
      yatay: [cizgi(720), cizgi(700), cizgi(660)], dikey: dikey(660, 720),
    }
    const ikinci: TabloSayfasi = {
      parcalar: [yazi(110, 780, 'Devam'), yazi(10, 750, 'ARALIK'), yazi(73, 750, '1'), yazi(110, 750, 'Yeni')],
      yatay: [cizgi(800), cizgi(770), cizgi(730)], dikey: dikey(730, 800),
    }
    expect(pdfdenPlan([ilk, ikinci])).toEqual({ '11-4': 'Baş\nDevam', '12-1': 'Yeni' })
  })
  it('tablo çizgisi yoksa boş döner', () => {
    expect(pdfdenPlan([{ parcalar: baslik, yatay: [], dikey: [] }])).toEqual({})
  })
})
