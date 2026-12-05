// PDF'ten metin satırlarını çıkarır. Dosya tarayıcıda okunur, hiçbir yere gönderilmez.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

// Türkçe harfler (İ, ş, ğ, ı) ayrı parça olarak gelebildiği için
// parçaların arasına yalnız gerçekten boşluk varsa boşluk konur.
export function satirMetni(parcalar: { x: number; en: number; s: string }[]) {
  let metin = ''
  let son: number | undefined
  for (const p of parcalar.sort((a, b) => a.x - b.x)) {
    if (!p.s.trim()) {
      metin += ' '
    } else {
      if (son !== undefined && p.x - son > 1) metin += ' '
      metin += p.s
    }
    son = p.x + p.en
  }
  return metin.replace(/\s+/g, ' ').trim()
}

export interface Parca { x: number; y: number; en: number; s: string; kalin?: boolean }
/** Satırlar oluşturulmadan önce istenmeyen parçaları (ör. bir sütunu) ayıklar. */
export type Ayikla = (sayfalar: Parca[][]) => Parca[][]

export async function pdfSatirlari(veri: Uint8Array, ayikla: Ayikla = s => s): Promise<string[][]> {
  const gorev = pdfjs.getDocument({ data: veri })
  const belge = await gorev.promise
  const ham: Parca[][] = []
  for (let n = 1; n <= belge.numPages; n++) {
    const { items } = await (await belge.getPage(n)).getTextContent()
    ham.push(items.flatMap(i =>
      'str' in i && i.str ? [{ x: i.transform[4], y: i.transform[5], en: i.width, s: i.str }] : []))
  }
  await gorev.destroy()
  return ayikla(ham).map(sayfa => {
    const parcalar = [...sayfa].sort((a, b) => b.y - a.y)
    // Dikey konumu birbirine yakın parçalar aynı satırdır
    const satirlar: (typeof parcalar)[] = []
    for (const p of parcalar) {
      const son = satirlar.at(-1)
      if (son && Math.abs(son[0].y - p.y) < 3) son.push(p)
      else satirlar.push([p])
    }
    return satirlar.map(satirMetni).filter(Boolean)
  })
}

export interface TabloSayfasi {
  parcalar: Parca[]
  yatay: { y: number; x0: number; x1: number }[]
  dikey: { x: number; y0: number; y1: number }[]
}

type Matris = number[]
const carp = (a: Matris, b: Matris): Matris => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
]

/** Sayfadaki çizilen yolların yatay ve dikey kenarları (çizgi ya da ince dolgu olarak çizilmiş tablo kenarlıkları). */
function cizgiler(islemler: { fnArray: number[]; argsArray: any[] }) {
  const sonuc: Omit<TabloSayfasi, 'parcalar'> = { yatay: [], dikey: [] }
  let m: Matris = [1, 0, 0, 1, 0, 0]
  const yigin: Matris[] = []
  islemler.fnArray.forEach((islem, i) => {
    const a = islemler.argsArray[i]
    if (islem === pdfjs.OPS.save) yigin.push(m)
    else if (islem === pdfjs.OPS.restore) m = yigin.pop() ?? m
    else if (islem === pdfjs.OPS.transform) m = carp(m, a)
    else if (islem === pdfjs.OPS.paintFormXObjectBegin) {
      yigin.push(m)
      if (a?.[0]) m = carp(m, a[0])
    } else if (islem === pdfjs.OPS.paintFormXObjectEnd) m = yigin.pop() ?? m
    // Yalnız boyanan yollar: kırpma yolları görünür çizgi değildir
    else if (islem === pdfjs.OPS.constructPath && a[0] !== pdfjs.OPS.endPath && a[1]?.[0]) {
      const yol: ArrayLike<number> = a[1][0]
      let ilk: number[] = []
      let once: number[] = []
      const nokta = (x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
      const kenar = (p: number[], q: number[]) => {
        const dx = Math.abs(p[0] - q[0])
        const dy = Math.abs(p[1] - q[1])
        if (dy < 0.5 && dx > 3) sonuc.yatay.push({ y: p[1], x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]) })
        if (dx < 0.5 && dy > 3) sonuc.dikey.push({ x: p[0], y0: Math.min(p[1], q[1]), y1: Math.max(p[1], q[1]) })
      }
      for (let k = 0; k < yol.length;) {
        const tur = yol[k++]
        if (tur === 0) { once = ilk = nokta(yol[k], yol[k + 1]); k += 2 }
        else if (tur === 1) { const p = nokta(yol[k], yol[k + 1]); kenar(once, p); once = p; k += 2 }
        else if (tur === 2) { once = nokta(yol[k + 4], yol[k + 5]); k += 6 }
        else if (tur === 3) { once = nokta(yol[k + 2], yol[k + 3]); k += 4 }
        else if (tur === 4) { kenar(once, ilk); once = ilk }
        else break
      }
    }
  })
  return sonuc
}

/** Tablo çözümü için sayfaların yazıları ve çizgileri. */
export async function pdfTablo(veri: Uint8Array): Promise<TabloSayfasi[]> {
  // fontExtraProperties: kalın yazıyı yazı tipinin adından anlamak için
  const gorev = pdfjs.getDocument({ data: veri, fontExtraProperties: true })
  const belge = await gorev.promise
  const sayfalar: TabloSayfasi[] = []
  for (let n = 1; n <= belge.numPages; n++) {
    const sayfa = await belge.getPage(n)
    const { items } = await sayfa.getTextContent()
    // Yazı tipleri ancak sayfanın işlemleri okunduktan sonra bilinir
    const islemler = await sayfa.getOperatorList()
    const kalin = (ad: string) => sayfa.commonObjs.has(ad) && /bold|black|heavy/i.test(sayfa.commonObjs.get(ad)?.name ?? '')
    sayfalar.push({
      parcalar: items.flatMap(i => 'str' in i && i.str
        ? [{ x: i.transform[4], y: i.transform[5], en: i.width, s: i.str, ...(kalin(i.fontName) && { kalin: true }) }] : []),
      ...cizgiler(islemler),
    })
  }
  await gorev.destroy()
  return sayfalar
}
