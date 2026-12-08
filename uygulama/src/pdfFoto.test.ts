import { describe, expect, it } from 'vitest'
import { fotoListeCoz } from './pdfFoto'

const parca = (x: number, y: number, s: string, en = s.length * 4) => ({ x, y, en, s })
/** Ortası verilen yere yazılmış parça. */
const ortali = (orta: number, y: number, s: string) => parca(orta - s.length * 2, y, s)
const foto = (orta: number, y: number) => ({ x: orta - 27, y, en: 55, boy: 60, pEn: 131, pBoy: 169 })

describe('fotoğraflı sınıf listesi', () => {
  const sayfa = {
    parcalar: [
      parca(100, 772, 'AMP - 11. Sınıf / '), parca(172, 772, 'XY Şubesi (DENEME ALANI)'),
      // İlk sütunda ad iki parça, ikinci sütunda iki satır, üçüncüde fotoğraf yok
      parca(60, 687, 'AL', 8), parca(68, 687, 'İ ÖRNEK', 28), ortali(80, 680, '101'),
      ortali(150, 687, 'AYŞE NUR'), ortali(150, 680, 'DENEME'), ortali(150, 672, '2045'),
      ortali(221, 687, 'CAN SINAMA'), ortali(221, 680, '3'),
      parca(480, 40, '01/01/2027'), parca(560, 40, '1'),
    ],
    resimler: [foto(80, 695), foto(150, 695), { x: 50, y: 37, en: 84, boy: 37 }],
  }

  it('sınıf adı, numara, ad ve fotoğraf eşleşir', () => {
    const [sinif, ...diger] = fotoListeCoz([sayfa])
    expect(diger).toEqual([])
    expect(sinif.ad).toBe('11XY')
    expect(sinif.ogrenciler.map(o => [o.no, o.ad, o.kutu?.x])).toEqual([
      [101, 'ALİ ÖRNEK', 53], [3, 'CAN SINAMA', undefined], [2045, 'AYŞE NUR DENEME', 123],
    ])
  })

  it('sınıf başlığı olmayan sayfadan öğrenci alınmaz', () => {
    expect(fotoListeCoz([{ parcalar: sayfa.parcalar.slice(2), resimler: sayfa.resimler }])).toEqual([])
  })
})
