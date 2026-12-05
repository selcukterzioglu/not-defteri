import { describe, expect, it } from 'vitest'
import { dersPlaniOku, guncelSatirlar, haftaNumaralari, haftaTarihi, planAdi, planEkle, planSil, satirOzeti } from './dersPlani'
import { bosVeri, type Ders, type YillikPlan } from './model'
import { zip } from './xlsxYaz'
import { yedekCoz, yedekMetni } from './yedek'
import { ikinciDonemiAc } from './yil'

const kacir = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function xlsx(satirlar: Record<string, string>[], birlesik: string[] = []) {
  const sayfa = satirlar.map((s, i) => `<row r="${i + 1}">${Object.entries(s).map(([sutun, m]) => `<c r="${sutun}${i + 1}" t="inlineStr"><is><t>${kacir(m)}</t></is></c>`).join('')}</row>`).join('')
  return zip([
    ['xl/workbook.xml', '<workbook><sheets><sheet name="Plan" sheetId="1" r:id="r1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml', `<worksheet><sheetData>${sayfa}</sheetData><mergeCells>${birlesik.map(b => `<mergeCell ref="${b}"/>`).join('')}</mergeCells></worksheet>`],
  ])
}

const ORNEK: Record<string, string>[] = [
  { A: 'ÖRNEK LİSESİ 2026-2027' },
  { A: 'SÜRE', D: 'KAZANIMLAR', E: 'KONULAR', F: 'YÖNTEM' },
  { A: 'AY', B: 'HAFTA', C: 'SAAT' },
  { A: 'EYLÜL', B: '14.09.2026\n18.09.2026', C: '4', D: 'Birinci kazanım', E: 'Birinci konu', F: 'Anlatım' },
  { B: '46288', C: '4', D: 'İkinci kazanım', E: 'İkinci konu' },
  { B: 'ARA TATİL (28.09-02.10.2026)' },
  { B: '05.10.2025\n09.10.2025', C: '4', E: 'Üçüncü konu' },
  { A: 'Bu plan yönetmeliğe göre hazırlanmıştır.' },
  { E: 'Okul Müdürü' },
]

describe('hafta tarihi', () => {
  it('dosyalarda görülen yazılışları okur', () => {
    expect(haftaTarihi('14.09.2026\n18.09.2026')).toEqual({ gun: 14, ay: 9, yil: 2026 })
    expect(haftaTarihi('46279')).toEqual({ gun: 14, ay: 9, yil: 2026 })
    expect(haftaTarihi('1. Hafta / 14-18 Eylül')).toEqual({ gun: 14, ay: 9 })
    expect(haftaTarihi('3. HAFTA\n28 Eylül – 02 Ekim')).toEqual({ gun: 28, ay: 9 })
    expect(haftaTarihi('3. Hafta: / 28 Eylül-02 Ekim')).toEqual({ gun: 28, ay: 9 })
    expect(haftaTarihi('28-02 Ocak')).toEqual({ gun: 28, ay: 12 })
    expect(haftaTarihi('ARA TATİL (16-20.11.2026)')).toEqual({ gun: 16, ay: 11, yil: 2026 })
    expect(haftaTarihi('121.10.2026')).toBeUndefined()
    expect(haftaTarihi('EYLÜL AYI YILLIK PLAN')).toBeUndefined()
  })
})

describe('Excel planı', () => {
  it('haftaları, tatili ve dosyadaki sütunları alır; alttaki yazıları almaz', async () => {
    const p = (await dersPlaniOku(xlsx(ORNEK, ['F4:F5']), 'plan.xlsx', '2030-2031'))!
    expect(p.yil).toBe('2026-2027')
    expect(p.sutunlar).toEqual(['KAZANIMLAR', 'KONULAR', 'YÖNTEM'])
    expect(p.satirlar.map(s => [s.tarih, s.tatil ?? s.saat])).toEqual([
      ['2026-09-14', '4'], ['2026-09-21', '4'], ['2026-09-28', 'ARA TATİL (28.09-02.10.2026)'], ['2026-10-05', '4'],
    ])
    // Dikey birleşik yöntem hücresi alttaki haftada da görünür
    expect(p.metinler[p.satirlar[1].h[2]]).toBe('Anlatım')
    expect(haftaNumaralari(p.satirlar)).toEqual([1, 2, undefined, 3])
    expect(p.uyarilar).toHaveLength(1)
    expect(p.uyarilar[0]).toContain('05.10.2025')
  })

  it('HAFTA hücresi birleşikse alttaki satır aynı haftaya eklenir', async () => {
    const p = (await dersPlaniOku(xlsx([
      { A: 'AY', B: 'HAFTA', C: 'KONU' },
      { A: 'EKİM', B: '05.10.2026', C: 'İlk satır' },
      { C: 'İkinci satır' },
    ], ['B2:B3']), 'plan.xlsx', '2026-2027'))!
    expect(p.satirlar).toHaveLength(1)
    expect(p.metinler[p.satirlar[0].h[0]]).toBe('İlk satır\nİkinci satır')
  })

  it('"Haftanın İlk Günü" sütunlu düzen ve tarihli tatil haftası', async () => {
    const p = (await dersPlaniOku(xlsx([
      { A: 'Ay', B: 'Haftanın İlk Günü', C: 'Haftanın Son Günü', D: 'EĞİTİM HAFTASI', E: 'SAAT', F: 'KAZANIMLAR', G: 'KONULAR' },
      { A: 'KASIM', B: '46335', C: '46339', D: '9', E: '2', F: 'Kazanım', G: 'Konu' },
      { B: '46342', C: '46346', F: '1. ARA TATİL' },
    ]), 'plan.xlsx', '2026-2027'))!
    expect(p.sutunlar).toEqual(['KAZANIMLAR', 'KONULAR'])
    expect(p.satirlar[1]).toMatchObject({ tarih: '2026-11-16', tatil: '1. ARA TATİL' })
  })

  it('plan tablosu yoksa undefined', async () => {
    expect(await dersPlaniOku(xlsx([{ A: 'No', B: 'Ad' }]), 'liste.xlsx', '2026-2027')).toBeUndefined()
  })
})

describe('Word planı', () => {
  it('yazılı tarihleri başlıktaki eğitim yılıyla okur, dikey birleşmeyi yayar', async () => {
    const p1 = (m: string) => `<w:p><w:r><w:t xml:space="preserve">${m}</w:t></w:r></w:p>`
    const tc = (m: string, ozellik = '') => `<w:tc><w:tcPr>${ozellik}</w:tcPr>${p1(m)}</w:tc>`
    const tr = (...h: string[]) => `<w:tr><w:trPr/>${h.join('')}</w:tr>`
    const tablo = [
      tr(tc('SÜRE', '<w:gridSpan w:val="3"/>'), tc('ÜNİTE')),
      tr(tc('Ay'), tc('Hafta'), tc('Saat'), tc('Konu')),
      tr(tc('ARALIK'), tc('1. Hafta / 28 Aralık-01 Ocak'), tc('2'), tc('Devreler', '<w:vMerge w:val="restart"/>')),
      tr(tc('OCAK'), tc('2. Hafta / 04-08 Ocak'), tc('2'), tc('', '<w:vMerge/>')),
    ].join('')
    const dosya = zip([['word/document.xml', `<w:document><w:body>${p1('2027-2028 EĞİTİM-ÖĞRETİM YILI')}<w:tbl><w:tblPr/>${tablo}</w:tbl></w:body></w:document>`]])
    const p = (await dersPlaniOku(dosya, 'plan.docx', '2026-2027'))!
    expect(p.yil).toBe('2027-2028')
    expect(p.sutunlar).toEqual(['Konu'])
    expect(p.satirlar.map(s => s.tarih)).toEqual(['2027-12-27', '2028-01-03'])
    expect(p.satirlar.map(s => p.metinler[s.h[0]])).toEqual(['Devreler', 'Devreler'])
  })
})

describe('planın kullanımı', () => {
  const okunan = () => dersPlaniOku(xlsx(ORNEK), '2026 -2027 Elektronik Atölyesi.xlsx', '2026-2027').then(p => p!)

  it('dosya adından plan adı çıkar', () => {
    expect(planAdi('2026 -2027 Elektronik Atölyesi.xlsx')).toBe('Elektronik Atölyesi')
    expect(planAdi('2026-2027 ELES YILLIK PLAN.xlsx')).toBe('ELES')
    expect(planAdi('Yillik-Plan-11-AYDINLATMA-2026-2027.xlsx')).toBe('11 AYDINLATMA')
  })

  it('bu haftayı, yoksa sıradaki haftayı bulur', async () => {
    const p: YillikPlan = { id: 'p', ad: 'p', dosya: 'p', ...await okunan() }
    expect(guncelSatirlar(p, '2026-09-24')).toMatchObject({ buHafta: true, tarih: '2026-09-21' })
    expect(guncelSatirlar(p, '2026-08-01')).toMatchObject({ buHafta: false, tarih: '2026-09-14' })
    expect(guncelSatirlar(p, '2027-08-01').satirlar).toEqual([])
    expect(satirOzeti(p, p.satirlar[0])).toBe('Birinci konu')
  })

  it('derse bağlanır, 2. döneme ve yedeğe geçer, silinince bağ kalkar', async () => {
    const veri = bosVeri()
    veri.yillar = [{ ad: '2026-2027', donem: 1 }]
    veri.dersler = [{ id: 'd', yil: '2026-2027', donem: 1, sinifId: 's', ad: 'Ders', temrinler: [], notlar: {}, kayitlar: {} } satisfies Ders]
    planEkle(veri, await okunan(), '', 'ELES YILLIK PLAN.xlsx', ['d'], 'p')
    expect(veri.dersler[0].planId).toBe('p')
    expect(veri.planlar![0]).toMatchObject({ ad: 'ELES' })
    ikinciDonemiAc(veri, '2026-2027')
    expect(veri.dersler[1].planId).toBe('p')
    expect(yedekCoz(yedekMetni(veri))!.veri.planlar).toEqual(veri.planlar)
    planSil(veri, 'p')
    expect(veri.planlar).toEqual([])
    expect(veri.dersler.some(d => d.planId)).toBe(false)
  })
})
