// Okulun Excel ders dosyasını (.xlsm) çözüp Not Defteri verisine çevirir. Yalnız elle yazılmış
// hücreler alınır: Excel'in hesapladığı ortalama, toplam ve formülden gelen sıfırlar aktarılmaz.
import { cizelgeKodlari, harfDuzelt } from '../src/devam'
import { numarayaGore } from '../src/yil'
import { dagit } from '../src/performans'
import { gunEkle, haftaninGunu } from '../src/takvim'
import { bosVeri, yeniId, type Cizelge, type Deger, type Ders, type DevamKodu, type Kod, type PerfTuru, type Takvim, type Veri, type Yazili } from '../src/model'
import type { Sayfa } from '../src/xlsxOku'

export interface Olcu { ad: string; puan: number }
/** Puanlar okul numarasına göre; ölçüt puanları ölçüt sırasıyla anahtarlanır. */
export type Puanlar = Record<number, Record<number, number>>
export interface CTemrin { ad: string; olcutler: Olcu[]; olcutPuanlari: Puanlar; dogrudan: Record<number, number>; kodlar: Record<number, Kod> }
export interface CCizelge { olcutler: Olcu[]; puanlar: Puanlar; kodlar: Record<number, 'G'> }
/** tarih → okul no → hücrede yazan */
export type Haftalik = Record<string, Record<number, string>>
export interface CDers {
  sinif: string
  ad: string
  ogrenciler: { no: number; ad: string }[]
  gun?: number
  temrinler: CTemrin[]
  notlar: Record<number, { y1?: Deger; y2?: Deger; proje?: Deger }>
  sinavlar: Partial<Record<Yazili, CCizelge>>
  performans: Partial<Record<PerfTuru, CCizelge & { hedef: 'p1' | 'p2' }>>
  devam: Haftalik
  temizlik: Haftalik
  kontrol: Haftalik
}
export interface Cozum { yil: string; donem: 1 | 2; takvim: Takvim; dersler: CDers[]; uyarilar: string[] }

const TURLER = ['NOTUYG', 'TEMİZLİK', 'KONTROL', 'PERFORMANS UYGULAMA', 'PERFORMANS DERS İÇİ', 'SINAV ANALİZİ'] as const
type SayfaTuru = (typeof TURLER)[number]

const sutunNo = (s: string) => [...s].reduce((t, h) => t * 26 + h.charCodeAt(0) - 64, 0)
const sutunAdi = (n: number): string => (n > 26 ? sutunAdi(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26))
const aralik = (ilk: number, son: number) => Array.from({ length: Math.max(0, son - ilk + 1) }, (_, i) => sutunAdi(ilk + i))
const buyuk = (s = '') => s.trim().toLocaleUpperCase('tr')
const tekBosluk = (s = '') => s.replace(/\s+/g, ' ').trim()
const sayi = (s: string | undefined) => (s !== undefined && /^-?\d+(\.\d+)?(E-?\d+)?$/i.test(s.trim()) ? Math.round(Number(s) * 100) / 100 : undefined)

export function tarihCoz(s = '') {
  const noktali = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s.trim())
  if (noktali) return `${noktali[3]}-${noktali[2].padStart(2, '0')}-${noktali[1].padStart(2, '0')}`
  const n = sayi(s)
  return n !== undefined && n > 40000 && n < 60000 ? gunEkle('1899-12-30', Math.floor(n)) : undefined
}

const hucre = (s: Sayfa, sutun: string, satir: number) => s.satirlar.get(satir)?.[sutun]
/** Formülle gelen değer girilmiş sayılmaz. */
const yazilan = (s: Sayfa, sutun: string, satir: number) => (s.formuller.has(sutun + satir) ? undefined : hucre(s, sutun, satir)?.trim() || undefined)
const doluSutunlar = (s: Sayfa, satir: number) => Object.keys(s.satirlar.get(satir) ?? {}).map(sutunNo).sort((a, b) => a - b)

/** Okul numarası ve ad bulunan satırlar. */
function ogrenciSatirlari(s: Sayfa, noSutunu = 'B', adSutunu = 'C', ilk = 5) {
  const liste: { satir: number; no: number; ad: string }[] = []
  for (const satir of [...s.satirlar.keys()].sort((a, b) => a - b)) {
    const no = sayi(hucre(s, noSutunu, satir))
    const ad = tekBosluk(hucre(s, adSutunu, satir))
    if (satir >= ilk && no !== undefined && Number.isInteger(no) && no > 0 && /\p{L}{2}/u.test(ad)) liste.push({ satir, no, ad })
  }
  return liste
}

function kodCoz(s: string): Kod | undefined {
  const h = harfDuzelt(s)
  // Küçük "i" Türkçede İ olur; noktasız yazılan I da izin sayılır
  return h === 'I' ? 'İ' : (['D', 'R', 'İ', 'F', '-'] as const).find(k => k === h)
}

export function dersDosyasiCoz(sayfalar: Sayfa[]): Cozum {
  const uyarilar: string[] = []
  const gruplar = new Map<string, { sinif: string; kisa: string; sayfalar: Partial<Record<SayfaTuru, Sayfa>> }>()
  const listeler = new Map<string, Sayfa>()
  for (const s of sayfalar.filter(s => !s.gizli)) {
    const ad = buyuk(tekBosluk(s.ad))
    const liste = /^(\S+) SINIF LİSTESİ$/.exec(ad)
    if (liste) { listeler.set(liste[1], s); continue }
    const tur = TURLER.find(t => ad.endsWith(` ${t}`))
    const bas = tur ? ad.slice(0, -tur.length - 1).split(' ') : []
    if (!tur || bas.length < 2) {
      if (!['ANASAYFA', 'GİRİŞ'].includes(ad)) uyarilar.push(`"${s.ad}" sayfası tanınmadı; okunmadı.`)
      continue
    }
    const [sinif, ...kalan] = bas
    const kisa = kalan.join(' ')
    const grup = gruplar.get(`${sinif} ${kisa}`) ?? { sinif, kisa, sayfalar: {} }
    grup.sayfalar[tur] = s
    gruplar.set(`${sinif} ${kisa}`, grup)
  }
  if (!gruplar.size) throw new Error('Bu dosyada ders sayfası bulunamadı. Okulun ders dosyası (.xlsm) olduğundan emin olun.')

  const tarihler = new Set<string>()
  const araTatiller = new Set<string>()
  const dersler: CDers[] = []

  for (const [anahtar, g] of gruplar) {
    const uyar = (m: string) => uyarilar.push(`${anahtar}: ${m}`)
    const ogrenciler = new Map<number, string>()
    const liste = listeler.get(g.sinif)
    if (liste) for (const o of ogrenciSatirlari(liste)) ogrenciler.set(o.no, o.ad)
    else uyar('sınıf listesi sayfası yok; öğrenciler ders sayfalarından alındı.')
    /** Yanlış yazılmış okul numarası → aynı adlı öğrencinin geçerli numarası. */
    const takma = new Map<number, number>()
    /** Ders sayfasındaki öğrenciler; listede olmayan eklenir ve bildirilir. */
    const satirlari = (s: Sayfa, noSutunu = 'B', adSutunu = 'C', ilk = 5) => {
      const bulunan = ogrenciSatirlari(s, noSutunu, adSutunu, ilk)
      const numaralar = new Set(bulunan.map(o => o.no))
      return bulunan.map(o => {
        const no = takma.get(o.no) ?? o.no
        if (ogrenciler.has(no)) return { ...o, no }
        const ayniAdli = [...ogrenciler].find(([n, ad]) => buyuk(ad) === buyuk(o.ad) && !numaralar.has(n))?.[0]
        if (ayniAdli !== undefined) {
          // Not çizelgesi önce okunur ve oradaki numara esas alınır
          const [gecerli, diger] = s === g.sayfalar.NOTUYG ? [no, ayniAdli] : [ayniAdli, no]
          takma.set(diger, gecerli)
          ogrenciler.delete(diger)
          ogrenciler.set(gecerli, o.ad)
          uyar(`aynı öğrenci iki numarayla yazılmış (${gecerli} ve ${diger}); ${gecerli} alındı. e-Okul listesinden denetleyin.`)
          return { ...o, no: gecerli }
        }
        ogrenciler.set(no, o.ad)
        if (liste) uyar(`okul no ${no} "${s.ad}" sayfasında var, sınıf listesinde yok; sınıfa eklendi. Numarayı denetleyin.`)
        return { ...o, no }
      })
    }
    const ders: CDers = { sinif: g.sinif, ad: g.kisa, ogrenciler: [], temrinler: [], notlar: {}, sinavlar: {}, performans: {}, devam: {}, temizlik: {}, kontrol: {} }

    /** Başlığı tarih olan sütunlardaki işaretler. */
    function haftalik(s: Sayfa, hedef: Haftalik) {
      const sutunlar = doluSutunlar(s, 4).map(sutunAdi).flatMap(c => { const t = tarihCoz(hucre(s, c, 4)); return t ? [{ c, t }] : [] })
      const kisiler = satirlari(s)
      for (const { c, t } of sutunlar) {
        tarihler.add(t)
        ders.gun ??= haftaninGunu(t)
        for (const o of kisiler) {
          const v = yazilan(s, c, o.satir)
          if (!v) continue
          if (/TATİL/.test(buyuk(v))) { if (/ARA/.test(buyuk(v))) araTatiller.add(t) }
          else (hedef[t] ??= {})[o.no] = tekBosluk(v)
        }
      }
      return sutunlar
    }

    const not = g.sayfalar.NOTUYG
    if (not) {
      const kisiler = satirlari(not)
      const haftalar = haftalik(not, ders.devam)
      const ilkHafta = haftalar.length ? sutunNo(haftalar[0].c) : Infinity
      const sonHafta = haftalar.length ? sutunNo(haftalar.at(-1)!.c) : 0
      const baslik = (c: string) => tekBosluk(hucre(not, c, 4))
      for (const o of kisiler) {
        for (const [c, alan] of [['D', 'y1'], ['E', 'y2'], ['J', 'proje']] as const) {
          const v = yazilan(not, c, o.satir)
          if (!v) continue
          const n = sayi(v)
          const deger = n !== undefined && n >= 0 && n <= 100 ? n : kodCoz(v)
          if (deger === undefined) uyar(`okul no ${o.no}, ${baslik(c)}: "${v}" anlaşılamadı; alınmadı.`)
          else (ders.notlar[o.no] ??= {})[alan] = deger
        }
      }

      // Ölçütlü temrin blokları: her blok "TOPLAM" sütunuyla biter
      const bloklar: { ilk: string; toplam: string; sutunlar: string[] }[] = []
      let biriken: string[] = []
      for (const n of doluSutunlar(not, 4).filter(n => n > Math.max(sonHafta, 11))) {
        const c = sutunAdi(n)
        if (buyuk(baslik(c)) !== 'TOPLAM') { biriken.push(c); continue }
        if (biriken.length) bloklar.push({ ilk: biriken[0], toplam: c, sutunlar: biriken })
        biriken = []
      }
      function temrin(ad: string, blok: (typeof bloklar)[number] | undefined, ozet: string | undefined) {
        const t: CTemrin = { ad, olcutler: [], olcutPuanlari: {}, dogrudan: {}, kodlar: {} }
        const sutunlar = (blok?.sutunlar ?? []).filter(c => (sayi(hucre(not!, c, 3)) ?? 0) > 0)
        t.olcutler = sutunlar.map(c => ({ ad: baslik(c) || c, puan: sayi(hucre(not!, c, 3))! }))
        for (const o of kisiler) {
          sutunlar.forEach((c, i) => {
            const v = yazilan(not!, c, o.satir)
            if (!v) return
            const n = sayi(v), k = kodCoz(v)
            if (n !== undefined && n >= 0 && n <= t.olcutler[i].puan) (t.olcutPuanlari[o.no] ??= {})[i] = n
            else if (k) t.kodlar[o.no] = k
            else uyar(`okul no ${o.no}, ${ad}, ${t.olcutler[i].ad}: "${v}" (üst sınır ${t.olcutler[i].puan}) alınmadı.`)
          })
          const v = ozet && yazilan(not!, ozet, o.satir)
          if (!v) continue
          const n = sayi(v), k = kodCoz(v)
          if (k) t.kodlar[o.no] = k
          else if (n === undefined || n < 0 || n > 100) uyar(`okul no ${o.no}, ${ad}: "${v}" alınmadı.`)
          // Toplama yazılan 0, tüm ölçütlerden 0 demektir
          else if (t.olcutler.length && n === 0) t.olcutPuanlari[o.no] ??= Object.fromEntries(t.olcutler.map((_, i) => [i, 0]))
          else if (t.olcutler.length) uyar(`okul no ${o.no}, ${ad}: ölçütlü temrinin toplamına elle ${n} yazılmış; alınmadı, ölçütlerden girin.`)
          else t.dogrudan[o.no] = n
        }
        return t
      }
      const kullanilan = new Set<string>()
      const veriliMi = (t: CTemrin) => [t.olcutPuanlari, t.dogrudan, t.kodlar].some(x => Object.keys(x).length)
      for (const n of doluSutunlar(not, 4).filter(n => n > 11 && n < ilkHafta)) {
        const c = sutunAdi(n)
        const formul = kisiler.map(o => not.formuller.get(c + o.satir)).find(Boolean)
        const hedef = /^\+?([A-Z]+)\d+$/.exec(formul ?? '')?.[1]
        const blok = bloklar.find(b => b.toplam === hedef)
        if (blok) kullanilan.add(blok.toplam)
        const blokAdi = blok && tekBosluk(hucre(not, blok.ilk, 1)?.split('\n')[0])
        const t = temrin(blokAdi || baslik(c), blok, c)
        if (blok || veriliMi(t) || !/^TEMRİN\s*\d+$/.test(buyuk(t.ad))) ders.temrinler.push(t)
      }
      for (const blok of bloklar.filter(b => !kullanilan.has(b.toplam))) {
        const ad = tekBosluk(hucre(not, blok.ilk, 1)?.split('\n')[0])
        const t = temrin(ad || `Temrin ${ders.temrinler.length + 1}`, blok, undefined)
        if (ad || veriliMi(t)) ders.temrinler.push(t)
      }
      for (const t of ders.temrinler) {
        const toplam = t.olcutler.reduce((a, o) => a + o.puan, 0)
        if (t.olcutler.length && toplam !== 100) uyar(`${t.ad}: ölçüt puanlarının toplamı ${toplam}; programda 100'e tamamlayın.`)
      }
    }

    for (const [tur, sayfaTuru, varsayilan] of [['uygulama', 'PERFORMANS UYGULAMA', 'p1'], ['dersIci', 'PERFORMANS DERS İÇİ', 'p2']] as const) {
      const s = g.sayfalar[sayfaTuru]
      if (!s) continue
      const sutunlar = doluSutunlar(s, 3).filter(n => n > 3).map(sutunAdi)
      const son = sutunlar.findIndex(c => buyuk(hucre(s, c, 3)) === 'TOPLAM')
      if (son < 1) { uyar(`"${s.ad}" sayfasında TOPLAM sütunu bulunamadı; okunmadı.`); continue }
      const toplam = sutunlar[son]
      const olcutSutunlari = sutunlar.slice(0, son).filter(c => (sayi(hucre(s, c, 4)) ?? 0) > 0)
      const c: CCizelge & { hedef: 'p1' | 'p2' } = {
        hedef: varsayilan,
        olcutler: olcutSutunlari.map(x => ({ ad: tekBosluk(hucre(s, x, 3)), puan: sayi(hucre(s, x, 4))! })),
        puanlar: {}, kodlar: {},
      }
      // Not çizelgesindeki bağlantı, çizelgenin hangi performans notunu verdiğini gösterir
      const bagli = (['F', 'G'] as const).find(x => not && [...not.formuller].some(([r, f]) => r.replace(/\d+/, '') === x && buyuk(f).includes(buyuk(s.ad))))
      if (bagli) c.hedef = bagli === 'F' ? 'p1' : 'p2'
      const olculer = c.olcutler.map((o, i) => ({ id: String(i), ...o }))
      let yanTablo = false
      for (const o of satirlari(s)) {
        olcutSutunlari.forEach((x, i) => {
          const v = yazilan(s, x, o.satir)
          if (!v) return
          const n = sayi(v)
          if (n !== undefined && n >= 0 && n <= c.olcutler[i].puan) (c.puanlar[o.no] ??= {})[i] = n
          else uyar(`okul no ${o.no}, "${s.ad}", ${c.olcutler[i].ad}: "${v}" (üst sınır ${c.olcutler[i].puan}) alınmadı.`)
        })
        const t = sayi(yazilan(s, toplam, o.satir))
        if (t !== undefined && !c.puanlar[o.no] && t >= 0 && t <= 100) c.puanlar[o.no] = Object.fromEntries(Object.entries(dagit(t, olculer)).map(([k, p]) => [Number(k), p]))
        yanTablo ||= doluSutunlar(s, o.satir).some(n => n > sutunNo(toplam) && !!yazilan(s, sutunAdi(n), o.satir))
      }
      if (yanTablo) uyar(`"${s.ad}" sayfasında TOPLAM sütununun sağındaki tablo programda karşılığı olmadığından alınmadı.`)
      ders.performans[tur] = c
    }
    const { uygulama, dersIci } = ders.performans
    if (uygulama && dersIci && uygulama.hedef === dersIci.hedef) dersIci.hedef = uygulama.hedef === 'p1' ? 'p2' : 'p1'

    const sinav = g.sayfalar['SINAV ANALİZİ']
    if (sinav) {
      const dersAdi = tekBosluk(hucre(sinav, 'D', 2))
      if (dersAdi) ders.ad = dersAdi
      const donemNo = doluSutunlar(sinav, 4).map(n => hucre(sinav, sutunAdi(n), 4) ?? '').join(' ')
      const yazili: Yazili = /2\s*\.?\s*YAZILI/.test(buyuk(donemNo)) ? 'y2' : 'y1'
      const sutunlar = aralik(5, 40).slice(0, Math.max(0, aralik(5, 40).findIndex(c => buyuk(hucre(sinav, c, 8)).startsWith('TOPLAM'))))
        .filter(c => (sayi(hucre(sinav, c, 7)) ?? 0) > 0)
      const c: CCizelge = { olcutler: sutunlar.map(x => ({ ad: tekBosluk(hucre(sinav, x, 6)) || tekBosluk(hucre(sinav, x, 8)), puan: sayi(hucre(sinav, x, 7))! })), puanlar: {}, kodlar: {} }
      for (const o of satirlari(sinav, 'C', 'D', 9)) {
        sutunlar.forEach((x, i) => {
          const v = yazilan(sinav, x, o.satir)
          if (!v) return
          const n = sayi(v)
          if (n !== undefined && n >= 0 && n <= c.olcutler[i].puan) (c.puanlar[o.no] ??= {})[i] = n
          else if (['G', 'YOK'].includes(buyuk(v))) c.kodlar[o.no] = 'G'
          else uyar(`okul no ${o.no}, sınav ${c.olcutler[i].ad}: "${v}" (üst sınır ${c.olcutler[i].puan}) alınmadı.`)
        })
      }
      if (Object.keys(c.puanlar).length) {
        ders.sinavlar[yazili] = c
        // Kazanım girişi olan yazılıda not sorulardan gelir; elle yazılan not farklıysa bildirilir
        for (const [no, n] of Object.entries(ders.notlar)) {
          const elle = n[yazili]
          if (elle === undefined) continue
          const puanlar = c.puanlar[Number(no)]
          const toplam = puanlar && Object.values(puanlar).reduce((a, b) => a + b, 0)
          if (toplam === undefined) uyar(`okul no ${no}: ${yazili === 'y1' ? '1.' : '2.'} yazılı notu (${elle}) var ama sınav analizinde soru puanı yok; program soru puanlarını esas alır.`)
          else if (toplam !== elle) uyar(`okul no ${no}: not çizelgesinde ${elle}, sınav analizinde ${toplam}; sınav analizi esas alındı.`)
        }
      }
    }

    if (g.sayfalar.TEMİZLİK) haftalik(g.sayfalar.TEMİZLİK, ders.temizlik)
    if (g.sayfalar.KONTROL) haftalik(g.sayfalar.KONTROL, ders.kontrol)
    ders.ogrenciler = [...ogrenciler].map(([no, ad]) => ({ no, ad })).sort((a, b) => a.no - b.no)
    dersler.push(ders)
  }

  const sirali = [...tarihler].sort()
  if (!sirali.length) throw new Error('Haftalık tarih başlıkları bulunamadı; eğitim yılı belirlenemedi.')
  const [y, ay] = sirali[0].split('-').map(Number)
  const ilk = ay >= 8 ? y : y - 1
  const donem: 1 | 2 = ay >= 8 || ay === 1 ? 1 : 2
  const pazartesi = (t: string) => gunEkle(t, 1 - haftaninGunu(t))
  const buDonem = { bas: pazartesi(sirali[0]), bit: gunEkle(pazartesi(sirali.at(-1)!), 4) }
  const bos = { bas: '', bit: '' }
  const ara = [...araTatiller].sort()
  const takvim: Takvim = donem === 1 ? { d1: buDonem, d2: bos } : { d1: bos, d2: buDonem }
  if (ara.length) takvim[donem === 1 ? 'ara1' : 'ara2'] = { bas: pazartesi(ara[0]), bit: gunEkle(pazartesi(ara.at(-1)!), 4) }
  return { yil: `${ilk}-${ilk + 1}`, donem, takvim, dersler, uyarilar }
}

export type Cizelgeler = 'devam' | 'temizlik'
export interface Isaret { yazi: string; adet: number; oneri: string }

function oneri(yazi: string, tur: Cizelgeler) {
  const harfler = harfDuzelt(yazi.replace(/[^\p{L}]/gu, ''))
  // Temizlikte "c", çedillası unutulmuş "ç" sayılır
  const duzgun = tur === 'temizlik' ? harfler.replaceAll('C', 'Ç') : harfler.replaceAll('I', 'İ')
  const bilinen = tur === 'temizlik' ? 'SÇM' : 'DGRİFÖM'
  return duzgun && [...duzgun].every(h => bilinen.includes(h)) ? [...new Set(duzgun)].join('') : ''
}

/** Haftalık çizelgelerde geçen farklı yazımlar; büyük-küçük harf ayrımı yapılmaz. */
export function isaretler(c: Cozum, tur: Cizelgeler): Isaret[] {
  const sayac = new Map<string, number>()
  for (const d of c.dersler) for (const gun of Object.values(d[tur])) for (const v of Object.values(gun)) sayac.set(buyuk(v), (sayac.get(buyuk(v)) ?? 0) + 1)
  return [...sayac].map(([yazi, adet]) => ({ yazi, adet, oneri: oneri(yazi, tur) })).sort((a, b) => b.adet - a.adet)
}

export interface Secim {
  ogretmen: string
  okul: string
  takvim: Takvim
  dersAdlari: string[]
  /** yazım → işaret harfleri; boşsa o yazım aktarılmaz. */
  esleme: Record<Cizelgeler, Record<string, string>>
}

const ADLAR: Record<Cizelgeler, Record<string, string>> = { devam: { Ö: 'Önlük', M: 'Malzeme' }, temizlik: { S: 'Süpürge', Ç: 'Çöp', M: 'Masa' } }

export function veriOlustur(c: Cozum, secim: Secim): Veri {
  const veri = bosVeri()
  veri.ayarlar = { okul: secim.okul.trim(), ogretmen: secim.ogretmen.trim(), mudur: '' }
  veri.yillar.push({ ad: c.yil, donem: c.donem, takvim: secim.takvim })
  const kimlikler = new Map<string, Map<number, string>>()
  for (const cd of c.dersler) {
    let sinif = veri.siniflar.find(s => s.ad === cd.sinif)
    if (!sinif) {
      veri.siniflar.push((sinif = { id: yeniId(), yil: c.yil, ad: cd.sinif, ogrenciler: [] }))
      kimlikler.set(sinif.id, new Map())
    }
    const no = kimlikler.get(sinif.id)!
    for (const o of cd.ogrenciler) {
      if (no.has(o.no)) continue
      const id = yeniId()
      no.set(o.no, id)
      sinif.ogrenciler.push({ id, no: o.no, ad: o.ad })
    }
  }
  const harfler: Record<Cizelgeler, Set<string>> = { devam: new Set(), temizlik: new Set() }
  c.dersler.forEach((cd, sira) => {
    const sinif = veri.siniflar.find(s => s.ad === cd.sinif)!
    const no = kimlikler.get(sinif.id)!
    const kisiye = <T, U>(r: Record<number, T>, cevir: (t: T) => U) => Object.fromEntries(Object.entries(r).map(([n, v]) => [no.get(Number(n))!, cevir(v as T)]))
    const cizelge = (cc: CCizelge): Cizelge => {
      const olcutler = cc.olcutler.map(o => ({ id: yeniId(), ...o }))
      return {
        olcutler,
        puanlar: kisiye(cc.puanlar, p => Object.fromEntries(Object.entries(p).map(([i, v]) => [olcutler[Number(i)].id, v]))),
        ...(Object.keys(cc.kodlar).length && { kodlar: kisiye(cc.kodlar, k => k) }),
      }
    }
    const ders: Ders = {
      id: yeniId(), yil: c.yil, donem: c.donem, sinifId: sinif.id, ad: secim.dersAdlari[sira]?.trim() || cd.ad, gun: cd.gun,
      temrinler: [], kayitlar: {},
      notlar: kisiye(cd.notlar, n => ({ ...n, ...(n.proje !== undefined && { projeAldi: true }) })),
    }
    for (const t of cd.temrinler) {
      const id = yeniId()
      const olcutler = t.olcutler.map(o => ({ id: yeniId(), ...o }))
      ders.temrinler.push({ id, ad: t.ad, tarih: '', grup: 1, olcutler })
      const kayitlar: Ders['kayitlar'][string] = {}
      const kayit = (n: string) => (kayitlar[no.get(Number(n))!] ??= {})
      for (const [n, p] of Object.entries(t.olcutPuanlari)) kayit(n).olcut = Object.fromEntries(Object.entries(p).map(([i, v]) => [olcutler[Number(i)].id, v]))
      for (const [n, p] of Object.entries(t.dogrudan)) kayit(n).puan = p
      for (const [n, k] of Object.entries(t.kodlar)) kayit(n).kod = k
      if (Object.keys(kayitlar).length) ders.kayitlar[id] = kayitlar
    }
    for (const [y, s] of Object.entries(cd.sinavlar)) (ders.sinavlar ??= {})[y as Yazili] = cizelge(s)
    for (const [tur, p] of Object.entries(cd.performans)) (ders.performans ??= {})[tur as PerfTuru] = { ...cizelge(p), hedef: p.hedef }
    for (const tur of ['devam', 'temizlik'] as const) {
      for (const [tarih, gun] of Object.entries(cd[tur])) {
        for (const [n, yazi] of Object.entries(gun)) {
          const liste = [...new Set(harfDuzelt((secim.esleme[tur][buyuk(yazi)] ?? '').replace(/[^\p{L}]/gu, '')))]
          if (!liste.length) continue
          liste.forEach(h => harfler[tur].add(h))
          ;((ders[tur] ??= {})[tarih] ??= {})[no.get(Number(n))!] = liste
        }
      }
    }
    // Haftalık kontrol işaretlerinin karşılığı yok; öğrenci başına metin çizelgesi olur
    const kontrol: Record<string, string> = {}
    for (const [tarih, gun] of Object.entries(cd.kontrol).sort()) {
      for (const [n, yazi] of Object.entries(gun)) {
        const id = no.get(Number(n))!
        kontrol[id] = `${kontrol[id] ? `${kontrol[id]}, ` : ''}${tarih.slice(8)}.${tarih.slice(5, 7)}: ${yazi}`
      }
    }
    if (Object.keys(kontrol).length) ders.kontroller = [{ id: yeniId(), ad: 'Kontrol (Excel)', tur: 'metin', degerler: kontrol }]
    veri.dersler.push(ders)
  })
  for (const [tur, alan] of [['devam', 'devamKodlari'], ['temizlik', 'temizlikKodlari']] as const) {
    const standart = new Set((tur === 'devam' ? cizelgeKodlari(bosVeri()) : []).map(k => k.harf))
    const yeni: DevamKodu[] = [...harfler[tur]].filter(h => !standart.has(h)).map(h => ({ harf: h, ad: ADLAR[tur][h] ?? h }))
    if (yeni.length) veri[alan] = yeni
  }
  return numarayaGore(veri)
}
