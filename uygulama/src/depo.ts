// 1. aşama: veriler yalnız deneme amacıyla tarayıcıda tutulur.
// 2. aşamada bu dosyanın yerini Google Drive kaydı alacak.
import { bosVeri, type Veri } from './model'
import { eskiKodlariTasi } from './tasima'

const ANAHTAR = 'not-defteri-deneme'

export function oku(): Veri {
  try {
    const m = localStorage.getItem(ANAHTAR)
    return m ? eskiKodlariTasi(JSON.parse(m) as Veri) : bosVeri()
  } catch {
    return bosVeri()
  }
}

export const yaz = (veri: Veri) => localStorage.setItem(ANAHTAR, JSON.stringify(veri))
