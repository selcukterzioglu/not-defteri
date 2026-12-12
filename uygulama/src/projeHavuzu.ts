// Konu havuzunun ve ölçütlerin Excel şablonu ile Excel'den yüklenmesi.
import type { ProjeKonusu, ProjeTurTanimi } from './model'
import { yeniId } from './model'
import { TURLER, VARSAYILAN_TURLER } from './proje'
import { xlsxOku, type Sayfa } from './xlsxOku'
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

const OLCUT_SUTUNLARI = [
  { alan: 'tur', ad: 'Proje Türü', ara: 'proje türü', en: 24 },
  { alan: 'ad', ad: 'Ölçüt', ara: 'ölçüt', en: 70 },
  { alan: 'puan', ad: 'Azami Puan', ara: 'azami', en: 12 },
  { alan: 'tavsiye', ad: 'Öğrenciye Tavsiye', ara: 'öğrenciye', en: 70 },
] as const

/** Her satır bir ölçüt; dosya hem şablon hem eldeki ölçütlerin dökümüdür. */
export function olcutXlsx(turler: ProjeTurTanimi[]) {
  return xlsxYaz({
    ad: 'Proje Ölçütleri',
    sutunlar: OLCUT_SUTUNLARI.map(s => s.en),
    satirlar: [
      { hucreler: OLCUT_SUTUNLARI.map(s => ({ deger: s.ad, stil: 1 })) },
      ...turler.flatMap(tur => tur.olcutler.map(o => ({
        hucreler: [tur.ad, o.ad, o.puan, o.tavsiye ?? ''].map(deger => ({ deger, stil: 2 })),
      }))),
    ],
    birlesik: [], stiller: STILLER, yatay: true, baslikSatiri: 1,
  })
}

/** Örnek türlerin adı farklı yazımla geldiyse aynı ada çevrilir; diğerleri yazıldığı gibi kalır. */
const turAdi = (yazi: string) => TURLER.find(t => sade(t) === sade(yazi))
  ?? (sade(yazi).startsWith('bilgisayarla uyg') ? 'Bilgisayarla Uygulamalı' : yazi.trim().replace(/\s+/g, ' '))

const sayi = (yazi: string) => Number(yazi.replace(',', '.'))
const sirali = (sayfa: Sayfa) => [...sayfa.satirlar].sort((a, b) => a[0] - b[0]).map(([, satir]) => satir)

/** Sütun sırası: A < B < … < Z < AA. */
const sutunNo = (harf: string) => [...harf].reduce((n, h) => n * 26 + h.charCodeAt(0) - 64, 0)

/** "Proje Türü | Ölçüt | Azami Puan" düzeni; türü boş satır bir üstteki türe aittir. */
function satirDuzeni(sayfa: Sayfa): ProjeTurTanimi[] {
  const turler = new Map<string, ProjeTurTanimi>()
  let harfler: Record<string, string> | undefined
  let tur = ''
  for (const satir of sirali(sayfa)) {
    if (!harfler) {
      const bulunan = Object.fromEntries(OLCUT_SUTUNLARI.flatMap(s => {
        const harf = Object.keys(satir).find(h => sade(satir[h]).startsWith(s.ara))
        return harf ? [[s.alan, harf]] : []
      }))
      if (bulunan.tur && bulunan.ad && bulunan.puan) harfler = bulunan
      continue
    }
    const al = (alan: string) => (satir[harfler![alan]] ?? '').trim()
    if (al('tur')) tur = turAdi(al('tur'))
    if (!tur || (!al('ad') && !al('puan'))) continue
    if (!turler.has(tur)) turler.set(tur, { ad: tur, olcutler: [] })
    turler.get(tur)!.olcutler.push({ ad: al('ad'), puan: sayi(al('puan')), tavsiye: al('tavsiye') || undefined })
  }
  return [...turler.values()]
}

/** İncelenen Excel'in "Kriter Havuzu" düzeni: "Sıra No | tür | tür | … | Azami Puan". */
function sutunDuzeni(sayfa: Sayfa): ProjeTurTanimi[] {
  let turler: (ProjeTurTanimi & { harf: string })[] | undefined
  let azami = ''
  for (const satir of sirali(sayfa)) {
    if (!turler) {
      const harfler = Object.keys(satir).sort((a, b) => sutunNo(a) - sutunNo(b))
      const bas = harfler.find(h => sade(satir[h]).startsWith('sıra'))
      const son = harfler.find(h => sade(satir[h]).startsWith('azami'))
      const aradakiler = bas && son ? harfler.filter(h => sutunNo(h) > sutunNo(bas) && sutunNo(h) < sutunNo(son)) : []
      // Tek sütunlu olan, öğrenci başına değerlendirme formudur
      if (aradakiler.length < 2) continue
      azami = son!
      // "Uygulamalı Proje Kriterleri" başlığında tür adı yalnız "Uygulamalı"dır
      turler = aradakiler.map(harf => ({ harf, ad: turAdi(satir[harf].replace(/(\s+proje)?\s+(kriterleri|ölçütleri)\s*$/i, '')), olcutler: [] }))
      continue
    }
    const puan = sayi((satir[azami] ?? '').trim())
    if (!puan) continue
    for (const t of turler) {
      const ad = (satir[t.harf] ?? '').trim()
      // Bu düzende tavsiye yoktur; örnek ölçütle aynı olanın tavsiyesi alınır
      if (ad) t.olcutler.push({ ad, puan, tavsiye: VARSAYILAN_TURLER.find(x => x.ad === t.ad)?.olcutler.find(o => sade(o.ad) === sade(ad))?.tavsiye })
    }
  }
  return (turler ?? []).filter(t => t.olcutler.length).map(({ ad, olcutler }) => ({ ad, olcutler }))
}

/** Dosyadaki proje türleri ve ölçütleri; uyan ilk sayfadan okunur. */
export async function olcutOku(veri: Uint8Array): Promise<ProjeTurTanimi[]> {
  const sayfalar = await xlsxOku(veri)
  for (const duzen of [satirDuzeni, sutunDuzeni]) {
    for (const sayfa of sayfalar) {
      const turler = duzen(sayfa)
      if (turler.length) return turler
    }
  }
  return []
}
