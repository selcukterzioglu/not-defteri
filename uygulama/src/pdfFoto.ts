// Fotoğraflı sınıf listesini çözer: her hücrede fotoğraf, altında ad soyad, en altta okul numarası vardır.
// Dosya cihazda okunur, hiçbir yere gönderilmez.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { satirMetni, type Parca } from './pdfOku'

/** pEn, pBoy: gömülü resmin piksel ölçüsü (sayfaya basık yerleştirilmiş olabilir). */
export interface Kutu { x: number; y: number; en: number; boy: number; pEn?: number; pBoy?: number }
export interface FotoSayfasi { parcalar: Parca[]; resimler: Kutu[] }
export interface FotoOgrenci { no: number; ad: string; sayfa: number; kutu?: Kutu }
export interface FotoSinif { ad: string; ogrenciler: FotoOgrenci[] }

interface Obek { y: number; orta: number; metin: string }

/** Aynı satırda, aralarında boşluk olmayan parçalar bir öbektir; yan hücreler ayrı öbek olur. */
function obekler(parcalar: Parca[]): Obek[] {
  const satirlar: Parca[][] = []
  for (const p of parcalar.filter(p => p.s.trim() || p.en < 6).sort((a, b) => b.y - a.y)) {
    const son = satirlar.at(-1)
    if (son && Math.abs(son[0].y - p.y) < 3) son.push(p)
    else satirlar.push([p])
  }
  return satirlar.flatMap(satir => {
    const gruplar: Parca[][] = []
    let bitis = -Infinity
    for (const p of satir.sort((a, b) => a.x - b.x)) {
      if (p.x - bitis > 3) gruplar.push([])
      gruplar.at(-1)!.push(p)
      bitis = p.x + p.en
    }
    return gruplar.map(g => {
      const dolu = g.filter(p => p.s.trim())
      const sol = Math.min(...dolu.map(p => p.x))
      const sag = Math.max(...dolu.map(p => p.x + p.en))
      return { y: satir[0].y, orta: (sol + sag) / 2, metin: satirMetni(g) }
    }).filter(o => o.metin)
  })
}

export function fotoListeCoz(sayfalar: FotoSayfasi[]): FotoSinif[] {
  const siniflar: FotoSinif[] = []
  sayfalar.forEach((sayfa, n) => {
    const hepsi = obekler(sayfa.parcalar)
    // Başlık tek öbek olmayabilir; satır bütün olarak okunur
    const baslikSatiri = hepsi.find(o => /Şubesi/.test(o.metin))
    const baslik = baslikSatiri && hepsi.filter(o => Math.abs(o.y - baslikSatiri.y) < 3).map(o => o.metin).join(' ')
      .match(/(\d+)\.\s*Sınıf\s*\/\s*(\S+)\s+Şubesi/)
    if (!baslikSatiri || !baslik) return
    const ad = baslik[1] + baslik[2]
    let sinif = siniflar.find(s => s.ad === ad)
    if (!sinif) siniflar.push((sinif = { ad, ogrenciler: [] }))
    const govde = hepsi.filter(o => o.y < baslikSatiri.y - 3)
    for (const numara of govde.filter(o => /^\d{1,6}$/.test(o.metin))) {
      const ustunde = govde.filter(o => o.y - numara.y > 3 && o.y - numara.y < 30 && Math.abs(o.orta - numara.orta) < 20)
      const isim = ustunde.sort((a, b) => b.y - a.y).map(o => o.metin).join(' ')
      const no = Number(numara.metin)
      if (!/\p{L}/u.test(isim) || sinif.ogrenciler.some(o => o.no === no)) continue
      // Fotoğraf, adın hemen üstündeki dikey resimdir
      const kutu = sayfa.resimler.find(r => r.boy > r.en && Math.abs(r.x + r.en / 2 - numara.orta) < 20 && r.y > numara.y && r.y - numara.y < 40)
      sinif.ogrenciler.push({ no, ad: isim, sayfa: n, ...(kutu && { kutu }) })
    }
  })
  return siniflar.filter(s => s.ogrenciler.length)
}

type Matris = number[]
const carp = (a: Matris, b: Matris): Matris => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
]

function resimKutulari(islemler: { fnArray: number[]; argsArray: any[] }) {
  const kutular: Kutu[] = []
  let m: Matris = [1, 0, 0, 1, 0, 0]
  const yigin: Matris[] = []
  islemler.fnArray.forEach((islem, i) => {
    const a = islemler.argsArray[i]
    if (islem === pdfjs.OPS.save) yigin.push(m)
    else if (islem === pdfjs.OPS.restore) m = yigin.pop() ?? m
    else if (islem === pdfjs.OPS.transform) m = carp(m, a)
    else if (islem === pdfjs.OPS.paintFormXObjectBegin) {
      yigin.push(m)
      if (a?.[0]) m = carp(m, a[0])
    } else if (islem === pdfjs.OPS.paintFormXObjectEnd) m = yigin.pop() ?? m
    else if (islem === pdfjs.OPS.paintImageXObject || islem === pdfjs.OPS.paintInlineImageXObject) {
      // Resim birim kareye çizilir; dönüşüm matrisi yerini ve boyunu verir
      kutular.push({
        x: Math.min(m[4], m[4] + m[0]), y: Math.min(m[5], m[5] + m[3]), en: Math.abs(m[0]), boy: Math.abs(m[3]),
        ...(typeof a[1] === 'number' && { pEn: a[1], pBoy: a[2] }),
      })
    }
  })
  return kutular
}

export async function pdfFotoSayfalari(veri: Uint8Array): Promise<FotoSayfasi[]> {
  const gorev = pdfjs.getDocument({ data: veri })
  const belge = await gorev.promise
  const sayfalar: FotoSayfasi[] = []
  for (let n = 1; n <= belge.numPages; n++) {
    const sayfa = await belge.getPage(n)
    const { items } = await sayfa.getTextContent()
    sayfalar.push({
      parcalar: items.flatMap(i => 'str' in i && i.str ? [{ x: i.transform[4], y: i.transform[5], en: i.width, s: i.str }] : []),
      resimler: resimKutulari(await sayfa.getOperatorList()),
    })
  }
  await gorev.destroy()
  return sayfalar
}

/** Fotoğrafları sayfa görüntüsünden keser (yalnız tarayıcıda). Dönen liste öğrencilerle aynı sıradadır. */
export async function pdfFotolari(veri: Uint8Array, ogrenciler: FotoOgrenci[]): Promise<(string | undefined)[]> {
  // Fotoğraflar PDF'e yaklaşık 170 nokta/inç ile gömülü
  const OLCEK = 2.5
  const gorev = pdfjs.getDocument({ data: veri })
  const belge = await gorev.promise
  const sonuc: (string | undefined)[] = ogrenciler.map(() => undefined)
  for (let n = 0; n < belge.numPages; n++) {
    const buSayfada = ogrenciler.flatMap((o, i) => (o.sayfa === n && o.kutu ? [{ i, kutu: o.kutu }] : []))
    if (!buSayfada.length) continue
    const sayfa = await belge.getPage(n + 1)
    const gorunum = sayfa.getViewport({ scale: OLCEK })
    const tuval = document.createElement('canvas')
    tuval.width = gorunum.width
    tuval.height = gorunum.height
    await sayfa.render({ canvas: tuval, viewport: gorunum }).promise
    for (const { i, kutu } of buSayfada) {
      const [x0, y0] = gorunum.convertToViewportPoint(kutu.x, kutu.y + kutu.boy)
      const kirpik = document.createElement('canvas')
      // Resmin kendi oranına döndürülür
      kirpik.width = kutu.pEn ?? Math.round(kutu.en * OLCEK)
      kirpik.height = kutu.pBoy ?? Math.round(kutu.boy * OLCEK)
      kirpik.getContext('2d')!.drawImage(tuval, x0, y0, kutu.en * OLCEK, kutu.boy * OLCEK, 0, 0, kirpik.width, kirpik.height)
      sonuc[i] = kirpik.toDataURL('image/jpeg', 0.85)
    }
  }
  await gorev.destroy()
  return sonuc
}
