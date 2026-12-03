// Eğitim yılı takvimi: tatiller, ders günleri ve dönem haftaları.
import type { Aralik, Ders, Takvim, Yil } from './model'

export const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']

const SABIT: Record<string, string> = {
  '01-01': 'Yılbaşı', '04-23': 'Ulusal Egemenlik ve Çocuk Bayramı', '05-01': 'Emek ve Dayanışma Günü',
  '05-19': 'Gençlik ve Spor Bayramı', '07-15': 'Demokrasi ve Millî Birlik Günü', '08-30': 'Zafer Bayramı', '10-29': 'Cumhuriyet Bayramı',
}

/** Dini bayramların ilk günü (Diyanet takvimi). Ramazan 3, Kurban 4 gün sürer. */
const DINI: [string, 'Ramazan' | 'Kurban'][] = [
  ['2025-03-30', 'Ramazan'], ['2025-06-06', 'Kurban'], ['2026-03-20', 'Ramazan'], ['2026-05-27', 'Kurban'],
  ['2027-03-09', 'Ramazan'], ['2027-05-16', 'Kurban'], ['2028-02-26', 'Ramazan'], ['2028-05-05', 'Kurban'],
]
/** Bu yıldan sonrasının dini bayramları tanımlı değildir. */
export const DINI_SON_YIL = 2028

const gunSayisi = (t: string) => Date.parse(`${t}T00:00:00Z`) / 86400000
export const gunEkle = (t: string, n: number) => new Date((gunSayisi(t) + n) * 86400000).toISOString().slice(0, 10)
/** 1 Pazartesi … 7 Pazar. */
export const haftaninGunu = (t: string) => new Date(`${t}T00:00:00Z`).getUTCDay() || 7
const pazartesi = (t: string) => gunEkle(t, 1 - haftaninGunu(t))

const diniGunler = new Map<string, string>()
const arifeler = new Set<string>()
for (const [ilk, ad] of DINI) {
  arifeler.add(gunEkle(ilk, -1))
  for (let i = 0; i < (ad === 'Ramazan' ? 3 : 4); i++) diniGunler.set(gunEkle(ilk, i), `${ad} Bayramı`)
}

export const resmiTatil = (t: string): string | undefined => diniGunler.get(t) ?? SABIT[t.slice(5)]
/** Öğleden sonrası tatil olan günler; ders kapatılmaz. */
export const yarimGun = (t: string) => t.slice(5) === '10-28' || arifeler.has(t)

const icinde = (t: string, a: Aralik | undefined) => !!a && t >= a.bas && t <= a.bit

export interface Kapanma { tur: 'ara' | 'resmi' | 'idari'; ad: string }

/** O gün ders yapılmıyorsa nedeni. */
export function kapanma(yil: Yil | undefined, t: string): Kapanma | undefined {
  if (icinde(t, yil?.takvim?.ara1) || icinde(t, yil?.takvim?.ara2)) return { tur: 'ara', ad: 'Ara tatil' }
  const resmi = resmiTatil(t)
  if (resmi) return { tur: 'resmi', ad: `Resmi tatil: ${resmi}` }
  const idari = yil?.idari?.find(i => i.tarih === t)
  if (idari) return { tur: 'idari', ad: idari.aciklama ? `İdari tatil: ${idari.aciklama}` : 'İdari tatil' }
}

/** Verilen tarihte dersin haftalık günü. */
export function dersGunuNe(ders: Ders, t: string) {
  const gecerli = [...(ders.gunDegisimleri ?? [])].sort((a, b) => a.tarih.localeCompare(b.tarih)).filter(d => d.tarih <= t)
  return gecerli.at(-1)?.gun ?? ders.gun
}

export const sonDersGunu = (ders: Ders) => dersGunuNe(ders, '9999-12-31')

/** Tarihten itibaren yeni ders günü; o tarihten sonraki eski değişiklikler geçersiz olur. */
export function gunDegistir(ders: Ders, tarih: string, gun: number) {
  ders.gunDegisimleri = [...(ders.gunDegisimleri ?? []).filter(d => d.tarih < tarih), { tarih, gun }]
}

export const donemAraligi = (yil: Yil | undefined, ders: Ders) => (ders.donem === 1 ? yil?.takvim?.d1 : yil?.takvim?.d2)

export interface Hafta {
  /** Dönemin kaçıncı haftası; dönem dışındaki kayıtlarda yoktur. */
  no?: number
  tarih: string
  kapali?: Kapanma
  kayitli: boolean
  /** Ders programına uymayan, elle eklenmiş gün. */
  programDisi: boolean
}

/** Dönemin ders tarihleri ile programa uymayan kayıtlı günler, tarih sırasıyla. */
export function dersHaftalari(yil: Yil | undefined, ders: Ders, kayitlar: Ders['devam'] = ders.devam): Hafta[] {
  const donem = donemAraligi(yil, ders)
  const program = new Set<string>()
  if (donem) {
    for (let t = donem.bas; t <= donem.bit; t = gunEkle(t, 1)) if (haftaninGunu(t) === dersGunuNe(ders, t)) program.add(t)
  }
  return [...new Set([...program, ...Object.keys(kayitlar ?? {})])].sort().map(tarih => ({
    tarih,
    no: donem && icinde(tarih, donem) ? (gunSayisi(pazartesi(tarih)) - gunSayisi(pazartesi(donem.bas))) / 7 + 1 : undefined,
    kapali: kapanma(yil, tarih),
    kayitli: !!kayitlar?.[tarih],
    programDisi: !program.has(tarih),
  }))
}

/** Takvim girişindeki ilk hata; sorun yoksa boş. */
export function takvimHatasi(yilAdi: string, t: Takvim) {
  const adli: [string, Aralik][] = [['1. dönem', t.d1], ['2. dönem', t.d2]]
  for (const [ad, a] of adli) {
    if (!a.bas || !a.bit) return `${ad} başlangıç ve bitiş tarihini girin.`
    if (a.bas >= a.bit) return `${ad} bitişi başlangıcından sonra olmalı.`
  }
  const ilk = Number(yilAdi.slice(0, 4))
  if (t.d1.bas < `${ilk}-08-01` || t.d2.bit > `${ilk + 1}-08-31`) return `Tarihler ${yilAdi} eğitim yılı içinde olmalı.`
  if (t.d2.bas <= t.d1.bit) return '2. dönem, 1. dönem bittikten sonra başlamalı.'
  for (const [ad, ara, donem] of [['1. dönem ara tatili', t.ara1, t.d1], ['2. dönem ara tatili', t.ara2, t.d2]] as const) {
    if (!ara) continue
    if (!ara.bas || !ara.bit) return `${ad} için iki tarihi de girin ya da ikisini de boş bırakın.`
    if (ara.bas > ara.bit) return `${ad} bitişi başlangıcından önce olamaz.`
    if (!icinde(ara.bas, donem) || !icinde(ara.bit, donem)) return `${ad} dönem tarihlerinin içinde olmalı.`
  }
  return ''
}
