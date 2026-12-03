import { useState } from 'react'
import type { Aralik, Takvim } from './model'
import { takvimHatasi } from './takvim'

const BOS: Aralik = { bas: '', bit: '' }
const ALANLAR = [['d1', '1. dönem'], ['ara1', '1. dönem ara tatili (isteğe bağlı)'], ['d2', '2. dönem'], ['ara2', '2. dönem ara tatili (isteğe bağlı)']] as const

/** Takvim formunun durumu; boş bırakılan ara tatil kaydedilmez. */
export function useTakvim(yilAdi: string, ilk?: Takvim) {
  const [deger, setDeger] = useState<Takvim>(ilk ?? { d1: BOS, d2: BOS })
  const takvim: Takvim = { d1: deger.d1, d2: deger.d2 }
  for (const ara of ['ara1', 'ara2'] as const) if (deger[ara]?.bas || deger[ara]?.bit) takvim[ara] = deger[ara]
  return { deger, setDeger, takvim, hata: takvimHatasi(yilAdi, takvim) }
}

export function TakvimAlanlari({ deger, setDeger }: { deger: Takvim; setDeger: (t: Takvim) => void }) {
  return (
    <div className="takvim-alanlari">
      {ALANLAR.map(([alan, ad]) => (
        <fieldset key={alan}>
          <legend>{ad}</legend>
          {(['bas', 'bit'] as const).map(uc => (
            <label key={uc} className="alan">{uc === 'bas' ? 'Başlangıç' : 'Bitiş'}
              <input type="date" aria-label={`${ad.replace(' (isteğe bağlı)', '')} ${uc === 'bas' ? 'başlangıcı' : 'bitişi'}`}
                value={deger[alan]?.[uc] ?? ''}
                onChange={e => setDeger({ ...deger, [alan]: { ...(deger[alan] ?? BOS), [uc]: e.target.value } })} />
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  )
}
