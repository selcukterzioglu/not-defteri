// Aylık görev formunun Excel çıktısı; sütun ve satır düzeni okulda kullanılan formla aynıdır.
import { ACIKLAMA, AYLAR, aylikForm, FORM_ADI } from './koordinator'
import type { Veri, Yil } from './model'
import { xlsxYaz, type Hucre, type YazilacakSayfa } from './xlsxYaz'

const SUTUNLAR = [28.14, 11.11, 11.11, 7, 7.56, 23.79, 10.78, 13.44]

// Yazı tipleri: 0 Calibri 11 · 1 Tahoma 9 kalın · 2 Tahoma 9 · 3 Tahoma 6
const yazi = (boy: number, ad: string, kalin = false) => `<font>${kalin ? '<b/>' : ''}<sz val="${boy}"/><name val="${ad}"/><family val="2"/><charset val="162"/></font>`
const bicim = (tip: number, yatay: string, { cerceve = false, sayi = 0, dikey = 'center', kaydir = true } = {}) =>
  `<xf numFmtId="${sayi}" fontId="${tip}" fillId="0" borderId="${cerceve ? 1 : 0}" xfId="0" applyFont="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1">`
  + `<alignment horizontal="${yatay}" vertical="${dikey}"${kaydir ? ' wrapText="1"' : ''}/></xf>`
const BICIMLER = {
  bos: '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  baslik: bicim(1, 'center'),
  kimlik: bicim(1, 'left', { kaydir: false }),
  sutunBasligi: bicim(1, 'center', { cerceve: true }),
  tarih: bicim(1, 'center', { cerceve: true, sayi: 164 }),
  isletme: bicim(0, 'left', { cerceve: true }),
  saat: bicim(0, 'center', { cerceve: true, sayi: 165 }),
  is: bicim(2, 'center', { cerceve: true }),
  imza: bicim(2, 'center', { kaydir: false }),
  aciklama: bicim(3, 'left', { dikey: 'top' }),
}
type Bicim = keyof typeof BICIMLER
const kenar = ['left', 'right', 'top', 'bottom'].map(k => `<${k} style="thin"><color indexed="64"/></${k}>`).join('')
const STILLER = '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="hh:mm"/></numFmts>'
  + `<fonts count="4">${yazi(11, 'Calibri')}${yazi(9, 'Tahoma', true)}${yazi(9, 'Tahoma')}${yazi(6, 'Tahoma')}</fonts>`
  + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
  + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${kenar}<diagonal/></border></borders>`
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + `<cellXfs count="${Object.keys(BICIMLER).length}">${Object.values(BICIMLER).join('')}</cellXfs>`
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
const stilNo = (b: Bicim) => Object.keys(BICIMLER).indexOf(b)

/** Excel tarihi: 30.12.1899'dan bu yana gün. */
export const excelTarihi = (t: string) => Date.parse(`${t}T00:00:00Z`) / 86400000 + 25569
export const excelSaati = (s: string) => (Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5))) / 1440

/** "Yaptığı İş" yazısının sığacağı satır yüksekliği; Excel birleşik hücreyi kendiliğinden büyütmez. */
function yukseklik(metin: string, satirSayisi: number) {
  const satir = metin.split('\n').reduce((n, s) => n + Math.max(1, Math.ceil(s.length / 38)), 0)
  return Math.max(24, Math.ceil((satir * 12 + 4) / satirSayisi))
}

export function gorevFormuSayfasi(veri: Veri, yil: Yil, ay: string): YazilacakSayfa {
  const { okul, ogretmen, mudur } = veri.ayarlar
  const ayAdi = AYLAR[Number(ay.slice(5)) - 1].toLocaleUpperCase('tr')
  const satirlar: YazilacakSayfa['satirlar'] = []
  const birlesik: string[] = []
  /** Sütun harfi → [değer, biçim]; verilmeyen hücreler satırın boş biçimini alır. */
  function ekle(hucreler: Partial<Record<string, [string | number | undefined, Bicim]>>, yuk?: number, bos: Bicim = 'bos') {
    satirlar.push({
      yukseklik: yuk,
      hucreler: [...'ABCDEFGH'].map((s): Hucre => {
        const [deger, b] = hucreler[s] ?? [undefined, bos]
        return { deger, stil: stilNo(b) }
      }),
    })
    return satirlar.length
  }
  const birlestir = (sutunlar: string, ilk: number, son = ilk) => birlesik.push(`${sutunlar[0]}${ilk}:${sutunlar[1]}${son}`)

  birlestir('AH', ekle({ A: [okul.toLocaleUpperCase('tr'), 'baslik'] }, 24))
  birlestir('AH', ekle({ A: [FORM_ADI, 'baslik'] }, 24))
  birlestir('DF', ekle({ A: ['Öğretmenin Adı ve Soyadı : ', 'kimlik'], D: [ogretmen, 'kimlik'], G: ['AY:', 'kimlik'], H: [ayAdi, 'kimlik'] }, 24))

  const b = (m: string): [string, Bicim] => [m, 'sutunBasligi']
  const ust = ekle({ A: b('İşletmeye'), B: b('İşletmenin Adı'), D: b('Gittiği'), E: b('Döndüğü'), F: b('Yaptığı İş'), H: b('Öğrt.') }, 15, 'sutunBasligi')
  ekle({ A: b('Gittiği Tarih'), D: b('Saat'), E: b('Saat'), H: b('İmza') }, 15, 'sutunBasligi')
  birlestir('BC', ust, ust + 1)
  birlestir('FG', ust, ust + 1)

  for (const blok of aylikForm(yil, veri.koordinatorluk, ay)) {
    const yuk = yukseklik(blok.yazi, blok.satirlar.length)
    const nolar = blok.satirlar.map(({ tarih, ziyaret }, i) => {
      const no = ekle({
        A: [excelTarihi(tarih), 'tarih'], B: [ziyaret.isletme, 'isletme'], C: [undefined, 'isletme'],
        D: [excelSaati(ziyaret.bas), 'saat'], E: [excelSaati(ziyaret.bit), 'saat'],
        F: [i === 0 ? blok.yazi : undefined, 'is'], G: [undefined, 'is'], H: [undefined, 'is'],
      }, yuk)
      birlestir('BC', no)
      return no
    })
    birlestir('FG', nolar[0], nolar.at(-1))
  }

  ekle({}, 18)
  const imza = (m: string | undefined): [string | undefined, Bicim] => [m, 'imza']
  for (const [sol, sag] of [[veri.koordinatorluk?.mudurYrd, 'Olur'], ['Koordinatör Mdr.Yrd.', mudur], [undefined, 'Okul Müdürü']]) {
    const no = ekle({ A: imza(sol), F: imza(undefined), G: imza(sag) }, 15)
    birlestir('GH', no)
  }
  ekle({}, 12)
  birlestir('AH', ekle({ A: [ACIKLAMA, 'aciklama'] }, 36, 'aciklama'))

  return { ad: ayAdi, sutunlar: SUTUNLAR, satirlar, birlesik, stiller: STILLER }
}

export const gorevFormuAdi = (ay: string) => `Aylık Görev Formu ${AYLAR[Number(ay.slice(5)) - 1]} ${ay.slice(0, 4)}.xlsx`
export const gorevFormuXlsx = (veri: Veri, yil: Yil, ay: string) => xlsxYaz(gorevFormuSayfasi(veri, yil, ay))
