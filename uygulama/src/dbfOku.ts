// MEB "Ders Bilgi Formu" PDF'ini okur. Form üç tablodur: ders kimliği ve süre tablosu,
// öğrenme birimi içerikleri, temrinler. Hücreler tablo çizgilerinden, süreç bileşenleri kalın yazıdan ayrılır.
import { klasikCoz } from './dbfKlasik'
import { sade } from './dersPlani'
import type { DersBilgi, Kazanim, OgrenmeBirimi } from './model'
import { satirMetni, type Parca, type TabloSayfasi } from './pdfOku'

export interface Satir { sayfa: number; y: number; x: number; metin: string; kalin: boolean }
/** Bir tablo satırı: her sütunun yazı satırları. */
export type Hucreler = Satir[][]

export function satirlar(parcalar: Parca[], sayfa: number): Satir[] {
  const gruplar: Parca[][] = []
  for (const p of parcalar.filter(p => p.s.trim()).sort((a, b) => b.y - a.y)) {
    const son = gruplar.at(-1)
    if (son && Math.abs(son[0].y - p.y) < 3) son.push(p)
    else gruplar.push([p])
  }
  return gruplar.map(g => {
    const kalinHarf = g.filter(p => p.kalin).reduce((n, p) => n + p.s.trim().length, 0)
    const harf = g.reduce((n, p) => n + p.s.trim().length, 0)
    return { sayfa, y: g[0].y, x: Math.min(...g.map(p => p.x)), metin: satirMetni(g), kalin: kalinHarf > harf / 2 }
  })
}

export const arada = (parcalar: Parca[], x0: number, x1: number, ust: number, alt: number) =>
  parcalar.filter(p => p.x >= x0 - 2 && p.x < x1 - 2 && p.y < ust && p.y > alt)

/** Verilen x'ten geçen yatay çizgiler, yukarıdan aşağıya; çift çizgiler tek sayılır. */
export function cizgiYleri(s: TabloSayfasi, x: number) {
  const ys: number[] = []
  for (const y of s.yatay.filter(c => c.x0 - 1 <= x && c.x1 + 1 >= x).map(c => c.y).sort((a, b) => b - a)) {
    if (!ys.length || ys.at(-1)! - y > 2) ys.push(y)
  }
  return ys
}

/** Verilen aralığın büyük bölümünde süren dikey çizgiler: tablonun sütun sınırları. */
export function sutunSinirlari(s: TabloSayfasi, ust: number, alt: number) {
  const parcalar = new Map<number, [number, number][]>()
  for (const d of s.dikey) {
    const y0 = Math.max(d.y0, alt)
    const y1 = Math.min(d.y1, ust)
    if (y1 > y0) parcalar.set(Math.round(d.x), [...(parcalar.get(Math.round(d.x)) ?? []), [y0, y1]])
  }
  // Aynı çizgi birden çok kez çizilebildiği için üst üste binen parçalar bir kez sayılır
  const boy = new Map([...parcalar].map(([x, p]) => {
    let toplam = 0
    let son = -Infinity
    for (const [y0, y1] of p.sort((a, b) => a[0] - b[0])) {
      toplam += Math.max(0, y1 - Math.max(y0, son))
      son = Math.max(son, y1)
    }
    return [x, toplam] as const
  }))
  const en = Math.max(0, ...boy.values())
  const sinirlar: number[] = []
  for (const x of [...boy].filter(([, b]) => b > en * 0.6).map(([x]) => x).sort((a, b) => a - b)) {
    if (!sinirlar.length || x - sinirlar.at(-1)! > 8) sinirlar.push(x)
  }
  return sinirlar
}

export interface Yer { sayfa: number; y: number }

/**
 * [bas, son) aralığındaki tablonun satırları. Sayfa sonunda bölünen satır, ilk sütunu iki yanda
 * farklı birimi göstermiyorsa tek satır sayılır.
 */
export function tablo(sayfalar: TabloSayfasi[], bas: Yer, son: Yer, sutunSayisi: number, ayriMi: (a: string, b: string) => boolean): Hucreler[] {
  const sonuc: Hucreler[] = []
  let sinirlar: number[] = []
  for (let n = bas.sayfa; n <= son.sayfa && n < sayfalar.length; n++) {
    const s = sayfalar[n]
    const ust = n === bas.sayfa ? bas.y : 10000
    const alt = n === son.sayfa ? son.y : -10000
    const yeni = sutunSinirlari(s, ust, alt)
    if (yeni.length === sutunSayisi + 1) sinirlar = yeni
    if (sinirlar.length !== sutunSayisi + 1) continue
    const ys = [ust, ...cizgiYleri(s, sinirlar[0] + 3).filter(y => y < ust - 1 && y > alt + 1), alt]
    let sayfaninIlki = true
    for (let i = 0; i + 1 < ys.length; i++) {
      const hucre: Hucreler = Array.from({ length: sutunSayisi }, (_, k) =>
        satirlar(arada(s.parcalar, sinirlar[k], k === sutunSayisi - 1 ? 10000 : sinirlar[k + 1], ys[i], ys[i + 1]), n))
      if (hucre.every(h => !h.length)) continue
      const onceki = sonuc.at(-1)
      const ad = (h: Hucreler) => h[0].map(x => x.metin).join(' ')
      if (sayfaninIlki && onceki && n > bas.sayfa && !(ad(onceki) && ad(hucre) && ayriMi(ad(onceki), ad(hucre)))) {
        hucre.forEach((h, k) => onceki[k].push(...h))
      } else sonuc.push(hucre)
      sayfaninIlki = false
    }
  }
  return sonuc
}

export const duz = (s: Satir[]) => s.map(x => x.metin).join(' ').replace(/\s+/g, ' ').trim()
/** Aynı sayfada art arda gelen iki satırın olağan aralığı. */
export function satirAraligi(s: Satir[]) {
  const farklar = s.slice(1).flatMap((x, i) => (x.sayfa === s[i].sayfa && s[i].y - x.y > 5 ? [s[i].y - x.y] : []))
  return farklar.length ? Math.min(...farklar) : 12
}
/** Satırları maddelere böler; yeniMi doğruysa satır yeni maddedir. */
export function maddeler(s: Satir[], yeniMi: (satir: Satir, onceki: Satir) => boolean) {
  const gruplar: Satir[][] = []
  s.forEach((x, i) => {
    if (!i || yeniMi(x, s[i - 1])) gruplar.push([x])
    else gruplar.at(-1)!.push(x)
  })
  return gruplar.map(duz)
}
export const bosluk = (aralik: number) => (x: Satir, o: Satir) => x.sayfa === o.sayfa && o.y - x.y > aralik * 1.35
const kucukBaslar = (m: string) => /^\p{Ll}/u.test(m)

export const paragraflar = (s: Satir[]) => {
  const aralik = satirAraligi(s)
  return maddeler(s, bosluk(aralik)).join('\n')
}

function kazanimlar(s: Satir[]): Kazanim[] {
  const kalinVar = s.some(x => x.kalin)
  const sol = Math.min(...s.map(x => x.x))
  const ana = (x: Satir) => (kalinVar ? x.kalin : x.x < sol + 12)
  const sonuc: Kazanim[] = []
  s.forEach((x, i) => {
    const o = s[i - 1]
    const devam = o && ana(o) === ana(x) && !/\.\s*$/.test(o.metin)
    if (ana(x)) {
      if (devam) sonuc.at(-1)!.ad += ` ${x.metin}`
      else sonuc.push({ ad: x.metin, alt: [] })
    } else if (sonuc.length) {
      const alt = sonuc.at(-1)!.alt
      if (devam && alt.length) alt[alt.length - 1] += ` ${x.metin}`
      else alt.push(x.metin)
    }
  })
  return sonuc
}

export const harfler = (s: string) => sade(s).replace(/[^A-Z]/g, '')
const ortakBas = (a: string, b: string) => {
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return i
}
/** Hücredeki yazıya adı en çok benzeyen birim. */
export function birimNo(adlar: string[], yazi: string) {
  const y = harfler(yazi)
  // Formda başa yanlışlıkla yazılmış bir harf ("sBULAŞIK") eşleşmeyi bozmasın
  const puan = adlar.map(a => Math.max(ortakBas(harfler(a), y), ortakBas(harfler(a), y.slice(1))))
  const en = Math.max(...puan)
  return y && en >= 5 ? puan.indexOf(en) : -1
}

/** Sayfa başındaki satır başka bir birimin adını taşıyorsa yeni satırdır. */
export const ayri = (adlar: string[]) => (a: string, b: string) => birimNo(adlar, b) >= 0 && birimNo(adlar, a) !== birimNo(adlar, b)
/** Tablo satırlarını ilk sütundaki birim adına göre toplar. */
export function birimlere(adlar: string[], satirlari: Hucreler[]) {
  const toplam = new Map<number, Hucreler>()
  let no = 0
  for (const h of satirlari) {
    const bulunan = birimNo(adlar, duz(h[0]))
    if (bulunan >= 0) no = bulunan
    const once = toplam.get(no)
    if (once) h.forEach((s, k) => once[k].push(...s))
    else toplam.set(no, h)
  }
  return toplam
}

/** İlk uyan yazı satırının yeri. */
export function bul(sayfalar: Satir[][], desen: RegExp, sonra: Yer = { sayfa: 0, y: 10000 }) {
  for (let n = sonra.sayfa; n < sayfalar.length; n++) {
    const s = sayfalar[n].find(x => (n > sonra.sayfa || x.y < sonra.y) && desen.test(sade(x.metin)))
    if (s) return { sayfa: n, y: s.y }
  }
}
export function baslikBul(sayfalar: Satir[][], soz: string, sonra: Yer = { sayfa: 0, y: 10000 }) {
  for (let n = sonra.sayfa; n < sayfalar.length; n++) {
    const s = sayfalar[n].find(x => (n > sonra.sayfa || x.y < sonra.y) && x.metin.includes(soz))
    if (s) return { sayfa: n, y: s.y }
  }
}
/** Yazının altındaki ilk tablo çizgisi. */
export const altCizgi = (sayfalar: TabloSayfasi[], yer: Yer, x: number): Yer => ({ sayfa: yer.sayfa, y: cizgiYleri(sayfalar[yer.sayfa], x).find(y => y < yer.y) ?? yer.y - 4 })

const SURE = /^(\d+)\s*\/\s*(\d+)$/

/** Birinci tablo: solda alan adı, sağda yazısı. Dönen işlev adı desene uyan alanın yazılarını verir. */
export function kimlikAlanlari(sayfalar: TabloSayfasi[], sol: number, etiketSagi: number, sonSayfa: number) {
  const alanlar: { ad: string; s: Satir[] }[] = []
  for (let n = 0; n <= sonSayfa; n++) {
    const s = sayfalar[n]
    const ys = [10000, ...cizgiYleri(s, sol + 2), -10000]
    let ilk = true
    for (let i = 0; i + 1 < ys.length; i++) {
      const ad = duz(satirlar(arada(s.parcalar, 0, etiketSagi, ys[i], ys[i + 1]), n))
      const icerik = satirlar(arada(s.parcalar, etiketSagi, 10000, ys[i], ys[i + 1]), n)
      if (!ad && !icerik.length) continue
      // Sayfa başında alan adı olmayan satır önceki sayfadaki hücrenin devamıdır
      if (ilk && !ad && alanlar.length) alanlar.at(-1)!.s.push(...icerik)
      else alanlar.push({ ad: sade(ad), s: icerik })
      ilk = false
    }
  }
  return (desen: RegExp) => alanlar.find(a => desen.test(a.ad))?.s ?? []
}

/** Form tanınmazsa undefined. */
export function dbfCoz(sayfalar: TabloSayfasi[]): DersBilgi | undefined {
  const yazilar = sayfalar.map((s, n) => satirlar(s.parcalar, n))
  if (!sayfalar.length || !bul(yazilar, /DERS BILGI FORMU/)) return
  const sol = Math.min(...sayfalar[0].yatay.filter(c => c.x1 - c.x0 > 50).map(c => c.x0))
  const etiketSagi = sutunSinirlari(sayfalar[0], 10000, -10000).find(x => x > sol + 40) ?? sol + 100
  if (!Number.isFinite(sol)) return

  // Süre tablosu: "40 / 16" yazılı hücreler
  const sureler: { sayfa: number; ad: string; toplam: number; saat: number }[] = []
  sayfalar.forEach((s, n) => {
    for (const p of satirlar(s.parcalar.filter(p => p.x > etiketSagi + 150), n)) {
      const m = SURE.exec(p.metin)
      if (!m) continue
      const x = Math.min(...s.parcalar.filter(q => q.s.trim() && Math.abs(q.y - p.y) < 3 && q.x > etiketSagi + 150).map(q => q.x))
      const ys = cizgiYleri(s, x)
      const ad = duz(satirlar(arada(s.parcalar, etiketSagi, x - 8, ys.filter(y => y > p.y).at(-1) ?? p.y + 8, ys.find(y => y < p.y) ?? p.y - 8), n))
      if (ad && !sade(ad).startsWith('TOPLAM')) sureler.push({ sayfa: n, ad, toplam: +m[1], saat: +m[2] })
    }
  })
  // "40 / 16" biçimli süre yoksa TYMM uygulanmayan derslerin eski tip formudur
  if (!sureler.length) return klasikCoz(sayfalar, yazilar, etiketSagi)
  const adlar = sureler.map(s => s.ad)

  const alan = kimlikAlanlari(sayfalar, sol, etiketSagi, sureler[0].sayfa)
  const kodlular = (s: Satir[], desen: RegExp) => s.flatMap(x => {
    const m = desen.exec(x.metin)
    return m ? [x.metin.slice(m.index).trim()] : []
  })

  const yasanti = alan(/YASANTI/)
  const uygulamaBasi = yasanti.findIndex(x => /OGRENME ?- ?OGRETME UYGULAMALARI/.test(sade(x.metin)))
  const uygulamaMetni = paragraflar(yasanti.slice(uygulamaBasi + 1))
  const baslar = adlar.map(a => {
    const desen = new RegExp(`${a.split(/\s+/).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')}\\s*:`, 'iu')
    return desen.exec(uygulamaMetni)?.index
  })
  const uygulama = (i: number) => {
    const bas = baslar[i]
    if (bas === undefined) return ''
    const son = Math.min(uygulamaMetni.length, ...baslar.filter((b): b is number => b !== undefined && b > bas))
    return uygulamaMetni.slice(bas, son).replace(/\s+\p{Lu}\s*$/u, '').trim()
  }

  // Temel kabuller, ön değerlendirme, köprü kurma yan yana üç sütundur
  const uclu = ['', '', '']
  const kabulYeri = bul(yazilar, /TEMEL KABULLER.*KOPRU KURMA/)
  if (kabulYeri) {
    const s = sayfalar[kabulYeri.sayfa]
    const x = s.dikey.filter(d => d.y0 < kabulYeri.y && d.y1 > kabulYeri.y && d.x > etiketSagi + 20).map(d => d.x).sort((a, b) => a - b)
    const ic = x.filter((v, i) => !i || v - x[i - 1] > 8).slice(0, 2)
    if (ic.length === 2) {
      const sinir = [etiketSagi, ...ic, 10000]
      // Başlık ile yazılar aynı hücrededir; hücre altındaki ilk çizgide biter
      const dip = cizgiYleri(s, ic[0] + 3).find(y => y < kabulYeri.y) ?? -10000
      uclu.forEach((_, i) => (uclu[i] = duz(satirlar(arada(s.parcalar, sinir[i], sinir[i + 1], kabulYeri.y - 4, dip), kabulYeri.sayfa))))
    }
  }

  // İkinci tablo: birim | öğrenme çıktısı | süreç bileşenleri ve açıklamalar | içerik
  // Tablo başlıkları büyük harflidir; metin içinde geçen aynı sözler sayılmaz
  const icerikBasi = baslikBul(yazilar, 'ÇERÇEVESİ')
  const temrinBasligi = icerikBasi && baslikBul(yazilar, 'TEMRİNLER', icerikBasi)
  const temrinSutunlari = temrinBasligi && baslikBul(yazilar, 'İLİŞKİLİ', temrinBasligi)
  const temrinSonu = (temrinSutunlari && bul(yazilar, /UYGULANMASINA ILISKIN/, temrinSutunlari)) || { sayfa: sayfalar.length - 1, y: -10000 }
  const birimler: OgrenmeBirimi[] = sureler.map((s, i) => ({
    ad: s.ad, saat: s.saat, toplamSaat: s.toplam, cikti: '', kazanimlar: [], icerik: [], uygulama: uygulama(i), temrinler: [], bilesenler: [],
  }))
  if (icerikBasi) {
    const bas = altCizgi(sayfalar, icerikBasi, sutunSinirlari(sayfalar[icerikBasi.sayfa], icerikBasi.y, -10000)[0] + 3)
    for (const [no, [, cikti, aciklama, icerik]] of birimlere(adlar, tablo(sayfalar, bas, temrinBasligi || temrinSonu, 4, ayri(adlar)))) {
      const aralik = satirAraligi(aciklama)
      Object.assign(birimler[no], {
        cikti: duz(cikti),
        kazanimlar: kazanimlar(aciklama),
        icerik: maddeler(icerik, (x, o) => (x.sayfa === o.sayfa ? bosluk(aralik)(x, o) : !kucukBaslar(x.metin))).map(m => m.replace(/[,;]$/, '')),
      })
    }
  }
  if (temrinSutunlari) {
    // Sütun başlığı birkaç satırdır; veri onun altındaki çizgiden başlar
    const x = sutunSinirlari(sayfalar[temrinSutunlari.sayfa], temrinSutunlari.y, -10000)[0] + 3
    const altYazi = bul(yazilar, /^(BIRIMI ?\/ ?MODUL|TEMRINLER)/, temrinSutunlari)
    const bas = altCizgi(sayfalar, altYazi && altYazi.sayfa === temrinSutunlari.sayfa && temrinSutunlari.y - altYazi.y < 30 ? altYazi : temrinSutunlari, x)
    for (const [no, [, temrin, bilesen]] of birimlere(adlar, tablo(sayfalar, bas, temrinSonu, 3, ayri(adlar)))) {
      const aralik = satirAraligi(birimler[no].kazanimlar.length ? temrin : bilesen)
      birimler[no].temrinler = maddeler(temrin, (s, o) => /\.\s*$/.test(o.metin) || bosluk(aralik)(s, o))
      birimler[no].bilesenler = maddeler(bilesen, s => /^(E|SDB|D|OB|KB)\d/.test(s.metin))
    }
  }

  // Dar sütunda sözcükler bölünebiliyor ("uygulamaları|nı"); ilk tablodaki çıktı listesi bölünmemiştir
  const duzgunCiktilar = alan(/CIKTI/).map(x => x.metin)
  for (const b of birimler) b.cikti = duzgunCiktilar.find(c => harfler(c) === harfler(b.cikti)) ?? b.cikti

  const programlar = alan(/PROGRAMLAR/)
  return {
    ad: duz(alan(/DERSIN ADI/)),
    sinif: duz(alan(/DERSIN SINIFI/)),
    haftalikSaat: Number(/\d+/.exec(duz(alan(/DERSIN SURESI/)))?.[0] ?? 0),
    amac: duz(alan(/DERSIN AMACI/)),
    egilimler: kodlular(alan(/EGILIM/), /\bE\d/),
    sdb: kodlular(programlar, /SDB\d/),
    degerler: kodlular(programlar, /\bD\d/),
    okuryazarlik: kodlular(programlar, /\bOB\d/),
    disiplinler: duz(alan(/DISIPLIN/)),
    beceriler: kodlular(alan(/BECERILER ARASI/), /\bKB\d/),
    olcme: paragraflar(alan(/KANIT/)),
    kabuller: uclu[0], onDegerlendirme: uclu[1], kopru: uclu[2],
    ortam: paragraflar(alan(/ORTAM/)),
    birimler,
  }
}
