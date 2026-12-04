// Yıllık çalışma planı dosyasının (Excel ya da PDF) okunması.
// Beklenen tablo: AY | HAFTA | Planlanan Faaliyetler.
import { ayNo, haftaNo, planKur, satirlara } from './planOrtak'
import { pdfdenPlan } from './planPdf'
import { xlsxOku, type Sayfa } from './xlsxOku'
import type { TabloSayfasi } from './pdfOku'

const sutunSirasi = (s: string) => [...s].reduce((n, h) => n * 26 + h.charCodeAt(0) - 64, 0)

/** Sütunlar "HAFTA" başlığından bulunur; başlık yoksa A, B, C sayılır. */
function sutunlar(satirlar: Sayfa['satirlar']) {
  for (const satir of satirlar.values()) {
    const bul = (ad: string) => Object.keys(satir).find(s => satir[s].trim().toLocaleUpperCase('tr') === ad)
    const hafta = bul('HAFTA')
    const ay = bul('AY')
    if (!hafta || !ay) continue
    const faaliyet = Object.keys(satir).filter(s => sutunSirasi(s) > sutunSirasi(hafta)).sort((a, b) => sutunSirasi(a) - sutunSirasi(b))[0]
    if (faaliyet) return { ay, hafta, faaliyet }
  }
  return { ay: 'A', hafta: 'B', faaliyet: 'C' }
}

export function sayfadanPlan({ satirlar, birlesik }: Sayfa): Record<string, string> {
  const s = sutunlar(satirlar)
  /** HAFTA hücresi birden çok satıra yayılıyorsa son satırı. */
  const haftaSonu = new Map(birlesik.flatMap(b => {
    const m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(b)
    return m && m[1] === s.hafta && m[3] === s.hafta ? [[Number(m[2]), Number(m[4])] as const] : []
  }))
  const plan = planKur()
  let ay: number | undefined
  let hafta: number | undefined
  let son = 0
  for (const no of [...satirlar.keys()].sort((a, b) => a - b)) {
    const satir = satirlar.get(no)!
    if (satir[s.ay]) {
      const yeni = ayNo(satir[s.ay])
      // Ay adı dışındaki yazılar (dönem başlığı, sütun başlığı) önceki haftayı kapatır
      if (yeni !== ay || !yeni) hafta = undefined
      ay = yeni
    }
    if (satir[s.hafta]) {
      hafta = ay ? haftaNo(satir[s.hafta]) : undefined
      son = Math.max(no, haftaSonu.get(no) ?? no)
    } else if (no > son + 1) {
      // Araya boş satır girdiyse plan bitmiştir; alttaki imza yazıları alınmaz
      hafta = undefined
    }
    if (!hafta) continue
    son = Math.max(son, no)
    if (satir[s.faaliyet]) plan.ekle(`${ay}-${hafta}`, satirlara(satir[s.faaliyet]))
  }
  return plan.sonuc()
}

const pdfMi = (veri: Uint8Array) => new TextDecoder().decode(veri.subarray(0, 5)) === '%PDF-'

/** Plan bulunamazsa boş döner. PDF kitaplığı yalnız PDF seçilince yüklenir. */
export async function planOku(veri: Uint8Array, pdfOkuyucu: () => Promise<(v: Uint8Array) => Promise<TabloSayfasi[]>> =
  async () => (await import('./pdfYukle')).pdfTablo) {
  if (pdfMi(veri)) return pdfdenPlan(await (await pdfOkuyucu())(veri))
  // Excel'de sayfalar arasından en çok haftası okunan plan alınır
  const planlar = (await xlsxOku(veri)).map(sayfadanPlan)
  const sayi = (p: object) => Object.keys(p).length
  return planlar.sort((a, b) => sayi(b) - sayi(a))[0] ?? {}
}
