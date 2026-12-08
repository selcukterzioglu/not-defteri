import { useState } from 'react'
import { degerYaz, doluSayisi } from '@ortak/kontrol'
import type { SekmeOzelligi } from './Ders'
import { Bos } from './ortak'

export function Kontrol({ ders, ogrenciler, tumu, degistir }: SekmeOzelligi) {
  const [id, setId] = useState(ders.kontroller?.[0]?.id)
  const c = ders.kontroller?.find(x => x.id === id)
  if (!c) return <Bos>Bu derste kontrol çizelgesi yok.</Bos>

  const yaz = (ogrenci: string, deger: boolean | string) => degistir(d => degerYaz(d.kontroller!.find(x => x.id === c.id)!, ogrenci, deger))
  // Bu çizelgede daha önce yazılanlar tek dokunuşluk öneri olur
  const oneriler = c.tur === 'metin' ? [...new Set(Object.values(c.degerler).filter(v => typeof v === 'string'))].slice(0, 4) : []

  return (
    <div className="liste tek">
      <div className="seritli">
        {ders.kontroller!.map(x => <button key={x.id} aria-pressed={x.id === id} onClick={() => setId(x.id)}>{x.ad}</button>)}
      </div>
      <div className="tamami">
        <span><b>{doluSayisi(c, tumu)}</b> / {tumu.length} {c.tur === 'onay' ? 'onaylı' : 'yazılmış'}</span>
        {c.tur === 'onay' && <button onClick={() => tumu.forEach(o => yaz(o.id, true))}>Tümünü onayla</button>}
      </div>
      <div className="kartlar">
        {ogrenciler.map(o => c.tur === 'onay' ? (
          <label key={o.id} className="anahtar-satiri">
            <strong><i>{o.no}</i>{o.ad}</strong>
            <input type="checkbox" checked={c.degerler[o.id] === true} onChange={e => yaz(o.id, e.target.checked)} />
          </label>
        ) : (
          <article key={o.id} className="satir dikey">
            <strong><i>{o.no}</i>{o.ad}</strong>
            <input type="text" value={String(c.degerler[o.id] ?? '')} placeholder="Yazın ya da aşağıdan seçin" onChange={e => yaz(o.id, e.target.value)} />
            <div className="seritli">
              {oneriler.map(m => <button key={m} aria-pressed={c.degerler[o.id] === m} onClick={() => yaz(o.id, m)}>{m}</button>)}
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
