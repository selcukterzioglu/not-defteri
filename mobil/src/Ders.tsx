import { useState } from 'react'
import { kilitliMi, sekmeAcik } from '@ortak/hesap'
import { temrinDevamsizlari } from '@ortak/devam'
import type { Ders, Ogrenci, SecmeliSekme, Sinif, Veri } from '@ortak/model'
import { siniftakiler } from '@ortak/yil'
import { DersAyarlari } from './DersAyarlari'
import { Haftalik } from './Haftalik'
import { Kontrol } from './Kontrol'
import { Notlar } from './Notlar'
import { Onay, Simge, useGeri } from './ortak'
import { Performans } from './Performans'
import { Temrinler } from './Temrinler'

export interface SekmeOzelligi {
  veri: Veri
  /** Kaydedilmemiş değişiklikleri de içeren taslak. */
  ders: Ders
  /** Aramaya uyanlar. */
  ogrenciler: Ogrenci[]
  tumu: Ogrenci[]
  degistir: (islem: (taslak: Ders) => void) => void
  kilitli: boolean
  /** Tanım penceresini açar; bekleyen puanlar varsa önce kaydedilmesini ister. */
  tanimAc: (ac: () => void) => void
  /** Tanım değişikliği: taslağa değil doğrudan kayda yazılır. */
  kalici: (islem: (d: Ders) => void) => void
}

export type Sekme = 'notlar' | 'performans' | SecmeliSekme
const SEKMELER: [Sekme, string][] = [
  ['notlar', 'Notlar'], ['temrinler', 'Temrinler'], ['performans', 'Performans'],
  ['devam', 'Devamsızlık'], ['temizlik', 'Temizlik'], ['kontrol', 'Kontrol'],
]

export function DersEkrani({ veri, ders, kaydet, kapat, sil, ilkSekme }: { veri: Veri; ders: Ders; ilkSekme?: Sekme; kaydet: (d: Ders, sinif?: Sinif) => void; kapat: () => void; sil: () => void }) {
  const [secilenSekme, setSekme] = useState<Sekme>(ilkSekme ?? 'notlar')
  const [ayarlar, setAyarlar] = useState(false)
  // Kapatılan sekmede kalınmaz
  const sekme = secilenSekme === 'notlar' || secilenSekme === 'performans' || sekmeAcik(ders, secilenSekme) ? secilenSekme : 'notlar'
  const [taslak, setTaslak] = useState<Ders>()
  const [arama, setArama] = useState<string>()
  const [sor, setSor] = useState(false)
  const [bekleyen, setBekleyen] = useState<() => void>()
  const sinif = veri.siniflar.find(s => s.id === ders.sinifId)
  const kilitli = kilitliMi(veri.dersler, ders)
  const guncel = taslak ?? ders

  const geri = () => (taslak ? setSor(true) : kapat())
  useGeri(true, geri)
  useGeri(arama !== undefined, () => setArama(undefined))

  const degistir = (islem: (t: Ders) => void) => {
    if (kilitli) return
    setTaslak(onceki => {
      const yeni = structuredClone(onceki ?? ders)
      islem(yeni)
      temrinDevamsizlari(yeni, onceki ?? ders)
      return yeni
    })
  }

  const tanimAc = (ac: () => void) => (taslak ? setBekleyen(() => ac) : ac())
  const kalici = (islem: (d: Ders) => void) => {
    if (kilitli) return
    const yeni = structuredClone(ders)
    islem(yeni)
    temrinDevamsizlari(yeni, ders)
    kaydet(yeni)
  }

  const tumu = siniftakiler(sinif)
  const aranan = arama?.toLocaleLowerCase('tr').trim()
  const ogrenciler = aranan ? tumu.filter(o => String(o.no).includes(aranan) || o.ad.toLocaleLowerCase('tr').includes(aranan)) : tumu
  const ozellik: SekmeOzelligi = { veri, ders: guncel, ogrenciler, tumu, degistir, kilitli, tanimAc, kalici }

  return (
    <div className="ekran">
      <header className="ust">
        <button className="yuvarlak" aria-label="Derslerime dön" onClick={geri}><Simge ad="geri" /></button>
        {arama === undefined ? (
          <div>
            <small>{sinif?.ad} · {ders.yil} · {ders.donem}. Dönem</small>
            <h1>{ders.ad}</h1>
          </div>
        ) : (
          <input type="search" autoFocus placeholder="No ya da ad soyad" value={arama} onChange={e => setArama(e.target.value)} />
        )}
        <button className="yuvarlak" aria-label="Öğrenci ara" aria-pressed={arama !== undefined}
          onClick={() => setArama(arama === undefined ? '' : undefined)}><Simge ad={arama === undefined ? 'ara' : 'kapat'} /></button>
        {arama === undefined && <button className="yuvarlak" aria-label="Ders ayarları" onClick={() => tanimAc(() => setAyarlar(true))}><Simge ad="ayar" /></button>}
      </header>

      <nav className="sekmeler">
        {SEKMELER.filter(([s]) => s === 'notlar' || s === 'performans' || sekmeAcik(ders, s)).map(([s, ad]) => (
          <button key={s} aria-current={s === sekme ? 'page' : undefined} onClick={e => { setSekme(s); e.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest' }) }}>{ad}</button>
        ))}
      </nav>

      {kilitli && <p className="uyari-seridi">{ders.bendeDegil ? 'Bu ders sizde değil olarak işaretli: girişler kilitli. Ders ayarlarından kaldırabilirsiniz.' : 'Bu dersin 2. dönemi açıldığı için 1. dönem kayıtları salt okunur.'}</p>}

      <main>
        {sekme === 'notlar' && <Notlar {...ozellik} />}
        {sekme === 'temrinler' && <Temrinler {...ozellik} />}
        {sekme === 'performans' && <Performans {...ozellik} />}
        {(sekme === 'devam' || sekme === 'temizlik') && <Haftalik key={sekme} tur={sekme} {...ozellik} />}
        {sekme === 'kontrol' && <Kontrol {...ozellik} />}
      </main>

      {taslak && (
        <div className="kaydet-cubugu">
          <span>Kaydedilmemiş değişiklik var</span>
          <button onClick={() => setTaslak(undefined)}>Vazgeç</button>
          <button className="beyaz" onClick={() => { kaydet(taslak); setTaslak(undefined) }}>Kaydet</button>
        </div>
      )}
      {bekleyen && taslak && (
        <Onay metin="Devam etmek için girdiğiniz puanlar kaydedilsin mi?" evet="Kaydet ve devam" onHayir={() => setBekleyen(undefined)}
          onEvet={() => { kaydet(taslak); setTaslak(undefined); setBekleyen(undefined); bekleyen() }} />
      )}
      {ayarlar && (
        <DersAyarlari veri={veri} ders={ders} kilitli={kilitli} kapat={() => setAyarlar(false)} sil={sil}
          degistir={islem => {
            const yeni = structuredClone(ders)
            const sinifKopyasi = sinif && structuredClone(sinif)
            islem(yeni, sinifKopyasi as Sinif)
            kaydet(yeni, sinifKopyasi)
          }} />
      )}
      {sor && <Onay metin="Kaydedilmemiş değişiklikler silinsin mi?" evet="Sil ve çık" onEvet={kapat} onHayir={() => setSor(false)} />}
    </div>
  )
}
