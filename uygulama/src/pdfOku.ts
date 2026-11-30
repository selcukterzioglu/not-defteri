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

export interface Parca { x: number; y: number; en: number; s: string }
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
