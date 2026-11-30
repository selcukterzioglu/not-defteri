/** D: devamsız (puan yoksa 0 sayılır) · R: raporlu · İ: izinli · -: not yok (son üçü ortalamaya katılmaz) */
export type Kod = 'D' | 'R' | 'İ' | '-'
export type Deger = number | Kod

export interface Ogrenci { id: string; no: number; ad: string }
export interface Sinif { id: string; ad: string; ogrenciler: Ogrenci[] }
export interface Olcut { id: string; ad: string; puan: number }
export type Grup = 1 | 2
/** olcutler boşsa temrine doğrudan 100 üzerinden puan girilir. */
export interface Temrin { id: string; ad: string; tarih: string; grup: Grup; olcutler: Olcut[] }
export interface TemrinKaydi { kod?: Kod; puan?: number; olcut?: Record<string, number> }

export interface OgrenciNotu {
  y1?: Deger
  y2?: Deger
  proje?: Deger
  projeGorevi?: string
  /** 2. dönemde, 1. dönem kaydından not gelmiyorsa elle girilen 1. dönem notu. */
  birinciDonem?: number
}

/** Ölçüt ölçüt puan girilen çizelge. */
export interface Cizelge {
  olcutler: Olcut[]
  /** ogrenciId → olcutId → puan */
  puanlar: Record<string, Record<string, number>>
  /** ogrenciId → performansta D, R ya da İ; yazılı sorularında yalnız G (sınava girmedi) */
  kodlar?: Record<string, Kod | 'G'>
}
export type PerfTuru = 'dersIci' | 'uygulama'
export interface PerfCizelge extends Cizelge {
  /** Toplamın yazılacağı performans notu. */
  hedef: 'p1' | 'p2'
}
export type Yazili = 'y1' | 'y2'

export interface Ders {
  id: string
  yil: string
  donem: 1 | 2
  sinifId: string
  ad: string
  temrinler: Temrin[]
  performans?: Partial<Record<PerfTuru, PerfCizelge>>
  /** Kazanım bazlı girilen yazılılar. Her ölçüt bir sorudur; adı öğrenme çıktısıdır. */
  sinavlar?: Partial<Record<Yazili, Cizelge>>
  /** Derste ikinci bir uygulama notu var mı. */
  ikiUygulama?: boolean
  /** ogrenciId → notlar */
  notlar: Record<string, OgrenciNotu>
  /** temrinId → ogrenciId → kayıt */
  kayitlar: Record<string, Record<string, TemrinKaydi>>
}

export interface Ayarlar { okul: string; ogretmen: string; mudur: string }
export interface Veri { ayarlar: Ayarlar; siniflar: Sinif[]; dersler: Ders[] }

export const bosVeri = (): Veri => ({ ayarlar: { okul: '', ogretmen: '', mudur: '' }, siniflar: [], dersler: [] })
export const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
