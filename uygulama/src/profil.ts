// Öğrenci profilinin masaüstü ve Android'de ortak hesapları: not etiketleri ve derslerdeki ortalamalar.
import { birinciDonemDersi, donemNotu, seneSonu } from './hesap'
import type { Gozlem, Sinif, Veri } from './model'
import { guncelYil } from './yil'

export const VARSAYILAN_ETIKETLER = ['Disiplin', 'Veli Görüşmesi']

const kucuk = (s: string) => s.toLocaleLowerCase('tr')
/** Aynı ad (büyük/küçük harf ayrımı olmadan) bir kez yer alır. */
export const tekil = (adlar: string[]) => adlar.filter((a, i) => adlar.findIndex(b => kucuk(b) === kucuk(a)) === i)
export const ayniEtiket = (a: string, b: string) => kucuk(a) === kucuk(b)

export const etiketleri = (g: Gozlem) => g.etiketler ?? (g.tur === 'disiplin' ? ['Disiplin'] : g.tur === 'ders' ? ['Ders içi'] : [])

/** Öğretmenin bu sınıfta girdiği derslerin adları. */
export const dersAdlari = (veri: Veri, sinif: Sinif) => tekil(veri.dersler.filter(d => d.sinifId === sinif.id && d.yil === sinif.yil).map(d => d.ad))

export const etiketTuru = (ad: string, dersler: string[]) =>
  ad === 'Disiplin' ? 'disiplin' : ad === 'Veli Görüşmesi' ? 'veli' : dersler.includes(ad) ? 'ders' : 'ozel'

/** Girilmiş ortalamaların ortalaması; ders saatine göre ağırlıklandırılmaz. */
export function genelOrtalama(notlar: (number | null)[]): number | null {
  const dolu = notlar.filter(n => n !== null)
  return dolu.length ? dolu.reduce((t, n) => t + n, 0) / dolu.length : null
}

export interface DersOrtalamasi { id: string; ad: string; birinci: number | null; ikinci: number | null; yilSonu: number | null }

/** Öğrencinin, sınıfının yılında öğretmenden aldığı derslerdeki ortalamaları. Geçmiş yılın sınıfında son dönem gösterilir. */
export function dersOrtalamalari(veri: Veri, sinif: Sinif, ogrenciId: string): { donem: 1 | 2; satirlar: DersOrtalamasi[] } {
  const dersler = veri.dersler.filter(d => d.sinifId === sinif.id && d.yil === sinif.yil)
  const guncel = guncelYil(veri)
  const donem = (guncel?.ad === sinif.yil ? guncel.donem === 2 : dersler.some(d => d.donem === 2)) ? 2 : 1
  return {
    donem,
    satirlar: dersler.filter(d => d.donem === donem).map(d => {
      if (donem === 1) return { id: d.id, ad: d.ad, birinci: donemNotu(d, ogrenciId), ikinci: null, yilSonu: null }
      // Not ekranındaki hesap: 1. dönem kaydı varsa ondan, yoksa elle girilen 1. dönem notundan
      const ilk = birinciDonemDersi(veri.dersler, d)
      const birinci = (ilk ? donemNotu(ilk, ogrenciId) : null) ?? d.notlar[ogrenciId]?.birinciDonem
      const ikinci = donemNotu(d, ogrenciId)
      return { id: d.id, ad: d.ad, birinci: birinci ?? null, ikinci, yilSonu: seneSonu(birinci, ikinci) }
    }),
  }
}
