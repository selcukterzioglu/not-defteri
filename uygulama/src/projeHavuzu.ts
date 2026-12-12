// Konu havuzunun Excel şablonu ve Excel'den yüklenmesi.
import type { ProjeKonusu } from './model'
import { yeniId } from './model'
import { xlsxOku } from './xlsxOku'
import { xlsxYaz } from './xlsxYaz'

const SUTUNLAR = [
  { alan: 'ders', ad: 'Ders Adı', ara: 'ders adı', en: 34 },
  { alan: 'birim', ad: 'Öğrenme Birimi / Modül', ara: 'öğrenme birimi', en: 28 },
  { alan: 'konu', ad: 'Proje Konusu / Başlığı', ara: 'proje konusu', en: 40 },
  { alan: 'calisma', ad: 'Yapılacak Çalışma', ara: 'yapılacak', en: 50 },
  { alan: 'urun', ad: 'Teslim Edilecek Ürün / Çıktı', ara: 'teslim', en: 34 },
  { alan: 'zorluk', ad: 'Zorluk Düzeyi', ara: 'zorluk', en: 14 },
] as const

const kenar = ['left', 'right', 'top', 'bottom'].map(y => `<${y} style="thin"/>`).join('')
const STILLER = '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
  + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFEDEDF2"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${kenar}<diagonal/></border></borders>`
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf>'
  + '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>'
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

/** Boş şablon ya da eldeki havuzun aynı biçimde dökümü. */
export function havuzXlsx(konular: ProjeKonusu[]) {
  const bos = 30
  return xlsxYaz({
    ad: 'Proje Konuları',
    sutunlar: SUTUNLAR.map(s => s.en),
    satirlar: [
      { hucreler: SUTUNLAR.map(s => ({ deger: s.ad, stil: 1 })) },
      ...(konular.length ? konular : Array.from({ length: bos }, () => undefined))
        .map(k => ({ hucreler: SUTUNLAR.map(s => ({ deger: k?.[s.alan] ?? '', stil: 2 })) })),
    ],
    birlesik: [], stiller: STILLER, yatay: true, baslikSatiri: 1,
  })
}

const sade = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr')
export const konuAnahtari = (k: Pick<ProjeKonusu, 'ders' | 'konu'>) => `${sade(k.ders)}|${sade(k.konu)}`

/** Başlığında "Ders Adı" ve "Proje Konusu" bulunan her sayfadan konuları okur. */
export async function havuzOku(veri: Uint8Array): Promise<ProjeKonusu[]> {
  const konular = new Map<string, ProjeKonusu>()
  for (const sayfa of await xlsxOku(veri)) {
    let harfler: Record<string, string> | undefined
    for (const [, satir] of [...sayfa.satirlar].sort((a, b) => a[0] - b[0])) {
      if (!harfler) {
        const bulunan = Object.fromEntries(SUTUNLAR.flatMap(s => {
          const harf = Object.keys(satir).find(h => sade(satir[h]).startsWith(s.ara))
          return harf ? [[s.alan, harf]] : []
        }))
        if (bulunan.ders && bulunan.konu && bulunan.calisma) harfler = bulunan
        continue
      }
      const al = (alan: string) => (satir[harfler![alan]] ?? '').trim()
      const k = { id: yeniId(), ders: al('ders'), birim: al('birim'), konu: al('konu'), calisma: al('calisma'), urun: al('urun'), zorluk: al('zorluk') || undefined }
      // Örnek dosyadaki doldurulmamış "Manuel Proje Konusu" satırları alınmaz
      if (k.ders && k.konu && !sade(k.konu).startsWith('manuel proje konusu')) konular.set(konuAnahtari(k), k)
    }
  }
  return [...konular.values()]
}
