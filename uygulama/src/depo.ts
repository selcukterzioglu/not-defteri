// Kullanıcı profilleri ve verileri. Her kullanıcının verisi ayrı bir kayıttır;
// parolayla açılan profillerinki şifrelidir.
import { kasa } from './kasa'
import { bosVeri, yeniId, type Veri } from './model'
import { anahtarKaydet, gomuluCoz, gomuluSifrele, kurtarmaUret, parolaDegistir, sifreCoz, sifrele, sifreliMi, yeniKilit, type Kilit } from './sifre'
import { eskiKodlariTasi } from './tasima'
import type { AcilanYedek } from './yedek'

const OTURUM = 'not-defteri-oturum'

export interface Profil { id: string; sonGiris: number; ad: string; okul: string; sifreli?: boolean
  /** Parolalı kullanıcı parola sorulmadan açılır; dosya anahtarı bu bilgisayarda saklıdır. */
  parolasizGiris?: boolean }
/** Giriş yapmış kullanıcı. yeniAnahtar: kullanıcıya gösterilip saklatılacak dosya anahtarı. */
export interface Oturum { id: string; veri: Veri; kilit: Kilit; yeniAnahtar?: string }

async function veriOku(id: string): Promise<Veri | undefined> {
  const m = await kasa.oku(id)
  return m === null || sifreliMi(m) ? undefined : eskiKodlariTasi(JSON.parse(m) as Veri)
}

const doluMu = (v: Veri) => v.dersler.length > 0 || v.yillar.length > 0 || v.siniflar.length > 0 || Object.values(v.ayarlar).some(Boolean)

/** En son giren en üstte. Liste okunamıyorsa hata fırlatır: üzerine boş liste yazılmasın. */
export async function profiller(): Promise<Profil[]> {
  const m = await kasa.oku('kullanicilar')
  if (m === null) {
    const ilk = await veriOku('ilk')
    return ilk && doluMu(ilk) ? [{ id: 'ilk', sonGiris: 0, ad: ilk.ayarlar.ogretmen || 'Adsız öğretmen', okul: ilk.ayarlar.okul }] : []
  }
  const liste = JSON.parse(m) as Profil[]
  // Eski listede yalnız kimlik vardı; ad ve okul verinin içinden alınır
  for (const p of liste.filter(p => p.ad === undefined)) {
    const ayarlar = (await veriOku(p.id))?.ayarlar
    Object.assign(p, { ad: ayarlar?.ogretmen || 'Adsız öğretmen', okul: ayarlar?.okul ?? '' })
  }
  return liste.sort((a, b) => b.sonGiris - a.sonGiris)
}

const listeYaz = (liste: Profil[]) => kasa.yaz('kullanicilar', JSON.stringify(liste))

export const veriYaz = async (id: string, veri: Veri, kilit?: Kilit) =>
  kasa.yaz(id, kilit ? await sifrele(kilit, JSON.stringify(veri)) : JSON.stringify(veri))

// Parolasız kullanıcıların dosya anahtarları: profil kimliği → ad ve anahtar.
type Anahtarlar = Record<string, { ad: string; anahtar: string }>
const ANAHTARLAR = 'anahtarlar'

/** Dosya bozuksa boş döner; kullanıcılar sakladıkları anahtarla girip yeniden yazdırır. */
async function anahtarlar(): Promise<Anahtarlar> {
  const m = await kasa.oku(ANAHTARLAR)
  if (m === null) return {}
  try {
    return JSON.parse(await gomuluCoz(m)) as Anahtarlar
  } catch (e) {
    console.error(e)
    return {}
  }
}

async function anahtarYaz(id: string, kayit?: Anahtarlar[string]) {
  const hepsi = await anahtarlar()
  if (kayit) hepsi[id] = kayit
  else delete hepsi[id]
  await kasa.yaz(ANAHTARLAR, await gomuluSifrele(JSON.stringify(hepsi)))
}

/** Listedeki ad, okul ve son giriş güncellenir. Yazılamaması girişe engel değildir. */
async function listeyiGuncelle({ id, veri }: Oturum, sonGiris?: number) {
  try {
    const liste = await profiller()
    const p = liste.find(p => p.id === id)
    if (!p) return
    const ad = veri.ayarlar.ogretmen || p.ad
    if (sonGiris === undefined && ad === p.ad && veri.ayarlar.okul === p.okul) return
    Object.assign(p, { ad, okul: veri.ayarlar.okul, sonGiris: sonGiris ?? p.sonGiris })
    await listeYaz(liste)
  } catch (e) {
    console.error(e)
  }
}
export const adGuncelle = (oturum: Oturum) => listeyiGuncelle(oturum)

async function oturumBaslat(oturum: Oturum) {
  await listeyiGuncelle(oturum, Date.now())
  // Oturum sekmeye özeldir: sekme kapanınca yeniden giriş istenir
  sessionStorage.setItem(OTURUM, oturum.id)
  return oturum
}

/** Yeni profil; veri her zaman şifreli yazılır. Yazılamazsa hata fırlatır. */
async function profilKur(veri: Veri, parola?: string, anahtar?: string) {
  const id = yeniId()
  const { ogretmen: ad, okul } = veri.ayarlar
  const { kilit, kurtarma } = await yeniKilit(parola, anahtar)
  const liste = await profiller()
  try {
    if (!parola) await anahtarYaz(id, { ad, anahtar: kurtarma })
    await veriYaz(id, veri, kilit)
    await listeYaz([...liste, { id, sonGiris: Date.now(), ad, okul, sifreli: parola ? true : undefined }])
  } catch (e) {
    await kasa.sil(id).catch(() => {})
    if (!parola) await anahtarYaz(id).catch(() => {})
    throw e
  }
  return { oturum: await oturumBaslat({ id, veri, kilit }), kurtarma }
}

export function profilEkle(ad: string, okul: string, parola?: string) {
  const veri = bosVeri()
  veri.ayarlar = { ...veri.ayarlar, ogretmen: ad, okul }
  return profilKur(veri, parola)
}

/** Yedekten yeni bir kullanıcı açar; yedeğin anahtarı varsa aynı anahtar kullanılmaya devam eder. */
export function profilYukle(yedek: AcilanYedek, parola?: string) {
  const veri = structuredClone(yedek.veri)
  veri.ayarlar.ogretmen ||= 'Adsız öğretmen'
  return profilKur(veri, parola, yedek.kurtarma)
}

async function ham(id: string) {
  const m = await kasa.oku(id)
  if (m === null) throw new Error('Bu kullanıcının veri dosyası bulunamadı.')
  return m
}

const veriCoz = (metin: string) => eskiKodlariTasi(JSON.parse(metin) as Veri)

/** Şifreleme öncesinden kalan düz dosya şifrelenir. Eski günlük kopyalar silinmez; yenileri geldikçe düşer. */
async function duzVeriyiSifrele(id: string, metin: string): Promise<Oturum> {
  const veri = veriCoz(metin)
  const { kilit, kurtarma } = await yeniKilit()
  // 'ilk' profil listede yoksa şifrelenince bulunamaz; önce liste yazılır
  await listeYaz(await profiller())
  await anahtarYaz(id, { ad: veri.ayarlar.ogretmen, anahtar: kurtarma })
  await veriYaz(id, veri, kilit)
  return { id, veri, kilit, yeniAnahtar: kurtarma }
}

async function anahtarlaAc(id: string, metin: string, anahtar: string): Promise<Oturum | undefined> {
  const acilan = await sifreCoz(metin, 'kurtarma', anahtar)
  return acilan && { id, veri: veriCoz(acilan.metin), kilit: acilan.kilit }
}

/** Parolasız kullanıcı. undefined: saklı anahtar yok ya da uymuyor, kullanıcıdan istenmeli. */
export async function girisYap(id: string) {
  const metin = await ham(id)
  if (!sifreliMi(metin)) return oturumBaslat(await duzVeriyiSifrele(id, metin))
  const kayit = (await anahtarlar())[id]
  const oturum = kayit && await anahtarlaAc(id, metin, kayit.anahtar)
  return oturum && oturumBaslat(oturum)
}

/** Parolasız kullanıcının anahtarı elle verilir ve saklanır. Yanlışsa undefined. */
export async function anahtarlaGir(id: string, anahtar: string) {
  const oturum = await anahtarlaAc(id, await ham(id), anahtar)
  if (!oturum) return undefined
  await anahtarYaz(id, { ad: oturum.veri.ayarlar.ogretmen, anahtar: oturum.kilit.kurtarma! })
  return oturumBaslat(oturum)
}

/** Parola yanlışsa undefined. */
export async function parolaylaGir(id: string, parola: string) {
  const acilan = await sifreCoz(await ham(id), 'parola', parola)
  if (!acilan) return undefined
  const oturum: Oturum = { id, veri: veriCoz(acilan.metin), kilit: acilan.kilit }
  // Eski sürümün kullanıcısında anahtar saklı değildi; yedekler için yenisi verilir
  if (!oturum.kilit.kurtarma) {
    const yeni = kurtarmaUret()
    oturum.kilit = await anahtarKaydet(oturum.kilit, yeni)
    oturum.yeniAnahtar = yeni
    await veriYaz(id, oturum.veri, oturum.kilit)
  }
  return oturumBaslat(oturum)
}

/** Unutulan parolanın yerine yenisi konur. Kurtarma anahtarı yanlışsa undefined. */
export async function kurtarmaylaGir(id: string, kurtarma: string, yeniParola: string) {
  const acilan = await sifreCoz(await ham(id), 'kurtarma', kurtarma)
  if (!acilan) return undefined
  const veri = veriCoz(acilan.metin)
  let kilit = await parolaDegistir(acilan.kilit, yeniParola)
  if (!kilit.baslik.anahtarKaydi) kilit = await anahtarKaydet(kilit, kurtarma)
  await veriYaz(id, veri, kilit)
  return oturumBaslat({ id, veri, kilit })
}

/**
 * Parolalı profil yalnız parolası ya da kurtarma anahtarı verilirse silinir; yanlışsa false döner.
 * Veri dosyası kayıpsa korunacak bir şey olmadığından parola aranmaz.
 */
export async function profilSil(id: string, sir = '') {
  const liste = await profiller()
  const m = await kasa.oku(id)
  if (liste.find(p => p.id === id)?.sifreli && m !== null && sifreliMi(m) &&
    !await sifreCoz(m, 'parola', sir) && !await sifreCoz(m, 'kurtarma', sir)) return false
  // Önce veri silinir: depolama doluyken liste yazılabilsin
  await kasa.sil(id)
  await listeYaz(liste.filter(p => p.id !== id))
  await anahtarYaz(id)
  return true
}

/** Sayfa yenilenince parolasız profil açık kalır; parolalıda parola yeniden istenir. */
export async function oturumuSurdur(): Promise<Oturum | undefined> {
  const id = sessionStorage.getItem(OTURUM)
  const p = id ? (await profiller()).find(p => p.id === id) : undefined
  if (!p || (p.sifreli && !p.parolasizGiris)) return undefined
  const metin = await kasa.oku(p.id)
  const kayit = (await anahtarlar())[p.id]
  // Henüz şifrelenmemiş ya da anahtarı kayıp profil listeden tıklanarak açılır
  return metin !== null && kayit && sifreliMi(metin) ? anahtarlaAc(p.id, metin, kayit.anahtar) : undefined
}

/** Parolalı kullanıcının girişte parola sorulup sorulmayacağı. Açılırsa dosya anahtarı bu bilgisayarda saklanır. */
export async function parolasizGirisAyarla({ id, veri, kilit }: Oturum, acik: boolean) {
  const liste = await profiller()
  const p = liste.find(p => p.id === id)
  if (!p?.sifreli || !kilit.kurtarma) return
  if (acik) await anahtarYaz(id, { ad: veri.ayarlar.ogretmen, anahtar: kilit.kurtarma })
  else await anahtarYaz(id)
  if (acik) p.parolasizGiris = true
  else delete p.parolasizGiris
  await listeYaz(liste)
}

export const cikisYap = () => sessionStorage.removeItem(OTURUM)
