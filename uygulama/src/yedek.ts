// Verinin dosyaya yedeklenmesi ve yedekten geri yüklenmesi.
import type { Veri } from './model'
import { anahtarBicimi, sifreCoz, sifrele, sifreliMi, type Kilit } from './sifre'
import { zipMi, zipOku, zipYaz, type ZipGirdisi } from './sifreliZip'
import { eskiKodlariTasi } from './tasima'
import { bugun } from './yil'

const TUR = 'not-defteri-yedek'

export const yedekMetni = (veri: Veri) => JSON.stringify({ tur: TUR, tarih: bugun(), veri }, null, 1)

export function yedekAdi(veri: Veri) {
  const ad = veri.ayarlar.ogretmen.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
  return `${TUR}${ad && `-${ad}`}-${bugun()}.zip`
}

const nesne = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const liste = (x: unknown, uygun: (o: Record<string, unknown>) => boolean) => Array.isArray(x) && x.every(o => nesne(o) && uygun(o))

/** Bozuk ya da başka türden dosya mevcut verinin yerine geçmemeli. */
export function yedekCoz(metin: string): { veri: Veri; tarih: string } | undefined {
  try {
    const { tur, tarih, veri } = JSON.parse(metin)
    if (tur !== TUR || !nesne(veri) || !nesne(veri.ayarlar)) return
    if (veri.yillar !== undefined && !liste(veri.yillar, y => typeof y.ad === 'string')) return
    if (!liste(veri.siniflar, s => typeof s.id === 'string' && liste(s.ogrenciler, o => typeof o.id === 'string'))) return
    if (!liste(veri.dersler, d => typeof d.id === 'string' && typeof d.yil === 'string' && Array.isArray(d.temrinler) && nesne(d.notlar) && nesne(d.kayitlar))) return
    if (veri.planlar !== undefined && !liste(veri.planlar, p => typeof p.id === 'string' && Array.isArray(p.sutunlar) && Array.isArray(p.metinler) && liste(p.satirlar, s => Array.isArray(s.h)))) return
    return { veri: eskiKodlariTasi(veri as unknown as Veri), tarih: String(tarih ?? '') }
  } catch {
    return
  }
}

const sadeAd = (v: Veri) => v.ayarlar.ogretmen.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr')

/** Yedek açık verinin sahibine mi ait: öğretmen adı aynıysa ya da açık veride ad henüz yoksa. */
export const ayniKullanici = (mevcut: Veri, yedek: Veri) => !sadeAd(mevcut) || sadeAd(mevcut) === sadeAd(yedek)

// Zip'teki iki kopya: biri parolası dosya anahtarı olan zip girdisi, öteki (yalnız parolalı
// kullanıcıda) kullanıcının parolasıyla da açılan şifreli dosya.
const ANAHTARLI = 'yedek.json'
const PAROLALI = 'parolayla-ac.json'

export async function yedekPaketle(veri: Veri, kilit: Kilit) {
  const metin = yedekMetni(veri)
  const girdiler: ZipGirdisi[] = [{ ad: ANAHTARLI, metin, parola: kilit.kurtarma! }]
  if (!kilit.baslik.parolasiz) girdiler.push({ ad: PAROLALI, metin: await sifrele(kilit, metin) })
  return zipYaz(girdiler)
}

export interface AcilanYedek { veri: Veri; tarih: string; parolali: boolean; kurtarma?: string; parola?: string }

/**
 * Zip yedeğini ya da önceki sürümlerin .json yedeğini açar; sirlar parola ya da anahtar adaylarıdır.
 * 'sir': dosya şifreli ve adayların hiçbiri uymuyor. 'gecersiz': Not Defteri yedeği değil.
 */
export async function yedekAc(dosya: Uint8Array<ArrayBuffer>, sirlar: string[] = []): Promise<AcilanYedek | 'sir' | 'gecersiz'> {
  const sonuc = (metin: string, ek: Omit<AcilanYedek, 'veri' | 'tarih'>) => {
    const y = yedekCoz(metin)
    return y ? { ...y, ...ek } : 'gecersiz' as const
  }
  const adaylar = sirlar.filter(Boolean)
  /** Şifreli zarf; önce anahtar, sonra parola olarak denenir. */
  async function zarf(metin: string, parolali: boolean) {
    for (const sir of adaylar) {
      const anahtarla = await sifreCoz(metin, 'kurtarma', sir)
      if (anahtarla) return sonuc(anahtarla.metin, { parolali, kurtarma: anahtarla.kilit.kurtarma })
      const parolayla = await sifreCoz(metin, 'parola', sir)
      if (parolayla) return sonuc(parolayla.metin, { parolali, kurtarma: parolayla.kilit.kurtarma, parola: sir })
    }
    return 'sir' as const
  }
  if (!zipMi(dosya)) {
    const metin = new TextDecoder().decode(dosya)
    return sifreliMi(metin) ? zarf(metin, !metin.includes('"parolasiz":true')) : sonuc(metin, { parolali: false })
  }
  const girdiler = zipOku(dosya)
  const anahtarli = girdiler.find(g => g.ad === ANAHTARLI)
  const parolayla = await girdiler.find(g => g.ad === PAROLALI)?.ac()
  if (!anahtarli) return 'gecersiz'
  for (const sir of adaylar) {
    const kurtarma = anahtarBicimi(sir)
    const metin = await anahtarli.ac(kurtarma)
    if (metin !== undefined) return sonuc(metin, { parolali: !!parolayla, kurtarma })
  }
  return parolayla ? zarf(parolayla, true) : 'sir'
}
