// İşletmelerde meslek eğitimi: haftalık ziyaretlerden aylık görev formu.
import type { Aralik, Koordinatorluk, Takvim, Veri, Yil, Ziyaret } from './model'
import { gunEkle, haftaninGunu, kapanma } from './takvim'

export const FORM_ADI = 'İşletmelerde Meslek Eğitimi Uygulamasında Görevli Koordinatör Öğretmenin Aylık Görev Formu'
export const ACIKLAMA = 'AÇIKLAMALAR : Bu form her koordinatör öğretmen tarafından aylık olarak tutulur. Her görev için en geç görev bitimini takip eden mesai günü başlangıcında koordinatör müdür yardımcısına imzalatılır. Bu form ay sonunda okul müdürüne teslim edilir. Koordinatör öğretmen, kontrol esnasında öğrencilerin; başarı, devam ve disiplin konularında acilen bildirilmesi gerekli görülen hususlarla ilgili olarak ayrıca bir rapor hazırlayarak zamanında okul müdürlüğüne verir. (Yön. Mad. 22/f)'

export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

/** Eğitim yılının form hazırlanan ayları (Eylül – Haziran), yyyy-aa. */
export function yilAylari(yilAdi: string) {
  const ilk = Number(yilAdi.slice(0, 4))
  return [9, 10, 11, 12, 1, 2, 3, 4, 5, 6].map(ay => `${ay >= 9 ? ilk : ilk + 1}-${String(ay).padStart(2, '0')}`)
}
export const ayAdi = (ay: string) => `${AYLAR[Number(ay.slice(5)) - 1]} ${ay.slice(0, 4)}`

const pazartesi = (t: string) => gunEkle(t, 1 - haftaninGunu(t))

/**
 * Tarihin yıllık plandaki yeri. Haftanın ayı ve sırası salı gününe göre belirlenir:
 * aynı haftanın bütün günlerine aynı iş yazılır.
 */
export function planAnahtari(t: string) {
  const sali = gunEkle(pazartesi(t), 1)
  return `${Number(sali.slice(5, 7))}-${Math.ceil(Number(sali.slice(8)) / 7)}`
}

export const planYazisi = (k: Koordinatorluk | undefined, anahtar: string) => k?.plan?.[anahtar] ?? ''

const icinde = (t: string, a: Aralik | undefined) => !!a && t >= a.bas && t <= a.bit
const tatilYazisi = (s: string) => /^(ARA|YARIYIL) TATİLİ?$/.test(s.trim().toLocaleUpperCase('tr'))

/** Haftanın en az bir günü ders yapılan döneme düşüyor mu (ara tatiller hariç). */
const dersHaftasi = (tk: Takvim, sali: string) => [-1, 0, 1, 2, 3].map(n => gunEkle(sali, n))
  .some(g => (icinde(g, tk.d1) && !icinde(g, tk.ara1)) || (icinde(g, tk.d2) && !icinde(g, tk.ara2)))

/**
 * Haftanın plandaki işi. Dönem tarihleri girilmişse ayın faaliyetleri sırayla ayın ders haftalarına
 * dağıtılır; böylece tatil ya da dönem tarihi değişince plan da kayar. Hafta az kalırsa artan
 * faaliyetler son haftada birleşir, fazla kalırsa son faaliyet yinelenir.
 */
function haftaIsi(tk: Takvim | undefined, k: Koordinatorluk | undefined, t: string) {
  const anahtar = planAnahtari(t)
  const yazi = planYazisi(k, anahtar)
  if (!tk) return yazi
  const [ay, sira] = anahtar.split('-').map(Number)
  const sali = gunEkle(pazartesi(t), 1)
  const ilkSali = gunEkle(sali, -7 * (sira - 1))
  // Ara tatili takvime girilmemiş dönemde plandaki "ARA TATİL" haftası yerinde kalır
  const ara = ay >= 9 || ay === 1 ? tk.ara1 : tk.ara2
  const haftalar = [0, 1, 2, 3, 4].map(n => gunEkle(ilkSali, 7 * n)).filter((s, n) => {
    if (s.slice(0, 7) !== sali.slice(0, 7) || !dersHaftasi(tk, s)) return false
    return !!ara || !/^ARA/.test(planYazisi(k, `${ay}-${n + 1}`).trim().toLocaleUpperCase('tr'))
  })
  const i = haftalar.indexOf(sali)
  if (i < 0) return yazi
  const isler = [1, 2, 3, 4, 5].map(n => planYazisi(k, `${ay}-${n}`)).filter(s => s.trim() && !tatilYazisi(s))
  return (i === haftalar.length - 1 ? isler.slice(i).join('\n') : isler[i]) || (isler.at(-1) ?? '')
}

/** O gün forma yazılacak iş; tatiller yıllık planın önüne geçer. */
function gununIsi(yil: Yil, k: Koordinatorluk | undefined, t: string) {
  const kapali = kapanma(yil, t)
  if (kapali?.tur === 'ara') return 'ARA TATİL'
  if (kapali) return kapali.ad.toLocaleUpperCase('tr')
  if (yil.takvim && t > yil.takvim.d1.bit && t < yil.takvim.d2.bas) return 'YARIYIL TATİLİ'
  return haftaIsi(yil.takvim, k, t)
}

export interface FormSatiri { tarih: string; ziyaret: Ziyaret }
/** "Yaptığı İş" hücresini paylaşan satırlar. */
export interface FormBlogu { anahtar: string; hazir: string; yazi: string; satirlar: FormSatiri[] }

/** Ayın ziyaret satırları, tarih ve saat sırasıyla; aynı haftada işi aynı olan satırlar birleşir. */
export function aylikForm(yil: Yil, k: Koordinatorluk | undefined, ay: string): FormBlogu[] {
  const ziyaretler = [...(yil.ziyaretler ?? [])].sort((a, b) => a.bas.localeCompare(b.bas))
  const bloklar: (FormBlogu & { hafta: string })[] = []
  for (let t = `${ay}-01`; t.startsWith(ay); t = gunEkle(t, 1)) {
    // Ders yılı başlamadan ve bittikten sonra görev yoktur
    if (yil.takvim && (t < yil.takvim.d1.bas || t > yil.takvim.d2.bit)) continue
    const gunluk = ziyaretler.filter(z => z.gun === haftaninGunu(t))
    if (!gunluk.length) continue
    const hazir = gununIsi(yil, k, t)
    const hafta = pazartesi(t)
    let blok = bloklar.at(-1)
    if (!blok || blok.hafta !== hafta || blok.hazir !== hazir) {
      blok = { anahtar: t, hafta, hazir, yazi: k?.duzeltmeler?.[t] ?? hazir, satirlar: [] }
      bloklar.push(blok)
    }
    blok.satirlar.push(...gunluk.map(ziyaret => ({ tarih: t, ziyaret })))
  }
  return bloklar.map(({ hafta: _, ...b }) => b)
}

/** Takvim değişince hazır yazısı değişen ya da formdan düşen haftaların elle düzeltmeleri. */
export function eskiyenDuzeltmeler(veri: Veri, yilAdi: string, takvim: Takvim) {
  const yil = veri.yillar.find(y => y.ad === yilAdi)
  const duzeltmeler = veri.koordinatorluk?.duzeltmeler
  if (!yil || !duzeltmeler) return []
  const hazirlar = (y: Yil) => new Map(yilAylari(yilAdi).flatMap(ay => aylikForm(y, veri.koordinatorluk, ay)).map(b => [b.anahtar, b.hazir]))
  const eski = hazirlar(yil)
  const yeni = hazirlar({ ...yil, takvim })
  return Object.keys(duzeltmeler).filter(t => eski.has(t) && eski.get(t) !== yeni.get(t))
}

/** Kaydı engelleyen ilk hata; tümüyle boş satırlar sayılmaz. */
export function ziyaretHatasi(ziyaretler: Ziyaret[]) {
  for (const [i, z] of ziyaretler.entries()) {
    if (bosZiyaret(z)) continue
    const ad = z.isletme.trim() || `${i + 1}. satır`
    if (!z.isletme.trim()) return `${ad}: işletme adını yazın.`
    if (!z.bas || !z.bit) return `${ad}: gidiş ve dönüş saatini girin.`
    if (z.bas >= z.bit) return `${ad}: dönüş saati gidişten sonra olmalı.`
  }
  return ''
}
export const bosZiyaret = (z: Ziyaret) => !z.isletme.trim() && !z.bas && !z.bit

/** Güne ve saate göre sıralı. */
export const ziyaretSirasi = (ziyaretler: Ziyaret[]) => [...ziyaretler].sort((a, b) => a.gun - b.gun || a.bas.localeCompare(b.bas))
