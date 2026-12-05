// Word (.docx) dosyasındaki tabloları, Excel sayfasıyla aynı yapıda okur.
import { coz, zipAc, type Sayfa } from './xlsxOku'

/** 1 → A, 27 → AA */
const harf = (n: number): string => (n > 26 ? harf(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + (n - 1) % 26)

const paragraflar = (xml: string) => [...xml.matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)]
  .map(([, p]) => [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(?:br|tab|cr)(?:\s[^>]*)?\/>/g)]
    .map(m => (m[1] !== undefined ? coz(m[1]) : m[0].startsWith('<w:tab') ? ' ' : '\n')).join('').trim())
  .filter(Boolean).join('\n')

function tablo(xml: string, ad: string): Sayfa {
  const satirlar: Sayfa['satirlar'] = new Map()
  const birlesik: string[] = []
  /** sütun no → süren dikey birleşmenin ilk ve son satırı */
  const dikey = new Map<number, [number, number]>()
  const kapat = (sutun: number) => {
    const d = dikey.get(sutun)
    if (d && d[1] > d[0]) birlesik.push(`${harf(sutun)}${d[0]}:${harf(sutun)}${d[1]}`)
    dikey.delete(sutun)
  }
  ;[...xml.matchAll(/<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/g)].forEach(([, tr], i) => {
    const no = i + 1
    const satir: Record<string, string> = {}
    let sutun = 1 + Number(/<w:gridBefore w:val="(\d+)"/.exec(tr)?.[1] ?? 0)
    for (const [, tc] of tr.matchAll(/<w:tc(?:\s[^>]*)?>([\s\S]*?)<\/w:tc>/g)) {
      const en = Number(/<w:gridSpan w:val="(\d+)"/.exec(tc)?.[1] ?? 1)
      const birlesme = /<w:vMerge(?:\s+w:val="(\w+)")?\s*\/>/.exec(tc)
      if (birlesme && birlesme[1] !== 'restart' && dikey.has(sutun)) dikey.get(sutun)![1] = no
      else {
        kapat(sutun)
        const metin = paragraflar(tc)
        if (metin) satir[harf(sutun)] = metin
        if (birlesme) dikey.set(sutun, [no, no])
      }
      sutun += en
    }
    satirlar.set(no, satir)
  })
  for (const sutun of [...dikey.keys()]) kapat(sutun)
  return { ad, satirlar, birlesik, formuller: new Map(), gizli: false }
}

/** Tablolar ve tabloların dışındaki yazılar (başlık, eğitim yılı). */
export async function docxOku(veri: Uint8Array): Promise<{ sayfalar: Sayfa[]; baslik: string }> {
  const xml = await (await zipAc(veri))('word/document.xml')
  const tablolar = /<w:tbl>[\s\S]*?<\/w:tbl>/g
  return {
    sayfalar: [...xml.matchAll(tablolar)].map((m, i) => tablo(m[0], `Tablo ${i + 1}`)),
    baslik: paragraflar(xml.replace(tablolar, '')),
  }
}
