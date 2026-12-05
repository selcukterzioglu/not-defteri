// Derslerin ünitelendirilmiş yıllık planı: Excel ya da Word dosyasından okunur.
// Plan biçimleri okuldan okula değişir; ortak olan, başlığında hafta sütunu bulunan ve
// her satırı bir haftayı anlatan tablodur. Diğer sütunlar dosyadaki adlarıyla aynen alınır.
import { docxOku } from './docxOku'
import { yeniId, type PlanSatiri, type Veri, type YillikPlan } from './model'
import { gunEkle, haftaninGunu } from './takvim'
import { tarihMetni } from './yil'
import { xlsxOku, zipAc, type Sayfa } from './xlsxOku'

export type OkunanPlan = Pick<YillikPlan, 'yil' | 'sutunlar' | 'metinler' | 'satirlar'> & {
  /** Dosyada düzeltilen ya da kuşkulu görülen yerler. */
  uyarilar: string[]
}

const AYLAR = ['OCAK', 'SUBAT', 'MART', 'NISAN', 'MAYIS', 'HAZIRAN', 'TEMMUZ', 'AGUSTOS', 'EYLUL', 'EKIM', 'KASIM', 'ARALIK']
/** Karşılaştırma için: büyük harf, Türkçe işaretler ve fazla boşluklar atılmış. */
export const sade = (s: string) => s.toLocaleUpperCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim()
const duzenle = (s: string) => s.replace(/\r/g, '').replace(/[ \t ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim()

interface Tarih { gun: number; ay: number; yil?: number }

/** Hafta hücresindeki ilk gün: Excel tarih sayısı, "14.09.2026 18.09.2026", "1. Hafta / 28 Eylül-02 Ekim". */
export function haftaTarihi(metin: string): Tarih | undefined {
  const m = sade(metin)
  if (/^\d{5}(\.\d+)?$/.test(m) && Number(m) > 40000) {
    const t = new Date(Date.UTC(1899, 11, 30 + Math.floor(Number(m))))
    return { gun: t.getUTCDate(), ay: t.getUTCMonth() + 1, yil: t.getUTCFullYear() }
  }
  const gecerli = (gun: number, ay: number, yil?: number) => (gun >= 1 && gun <= 31 && ay >= 1 && ay <= 12 ? { gun, ay, yil } : undefined)
  const aralik = /(?<![\d./])(\d{1,2}) ?[-–] ?\d{1,2}[./](\d{1,2})[./](\d{4})/.exec(m)
  if (aralik) return gecerli(+aralik[1], +aralik[2], +aralik[3])
  const tam = /(?<![\d./])(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(m)
  if (tam) return gecerli(+tam[1], +tam[2], +tam[3])
  const ayAdi = `(${AYLAR.join('|')})`
  const yazi = new RegExp(`(?<![\\d./])(\\d{1,2}) ?${ayAdi}? ?[-–/] ?(\\d{1,2}) ?${ayAdi}`).exec(m.replace(/\d+ ?\. ?HAFTA ?:?/g, ' '))
  if (!yazi) return
  const [, bas, basAy, son, sonAy] = yazi
  const ay = basAy ? AYLAR.indexOf(basAy) + 1 : AYLAR.indexOf(sonAy) + 1 - (+bas > +son ? 1 : 0)
  return gecerli(+bas, ay || 12)
}

export const pazartesisi = (t: string) => gunEkle(t, 1 - haftaninGunu(t))
const iso = (yil: number, { ay, gun }: Tarih) => `${yil}-${String(ay).padStart(2, '0')}-${String(gun).padStart(2, '0')}`
/** Tarihin düştüğü eğitim yılının ilk takvim yılı. */
const egitimYili = (yil: number, ay: number) => (ay >= 8 ? yil : yil - 1)

const sutunSirasi = (s: string) => [...s].reduce((n, h) => n * 26 + h.charCodeAt(0) - 64, 0)
const hucreAdi = (s: string) => /^([A-Z]+)(\d+)$/.exec(s)!

/** Dikey birleştirilmiş hücreler: "sütun+satır" → birleşmenin ilk satırı. */
function dikeyBirlesmeler(birlesik: string[]) {
  const ust = new Map<string, number>()
  for (const b of birlesik) {
    const [bas, son] = b.split(':').map(hucreAdi)
    if (!son || bas[1] !== son[1]) continue
    for (let n = +bas[2] + 1; n <= +son[2]; n++) ust.set(bas[1] + n, +bas[2])
  }
  return ust
}

/** Başlık satırı: "HAFTA" (ya da "Haftanın İlk Günü") ile "AY" ya da "SAAT" birlikte bulunur. */
function baslikBul(satirlar: Sayfa['satirlar']) {
  const nolar = [...satirlar.keys()].sort((a, b) => a - b)
  for (const [sira, no] of nolar.entries()) {
    const satir = satirlar.get(no)!
    const bul = (...adlar: string[]) => Object.keys(satir).find(s => adlar.includes(sade(satir[s])))
    const hafta = bul('HAFTANIN ILK GUNU') ?? bul('HAFTA', 'TARIH')
    const ay = bul('AY')
    const saat = bul('SAAT', 'DERS SAATI')
    if (hafta && (ay || saat)) return { no, ust: nolar[sira - 1], hafta, ay, saat, sonrakiler: nolar.slice(sira + 1) }
  }
}

/** Sayfadaki plan tablosu; yoksa undefined. verilenYil: eğitim yılının ilk takvim yılı (yazıdan anlaşılan). */
function sayfadanPlan({ satirlar, birlesik }: Sayfa, verilenYil: number): OkunanPlan | undefined {
  const b = baslikBul(satirlar)
  if (!b) return
  const ust = dikeyBirlesmeler(birlesik)
  const deger = (no: number, s: string) => satirlar.get(ust.get(s + no) ?? no)?.[s] ?? ''
  const disarida = new Set([b.ay, b.hafta, b.saat])
  const baslik = (s: string) => duzenle(satirlar.get(b.no)![s] || (b.ust ? deger(b.ust, s) : '')).replace(/\s+/g, ' ')
  const sutunlar = [...new Set(b.sonrakiler.flatMap(no => Object.keys(satirlar.get(no)!)))]
    .filter(s => !disarida.has(s) && !['HAFTANIN SON GUNU', 'EGITIM HAFTASI'].includes(sade(baslik(s))))
    .sort((x, y) => sutunSirasi(x) - sutunSirasi(y))
    .filter(baslik)

  /** Satırlar önce dosyadaki tarihleriyle toplanır; yıl, çoğunluğa göre sonra kesinleşir. */
  const ham: { tarih?: Tarih; yazi: string; tatil?: string; saat?: string; hucreler: string[] }[] = []
  let oncekiHaftaHucresi = ''
  for (const no of b.sonrakiler) {
    const satir = satirlar.get(no)!
    const hucreler = sutunlar.map(s => duzenle(deger(no, s)))
    const haftaUstu = ust.get(b.hafta + no)
    // HAFTA hücresi aşağı doğru birleşikse alttaki satırlar aynı haftanın devamıdır
    if (haftaUstu !== undefined && oncekiHaftaHucresi === b.hafta + haftaUstu) {
      const son = ham.at(-1)!
      sutunlar.forEach((s, i) => {
        if (satir[s] && hucreler[i] !== son.hucreler[i]) son.hucreler[i] = [son.hucreler[i], hucreler[i]].filter(Boolean).join('\n')
      })
      continue
    }
    const yazi = duzenle(satir[b.hafta] ?? '')
    const tarih = haftaTarihi(yazi)
    const tatil = Object.values(satir).map(duzenle).find(m => m.length < 80 && sade(m).includes('TATIL'))
    const saat = b.saat ? duzenle(deger(no, b.saat)) : ''
    const dolu = sutunlar.some(s => satir[s])
    // Tarihi olan satır, ilk yazısı tatil ise tatil haftasıdır
    const ilkIki = hucreler.slice(0, 2).filter(Boolean)
    const tatilHaftasi = tarih && ilkIki.length && ilkIki.every(m => m.length < 80 && sade(m).includes('TATIL')) ? ilkIki[0] : undefined
    const ad = tatilHaftasi ?? (tatil && (!tarih || !dolu || sade(yazi).includes('TATIL')) ? tatil : undefined)
    if (ad) {
      ham.push({ tarih: tarih ?? haftaTarihi(ad), yazi: ad, tatil: ad.replace(/\s+/g, ' '), hucreler: [] })
    } else if (tarih ? hucreler.some(Boolean) : dolu && /\d.*\d/.test(yazi)) {
      ham.push({ tarih, yazi, saat: saat || undefined, hucreler })
      oncekiHaftaHucresi = b.hafta + no
    }
  }
  if (!ham.some(h => !h.tatil)) return

  const sayim = new Map<number, number>()
  for (const { tarih, tatil } of ham) {
    if (tarih?.yil && !tatil) sayim.set(egitimYili(tarih.yil, tarih.ay), (sayim.get(egitimYili(tarih.yil, tarih.ay)) ?? 0) + 1)
  }
  const ilkYil = [...sayim].sort((x, y) => y[1] - x[1])[0]?.[0] ?? verilenYil
  const dogruYil = (t: Tarih) => (t.ay >= 8 ? ilkYil : ilkYil + 1)

  const uyarilar: string[] = []
  const metinler: string[] = []
  const sira = new Map<string, number>()
  const numara = (m: string) => {
    if (!sira.has(m)) sira.set(m, metinler.push(m) - 1)
    return sira.get(m)!
  }
  let onceki: string | undefined
  const sonuc: PlanSatiri[] = ham.map(({ tarih, yazi, tatil, saat, hucreler }) => {
    const yanlis = !tarih || (tarih.yil !== undefined && tarih.yil !== dogruYil(tarih))
    let hafta = tarih && pazartesisi(iso(dogruYil(tarih), tarih))
    // Hatalı ya da eski yıldan kalmış tarih: bir önceki satırdan sonraki hafta sayılır
    if (yanlis && onceki) hafta = gunEkle(onceki, 7)
    if (yanlis && !tatil) {
      const okunan = /^\d{5}/.test(yazi) && tarih ? tarihMetni(iso(tarih.yil!, tarih)) : yazi.replace(/\s+/g, ' ')
      uyarilar.push(hafta ? `"${okunan}" tarihi hatalı görünüyor; ${tarihMetni(hafta)} haftası sayıldı.` : `"${okunan}" tarihi okunamadı.`)
    } else if (!tatil && onceki && hafta! <= onceki) {
      uyarilar.push(`${tarihMetni(hafta!)} haftası dosyada yinelenmiş ya da sırası bozuk.`)
    }
    onceki = hafta ?? onceki
    return { tarih: hafta, tatil, saat, h: hucreler.map(numara) }
  })
  return { yil: `${ilkYil}-${ilkYil + 1}`, sutunlar: sutunlar.map(baslik), metinler, satirlar: sonuc, uyarilar }
}

const haftaSayisi = (p: OkunanPlan) => p.satirlar.filter(s => !s.tatil).length

/** "2026 - 2027" yazan ilk yer. */
const yaziliYil = (metin: string) => {
  const m = /(20\d\d)\s*[-–/]\s*(20\d\d)/.exec(metin)
  return m && +m[2] === +m[1] + 1 ? +m[1] : undefined
}

/** Dosyada plan bulunamazsa undefined. varsayilanYil: dosyada yıl yazmıyorsa kullanılacak eğitim yılı. */
export async function dersPlaniOku(veri: Uint8Array, dosyaAdi: string, varsayilanYil: string): Promise<OkunanPlan | undefined> {
  const word = !!await (await zipAc(veri))('word/document.xml')
  const { sayfalar, baslik } = word ? await docxOku(veri) : { sayfalar: await xlsxOku(veri), baslik: '' }
  const yazilar = [baslik, ...sayfalar.flatMap(s => [...s.satirlar.values()].slice(0, 10).flatMap(r => Object.values(r))), dosyaAdi]
  const yil = yazilar.map(yaziliYil).find(Boolean) ?? Number(varsayilanYil.slice(0, 4))
  // Sayfalar (Word'de tablolar) arasından en çok haftası okunan plan alınır
  return sayfalar.flatMap(s => sayfadanPlan(s, yil) ?? []).sort((a, b) => haftaSayisi(b) - haftaSayisi(a))[0]
}

/** "2026 -2027 Elektronik Atölyesi.xlsx" → "Elektronik Atölyesi" */
export const planAdi = (dosya: string) => dosya.replace(/\.[^.]+$/, '')
  .replace(/20\d\d\s*[-–]?\s*20\d\d/g, ' ')
  .replace(/y[ıiİI]ll?[ıiİI]k[\s_-]*plan[ıiİI]?/giu, ' ')
  .replace(/[_-]+|\s+y[ıi]l[ıi](?=\s)/giu, ' ')
  .replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim() || 'Yıllık plan'

export function planEkle(veri: Veri, plan: OkunanPlan, ad: string, dosya: string, dersIds: string[], id = yeniId()) {
  const { uyarilar: _, ...icerik } = plan
  const yeni: YillikPlan = { id, ad: ad.trim() || planAdi(dosya), dosya, ...icerik }
  veri.planlar = [...(veri.planlar ?? []), yeni]
  for (const d of veri.dersler) if (dersIds.includes(d.id)) d.planId = yeni.id
}

export function planSil(veri: Veri, id: string) {
  veri.planlar = veri.planlar?.filter(p => p.id !== id)
  for (const d of veri.dersler) if (d.planId === id) delete d.planId
}

/** Satırın ders haftası numarası; tatil satırlarında yoktur, aynı haftanın satırları aynı numarayı alır. */
export function haftaNumaralari(satirlar: PlanSatiri[]) {
  const nolar = new Map<string, number>()
  return satirlar.map((s, i) => {
    if (s.tatil) return undefined
    const anahtar = s.tarih ?? `#${i}`
    if (!nolar.has(anahtar)) nolar.set(anahtar, nolar.size + 1)
    return nolar.get(anahtar)
  })
}

/** Bu haftanın satırları; yoksa sıradaki ilk haftanın satırları. Plan bittiyse boş. */
export function guncelSatirlar(plan: YillikPlan, bugun: string) {
  const hafta = pazartesisi(bugun)
  const tarihler = plan.satirlar.flatMap(s => (s.tarih && s.tarih >= hafta ? [s.tarih] : [])).sort()
  const secilen = tarihler[0]
  return { buHafta: secilen === hafta, tarih: secilen, satirlar: secilen ? plan.satirlar.filter(s => s.tarih === secilen) : [] }
}

const ONCELIK = ['KONU', 'ICERIK', 'KAZANIM', 'OGRENME CIKTI', 'UNITE']

/** Haftayı tek satırda anlatan yazı: konu sütunu, yoksa kazanım ya da ünite. */
export function satirOzeti(plan: YillikPlan, satir: PlanSatiri) {
  if (satir.tatil) return satir.tatil
  const sutunlar = [...ONCELIK.map(k => plan.sutunlar.findIndex(s => sade(s).startsWith(k) || sade(s).includes(` ${k}`))), ...plan.sutunlar.keys()]
  const metin = sutunlar.map(i => plan.metinler[satir.h[i]]).find(Boolean) ?? ''
  return metin.replace(/\s+/g, ' ').trim()
}
