import { degerPuani, sifirSayilir } from './deger'
import type { Ders, Grup, SecmeliSekme, Temrin, TemrinKaydi, Veri } from './model'
import { performansNotu, yaziliNotu } from './performans'


export function temrinSonucu(temrin: Temrin, kayit: TemrinKaydi | undefined): number | null {
  if (!kayit) return null
  if (kayit.kod && !sifirSayilir(kayit.kod)) return null
  const girilen = (temrin.olcutler.length ? temrin.olcutler.map(o => kayit.olcut?.[o.id]) : [kayit.puan])
    .filter(p => p !== undefined)
  if (girilen.length) return girilen.reduce((a, b) => a + b, 0)
  // Devamsız ya da deney yapmayan öğrenci temrini sonradan yazabilir: puan yoksa 0
  return sifirSayilir(kayit.kod) ? 0 : null
}

/** Ölçütlerinden biri azami puanı ya da toplamı 100'ü aşan kayıt (aktarımla gelebilir). */
export function temrinAsimi(temrin: Temrin, kayit: TemrinKaydi | undefined): boolean {
  if (!kayit) return false
  if (temrin.olcutler.some(o => (kayit.olcut?.[o.id] ?? 0) > o.puan)) return true
  return (temrinSonucu(temrin, kayit) ?? 0) > 100
}

export function ortalama(degerler: (number | null)[]): number | null {
  const dolu = degerler.filter(d => d !== null)
  return dolu.length ? dolu.reduce((a, b) => a + b, 0) / dolu.length : null
}

export type SekmeSecenekleri = Pick<Ders, 'mesem' | 'kultur' | 'kapali'>

/** Ders türünün sekmeyi tümüyle kapatma nedeni; tür izin veriyorsa boş. */
export const turEngeli = (ders: SekmeSecenekleri, sekme: SecmeliSekme) =>
  ders.kultur && (sekme === 'temrinler' || sekme === 'temizlik') ? 'Kültür derslerinde yok'
    : ders.mesem && sekme === 'temrinler' ? 'MESEM derslerinde yok' : ''

export const sekmeAcik = (ders: SekmeSecenekleri, sekme: SecmeliSekme) => !turEngeli(ders, sekme) && !ders.kapali?.includes(sekme)

export function sekmeIsaretle(ders: SekmeSecenekleri, sekme: SecmeliSekme, acik: boolean) {
  const digerleri = (ders.kapali ?? []).filter(s => s !== sekme)
  ders.kapali = acik ? digerleri : [...digerleri, sekme]
}

/** Temrin kullanmayan derste uygulama notu yoktur; girilmiş temrinler saklanır ama sayılmaz. */
export function uygulama(ders: Ders, ogrenciId: string, grup: Grup): number | null {
  if (!sekmeAcik(ders, 'temrinler')) return null
  return ortalama(
    ders.temrinler.filter(t => t.grup === grup).map(t => temrinSonucu(t, ders.kayitlar[t.id]?.[ogrenciId])),
  )
}

/** 2. grupta temrin varsa seçenek kaydedilmemiş olsa da açık sayılır (eski kayıtlar). */
export const ikiUygulamaVar = (ders: Ders) => ders.ikiUygulama === true || ders.temrinler.some(t => t.grup === 2)

export function donemNotu(ders: Ders, ogrenciId: string): number | null {
  const n = ders.notlar[ogrenciId] ?? {}
  const zorunlu = [yaziliNotu(ders, ogrenciId, 'y1'), yaziliNotu(ders, ogrenciId, 'y2'), performansNotu(ders, ogrenciId, 'p1')]
  const ikinciPerformans = performansNotu(ders, ogrenciId, 'p2')
  // MESEM: iki yazılı ve 1. performans girilmeden not oluşmaz; 2. performans girildiyse 4'e, girilmediyse 3'e bölünür
  if (ders.mesem) return zorunlu.includes(null) ? null : ortalama([...zorunlu, ikinciPerformans])
  return ortalama([
    ...zorunlu,
    ikinciPerformans,
    uygulama(ders, ogrenciId, 1),
    uygulama(ders, ogrenciId, 2),
    // Proje 2. dönemde teslim edilir
    ders.donem === 2 ? degerPuani(n.proje) : null,
  ])
}

const sade = (ad: string) => ad.trim().replace(/\s+/g, ' ').toLocaleUpperCase('tr')

/** 2. dönem dersinin aynı yıl, sınıf ve ders adındaki 1. dönem dersi. */
export function birinciDonemDersi(dersler: Ders[], ders: Ders): Ders | undefined {
  if (ders.donem !== 2) return undefined
  return dersler.find(d =>
    d.donem === 1 && d.sinifId === ders.sinifId && sade(d.yil) === sade(ders.yil) && sade(d.ad) === sade(ders.ad))
}

/** 2. dönemi açılmış 1. dönem dersi. */
export const donemKilidi = (dersler: Ders[], ders: Ders) =>
  ders.donem === 1 && dersler.some(d => birinciDonemDersi([ders], d) !== undefined)

/** Salt okunur ders: 2. dönemi açılmış ya da "bu ders bende değil" işaretli. */
export const kilitliMi = (dersler: Ders[], ders: Ders) => ders.bendeDegil === true || donemKilidi(dersler, ders)

/** Ekranlardan bağımsız güvence: kilitli ders ne değiştirilebilir ne silinebilir. */
export function kilitleriKoru(eski: Veri, yeni: Veri): Veri {
  for (const ders of eski.dersler) {
    if (!kilitliMi(eski.dersler, ders)) continue
    const i = yeni.dersler.findIndex(d => d.id === ders.id)
    // 2. dönem dersi silindiyse kilit kalkar
    if (!kilitliMi(i < 0 ? [...yeni.dersler, ders] : yeni.dersler, i < 0 ? ders : yeni.dersler[i])) continue
    if (i < 0) yeni.dersler.push(structuredClone(ders))
    else yeni.dersler[i] = structuredClone(ders)
  }
  return yeni
}

export const GECME_NOTU = 50

/** Sınıf özeti; notu henüz oluşmamış öğrenci sayılmaz. */
export function sinifOzeti(notlar: (number | null)[]) {
  const dolu = notlar.filter(n => n !== null)
  const gecen = dolu.filter(n => n >= GECME_NOTU).length
  return { ortalama: ortalama(dolu), gecen, kalan: dolu.length - gecen, sayi: dolu.length }
}

/** En yeni yıl üstte; yılın içinde 1. dönem, 2. dönem sırasıyla. */
export function yillaraGore(dersler: Ders[]) {
  const yillar = [...new Set(dersler.map(d => d.yil.trim()))].sort().reverse()
  return yillar.map(yil => ({
    yil,
    donemler: ([1, 2] as const)
      .map(donem => ({ donem, dersler: dersler.filter(d => d.yil.trim() === yil && d.donem === donem) }))
      .filter(g => g.dersler.length),
  }))
}

/** "2026-2027" biçimi; yıllar bu sayede doğru sıralanır. */
export function yilGecerli(yil: string) {
  const e = yil.trim().match(/^(\d{4})-(\d{4})$/)
  return !!e && Number(e[2]) === Number(e[1]) + 1
}

/** Yeni eğitim yılı eylülde başlar. */
export function takvimYili(gun = new Date()) {
  const ilk = gun.getFullYear() - (gun.getMonth() < 8 ? 1 : 0)
  return `${ilk}-${ilk + 1}`
}

export function seneSonu(birinci: number | undefined, ikinci: number | null): number | null {
  return birinci === undefined || ikinci === null ? null : (birinci + ikinci) / 2
}

export const bicimle = (n: number | null) =>
  n === null ? '' : n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
