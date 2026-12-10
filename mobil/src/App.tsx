import { useState } from 'react'
import type { Ogrenci, Veri } from '@ortak/model'
import { Ayarlar } from './Ayarlar'
import { Dersler } from './Dersler'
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
  /** Tüm veride değişiklik: kopya üstünde yapılıp yazılır. */
  const degistir = (islem: (v: Veri) => void) => {
    const kopya = structuredClone(veri)
    islem(kopya)
    veriDegis(kopya)
  }
  useGeri(sayfa !== 'dersler', () => setSayfa('dersler'))
  const profil = profilId && (
    <Profil key={profilId} veri={veri} ogrenciId={profilId} git={setProfilId} kapat={() => setProfilId(undefined)}
      sil={() => degistir(v => ogrenciSil(v, profilId))} etiketDegistir={etiketler => veriDegis({ ...veri, etiketler })}
      degistir={(islem: (o: Ogrenci) => void) => {
        const siniflar = structuredClone(veri.siniflar)
        const sinif = siniflar.find(s => s.ogrenciler.some(o => o.id === profilId))
        const o = sinif?.ogrenciler.find(o => o.id === profilId)
        if (!sinif || !o) return
        islem(o)
        // Numara değişince sıra korunur
        sinif.ogrenciler.sort((a, b) => a.no - b.no)
        veriDegis({ ...veri, siniflar })
      }} />
  )

  const ders = veri.dersler.find(d => d.id === dersId)
  if (ders) {
    return (
      <ProfilAc.Provider value={setProfilId}>
        <DersEkrani veri={veri} ders={ders} kapat={() => setDersId(undefined)}
          sil={() => { setDersId(undefined); veriDegis({ ...veri, dersler: veri.dersler.filter(d => d.id !== ders.id) }) }}
          kaydet={yeni => veriDegis({ ...veri, dersler: veri.dersler.map(d => (d.id === yeni.id ? yeni : d)) })} />
        {profil}
      </ProfilAc.Provider>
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
          {sayfa === 'dersler' && <Dersler veri={veri} degistir={degistir} ac={setDersId} siniflaraGit={() => setSayfa('siniflar')} />}
          {sayfa === 'siniflar' && <Siniflar veri={veri} veriDegis={veriDegis} />}
          {sayfa === 'ayarlar' && <Ayarlar oturum={oturum} oturumDegis={oturumDegis} gorunum={gorunum} gorunumDegis={gorunumDegis} degistir={degistir} veriDegis={veriDegis} />}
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

/** Yanlış eklenen öğrenci: kaydı ve sınıfının derslerindeki tüm girişleri silinir. */
function ogrenciSil(v: Veri, id: string) {
  const sinif = v.siniflar.find(s => s.ogrenciler.some(o => o.id === id))
  if (!sinif) return
  sinif.ogrenciler = sinif.ogrenciler.filter(o => o.id !== id)
  for (const d of v.dersler.filter(x => x.sinifId === sinif.id)) {
    delete d.notlar[id]
    for (const k of Object.values(d.kayitlar)) delete k[id]
    for (const gun of [...Object.values(d.devam ?? {}), ...Object.values(d.temizlik ?? {})]) delete gun[id]
    for (const c of d.kontroller ?? []) delete c.degerler[id]
    for (const c of [...Object.values(d.performans ?? {}), ...Object.values(d.sinavlar ?? {})]) {
      delete c.puanlar[id]
      delete c.kodlar?.[id]
    }
  }
}
