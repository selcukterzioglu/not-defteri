// Aynı derse giren öğretmenler arasında not paylaşımı: seçilen notlar ve öğrenciler şifresiz bir dosyaya yazılır,
// diğer öğretmen kendi dersine aktarır. Öğrenciler okul numarasıyla (yoksa adıyla) eşleşir.
import { sade } from './dersPlani'
import { ikiUygulamaVar } from './hesap'
import { yeniId, type Cizelge, type Deger, type Ders, type Olcut, type OgrenciNotu, type PerfCizelge, type PerfTuru, type Sinif, type Temrin, type TemrinKaydi, type Veri, type Yazili } from './model'
import { digerHedef } from './performans'
import { bugun } from './yil'

const TUR = 'not-defteri-not-paylasimi'
const SURUM = 1

/** Dosyada öğrenciler numaralarıyla (metin) anılır. */
type Anahtar = string
type CizelgeDosyada = Omit<Cizelge, 'puanlar' | 'kodlar'> & { puanlar: Record<Anahtar, Record<string, number>>; kodlar?: Record<Anahtar, 'D' | 'R' | 'İ' | 'F' | '-' | 'G'> }
type ProjeNotu = Pick<OgrenciNotu, 'projeAldi' | 'proje' | 'projeGorevi'>

export interface PaylasimDosyasi {
  tur: typeof TUR
  surum: number
  tarih: string
  ogretmen: string
  okul: string
  ders: { ad: string; yil: string; donem: 1 | 2; sinif: string }
  ogrenciler: { no: number; ad: string }[]
  temrinler?: { temrin: Temrin; kayitlar: Record<Anahtar, TemrinKaydi> }[]
  yazililar?: Partial<Record<Yazili, { notlar: Record<Anahtar, Deger>; sinav?: CizelgeDosyada }>>
  performans?: Partial<Record<PerfTuru, CizelgeDosyada & { hedef: PerfCizelge['hedef'] }>>
  proje?: Record<Anahtar, ProjeNotu>
}

/** Paylaşılabilecek bir not bölümü: temrin:<id>, y1, y2, dersIci, uygulama ya da proje. */
export interface Parca { anahtar: string; ad: string }

const YAZILI_ADI: Record<Yazili, string> = { y1: '1. Yazılı', y2: '2. Yazılı' }
const PERF_ADI: Record<PerfTuru, string> = { dersIci: 'Ders içi performans', uygulama: 'Uygulama performansı' }
const PERF_TURLERI: PerfTuru[] = ['dersIci', 'uygulama']
const YAZILILAR: Yazili[] = ['y1', 'y2']

const bosMu = (o: object | undefined) => !o || Object.keys(o).length === 0
const cizelgeDolu = (c: Cizelge | undefined, id: string) => !!c && (!bosMu(c.puanlar[id]) || c.kodlar?.[id] !== undefined)
const projeDolu = (n: OgrenciNotu | undefined) => !!n && (n.projeAldi !== undefined || n.proje !== undefined || !!n.projeGorevi)

/** Öğrencinin bu bölümde girilmiş notu var mı. */
function doluMu(ders: Ders, anahtar: string, ogrenciId: string): boolean {
  if (anahtar.startsWith('temrin:')) return !bosMu(ders.kayitlar[anahtar.slice(7)]?.[ogrenciId])
  if (anahtar === 'proje') return projeDolu(ders.notlar[ogrenciId])
  if (anahtar === 'y1' || anahtar === 'y2') return ders.notlar[ogrenciId]?.[anahtar] !== undefined || cizelgeDolu(ders.sinavlar?.[anahtar], ogrenciId)
  return cizelgeDolu(ders.performans?.[anahtar as PerfTuru], ogrenciId)
}

/** Dersin not girilmiş bölümleri; dışa aktarma penceresindeki seçenekler. */
export function paylasilabilir(ders: Ders, ogrenciIdleri: string[]): (Parca & { ogrenci: number })[] {
  const ikili = ikiUygulamaVar(ders)
  const hepsi: Parca[] = [
    ...YAZILILAR.map(y => ({ anahtar: y, ad: YAZILI_ADI[y] })),
    ...PERF_TURLERI.map(t => ({ anahtar: t, ad: PERF_ADI[t] })),
    ...(ders.mesem ? [] : ders.temrinler.map(t => ({ anahtar: `temrin:${t.id}`, ad: `${ikili ? `Uygulama ${t.grup} · ` : ''}${t.ad}` }))),
    ...(ders.mesem ? [] : [{ anahtar: 'proje', ad: 'Proje' }]),
  ]
  return hepsi
    .map(p => ({ ...p, ogrenci: ogrenciIdleri.filter(id => doluMu(ders, p.anahtar, id)).length }))
    // Tanımlanmış ama henüz not girilmemiş temrin de paylaşılabilir (diğer öğretmen notları girer)
    .filter(p => p.ogrenci > 0 || p.anahtar.startsWith('temrin:'))
}

function cizelgeYaz(c: Cizelge, no: Map<string, Anahtar>): CizelgeDosyada {
  const puanlar: CizelgeDosyada['puanlar'] = {}
  const kodlar: NonNullable<CizelgeDosyada['kodlar']> = {}
  for (const [id, n] of no) {
    if (!bosMu(c.puanlar[id])) puanlar[n] = { ...c.puanlar[id] }
    const kod = c.kodlar?.[id]
    if (kod) kodlar[n] = kod
  }
  return { olcutler: c.olcutler, ...(c.bepOlcutler ? { bepOlcutler: c.bepOlcutler } : {}), puanlar, ...(bosMu(kodlar) ? {} : { kodlar }) }
}

/** Seçilen bölümleri ve öğrencileri paylaşım dosyasına koyar. */
export function paylasimHazirla(veri: Veri, ders: Ders, parcalar: string[], ogrenciIdleri: string[]): PaylasimDosyasi {
  const sinif = veri.siniflar.find(s => s.id === ders.sinifId)
  const ogrenciler = (sinif?.ogrenciler ?? []).filter(o => ogrenciIdleri.includes(o.id))
  const no = new Map(ogrenciler.map(o => [o.id, String(o.no)]))
  const secili = new Set(parcalar)
  const dosya: PaylasimDosyasi = {
    tur: TUR, surum: SURUM, tarih: bugun(),
    ogretmen: veri.ayarlar.ogretmen, okul: veri.ayarlar.okul,
    ders: { ad: ders.ad, yil: ders.yil, donem: ders.donem, sinif: sinif?.ad ?? '' },
    ogrenciler: ogrenciler.map(o => ({ no: o.no, ad: o.ad })),
  }
  const temrinler = ders.temrinler.filter(t => secili.has(`temrin:${t.id}`))
  if (temrinler.length) {
    dosya.temrinler = temrinler.map(t => ({
      temrin: t,
      kayitlar: Object.fromEntries([...no].filter(([id]) => !bosMu(ders.kayitlar[t.id]?.[id])).map(([id, n]) => [n, ders.kayitlar[t.id][id]])),
    }))
  }
  for (const y of YAZILILAR.filter(y => secili.has(y))) {
    const notlar: Record<Anahtar, Deger> = {}
    for (const [id, n] of no) {
      const d = ders.notlar[id]?.[y]
      if (d !== undefined) notlar[n] = d
    }
    const sinav = ders.sinavlar?.[y]
    ;(dosya.yazililar ??= {})[y] = { notlar, ...(sinav ? { sinav: cizelgeYaz(sinav, no) } : {}) }
  }
  for (const t of PERF_TURLERI.filter(t => secili.has(t))) {
    const c = ders.performans?.[t]
    if (c) (dosya.performans ??= {})[t] = { ...cizelgeYaz(c, no), hedef: c.hedef }
  }
  if (secili.has('proje')) {
    dosya.proje = {}
    for (const [id, n] of no) {
      const x = ders.notlar[id]
      if (projeDolu(x)) dosya.proje[n] = { projeAldi: x!.projeAldi, proje: x!.proje, projeGorevi: x!.projeGorevi }
    }
  }
  return dosya
}

export const paylasimMetni = (d: PaylasimDosyasi) => JSON.stringify(d, null, 1)

export function paylasimAdi(d: PaylasimDosyasi) {
  const ad = `${d.ders.sinif} ${d.ders.ad}`.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
  return `not-paylasimi${ad && `-${ad}`}-${d.tarih}.json`
}

const nesne = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** Dosya geçerli bir paylaşım değilse nedenini döndürür. */
export function paylasimCoz(metin: string): PaylasimDosyasi | string {
  let d: unknown
  try { d = JSON.parse(metin) } catch { return 'Bu dosya bir not paylaşım dosyası değil.' }
  if (!nesne(d) || d.tur !== TUR || !nesne(d.ders) || !Array.isArray(d.ogrenciler)) {
    return nesne(d) && d.tur === 'not-defteri-yedek' ? 'Bu bir yedek dosyası; not paylaşımı için diğer öğretmenin "Notları paylaş" ile aldığı dosyayı seçin.' : 'Bu dosya bir not paylaşım dosyası değil.'
  }
  if (typeof d.surum !== 'number' || d.surum > SURUM) return 'Bu dosya programın daha yeni bir sürümüyle hazırlanmış. Programı güncelleyip yeniden deneyin.'
  return d as unknown as PaylasimDosyasi
}

// ---- İçe aktarma ----

export interface Eslesme {
  /** Dosyadaki numara → bu sınıftaki öğrenci kimliği. */
  ogrenci: Map<Anahtar, string>
  bulunamayan: { no: number; ad: string }[]
  /** Numarası tutan ama adı farklı yazılmış öğrenciler. */
  adiFarkli: { no: number; dosyada: string; burada: string }[]
}

/** Numarayla, numara bulunmazsa adla eşleştirir. `ayrilanlar` istenmedikçe ayrılan öğrencilere not yazılmaz. */
export function ogrencileriEsle(dosya: PaylasimDosyasi, sinif: Sinif, ayrilanlar = false): Eslesme {
  const burada = sinif.ogrenciler.filter(o => ayrilanlar || !o.ayrildi)
  const sonuc: Eslesme = { ogrenci: new Map(), bulunamayan: [], adiFarkli: [] }
  for (const g of dosya.ogrenciler) {
    const numarali = burada.find(o => o.no === g.no)
    const o = numarali ?? burada.find(x => sade(x.ad) === sade(g.ad))
    if (!o) { sonuc.bulunamayan.push(g); continue }
    sonuc.ogrenci.set(String(g.no), o.id)
    if (sade(o.ad) !== sade(g.ad)) sonuc.adiFarkli.push({ no: g.no, dosyada: g.ad, burada: o.ad })
  }
  return sonuc
}

/** Dosyada olup sınıfta hiç bulunmayan öğrencileri "ayrıldı" işaretli olarak sınıfa ekler. */
export function ayrilanOlarakEkle(sinif: Sinif, dosya: PaylasimDosyasi, tarih: string) {
  for (const { no, ad } of ogrencileriEsle(dosya, sinif, true).bulunamayan) sinif.ogrenciler.push({ id: yeniId(), no, ad, ayrildi: tarih })
  sinif.ogrenciler.sort((a, b) => a.no - b.no)
}

const imza = (olcutler: Olcut[] = []) => JSON.stringify(olcutler.map(o => [sade(o.ad), o.puan]))
const cizelgeImzasi = (c: Pick<Cizelge, 'olcutler' | 'bepOlcutler'>) => imza(c.olcutler) + imza(c.bepOlcutler)
/** Gelen ölçüt kimliği → bu dersteki kimlik (ölçütler sırayla aynıysa). */
function kimlikEsle(gelen: Olcut[], burada: Olcut[]): Map<string, string> {
  return new Map(gelen.map((o, i) => [o.id, burada[i].id]))
}
const yenidenAdlandir = (puanlar: Record<string, number>, esle: Map<string, string>) =>
  Object.fromEntries(Object.entries(puanlar).filter(([id]) => esle.has(id)).map(([id, p]) => [esle.get(id)!, p]))

/** Gelen temrinin bu dersteki karşılığı: önce aynı temrin (daha önce paylaşılmış), sonra aynı ad, grup ve ölçütler. */
function temrinBul(ders: Ders, t: Temrin): { temrin: Temrin; ayni: boolean } | undefined {
  const kendisi = ders.temrinler.find(x => x.id === t.id)
  if (kendisi) return { temrin: kendisi, ayni: true }
  const benzer = ders.temrinler.find(x => sade(x.ad) === sade(t.ad) && x.grup === t.grup && imza(x.olcutler) === imza(t.olcutler))
  return benzer && { temrin: benzer, ayni: false }
}

export interface AktarimParcasi extends Parca {
  /** Bu derste notu değişecek öğrenci sayısı. */
  ogrenci: number
  durum: string
  /** Seçilmeden önce bilinmesi gereken sonuç. */
  uyari?: string
}

/** Diğer öğrencilerde girilmiş olup yeni ölçütlerde karşılığı kalmayacak puanlar. */
function kaybolanlar(eski: Record<string, Record<string, number>>, gelenler: Set<string>, yeniKimlikler: Set<string>) {
  return Object.entries(eski).filter(([id, p]) => !gelenler.has(id) && Object.keys(p).some(k => !yeniKimlikler.has(k))).length
}

function cizelgeDurumu(c: Cizelge | undefined, gelen: CizelgeDosyada, eslesme: Eslesme) {
  if (!c) return { durum: 'Bu derste yok; ölçütleriyle birlikte eklenecek.' }
  if (cizelgeImzasi(c) === cizelgeImzasi(gelen)) return { durum: 'Ölçütler aynı.' }
  const gelenler = new Set(Object.keys(gelen.puanlar).map(n => eslesme.ogrenci.get(n)).filter(x => x !== undefined))
  const kayip = kaybolanlar(c.puanlar, gelenler, new Set([...gelen.olcutler, ...gelen.bepOlcutler ?? []].map(o => o.id)))
  return {
    durum: 'Ölçütler bu derstekinden farklı; gelen ölçütler kullanılacak.',
    uyari: kayip ? `Bu derste ${kayip} öğrencinin bu bölümde girilmiş puanları yeni ölçütlerle eşleşmeyeceği için hesaba katılmayacak.` : undefined,
  }
}

const sayi = (anahtarlar: string[], eslesme: Eslesme) => anahtarlar.filter(n => eslesme.ogrenci.has(n)).length

/** Dosyadaki bölümlerin bu derse nasıl aktarılacağı. */
export function aktarimParcalari(dosya: PaylasimDosyasi, ders: Ders, eslesme: Eslesme): AktarimParcasi[] {
  const sonuc: AktarimParcasi[] = []
  for (const y of YAZILILAR) {
    const g = dosya.yazililar?.[y]
    if (!g) continue
    const burada = ders.sinavlar?.[y]
    const anahtarlar = [...new Set([...Object.keys(g.notlar), ...Object.keys(g.sinav?.puanlar ?? {}), ...Object.keys(g.sinav?.kodlar ?? {})])]
    const p: AktarimParcasi = { anahtar: y, ad: YAZILI_ADI[y], ogrenci: sayi(anahtarlar, eslesme), durum: '' }
    if (g.sinav) {
      Object.assign(p, cizelgeDurumu(burada, g.sinav, eslesme))
      p.durum = `Kazanım bazlı. ${p.durum}`
      const elle = Object.values(ders.notlar).filter(n => n[y] !== undefined).length
      if (!burada && elle) p.uyari = `Bu derste ${elle} öğrencinin yazılı notu elle girilmiş; kazanım bazlı çizelge eklenince bu dersin yazılı notları çizelgeden hesaplanır.`
    } else {
      p.durum = burada ? 'Gelen notlar elle girilmiş.' : 'Elle girilmiş notlar.'
      if (burada) p.uyari = 'Bu derste yazılı kazanım bazlı girildiği için gelen notlar hesaba katılmaz.'
    }
    sonuc.push(p)
  }
  for (const t of PERF_TURLERI) {
    const g = dosya.performans?.[t]
    if (!g) continue
    const anahtarlar = [...new Set([...Object.keys(g.puanlar), ...Object.keys(g.kodlar ?? {})])]
    sonuc.push({ anahtar: t, ad: PERF_ADI[t], ogrenci: sayi(anahtarlar, eslesme), ...cizelgeDurumu(ders.performans?.[t], g, eslesme) })
  }
  for (const { temrin, kayitlar } of dosya.temrinler ?? []) {
    const bulunan = temrinBul(ders, temrin)
    const p: AktarimParcasi = {
      anahtar: `temrin:${temrin.id}`, ad: `Uygulama ${temrin.grup} · ${temrin.ad}`, ogrenci: sayi(Object.keys(kayitlar), eslesme),
      durum: !bulunan ? 'Bu derste yok; yeni temrin olarak eklenecek.'
        : bulunan.ayni && imza(bulunan.temrin.olcutler) !== imza(temrin.olcutler) ? `"${bulunan.temrin.ad}" temrinine yazılacak; ölçütleri gelenlerle değişecek.`
        : `"${bulunan.temrin.ad}" temrinine yazılacak.`,
    }
    if (bulunan?.ayni && imza(bulunan.temrin.olcutler) !== imza(temrin.olcutler)) {
      const eski = Object.fromEntries(Object.entries(ders.kayitlar[bulunan.temrin.id] ?? {}).map(([id, k]) => [id, k.olcut ?? {}]))
      const gelenler = new Set(Object.keys(kayitlar).map(n => eslesme.ogrenci.get(n)).filter(x => x !== undefined))
      const kayip = kaybolanlar(eski, gelenler, new Set(temrin.olcutler.map(o => o.id)))
      if (kayip) p.uyari = `Bu derste ${kayip} öğrencinin bu temrinde girilmiş ölçüt puanları yeni ölçütlerle eşleşmeyeceği için hesaba katılmayacak.`
    }
    if (temrin.grup === 2 && !ikiUygulamaVar(ders)) p.durum += ' Derste 2. uygulama notu açılacak.'
    sonuc.push(p)
  }
  if (dosya.proje) sonuc.push({ anahtar: 'proje', ad: 'Proje', ogrenci: sayi(Object.keys(dosya.proje), eslesme), durum: 'Proje alan öğrenciler, proje notu ve görevi.' })
  return sonuc
}

/** Çizelgeyi bu derse yazar; ölçütler aynıysa bu dersin ölçütleri, değilse gelenler kullanılır. */
function cizelgeAktar<T extends Cizelge>(c: T | undefined, gelen: CizelgeDosyada, eslesme: Eslesme, yeni: () => T): T {
  const hedef = c ?? yeni()
  let esle: Map<string, string>
  if (c && cizelgeImzasi(c) === cizelgeImzasi(gelen)) {
    esle = new Map([...kimlikEsle(gelen.olcutler, c.olcutler), ...kimlikEsle(gelen.bepOlcutler ?? [], c.bepOlcutler ?? [])])
  } else {
    hedef.olcutler = structuredClone(gelen.olcutler)
    if (gelen.bepOlcutler) hedef.bepOlcutler = structuredClone(gelen.bepOlcutler)
    else delete hedef.bepOlcutler
    esle = new Map([...gelen.olcutler, ...gelen.bepOlcutler ?? []].map(o => [o.id, o.id]))
  }
  const anahtarlar = new Set([...Object.keys(gelen.puanlar), ...Object.keys(gelen.kodlar ?? {})])
  for (const n of anahtarlar) {
    const id = eslesme.ogrenci.get(n)
    if (!id) continue
    // Öğrencinin bu bölümdeki kaydı gelenle değişir
    if (gelen.puanlar[n]) hedef.puanlar[id] = yenidenAdlandir(gelen.puanlar[n], esle)
    else delete hedef.puanlar[id]
    const kod = gelen.kodlar?.[n]
    if (kod) (hedef.kodlar ??= {})[id] = kod
    else delete hedef.kodlar?.[id]
  }
  return hedef
}

/** Seçilen bölümleri derse yazar. Dosyada notu olmayan öğrencilerin bu dersteki notlarına dokunulmaz. */
export function paylasimUygula(ders: Ders, dosya: PaylasimDosyasi, eslesme: Eslesme, parcalar: string[]) {
  const secili = new Set(parcalar)
  const not = (n: Anahtar) => { const id = eslesme.ogrenci.get(n); return id ? (ders.notlar[id] ??= {}) : undefined }

  for (const y of YAZILILAR) {
    const g = dosya.yazililar?.[y]
    if (!g || !secili.has(y)) continue
    for (const [n, d] of Object.entries(g.notlar)) { const x = not(n); if (x) x[y] = d }
    if (g.sinav) {
      const sinavlar = (ders.sinavlar ??= {})
      sinavlar[y] = cizelgeAktar(sinavlar[y], g.sinav, eslesme, () => ({ olcutler: [], puanlar: {} }))
    }
  }
  for (const t of PERF_TURLERI) {
    const g = dosya.performans?.[t]
    if (!g || !secili.has(t)) continue
    const performans = (ders.performans ??= {})
    const diger = performans[t === 'dersIci' ? 'uygulama' : 'dersIci']
    performans[t] = cizelgeAktar(performans[t], g, eslesme, () => ({
      olcutler: [], puanlar: {},
      // Diğer çizelge aynı notu dolduruyorsa çakışmasın
      hedef: diger?.hedef === g.hedef ? digerHedef(g.hedef) : g.hedef,
    }))
  }
  for (const { temrin, kayitlar } of dosya.temrinler ?? []) {
    if (!secili.has(`temrin:${temrin.id}`)) continue
    const bulunan = temrinBul(ders, temrin)
    let hedef: Temrin
    let esle: Map<string, string>
    if (!bulunan) {
      hedef = structuredClone(temrin)
      ders.temrinler.push(hedef)
      esle = new Map(temrin.olcutler.map(o => [o.id, o.id]))
    } else if (bulunan.ayni) {
      // Aynı temrin: tanımı paylaşanınkiyle güncellenir
      hedef = bulunan.temrin
      Object.assign(hedef, { ad: temrin.ad, grup: temrin.grup, olcutler: structuredClone(temrin.olcutler), tarih: temrin.tarih || hedef.tarih })
      esle = new Map(temrin.olcutler.map(o => [o.id, o.id]))
    } else {
      hedef = bulunan.temrin
      if (!hedef.tarih) hedef.tarih = temrin.tarih
      esle = kimlikEsle(temrin.olcutler, hedef.olcutler)
    }
    if (hedef.grup === 2) ders.ikiUygulama = true
    const hedefKayit = (ders.kayitlar[hedef.id] ??= {})
    for (const [n, k] of Object.entries(kayitlar)) {
      const id = eslesme.ogrenci.get(n)
      if (!id) continue
      hedefKayit[id] = { ...k, ...(k.olcut ? { olcut: yenidenAdlandir(k.olcut, esle) } : {}) }
    }
  }
  if (dosya.proje && secili.has('proje')) {
    for (const [n, p] of Object.entries(dosya.proje)) {
      const x = not(n)
      if (!x) continue
      for (const alan of ['projeAldi', 'proje', 'projeGorevi'] as const) {
        if (p[alan] === undefined) delete x[alan]
        else (x as Record<string, unknown>)[alan] = p[alan]
      }
    }
  }
}
