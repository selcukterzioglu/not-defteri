// Ders bilgi formundan, yılın dönem tarihlerine göre yıllık plan hazırlar.
import { pazartesisi } from './dersPlani'
import { yeniId, type DersBilgi, type PlanSatiri, type Veri, type Yil, type YillikPlan } from './model'
import { gunEkle, kapanma } from './takvim'

export const BELIRLI_GUN = 'BELİRLİ GÜN VE HAFTALAR'
export const SUREC = 'ÖĞRENME ÇIKTILARI / KAZANIM'
export const KLASIK = {
  kazanim: 'KAZANIMLAR', konu: 'KONULAR', yontem: 'ÖĞRENME VE ÖĞRETME YÖNTEM VE TEKNİKLERİ',
  arac: 'KULLANILAN EĞİTİM TEKNOLOJİLERİ, ARAÇ VE GEREÇLER', degerlendirme: 'DEĞERLENDİRME',
}
const KLASIK_SUTUNLAR = [...Object.values(KLASIK), BELIRLI_GUN]
/** Dönemin kaçıncı ders haftasına hangi sınavın yazılacağı; plan ekranından değiştirilebilir. */
const SINAV_HAFTALARI: Record<number, string> = { 7: '1. DEĞERLENDİRME SINAVI', 15: '2. DEĞERLENDİRME SINAVI', 16: '2. DEĞERLENDİRME SINAVI' }
export const SUTUNLAR = ['ÜNİTE / MODÜL', 'İÇERİK ÇERÇEVESİ / KONU', SUREC, 'EĞİLİMLER', 'SOSYAL DUYGUSAL ÖĞRENME BECERİLERİ', 'DEĞERLER', 'OKURYAZARLIK BECERİLERİ', 'ÖLÇME DEĞERLENDİRME', BELIRLI_GUN]

interface TakvimHaftasi { tarih: string; tatil?: string }

/** Ders yılının haftaları; ders yapılmayan haftalar tatil adıyla. Dönem tarihleri yoksa boş. */
export function yilHaftalari(yil: Yil | undefined): TakvimHaftasi[] {
  const t = yil?.takvim
  if (!t) return []
  const sonuc: TakvimHaftasi[] = []
  for (let tarih = pazartesisi(t.d1.bas); tarih <= t.d2.bit; tarih = gunEkle(tarih, 7)) {
    const gunler = [0, 1, 2, 3, 4].map(i => gunEkle(tarih, i))
    const donemde = gunler.filter(g => (g >= t.d1.bas && g <= t.d1.bit) || (g >= t.d2.bas && g <= t.d2.bit))
    let tatil: string | undefined
    if (!donemde.length) tatil = 'Yarıyıl Tatili'
    else if (donemde.every(g => kapanma(yil, g))) {
      const ara = donemde.find(g => kapanma(yil, g)!.tur === 'ara')
      tatil = ara ? `${t.ara1 && ara >= t.ara1.bas && ara <= t.ara1.bit ? 1 : 2}. Dönem Ara Tatili` : kapanma(yil, donemde[0])!.ad
    }
    sonuc.push({ tarih, tatil })
  }
  return sonuc
}

/** Konuların dağıtıldığı hafta sayısı: eğitim öğretim yılı. */
export const PLAN_HAFTASI = 36
export const ETKINLIK_HAFTASI = 'Okul Temelli Planlama / Etkinlik Haftası'

/**
 * Birimin hafta sayısı = ders saati / haftalık ders saati; 0,5 ve üstü yukarı, altı aşağı yuvarlanır.
 * Toplam hedeften fazlaysa en uzun birim 1 azaltılır, eksikse 1 artırılır; tutana kadar yinelenir.
 * Her birime en az bir hafta kalır.
 */
export function haftaDagit(saatler: number[], haftalik: number, hedef = PLAN_HAFTASI) {
  if (!haftalik || !saatler.some(Boolean)) return saatler.map(() => 0)
  const sonuc = saatler.map(s => Math.max(1, Math.round(s / haftalik)))
  const enUzun = () => sonuc.reduce((en, n, i) => (n > sonuc[en] || (n === sonuc[en] && saatler[i] > saatler[en]) ? i : en), 0)
  let fark = hedef - sonuc.reduce((a, b) => a + b, 0)
  for (; fark > 0; fark--) sonuc[enUzun()]++
  for (; fark < 0 && sonuc[enUzun()] > 1; fark++) sonuc[enUzun()]--
  return sonuc
}

/** Liste haftalara sırayla bölünür; madde haftadan azsa maddeler yinelenir. */
export function haftaPayi<T>(liste: T[], hafta: number, haftaSayisi: number): T[] {
  if (!liste.length) return []
  const bas = Math.ceil((hafta * liste.length) / haftaSayisi)
  const son = Math.ceil(((hafta + 1) * liste.length) / haftaSayisi)
  return son > bas ? liste.slice(bas, son) : [liste[Math.floor((hafta * liste.length) / haftaSayisi)]]
}

export const surecMetni = (adlar: string[]) => adlar.map((a, i) => `${'abcçdefgğhıijklmnoöprsştuüvyz'[i] ?? i + 1}) ${a}`).join('\n')

export interface UretSecenek {
  alan: string
  /** Eski tip günlük planın başlığındaki dal. */
  dal?: string
  /** Öğrenme çıktısı kodunun harfleri, ör. "TEE". */
  kod: string
  /** Hafta başı (pazartesi) → o haftanın belirli gün ve haftaları. */
  belirliGunler?: Map<string, string>
}

/** Takvim yoksa ya da formda saat bilgisi eksikse undefined. */
export function planUret(bilgi: DersBilgi, yil: Yil, { alan, dal, kod, belirliGunler }: UretSecenek) {
  const takvim = yilHaftalari(yil)
  const takvimHaftasi = takvim.filter(h => !h.tatil).length
  const dersHaftasi = Math.min(takvimHaftasi, PLAN_HAFTASI)
  // 36 haftadan sonraki ders haftalarına konu yazılmaz
  let sayilan = 0
  const haftalar = takvim.map(h => (!h.tatil && ++sayilan > PLAN_HAFTASI ? { ...h, tatil: ETKINLIK_HAFTASI } : h))
  const saatler = bilgi.birimler.map(b => b.saat)
  const toplam = saatler.reduce((a, b) => a + b, 0)
  if (!dersHaftasi || !toplam || !bilgi.haftalikSaat || dersHaftasi < saatler.length) return
  const paylar = haftaDagit(saatler, bilgi.haftalikSaat, dersHaftasi)
  /** ders haftası sırası → [birim, birimin kaçıncı haftası] */
  const sira = paylar.flatMap((n, birim) => Array.from({ length: n }, (_, k) => [birim, k] as const))

  const uyarilar: string[] = []
  const yuvarlanan = saatler.reduce((n, s) => n + Math.max(1, Math.round(s / bilgi.haftalikSaat)), 0)
  if (yuvarlanan !== dersHaftasi) uyarilar.push(`Yuvarlanan hafta sayıları ${yuvarlanan} ediyor: plan ${dersHaftasi} hafta olacak şekilde en uzun birim ${yuvarlanan > dersHaftasi ? 'kısaltıldı' : 'uzatıldı'}.`)
  if (takvimHaftasi < PLAN_HAFTASI) uyarilar.push(`Takvimde yalnız ${takvimHaftasi} ders haftası var (${PLAN_HAFTASI} olmalı). Dönem tarihlerini kontrol edin.`)
  if (takvimHaftasi > PLAN_HAFTASI) uyarilar.push(`Takvimde ${takvimHaftasi} ders haftası var: yıl sonundaki ${takvimHaftasi - PLAN_HAFTASI} hafta “${ETKINLIK_HAFTASI}” olarak yazıldı.`)

  const metinler: string[] = []
  const nolar = new Map<string, number>()
  const numara = (m: string) => {
    if (!nolar.has(m)) nolar.set(m, metinler.push(m) - 1)
    return nolar.get(m)!
  }
  let ders = 0
  let donem = 0
  let donemHaftasi = 0
  const satirlar: PlanSatiri[] = haftalar.map(h => {
    if (h.tatil) return { tarih: h.tarih, tatil: h.tatil, h: [] }
    const [no, k] = sira[ders++]
    const b = bilgi.birimler[no]
    const yeniDonem = h.tarih > yil.takvim!.d1.bit ? 2 : 1
    donemHaftasi = yeniDonem === donem ? donemHaftasi + 1 : 1
    donem = yeniDonem
    const payi = haftaPayi(b.kazanimlar, k, paylar[no])
    const kazanim = payi.map(x => x.ad)
    const gunler = belirliGunler?.get(h.tarih) ?? ''
    const hucreler = bilgi.klasik ? [
      payi.map(x => [`${b.kazanimlar.indexOf(x) + 1}. ${x.ad}`, ...x.alt.map(a => `- ${a}`)].join('\n')).join('\n'),
      // Birim adı okuldaki planlarda olduğu gibi birimin ilk haftasında yazılır
      [...(k ? [] : [b.ad]), ...haftaPayi(b.icerik, k, paylar[no]).map(x => `${b.icerik.indexOf(x) + 1}. ${x}`)].join('\n'),
      bilgi.yontem ?? '',
      bilgi.arac ?? '',
      SINAV_HAFTALARI[donemHaftasi] ?? '',
      gunler,
    ] : [
      `MODÜL ${no + 1}: ${b.ad}`,
      haftaPayi(b.icerik, k, paylar[no]).join('\n'),
      surecMetni(kazanim),
      bilgi.egilimler.join('\n'), bilgi.sdb.join('\n'), bilgi.degerler.join('\n'), bilgi.okuryazarlik.join('\n'),
      bilgi.olcme,
      gunler,
    ]
    return { tarih: h.tarih, saat: String(bilgi.haftalikSaat), birim: no, h: hucreler.map(numara) }
  })
  const plan: Omit<YillikPlan, 'id' | 'ad' | 'dosya'> = { yil: yil.ad, sutunlar: bilgi.klasik ? KLASIK_SUTUNLAR : SUTUNLAR, metinler, satirlar, kaynak: { bilgi, alan, kod, ...(dal && { dal }) } }
  return { plan, uyarilar, paylar }
}

export function uretilenPlaniEkle(veri: Veri, plan: Omit<YillikPlan, 'id' | 'ad' | 'dosya'>, ad: string, dosya: string, dersIds: string[], id = yeniId()) {
  veri.planlar = [...(veri.planlar ?? []), { id, ad, dosya, ...plan }]
  for (const d of veri.dersler) if (dersIds.includes(d.id)) d.planId = id
}

/** Planda "Belirli Gün ve Haftalar" sütunu varsa hafta başı → yazı. */
export function belirliGunleri(plan: YillikPlan) {
  const i = plan.sutunlar.findIndex(s => /belirli g[uü]n/i.test(s.toLocaleLowerCase('tr')))
  if (i < 0) return
  const sonuc = new Map(plan.satirlar.flatMap(s => (s.tarih && plan.metinler[s.h[i]] ? [[s.tarih, plan.metinler[s.h[i]]] as const] : [])))
  return sonuc.size ? sonuc : undefined
}

/** Elle düzeltilen satır; artık kullanılmayan yazılar atılır. */
export function satirDuzelt(plan: YillikPlan, sira: number, hucreler: string[]) {
  const yazilar = plan.satirlar.map((s, i) => (i === sira ? hucreler.map(h => h.trim()) : s.h.map(n => plan.metinler[n])))
  const metinler: string[] = []
  const nolar = new Map<string, number>()
  plan.satirlar.forEach((s, i) => {
    s.h = yazilar[i].map(m => {
      if (!nolar.has(m)) nolar.set(m, metinler.push(m) - 1)
      return nolar.get(m)!
    })
  })
  plan.metinler = metinler
}
