// Eğitim yılı, dönem ve öğrenci listesi işlemleri.
import { ikiUygulamaVar, birinciDonemDersi } from './hesap'
import { sonDersGunu } from './takvim'
import { yeniId, type Ders, type Ogrenci, type OgrenciNotu, type Sinif, type Veri, type Yil } from './model'

/** Açılmış en yeni eğitim yılı; öncekiler arşivdedir. */
export const guncelYil = (veri: Veri): Yil | undefined => [...veri.yillar].sort((a, b) => a.ad.localeCompare(b.ad)).at(-1)
export const arsivde = (veri: Veri, ders: Ders) => ders.yil < (guncelYil(veri)?.ad ?? '')

/** Yalnız henüz dersi olmayan güncel yıl geri alınabilir; sınıfları da silinir. */
export function yilSil(veri: Veri, ad: string) {
  if (veri.dersler.some(d => d.yil === ad)) return
  veri.yillar = veri.yillar.filter(y => y.ad !== ad)
  veri.siniflar = veri.siniflar.filter(s => s.yil !== ad)
}

function ikinciDonemKopyasi(d: Ders): Ders {
  const notlar: Record<string, OgrenciNotu> = {}
  for (const [id, n] of Object.entries(d.notlar)) {
    if (n.projeAldi) notlar[id] = { projeAldi: true, projeGorevi: n.projeGorevi, proje: n.proje }
  }
  const performans = Object.fromEntries(Object.entries(d.performans ?? {}).map(([tur, c]) =>
    [tur, { hedef: c.hedef, olcutler: structuredClone(c.olcutler), puanlar: {} }]))
  return {
    id: yeniId(), yil: d.yil, donem: 2, sinifId: d.sinifId, ad: d.ad, gun: sonDersGunu(d), planId: d.planId, bendeDegil: d.bendeDegil,
    mesem: d.mesem, kultur: d.kultur, digerOgretmenler: d.digerOgretmenler && [...d.digerOgretmenler], kapali: d.kapali && [...d.kapali],
    ikiUygulama: ikiUygulamaVar(d), performans, temrinler: [], kayitlar: {}, notlar,
  }
}

/** 1. dönem dersleri 2. döneme aktarılır; notlar ve temrinler boş başlar. */
export function ikinciDonemiAc(veri: Veri, yilAdi: string) {
  const yil = veri.yillar.find(y => y.ad === yilAdi)
  if (!yil) return
  const ikinciler = veri.dersler.filter(d => d.yil === yilAdi && d.donem === 2)
  const yeni = veri.dersler.filter(d => d.yil === yilAdi && d.donem === 1 && !ikinciler.some(x => birinciDonemDersi([d], x)))
  veri.dersler.push(...yeni.map(ikinciDonemKopyasi))
  yil.donem = 2
}

/** Öğrenciler her yerde okul numarasına göre sıralıdır. */
export function numarayaGore(veri: Veri) {
  for (const s of veri.siniflar) s.ogrenciler.sort((a, b) => a.no - b.no)
  return veri
}

/** Çizelge sırası: önce sınıftakiler, altta ayrılanlar. */
export const ogrenciSirasi = (sinif: Sinif) =>
  [...sinif.ogrenciler].sort((a, b) => Number(!!a.ayrildi) - Number(!!b.ayrildi) || a.no - b.no)

export const siniftakiler = (sinif: Sinif | undefined): Ogrenci[] => sinif?.ogrenciler.filter(o => !o.ayrildi) ?? []

const TARIH = /^\d{4}-\d{2}-\d{2}$/
const tarihUzun = new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
const tarihKisa = new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
// 2026-13-01 gibi geçersiz tarih Intl'de hata verip ekranı boşaltır; olduğu gibi gösterilir
const gecerli = (t: string) => TARIH.test(t) && !isNaN(Date.parse(`${t}T00:00:00Z`))
export const tarihMetni = (t: string) => gecerli(t) ? tarihUzun.format(new Date(`${t}T00:00:00Z`)) : t
export const tarihGunAy = (t: string) => gecerli(t) ? tarihKisa.format(new Date(`${t}T00:00:00Z`)) : t

export function bugun(gun = new Date()) {
  const iki = (n: number) => String(n).padStart(2, '0')
  return `${gun.getFullYear()}-${iki(gun.getMonth() + 1)}-${iki(gun.getDate())}`
}
