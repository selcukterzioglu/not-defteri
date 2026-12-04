// Kullanıcı profilleri ve verileri. Her kullanıcının verisi ayrı bir kayıttır;
// parolayla açılan profillerinki şifrelidir.
import { kasa } from './kasa'
import { bosVeri, yeniId, type Veri } from './model'
import { parolaDegistir, sifreCoz, sifrele, sifreliMi, yeniKilit, type Kilit } from './sifre'
import { eskiKodlariTasi } from './tasima'

const OTURUM = 'not-defteri-oturum'

export interface Profil { id: string; sonGiris: number; ad: string; okul: string; sifreli?: boolean }
/** Giriş yapmış kullanıcı; kilit yalnız şifreli profillerde vardır. */
export interface Oturum { id: string; veri: Veri; kilit?: Kilit }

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

export const veriMetni = async (veri: Veri, kilit?: Kilit) => (kilit ? sifrele(kilit, JSON.stringify(veri)) : JSON.stringify(veri))

export const veriYaz = async (id: string, veri: Veri, kilit?: Kilit) => kasa.yaz(id, await veriMetni(veri, kilit))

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

/** parola verilirse profil şifreli olur ve bir kerelik kurtarma anahtarı döner. Yazılamazsa hata fırlatır. */
export async function profilEkle(ad: string, okul: string, parola?: string) {
  const id = yeniId()
  const veri = bosVeri()
  veri.ayarlar = { ...veri.ayarlar, ogretmen: ad, okul }
  const yeni = parola ? await yeniKilit(parola) : undefined
  const liste = await profiller()
  await veriYaz(id, veri, yeni?.kilit)
  try {
    await listeYaz([...liste, { id, sonGiris: Date.now(), ad, okul, sifreli: parola ? true : undefined }])
  } catch (e) {
    await kasa.sil(id).catch(() => {})
    throw e
  }
  return { oturum: await oturumBaslat({ id, veri, kilit: yeni?.kilit }), kurtarma: yeni?.kurtarma }
}

async function ham(id: string) {
  const m = await kasa.oku(id)
  if (m === null) throw new Error('Bu kullanıcının veri dosyası bulunamadı.')
  return m
}

/** Şifresiz profil. Veri okunamazsa hata fırlatır. */
export async function girisYap(id: string) {
  const veri = await veriOku(id)
  if (!veri) throw new Error('Bu kullanıcının verisi okunamadı.')
  return oturumBaslat({ id, veri })
}

/** Parola yanlışsa undefined. */
export async function parolaylaGir(id: string, parola: string) {
  const acilan = await sifreCoz(await ham(id), 'parola', parola)
  if (!acilan) return undefined
  return oturumBaslat({ id, veri: eskiKodlariTasi(JSON.parse(acilan.metin) as Veri), kilit: acilan.kilit })
}

/** Unutulan parolanın yerine yenisi konur. Kurtarma anahtarı yanlışsa undefined. */
export async function kurtarmaylaGir(id: string, kurtarma: string, yeniParola: string) {
  const acilan = await sifreCoz(await ham(id), 'kurtarma', kurtarma)
  if (!acilan) return undefined
  const veri = eskiKodlariTasi(JSON.parse(acilan.metin) as Veri)
  const kilit = await parolaDegistir(acilan.kilit, yeniParola)
  await veriYaz(id, veri, kilit)
  return oturumBaslat({ id, veri, kilit })
}

/**
 * Şifreli profil yalnız parolası ya da kurtarma anahtarı verilirse silinir; yanlışsa false döner.
 * Veri dosyası kayıpsa korunacak bir şey olmadığından parola aranmaz.
 */
export async function profilSil(id: string, sir = '') {
  const m = await kasa.oku(id)
  if (m !== null && sifreliMi(m) && !await sifreCoz(m, 'parola', sir) && !await sifreCoz(m, 'kurtarma', sir)) return false
  const kalan = (await profiller()).filter(p => p.id !== id)
  // Önce veri silinir: depolama doluyken liste yazılabilsin
  await kasa.sil(id)
  await listeYaz(kalan)
  return true
}

/** Sayfa yenilenince şifresiz profil açık kalır; şifrelide parola yeniden istenir. */
export async function oturumuSurdur(): Promise<Oturum | undefined> {
  const id = sessionStorage.getItem(OTURUM)
  const p = id ? (await profiller()).find(p => p.id === id) : undefined
  if (!p || p.sifreli) return undefined
  const veri = await veriOku(p.id)
  return veri && { id: p.id, veri }
}

export const cikisYap = () => sessionStorage.removeItem(OTURUM)
