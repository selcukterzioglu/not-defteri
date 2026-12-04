import { describe, expect, it } from 'vitest'
import { planOku } from './planAktar'

/** Deneme için en küçük zip; parçalar Excel'deki gibi sıkıştırılır. */
async function zip(parcalar: Record<string, string>) {
  const bayt = (...alanlar: [number, 2 | 4][]) => alanlar.flatMap(([d, n]) => Array.from({ length: n }, (_, i) => (d >>> (8 * i)) & 255))
  const govde: number[] = []
  const dizin: number[] = []
  for (const [ad, metin] of Object.entries(parcalar)) {
    const a = [...new TextEncoder().encode(ad)]
    const s = new Uint8Array(await new Response(new Blob([metin]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
    dizin.push(...bayt([0x02014b50, 4], [20, 2], [20, 2], [0, 2], [8, 2], [0, 4], [0, 4], [s.length, 4], [metin.length, 4], [a.length, 2], [0, 4], [0, 4], [0, 4], [govde.length, 4]), ...a)
    govde.push(...bayt([0x04034b50, 4], [20, 2], [0, 2], [8, 2], [0, 4], [0, 4], [s.length, 4], [metin.length, 4], [a.length, 2], [0, 2]), ...a, ...s)
  }
  const n = Object.keys(parcalar).length
  return new Uint8Array([...govde, ...dizin, ...bayt([0x06054b50, 4], [0, 4], [n, 2], [n, 2], [dizin.length, 4], [govde.length, 4], [0, 2])])
}

const hucre = (r: string, m: string) => `<c r="${r}" s="1" t="inlineStr"><is><t xml:space="preserve">${m}</t></is></c>`
const dosya = (hucreler: string[], birlesik: string[] = []) => zip({
  'xl/workbook.xml': '<workbook><sheets><sheet name="YILLIK PLAN" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml': `<worksheet><sheetData><row>${hucreler.join('')}<c r="D1" s="2"/></row></sheetData><mergeCells>${birlesik.map(b => `<mergeCell ref="${b}"/>`).join('')}</mergeCells></worksheet>`,
})

describe('yıllık plan dosyası', () => {
  it('ay ve haftaya göre okur; başlık ve imza satırlarını almaz', async () => {
    const plan = await planOku(await dosya([
      hucre('A1', 'OKUL ADI'), hucre('A5', 'AY'), hucre('B5', 'HAFTA'), hucre('C5', 'Planlanan Faaliyetler'),
      hucre('A6', 'EKİM '), hucre('B6', '1'), hucre('C6', 'Birinci  iş '), hucre('C7', 'İkinci iş,'),
      hucre('B9', '2'), hucre('C9', 'Üçüncü &amp; dördüncü&#10;Beşinci'),
      hucre('A10', '2. DÖNEM'), hucre('A11', 'Şubat'), hucre('B11', '1'), hucre('C11', 'YARIYIL TATİLİ'),
      hucre('C13', 'Müdür Yardımcısı'),
    ], ['B6:B8']))
    expect(plan).toEqual({ '10-1': 'Birinci iş\nİkinci iş', '10-2': 'Üçüncü & dördüncü\nBeşinci', '2-1': 'YARIYIL TATİLİ' })
  })
  it('birleştirilmiş hafta içindeki boşluklu satırları alır', async () => {
    const plan = await planOku(await dosya([hucre('A2', 'MART'), hucre('B2', '3'), hucre('C2', 'a'), hucre('C4', 'b')], ['B2:B4']))
    expect(plan).toEqual({ '3-3': 'a\nb' })
  })
  it('plan olmayan dosyada boş döner, Excel olmayanı reddeder', async () => {
    expect(await planOku(await dosya([hucre('A1', 'Liste')]))).toEqual({})
    await expect(planOku(new TextEncoder().encode('metin dosyası, excel değil'))).rejects.toThrow()
  })
})
