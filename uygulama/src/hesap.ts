import { degerPuani } from './deger'
import type { Ders, Grup, Temrin, TemrinKaydi, Veri } from './model'
import { performansNotu, yaziliNotu } from './performans'


export function temrinSonucu(temrin: Temrin, kayit: TemrinKaydi | undefined): number | null {
  if (!kayit) return null
  if (kayit.kod && kayit.kod !== 'D') return null
  const girilen = (temrin.olcutler.length ? temrin.olcutler.map(o => kayit.olcut?.[o.id]) : [kayit.puan])
    .filter(p => p !== undefined)
  if (girilen.length) return girilen.reduce((a, b) => a + b, 0)
  // Devamsız öğrenci temrini sonradan yazabilir: puan yoksa 0
  return degerPuani(kayit.kod)
}

export function ortalama(degerler: (number | null)[]): number | null {
  const dolu = degerler.filter(d => d !== null)
  return dolu.length ? dolu.reduce((a, b) => a + b, 0) / dolu.length : null
}

export function uygulama(ders: Ders, ogrenciId: string, grup: Grup): number | null {
  return ortalama(
    ders.temrinler.filter(t => t.grup === grup).map(t => temrinSonucu(t, ders.kayitlar[t.id]?.[ogrenciId])),
  )
}

/** 2. grupta temrin varsa seçenek kaydedilmemiş olsa da açık sayılır (eski kayıtlar). */
export const ikiUygulamaVar = (ders: Ders) => ders.ikiUygulama === true || ders.temrinler.some(t => t.grup === 2)

export function donemNotu(ders: Ders, ogrenciId: string): number | null {
  const n = ders.notlar[ogrenciId] ?? {}
  return ortalama([
    yaziliNotu(ders, ogrenciId, 'y1'),
    yaziliNotu(ders, ogrenciId, 'y2'),
    performansNotu(ders, ogrenciId, 'p1'),
    performansNotu(ders, ogrenciId, 'p2'),
    uygulama(ders, ogrenciId, 1),
    uygulama(ders, ogrenciId, 2),
    degerPuani(n.proje),
  ])
}

const sade = (ad: string) => ad.trim().replace(/\s+/g, ' ').toLocaleUpperCase('tr')

/** 2. dönem dersinin aynı yıl, sınıf ve ders adındaki 1. dönem dersi. */
export function birinciDonemDersi(dersler: Ders[], ders: Ders): Ders | undefined {
  if (ders.donem !== 2) return undefined
  return dersler.find(d =>
    d.donem === 1 && d.sinifId === ders.sinifId && sade(d.yil) === sade(ders.yil) && sade(d.ad) === sade(ders.ad))
}

/** 2. dönemi açılmış 1. dönem dersi salt okunurdur. */
export const kilitliMi = (dersler: Ders[], ders: Ders) =>
  ders.donem === 1 && dersler.some(d => birinciDonemDersi([ders], d) !== undefined)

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

export function seneSonu(birinci: number | undefined, ikinci: number | null): number | null {
  return birinci === undefined || ikinci === null ? null : (birinci + ikinci) / 2
}

export const bicimle = (n: number | null) =>
  n === null ? '' : n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
