// 1. aşama: veriler yalnız deneme amacıyla tarayıcıda tutulur; her öğretmen profilinin verisi ayrıdır.
// 2. aşamada profillerin yerini Google girişi, bu dosyanın yerini Drive kaydı alacak.
import { bosVeri, yeniId, type Veri } from './model'
import { eskiKodlariTasi } from './tasima'

/** Girişten önceki sürümün tek veri anahtarı; o veri ilk profil olarak görünür. */
const ESKI = 'not-defteri-deneme'
const PROFILLER = 'not-defteri-profiller'
const OTURUM = 'not-defteri-oturum'

export interface Profil { id: string; sonGiris: number }

const anahtar = (id: string) => (id === 'ilk' ? ESKI : `not-defteri-veri-${id}`)

export function oku(id: string): Veri {
  try {
    const m = localStorage.getItem(anahtar(id))
    return m ? eskiKodlariTasi(JSON.parse(m) as Veri) : bosVeri()
  } catch {
    return bosVeri()
  }
}

export const yaz = (id: string, veri: Veri) => localStorage.setItem(anahtar(id), JSON.stringify(veri))

const doluMu = (v: Veri) => v.dersler.length > 0 || v.yillar.length > 0 || v.siniflar.length > 0 || Object.values(v.ayarlar).some(Boolean)

/** En son giren en üstte. */
export function profiller(): Profil[] {
  try {
    const m = localStorage.getItem(PROFILLER)
    if (m) return (JSON.parse(m) as Profil[]).sort((a, b) => b.sonGiris - a.sonGiris)
  } catch {
    // Liste bozuksa eski veriye dönülür
  }
  return doluMu(oku('ilk')) ? [{ id: 'ilk', sonGiris: 0 }] : []
}

const listeYaz = (liste: Profil[]) => localStorage.setItem(PROFILLER, JSON.stringify(liste))

export function girisYap(id: string) {
  listeYaz([{ id, sonGiris: Date.now() }, ...profiller().filter(p => p.id !== id)])
  // Oturum sekmeye özeldir: sekme kapanınca yeniden giriş istenir
  sessionStorage.setItem(OTURUM, id)
}

export function profilEkle(ogretmen: string, okul: string) {
  const id = yeniId()
  const veri = bosVeri()
  veri.ayarlar = { ...veri.ayarlar, ogretmen, okul }
  yaz(id, veri)
  girisYap(id)
  return id
}

export function profilSil(id: string) {
  listeYaz(profiller().filter(p => p.id !== id))
  localStorage.removeItem(anahtar(id))
}

export function oturum(): string | undefined {
  const id = sessionStorage.getItem(OTURUM)
  return profiller().some(p => p.id === id) ? id! : undefined
}

export const cikisYap = () => sessionStorage.removeItem(OTURUM)
