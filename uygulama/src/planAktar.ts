// Yıllık çalışma planı Excel dosyasının okunması. Beklenen sütunlar: AY | HAFTA | Planlanan Faaliyetler.
import { AYLAR } from './koordinator'
import { xlsxOku, type Sayfa } from './xlsxOku'

const buyuk = (s: string) => s.trim().toLocaleUpperCase('tr')
const AY_NO = new Map(AYLAR.map((ad, i) => [buyuk(ad), i + 1]))

const satirlara = (metin: string) => metin.split(/\r?\n|\s{6,}/)
  .map(s => s.replace(/\s+/g, ' ').trim().replace(/\s*,$/, '')).filter(Boolean)

export function sayfadanPlan({ satirlar, birlesik }: Sayfa): Record<string, string> {
  /** HAFTA hücresi birden çok satıra yayılıyorsa son satırı. */
  const haftaSonu = new Map(birlesik.flatMap(b => {
    const m = /^B(\d+):B(\d+)$/.exec(b)
    return m ? [[Number(m[1]), Number(m[2])] as const] : []
  }))
  const plan: Record<string, string[]> = {}
  let ay: number | undefined
  let hafta: number | undefined
  let son = 0
  for (const no of [...satirlar.keys()].sort((a, b) => a - b)) {
    const { A, B, C } = satirlar.get(no)!
    if (A) {
      const yeni = AY_NO.get(buyuk(A))
      // Ay adı dışındaki yazılar (dönem başlığı, sütun başlığı) önceki haftayı kapatır
      if (yeni !== ay || !yeni) hafta = undefined
      ay = yeni
    }
    if (B) {
      const n = Number(B.trim().replace(/\.$/, ''))
      hafta = ay && Number.isInteger(n) && n >= 1 && n <= 5 ? n : undefined
      son = Math.max(no, haftaSonu.get(no) ?? no)
    } else if (no > son + 1) {
      // Araya boş satır girdiyse plan bitmiştir; alttaki imza yazıları alınmaz
      hafta = undefined
    }
    if (!hafta) continue
    son = Math.max(son, no)
    if (C) (plan[`${ay}-${hafta}`] ??= []).push(...satirlara(C))
  }
  return Object.fromEntries(Object.entries(plan).filter(([, s]) => s.length).map(([k, s]) => [k, s.join('\n')]))
}

/** Dosyadaki sayfalardan en çok haftası okunan plan; plan bulunamazsa boş. */
export async function planOku(veri: Uint8Array) {
  const planlar = (await xlsxOku(veri)).map(sayfadanPlan)
  const sayi = (p: object) => Object.keys(p).length
  return planlar.sort((a, b) => sayi(b) - sayi(a))[0] ?? {}
}
