import { useEffect, useRef, useState } from 'react'
import { degerYaz, doluSayisi, KONTROL_TURLERI } from '@ortak/kontrol'
import { yeniId, type Ders, type KontrolCizelgesi } from '@ortak/model'
import type { SekmeOzelligi } from './Ders'
import { TamEkran, useSor, OgrenciAdi } from './ortak'

export function Kontrol({ ders, ogrenciler, tumu, degistir, kilitli, tanimAc, kalici }: SekmeOzelligi) {
  const [id, setId] = useState(ders.kontroller?.[0]?.id)
  const [duzenle, setDuzenle] = useState<KontrolCizelgesi>()
  const c = ders.kontroller?.find(x => x.id === id) ?? ders.kontroller?.[0]
  const serit = useRef<HTMLDivElement>(null)
  // Seçili çizelge şeritte görünür olsun
  useEffect(() => void serit.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }), [c?.id])
  const ekle = () => tanimAc(() => setDuzenle({ id: yeniId(), ad: '', tur: 'onay', degerler: {} }))
  const pencere = duzenle && (
    <CizelgeDuzenle ilk={duzenle} ders={ders} kalici={kalici} kapat={secilecek => { if (secilecek) setId(secilecek); setDuzenle(undefined) }} />
  )
  if (!c) {
    return (
      <div className="liste tek">
        <p className="bos">Bu derste kontrol çizelgesi yok. Defter, ödev, malzeme gibi takip etmek istediğiniz her şey için çizelge ekleyebilirsiniz.</p>
        {!kilitli && <button className="genis ana" onClick={ekle}>+ Çizelge ekle</button>}
        {pencere}
      </div>
    )
  }

  const yaz = (ogrenci: string, deger: boolean | string) => degistir(d => degerYaz(d.kontroller!.find(x => x.id === c.id)!, ogrenci, deger))
  // Bu çizelgede daha önce yazılanlar tek dokunuşluk öneri olur
  const oneriler = c.tur === 'metin' ? [...new Set(Object.values(c.degerler).filter(v => typeof v === 'string'))].slice(0, 4) : []

  return (
    <div className="liste tek">
      <div className="seritli" ref={serit}>
        {!kilitli && <button onClick={ekle}>+ Yeni</button>}
        {ders.kontroller!.map(x => <button key={x.id} aria-pressed={x.id === c.id} onClick={() => setId(x.id)}>{x.ad}</button>)}
      </div>
      <div className="tamami">
        <span><b>{doluSayisi(c, tumu)}</b> / {tumu.length} {c.tur === 'onay' ? 'onaylı' : 'yazılmış'}</span>
        <span className="yan-yana">
          {c.tur === 'onay' && !kilitli && <button onClick={() => tumu.forEach(o => yaz(o.id, true))}>Tümünü onayla</button>}
          {!kilitli && <button onClick={() => tanimAc(() => setDuzenle(c))}>Düzenle</button>}
        </span>
      </div>
      <div className="kartlar">
        {ogrenciler.map(o => c.tur === 'onay' ? (
          <label key={o.id} className="anahtar-satiri">
            <OgrenciAdi no={o.no} ad={o.ad} />
            <input type="checkbox" disabled={kilitli} checked={c.degerler[o.id] === true} onChange={e => yaz(o.id, e.target.checked)} />
          </label>
        ) : (
          <article key={o.id} className="satir dikey">
            <OgrenciAdi no={o.no} ad={o.ad} />
            <input type="text" disabled={kilitli} value={String(c.degerler[o.id] ?? '')} placeholder="Yazın ya da aşağıdan seçin" onChange={e => yaz(o.id, e.target.value)} />
            <div className="seritli">
              {oneriler.map(m => <button key={m} aria-pressed={c.degerler[o.id] === m} onClick={() => yaz(o.id, m)}>{m}</button>)}
            </div>
          </article>
        ))}
      </div>
      {pencere}
    </div>
  )
}

/** Çizelgenin adı ve onay tipi; kaydedince doğrudan kayda yazılır. */
function CizelgeDuzenle({ ilk, ders, kalici, kapat }: { ilk: KontrolCizelgesi; ders: Ders; kalici: (islem: (d: Ders) => void) => void; kapat: (secilecek?: string) => void }) {
  const { sor, soru } = useSor()
  const kayitli = ders.kontroller?.find(x => x.id === ilk.id)
  const [c, setC] = useState(ilk)
  const [hata, setHata] = useState('')
  async function turSec(tur: KontrolCizelgesi['tur']) {
    if (Object.keys(c.degerler).length && !await sor('Onay tipi değişince bu çizelgedeki girişler silinir. Devam edilsin mi?', 'Devam')) return
    setC({ ...c, tur, degerler: {} })
  }
  function kaydet() {
    if (!c.ad.trim()) return setHata('Çizelge adını yazın.')
    kalici(d => {
      const liste = (d.kontroller ??= [])
      const i = liste.findIndex(x => x.id === c.id)
      const kayit = { ...c, ad: c.ad.trim() }
      if (i < 0) liste.push(kayit)
      else liste[i] = kayit
    })
    kapat(c.id)
  }
  return (
    <TamEkran baslik={kayitli ? 'Çizelgeyi düzenle' : 'Yeni kontrol çizelgesi'} kapat={() => kapat()} eylem={<button className="ana" onClick={kaydet}>Kaydet</button>}>
      {hata && <p className="hata" role="alert">{hata}</p>}
      <label>Çizelge adı<input type="text" value={c.ad} placeholder="Örn. Defter kontrolü" onChange={e => { setHata(''); setC({ ...c, ad: e.target.value }) }} /></label>
      <label>Onay tipi
        <select value={c.tur} onChange={e => void turSec(e.target.value as KontrolCizelgesi['tur'])}>
          {KONTROL_TURLERI.map(([tur, ad]) => <option key={tur} value={tur}>{ad}</option>)}
        </select>
      </label>
      {kayitli && (
        <button className="genis tehlike" onClick={async () => {
          if (!await sor(`"${kayitli.ad}" çizelgesi ve girişleri silinsin mi?`, 'Sil')) return
          kalici(d => void (d.kontroller = d.kontroller!.filter(x => x.id !== kayitli.id)))
          kapat()
        }}>Çizelgeyi sil</button>
      )}
      {soru}
    </TamEkran>
  )
}
