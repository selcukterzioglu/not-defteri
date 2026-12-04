// PDF yıllık plan: birleşik hücreler yazının yerinden anlaşılamadığı için tablo çizgileri kullanılır.
import { satirMetni, type Parca, type TabloSayfasi } from './pdfOku'
import { ayNo, haftaNo, planKur, satirlara } from './planOrtak'

interface Kosu { metin: string; x0: number; x1: number; y: number }

/** Aynı satırdaki bitişik parçalar; dikey çizgi ya da geniş boşluk yeni koşu başlatır. */
function kosular({ parcalar, dikey }: TabloSayfasi): Kosu[] {
  const satirlar: Parca[][] = []
  for (const p of parcalar.filter(p => p.s.trim()).sort((a, b) => b.y - a.y)) {
    const son = satirlar.at(-1)
    if (son && Math.abs(son[0].y - p.y) < 2.5) son.push(p)
    else satirlar.push([p])
  }
  return satirlar.flatMap(satir => {
    const gruplar: Parca[][] = []
    for (const p of satir.sort((a, b) => a.x - b.x)) {
      const grup = gruplar.at(-1)
      const once = grup?.at(-1)
      const bolen = once && (p.x - (once.x + once.en) > 8
        || dikey.some(d => d.x > once.x + once.en - 1 && d.x < p.x + 1 && d.y0 < p.y + 3 && d.y1 > p.y + 3))
      if (!grup || bolen) gruplar.push([p])
      else grup.push(p)
    }
    return gruplar.map(g => ({ metin: satirMetni(g), x0: g[0].x, x1: g.at(-1)!.x + g.at(-1)!.en, y: g[0].y }))
  })
}

/**
 * Verilen sütunda yatay çizgilerin ayırdığı hücreler, yukarıdan aşağıya. Sayfa sonunda bölünen
 * tablonun kenar çizgisi olmayabildiği için ilk ve son hücre açık uçludur (sonsuz).
 */
function hucreler({ yatay }: TabloSayfasi, x: number) {
  const ys: number[] = []
  for (const y of yatay.filter(c => c.x0 - 1 <= x && c.x1 + 1 >= x).map(c => c.y).sort((a, b) => b - a)) {
    if (!ys.length || ys.at(-1)! - y > 2) ys.push(y)
  }
  if (!ys.length) return []
  const uclar = [Infinity, ...ys, -Infinity]
  return uclar.slice(1).map((alt, i) => ({ ust: uclar[i], alt }))
}

const icinde = (k: Kosu, h: { ust: number; alt: number }) => k.y > h.alt - 1 && k.y < h.ust - 1

export function pdfdenPlan(sayfalar: TabloSayfasi[]): Record<string, string> {
  const plan = planKur()
  let ayX: number | undefined
  let haftaX: number | undefined
  let ay: number | undefined
  let anahtar: string | undefined
  const cozulen = sayfalar.map(sayfa => {
    const yazilar = kosular(sayfa)
    const baslik = (ad: string) => yazilar.find(k => k.metin.toLocaleUpperCase('tr') === ad)
    const h = baslik('HAFTA')
    if (h) {
      haftaX = (h.x0 + h.x1) / 2
      const a = baslik('AY')
      ayX = a ? (a.x0 + a.x1) / 2 : undefined
    }
    const x = haftaX
    const solX = ayX ?? (x === undefined ? undefined : yazilar.filter(k => k.x1 < x && ayNo(k.metin)).map(k => (k.x0 + k.x1) / 2)[0])
    const ayHucreleri = solX === undefined ? [] : hucreler(sayfa, solX).map(a => ({
      ...a, ay: yazilar.filter(k => x !== undefined && k.x0 < x && icinde(k, a)).map(k => ayNo(k.metin)).find(Boolean),
    }))
    return { sayfa, yazilar, x, ayHucreleri }
  })
  cozulen.forEach(({ sayfa, yazilar, x, ayHucreleri }, sira) => {
    if (x === undefined) return
    // HAFTA sütununun sağ çizgisi; faaliyetler bunun sağındadır
    const sag = Math.min(...sayfa.dikey.map(d => d.x).filter(d => d > x + 3))
    if (!Number.isFinite(sag)) return
    const tabloda = (y: number) => sayfa.dikey.some(d => Math.abs(d.x - sag) < 2 && d.y0 < y + 3 && d.y1 > y + 3)
    let sayfadaHafta = false
    for (const hucre of hucreler(sayfa, x)) {
      const acik = !Number.isFinite(hucre.ust + hucre.alt)
      // Açık uçlu hücrede yalnız tablo çizgilerinin yanındaki yazılar tabloya aittir
      const icerik = yazilar.filter(k => icinde(k, hucre) && (!acik || tabloda(k.y)))
      if (acik && !icerik.length) continue
      const orta = acik ? icerik[0].y + 1 : (hucre.ust + hucre.alt) / 2
      // Sütun çizgisi olmayan satır, tabloyu boydan boya kaplayan başlıktır
      if (!acik && !sayfa.dikey.some(d => Math.abs(d.x - sag) < 2 && d.y0 < orta && d.y1 > orta)) {
        anahtar = undefined
        continue
      }
      const ayHucresi = ayHucreleri.find(a => orta < a.ust && orta > a.alt)
      if (ayHucresi?.ay) ay = ayHucresi.ay
      // Yeni başlayıp sayfa sonunda bölünen ay hücresinin adı sonraki sayfada kalmış olabilir
      else if (ayHucresi && Number.isFinite(ayHucresi.ust) && !Number.isFinite(ayHucresi.alt)) {
        ay = cozulen[sira + 1]?.ayHucreleri.find(a => a.ay)?.ay ?? ay
      }
      const sayi = icerik.filter(k => k.x0 < sag && k.x1 > x - (sag - x)).map(k => haftaNo(k.metin)).find(Boolean)
      const faaliyetler: string[] = []
      for (const y of [...new Set(icerik.filter(k => k.x0 >= sag - 1).map(k => k.y))]) {
        const metin = icerik.filter(k => k.y === y && k.x0 >= sag - 1).map(k => k.metin).join(' ')
        // Küçük harfle başlayan satır, alta taşan cümlenin devamıdır
        if (faaliyetler.length && /^\p{Ll}/u.test(metin)) faaliyetler[faaliyetler.length - 1] += ` ${metin}`
        else faaliyetler.push(metin)
      }
      if (sayi && ay) {
        anahtar = `${ay}-${sayi}`
        sayfadaHafta = true
      } else if (sayfadaHafta || icerik.some(k => k.metin.toLocaleUpperCase('tr') === 'HAFTA')) {
        anahtar = undefined
        continue
      }
      // Sayfa sonunda bölünen haftanın devamında numara bulunmaz: önceki haftaya eklenir
      if (anahtar) plan.ekle(anahtar, faaliyetler.flatMap(satirlara))
    }
  })
  return plan.sonuc()
}
