import { useState } from 'react'
import { bicimle, donemNotu, sinifOzeti } from '@ortak/hesap'
import type { Ders, Ogrenci, Veri } from '@ortak/model'
import { GUNLER, sonDersGunu } from '@ortak/takvim'
import { guncelYil, siniftakiler } from '@ortak/yil'
import { Ayarlar } from './Ayarlar'
import { DersEkrani } from './Ders'
import type { Gorunum, Oturum } from './depo'
import { Simge, useGeri } from './ortak'
import { Profil, ProfilAc } from './Profil'
import { Siniflar } from './Siniflar'

type Sayfa = 'dersler' | 'siniflar' | 'ayarlar'
const SAYFALAR: [Sayfa, string, 'ders' | 'sinif' | 'ayar'][] = [['dersler', 'Derslerim', 'ders'], ['siniflar', 'Sınıflar', 'sinif'], ['ayarlar', 'Ayarlar', 'ayar']]

export function App({ oturum, veriDegis, oturumDegis, gorunum, gorunumDegis }: {
  oturum: Oturum; veriDegis: (v: Veri) => void; oturumDegis: (o: Oturum) => void; gorunum: Gorunum; gorunumDegis: (g: Gorunum) => void
}) {
  const { veri } = oturum
  const [sayfa, setSayfa] = useState<Sayfa>('dersler')
  const [dersId, setDersId] = useState<string>()
  const [profilId, setProfilId] = useState<string>()
  const profil = profilId && (
    <Profil key={profilId} veri={veri} ogrenciId={profilId} git={setProfilId} kapat={() => setProfilId(undefined)} etiketDegistir={etiketler => veriDegis({ ...veri, etiketler })}
      degistir={(islem: (o: Ogrenci) => void) => {
        const siniflar = structuredClone(veri.siniflar)
        const o = siniflar.flatMap(s => s.ogrenciler).find(o => o.id === profilId)
        if (!o) return
        islem(o)
        veriDegis({ ...veri, siniflar })
      }} />
  )
  useGeri(sayfa !== 'dersler', () => setSayfa('dersler'))

  const ders = veri.dersler.find(d => d.id === dersId)
  if (ders) {
    return (
      <ProfilAc.Provider value={setProfilId}>
        <DersEkrani veri={veri} ders={ders} kapat={() => setDersId(undefined)}
          kaydet={yeni => veriDegis({ ...veri, dersler: veri.dersler.map(d => (d.id === yeni.id ? yeni : d)) })} />
        {profil}
      </ProfilAc.Provider>
    )
  }

  const yil = guncelYil(veri)
  const dersler = veri.dersler.filter(d => d.yil === yil?.ad && d.donem === yil.donem)
  const sinifAdi = (d: Ders) => veri.siniflar.find(s => s.id === d.sinifId)
  const dersKarti = (d: Ders) => {
    const sinif = sinifAdi(d)
    const mevcut = siniftakiler(sinif)
    const ozet = sinifOzeti(mevcut.map(o => donemNotu(d, o.id)))
    const gun = sonDersGunu(d)
    return (
      <button key={d.id} className="ders-karti" onClick={() => setDersId(d.id)}>
        <span className="rozet">{sinif?.ad}</span>
        <strong>{d.ad}</strong>
        <small>{gun ? `${GUNLER[gun - 1]} · ` : ''}{mevcut.length} öğrenci{d.mesem ? ' · MESEM' : ''}{d.kultur ? ' · Kültür' : ''}</small>
        <span className="ort"><small>Ortalama</small><b>{bicimle(ozet.ortalama) || '—'}</b></span>
      </button>
    )
  }

  return (
    <ProfilAc.Provider value={setProfilId}>
    <div className="ekran ana-sayfa">
      <header className="ust">
        <div>
          <small>{veri.ayarlar.okul}</small>
          <h1>{SAYFALAR.find(([s]) => s === sayfa)![1]}</h1>
        </div>
      </header>

      <main>
        <div className="liste tek">
          {sayfa === 'dersler' && (
            <>
              <h2>{yil ? `${yil.ad} · ${yil.donem}. Dönem` : 'Eğitim yılı açılmamış'}</h2>
              <div className="kartlar">{dersler.map(dersKarti)}</div>
              {!dersler.length && <p className="bos">Bu dönemde ders yok. Sınıf ve dersleri bilgisayarda ekleyip yeni yedek yükleyin.</p>}
            </>
          )}
          {sayfa === 'siniflar' && <Siniflar veri={veri} veriDegis={veriDegis} />}
          {sayfa === 'ayarlar' && <Ayarlar oturum={oturum} oturumDegis={oturumDegis} gorunum={gorunum} gorunumDegis={gorunumDegis} />}
        </div>
      </main>

      <nav className="gezinme">
        {SAYFALAR.map(([s, ad, simge]) => (
          <button key={s} aria-current={s === sayfa ? 'page' : undefined} onClick={() => setSayfa(s)}>
            <span><Simge ad={simge} /></span>{ad}
          </button>
        ))}
      </nav>
    </div>
    {profil}
    </ProfilAc.Provider>
  )
}
