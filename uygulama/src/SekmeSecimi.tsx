import { sekmeAcik, turEngeli, type SekmeSecenekleri } from './hesap'
import type { SecmeliSekme } from './model'

const SECMELI: [SecmeliSekme, string][] = [['devam', 'Devamsızlık'], ['temrinler', 'Temrinler'], ['temizlik', 'Temizlik'], ['kontrol', 'Kontrol Çizelgesi']]

const TURLER = [
  ['mesem', 'MESEM (Mesleki Eğitim Merkezi) dersi', 'İki yazılı ve 1. performans zorunlu, 2. performans isteğe bağlı. Temrin ve proje yoktur.'],
  ['kultur', 'Kültür dersi', 'Temrinler ve Temizlik kapalıdır.'],
] as const
export type DersTuru = (typeof TURLER)[number][0]

/** Ders türü ve kullanılacak sekmeler; ders açarken ve ders ayarlarında aynıdır. */
export function SekmeSecimi({ ders, turSec, sekmeSec }: {
  ders: SekmeSecenekleri
  turSec: (tur: DersTuru, acik: boolean) => void
  sekmeSec: (sekme: SecmeliSekme, acik: boolean) => void
}) {
  return (
    <div className="sekme-secimi">
      <div className="secim-listesi">
        {TURLER.map(([tur, ad, aciklama]) => (
          <label key={tur} className="secim-satiri">
            <input type="checkbox" role="switch" aria-label={ad} checked={!!ders[tur]} onChange={e => turSec(tur, e.target.checked)} />
            <span><strong>{ad}</strong><small>{aciklama}</small></span>
          </label>
        ))}
      </div>
      <p className="ipucu">Kullanılacak sekmeler (Notlar ve Performans her derste vardır):</p>
      <div className="secim-listesi iki-sutun">
        {SECMELI.map(([sekme, ad]) => (
          <label key={sekme} className="secim-satiri">
            <input type="checkbox" role="switch" aria-label={ad} checked={sekmeAcik(ders, sekme)} disabled={!!turEngeli(ders, sekme)}
              onChange={e => sekmeSec(sekme, e.target.checked)} />
            <span>{ad}{turEngeli(ders, sekme) && <small>{turEngeli(ders, sekme)}</small>}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
