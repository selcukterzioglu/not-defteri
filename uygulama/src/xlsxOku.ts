// Excel (.xlsx / .xlsm) dosyasından hücre metinlerini okur; yalnız yıllık plan aktarımının gerektirdiği kadar.

export interface Sayfa {
  ad: string
  /** satır no → sütun harfi → metin */
  satirlar: Map<number, Record<string, string>>
  /** Birleştirilmiş hücreler, ör. "B6:B8". */
  birlesik: string[]
  /** Formüllü hücreler: "B5" → formül (paylaşılan formülün devamında boş). */
  formuller: Map<string, string>
  gizli: boolean
}

export async function zipAc(veri: Uint8Array) {
  const g = new DataView(veri.buffer, veri.byteOffset, veri.byteLength)
  let son = veri.length - 22
  while (son >= 0 && g.getUint32(son, true) !== 0x06054b50) son--
  if (son < 0) throw new Error('Excel ya da Word dosyası değil')
  const parcalar = new Map<string, { yontem: number; bas: number; boy: number }>()
  let p = g.getUint32(son + 16, true)
  for (let i = 0; i < g.getUint16(son + 10, true); i++) {
    const adBoyu = g.getUint16(p + 28, true)
    const yerel = g.getUint32(p + 42, true)
    parcalar.set(new TextDecoder().decode(veri.subarray(p + 46, p + 46 + adBoyu)), {
      yontem: g.getUint16(p + 10, true), boy: g.getUint32(p + 20, true),
      bas: yerel + 30 + g.getUint16(yerel + 26, true) + g.getUint16(yerel + 28, true),
    })
    p += 46 + adBoyu + g.getUint16(p + 30, true) + g.getUint16(p + 32, true)
  }
  return async (ad: string) => {
    const x = parcalar.get(ad)
    if (!x) return ''
    const ham = veri.slice(x.bas, x.bas + x.boy)
    if (x.yontem === 0) return new TextDecoder().decode(ham)
    return new Response(new Blob([ham]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
  }
}

const VARLIK: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
export const coz = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (hepsi, x: string) =>
  x[0] !== '#' ? VARLIK[x] ?? hepsi : String.fromCodePoint(x[1] === 'x' ? parseInt(x.slice(2), 16) : Number(x.slice(1))))
const nitelik = (s: string, ad: string) => coz(new RegExp(`(?:^|\\s)${ad}="([^"]*)"`).exec(s)?.[1] ?? '')
/** Öğedeki tüm <t> metinleri birleşik. */
const metinler = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map(m => coz(m[1])).join('')

export async function xlsxOku(veri: Uint8Array): Promise<Sayfa[]> {
  const parca = await zipAc(veri)
  const ortak = [...(await parca('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => metinler(m[1]))
  const baglar = new Map([...(await parca('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\s([^>]*?)\/?>/g)]
    .map(m => [nitelik(m[1], 'Id'), nitelik(m[1], 'Target')]))
  const sayfalar: Sayfa[] = []
  for (const [, bilgi] of (await parca('xl/workbook.xml')).matchAll(/<sheet\s([^>]*?)\/?>/g)) {
    const hedef = (baglar.get(nitelik(bilgi, 'r:id')) ?? '').replace(/^\//, '')
    const xml = await parca(hedef.startsWith('xl/') ? hedef : `xl/${hedef}`)
    const satirlar: Sayfa['satirlar'] = new Map()
    const formuller: Sayfa['formuller'] = new Map()
    for (const [, n, ic = ''] of xml.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const yer = /^([A-Z]+)(\d+)$/.exec(nitelik(n, 'r'))
      const formul = /<f(?=[\s/>])[^>]*?(?:\/>|>([^<]*)<\/f>)/.exec(ic)
      if (yer && formul) formuller.set(yer[0], coz(formul[1] ?? ''))
      const deger = /<v>([^<]*)<\/v>/.exec(ic)?.[1]
      const tur = nitelik(n, 't')
      const metin = tur === 's' ? ortak[Number(deger)] : tur === 'inlineStr' ? metinler(ic) : deger && coz(deger)
      if (!yer || !metin) continue
      const satir = Number(yer[2])
      satirlar.set(satir, { ...satirlar.get(satir), [yer[1]]: metin })
    }
    sayfalar.push({ ad: nitelik(bilgi, 'name'), gizli: /Hidden/i.test(nitelik(bilgi, 'state')), satirlar, formuller, birlesik: [...xml.matchAll(/<mergeCell\s+ref="([^"]+)"/g)].map(m => m[1]) })
  }
  return sayfalar
}
