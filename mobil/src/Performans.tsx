import { useState } from 'react'
import type { PerfTuru } from '@ortak/model'
import { perfSonucu } from '@ortak/performans'
import type { SekmeOzelligi } from './Ders'
import { ilkCizelge, PerformansDuzenle } from './Duzenle'
import { Olcutlu } from './Olcutlu'

const TURLER: [PerfTuru, string][] = [['uygulama', 'Uygulama'], ['dersIci', 'Ders içi']]

export function Performans({ veri, ders, ogrenciler, degistir, kilitli, tanimAc, kalici }: SekmeOzelligi) {
  const [tur, setTur] = useState<PerfTuru>('uygulama')
  const [duzenle, setDuzenle] = useState(false)
  const cizelge = ilkCizelge(ders, tur)
  return (
    <>
    <Olcutlu key={tur} ogrenciler={ogrenciler} olcutler={cizelge.olcutler} dagitilir
      baslik={tur === 'uygulama' ? 'Uygulama performansı' : 'Ders içi performans'}
      kayit={id => ({ kod: cizelge.kodlar?.[id] as Exclude<NonNullable<typeof cizelge.kodlar>[string], 'G'> | undefined, olcut: cizelge.puanlar[id] })}
      sonuc={id => perfSonucu(cizelge, id)}
      yaz={(id, degisiklik) => degistir(d => {
        const c = ((d.performans ??= {})[tur] ??= ilkCizelge(d, tur))
        const eski = c.kodlar?.[id]
        const k = { kod: eski === 'G' ? undefined : eski, olcut: c.puanlar[id] }
        degisiklik(k)
        const kodlar = (c.kodlar ??= {})
        if (k.kod) kodlar[id] = k.kod
        else delete kodlar[id]
        if (k.olcut && Object.keys(k.olcut).length) c.puanlar[id] = k.olcut
        else delete c.puanlar[id]
      })}
      ust={
        <>
          <div className="bolumlu">
            {TURLER.map(([t, ad]) => <button key={t} aria-pressed={t === tur} onClick={() => setTur(t)}>{ad}</button>)}
          </div>
          <p className="ipucu">Toplamı yazın, ölçütlere ağırlığına göre dağıtılsın. Sonuç {cizelge.hedef === 'p1' ? '1.' : '2.'} performans notudur.</p>
          {!kilitli && <button className="genis" onClick={() => tanimAc(() => setDuzenle(true))}>Ölçütleri düzenle ({cizelge.olcutler.length})</button>}
        </>
      } />
    {duzenle && <PerformansDuzenle veri={veri} ders={ders} tur={tur} kalici={kalici} kapat={() => setDuzenle(false)} />}
    </>
  )
}
