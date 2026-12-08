// Tek çalışma sayfalı biçimli Excel (.xlsx) dosyası üretir; ek kütüphane kullanmaz.

export interface Hucre { deger?: string | number; stil: number }
export interface YazilacakSayfa {
  ad: string
  /** Sütun genişlikleri (Excel karakter birimi). */
  sutunlar: number[]
  satirlar: { yukseklik?: number; hucreler: Hucre[] }[]
  /** Birleştirilecek aralıklar, ör. "A1:H1". */
  birlesik: string[]
  /** styles.xml içeriği; hücrelerin stil numaraları buradaki cellXfs sırasıdır. */
  stiller: string
  yatay?: boolean
  /** Verilirse sayfa tek kâğıda sıkıştırılmaz; bu satır her kâğıtta yinelenir. */
  baslikSatiri?: number
  /** Uzun sayfa tek kâğıda sıkıştırılmaz. */
  cokSayfa?: boolean
}

const kacis = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const sutunHarfi = (i: number): string => (i < 26 ? '' : sutunHarfi(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26))

const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})
export const crc32 = (veri: Uint8Array) => (veri.reduce((c, b) => CRC[(c ^ b) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0

/** Sıkıştırmasız zip. */
export function zip(parcalar: [string, string][]): Uint8Array<ArrayBuffer> {
  const bayt = (...alanlar: [number, 2 | 4][]) => alanlar.flatMap(([d, n]) => Array.from({ length: n }, (_, i) => (d >>> (8 * i)) & 255))
  const yazici = new TextEncoder()
  const govde: number[] = []
  const dizin: number[] = []
  for (const [ad, metin] of parcalar) {
    const a = yazici.encode(ad)
    const v = yazici.encode(metin)
    // 0x800: adlar UTF-8 · 0x21: 1 Ocak 1980
    const ortak: [number, 2 | 4][] = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [crc32(v), 4], [v.length, 4], [v.length, 4], [a.length, 2], [0, 2]]
    dizin.push(...bayt([0x02014b50, 4], [20, 2], ...ortak, [0, 2], [0, 2], [0, 2], [0, 4], [govde.length, 4]), ...a)
    govde.push(...bayt([0x04034b50, 4], ...ortak), ...a)
    for (const b of v) govde.push(b)
  }
  const son = bayt([0x06054b50, 4], [0, 4], [parcalar.length, 2], [parcalar.length, 2], [dizin.length, 4], [govde.length, 4], [0, 2])
  return new Uint8Array([...govde, ...dizin, ...son])
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const ANA = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const BAG = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const TUR = 'application/vnd.openxmlformats-officedocument.spreadsheetml'

/** A4 çıktı ayarıyla: genişliğe, başlık satırı yoksa tek sayfaya sığdırılır. */
export function xlsxYaz({ ad, sutunlar, satirlar, birlesik, stiller, yatay, baslikSatiri, cokSayfa }: YazilacakSayfa) {
  const hucre = (h: Hucre, yer: string) =>
    h.deger === undefined || h.deger === '' ? `<c r="${yer}" s="${h.stil}"/>`
      : typeof h.deger === 'number' ? `<c r="${yer}" s="${h.stil}"><v>${h.deger}</v></c>`
        : `<c r="${yer}" s="${h.stil}" t="inlineStr"><is><t xml:space="preserve">${kacis(h.deger)}</t></is></c>`
  const sayfa = `${XML}<worksheet xmlns="${ANA}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`
    + `<cols>${sutunlar.map((g, i) => `<col min="${i + 1}" max="${i + 1}" width="${g}" customWidth="1"/>`).join('')}</cols><sheetData>`
    + satirlar.map((s, i) => `<row r="${i + 1}"${s.yukseklik ? ` ht="${s.yukseklik}" customHeight="1"` : ''}>${s.hucreler.map((h, j) => hucre(h, sutunHarfi(j) + (i + 1))).join('')}</row>`).join('')
    + `</sheetData><mergeCells count="${birlesik.length}">${birlesik.map(b => `<mergeCell ref="${b}"/>`).join('')}</mergeCells>`
    + '<printOptions horizontalCentered="1"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>'
    + `<pageSetup paperSize="9" orientation="${yatay ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="${baslikSatiri || cokSayfa ? 0 : 1}"/></worksheet>`
  const yinelenen = baslikSatiri
    ? `<definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${kacis(ad)}'!$${baslikSatiri}:$${baslikSatiri}</definedName></definedNames>` : ''
  return zip([
    ['[Content_Types].xml', `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TUR}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TUR}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TUR}.styles+xml"/></Types>`],
    ['_rels/.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${BAG}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${XML}<workbook xmlns="${ANA}" xmlns:r="${BAG}"><sheets><sheet name="${kacis(ad)}" sheetId="1" r:id="rId1"/></sheets>${yinelenen}</workbook>`],
    ['xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${BAG}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${BAG}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', XML + stiller],
    ['xl/worksheets/sheet1.xml', sayfa],
  ])
}
