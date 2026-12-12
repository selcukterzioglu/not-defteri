// Telefondaki tek kullanıcının verisi. Şifreleme ve yedek biçimi masaüstüyle aynıdır.
// Parolasız kullanımda dosya anahtarı cihazın güvenli kasasında durur, parolalıda saklanmaz.
import { bosVeri, type Veri } from '@ortak/model'
import { anahtarKaydet, parolaDegistir, sifreCoz, sifrele, yeniKilit, type Kilit } from '@ortak/sifre'
import { eskiKodlariTasi } from '@ortak/tasima'
import { ayniKullanici, yedekAdi, yedekPaketle, type AcilanYedek } from '@ortak/yedek'
import { kasa } from './kasa'

export interface Oturum { veri: Veri; kilit: Kilit }

// Yazmalar sırayla yapılır: eski veri yenisinin üzerine düşmesin
let kuyruk: Promise<unknown> = Promise.resolve()
export function kaydet({ veri, kilit }: Oturum): Promise<void> {
  const is = kuyruk.catch(() => {}).then(async () => kasa.yaz({ ad: 'veri', metin: await sifrele(kilit, JSON.stringify(veri)) }))
  kuyruk = is
  return is
}

/** Kaydı yazar ve cihazdaki anahtarı kilide uydurur. Sıra, yarıda kalırsa veri açılabilsin diyedir. */
async function kilitle(oturum: Oturum) {
  const { kilit } = oturum
  if (kilit.baslik.parolasiz) {
    await kasa.anahtarSakla({ anahtar: kilit.kurtarma! })
    await kaydet(oturum)
  } else {
    await kaydet(oturum)
    await kasa.anahtarSakla({ anahtar: '' })
  }
  return oturum
}

async function coz(metin: string, yontem: 'parola' | 'kurtarma', sir: string): Promise<Oturum | undefined> {
  const a = await sifreCoz(metin, yontem, sir)
  return a && { veri: eskiKodlariTasi(JSON.parse(a.metin) as Veri), kilit: a.kilit }
}

export type Durum = { tur: 'ilk' } | { tur: 'acik'; oturum: Oturum } | { tur: 'kilitli'; parolali: boolean }

/** Kayıt okunamıyorsa hata fırlatır: boş sanılıp üzerine yazılmasın. */
export async function baslat(): Promise<Durum> {
  const { metin } = await kasa.oku({ ad: 'veri' })
  if (metin === undefined) return { tur: 'ilk' }
  const parolali = !(JSON.parse(metin) as { parolasiz?: boolean }).parolasiz
  if (!parolali) {
    const { anahtar } = await kasa.anahtarAl()
    const oturum = anahtar ? await coz(metin, 'kurtarma', anahtar) : undefined
    if (oturum) return { tur: 'acik', oturum }
  }
  return { tur: 'kilitli', parolali }
}

const kayitliMetin = async () => (await kasa.oku({ ad: 'veri' })).metin!

export const parolaylaAc = async (parola: string) => coz(await kayitliMetin(), 'parola', parola)

/** Unutulan parola yerine yenisi konur; parolasız kayıtta anahtar yeniden cihaza yazılır. */
export async function anahtarlaAc(anahtar: string, yeniParola?: string) {
  const oturum = await coz(await kayitliMetin(), 'kurtarma', anahtar)
  if (!oturum) return undefined
  if (yeniParola) oturum.kilit = await parolaDegistir(oturum.kilit, yeniParola)
  if (!oturum.kilit.kurtarma) oturum.kilit = await anahtarKaydet(oturum.kilit, anahtar)
  return kilitle(oturum)
}

export async function yeniKullanici(ogretmen: string, okul: string, parola?: string) {
  const veri = bosVeri()
  return kilitle({ veri: { ...veri, ayarlar: { ...veri.ayarlar, ogretmen, okul } }, kilit: (await yeniKilit(parola)).kilit })
}

/** Boş parola, açılışta parola sorulmasını kaldırır. */
export async function parolaAyarla({ veri, kilit }: Oturum, parola: string) {
  const yeni = parola
    ? await parolaDegistir({ ...kilit, baslik: { ...kilit.baslik, parolasiz: undefined } }, parola)
    : await anahtarKaydet({ ...kilit, baslik: { ...kilit.baslik, parolasiz: true } }, kilit.kurtarma!)
  return kilitle({ veri, kilit: yeni })
}

/**
 * Yedek telefondaki verinin yerine geçer. Aynı kullanıcının telefonu ve bilgisayarı aynı dosya
 * anahtarını kullansın diye yedek aynı öğretmeninse (ya da ilk açılışta) anahtarı alınır; başkasınınsa
 * telefondaki anahtar korunur. Yedek parolayla açıldıysa uygulama o parolayı sorar; değilse
 * telefondaki parola ayarı korunur.
 */
export async function yedekYukle(yedek: AcilanYedek, mevcut?: Oturum) {
  if (!mevcut) return kilitle({ veri: yedek.veri, kilit: (await yeniKilit(yedek.parola, yedek.kurtarma)).kilit })
  let { kilit } = mevcut
  if (yedek.kurtarma && ayniKullanici(mevcut.veri, yedek.veri)) kilit = await anahtarKaydet(kilit, yedek.kurtarma)
  if (yedek.parola) kilit = await parolaDegistir({ ...kilit, baslik: { ...kilit.baslik, parolasiz: undefined } }, yedek.parola)
  return kilitle({ veri: yedek.veri, kilit })
}

/** Telefondaki kullanıcıyı siler: kayıt, saklı anahtar ve görünüm. Sıradaki yazmalar bitmeden silinmez. */
export function kullaniciSil(): Promise<void> {
  const is = kuyruk.catch(() => {}).then(async () => {
    await kasa.sil({ ad: 'veri' })
    await kasa.anahtarSakla({ anahtar: '' })
    await kasa.sil({ ad: 'gorunum' })
    await kasa.gecicileriSil()
  })
  kuyruk = is
  return is
}

function b64(b: Uint8Array) {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}

/** false: kullanıcı kaydetmekten vazgeçti. */
export const yedekAl = async ({ veri, kilit }: Oturum) =>
  (await kasa.dosyaKaydet({ ad: yedekAdi(veri), icerik: b64(await yedekPaketle(veri, kilit)) })).kaydedildi

export interface Gorunum { tema: string; vurgu: string }
export async function gorunumOku(): Promise<Partial<Gorunum>> {
  try {
    return JSON.parse((await kasa.oku({ ad: 'gorunum' })).metin ?? '{}') as Partial<Gorunum>
  } catch {
    return {}
  }
}
export const gorunumYaz = (g: Gorunum) => kasa.yaz({ ad: 'gorunum', metin: JSON.stringify(g) })
