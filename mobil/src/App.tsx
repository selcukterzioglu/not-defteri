import { useState } from 'react'
import type { Ogrenci, Veri } from '@ortak/model'
import { Ayarlar } from './Ayarlar'
import { Dersler } from './Dersler'
import { DersEkrani } from './Ders'
import type { Gorunum, Oturum } from './depo'
import { AltSayfa, Simge, useGeri } from './ortak'
import type { Sekme } from './Ders'
import { AnaSayfa, Takvim } from './Bugun'
import { Hesap } from './Hesap'
import { guncelYil } from '@ortak/yil'
import { Profil, ProfilAc } from './Profil'
import { Siniflar } from './Siniflar'

type Sayfa = 'ana' | 'dersler' | 'takvim' | 'profil'
type Alt = 'siniflar' | 'ayarlar'
const SAYFALAR: [Sayfa, string, 'ev' | 'ders' | 'takvim' | 'kullanici'][] = [
  ['ana', 'Ana Sayfa', 'ev'], ['dersler', 'Dersler', 'ders'], ['takvim', 'Takvim', 'takvim'], ['profil', 'Profil', 'kullanici'],
]

export function App({ oturum, veriDegis, oturumDegis, silindi, gorunum, gorunumDegis }: {
  oturum: Oturum; veriDegis: (v: Veri) => void; oturumDegis: (o: Oturum) => void; silindi: () => void; gorunum: Gorunum; gorunumDegis: (g: Gorunum) => void
}) {
  const { veri } = oturum
  const [sayfa, setSayfa] = useState<Sayfa>('ana')
  const [alt, setAlt] = useState<Alt>()
  const [hizli, setHizli] = useState<'secenek' | Sekme>()
  const [yeniDers, setYeniDers] = useState(0)
  const [dersId, setDersIdAyar] = useState<string>()
  const [ilkSekme, setIlkSekme] = useState<Sekme>()
  const setDersId = (id: string | undefined, sekme?: Sekme) => { setIlkSekme(sekme); setDersIdAyar(id) }
  const [profilId, setProfilId] = useState<string>()
  /** Tüm veride değişiklik: kopya üstünde yapılıp yazılır. */
  const degistir = (islem: (v: Veri) => void) => {
    const kopya = structuredClone(veri)
    islem(kopya)
    veriDegis(kopya)
  }
  useGeri(sayfa !== 'ana' || !!alt, () => (alt ? setAlt(undefined) : setSayfa('ana')))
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
        <DersEkrani key={ders.id} ilkSekme={ilkSekme} veri={veri} ders={ders} kapat={() => setDersId(undefined)}
          sil={() => { setDersId(undefined); veriDegis({ ...veri, dersler: veri.dersler.filter(d => d.id !== ders.id) }) }}
          kaydet={(yeni, sinif) => veriDegis({
            ...veri, dersler: veri.dersler.map(d => (d.id === yeni.id ? yeni : d)),
            siniflar: sinif ? veri.siniflar.map(s => (s.id === sinif.id ? sinif : s)) : veri.siniflar,
          })} />
        {profil}
      </ProfilAc.Provider>
    )
  }

  const yil = guncelYil(veri)
  const donemDersleri = yil ? veri.dersler.filter(d => d.yil === yil.ad && d.donem === yil.donem) : []
  const baslik = alt === 'siniflar' ? 'Sınıflar' : alt === 'ayarlar' ? 'Ayarlar' : sayfa === 'ana' ? 'Ana Sayfa' : sayfa === 'dersler' ? 'Derslerim' : sayfa === 'takvim' ? 'Takvim' : 'Profil'
  const dersAc = (id: string, sekme?: Sekme) => { setHizli(undefined); setSayfa('dersler'); setDersId(id, sekme) }
  const nav = (s: Sayfa, ad: string, simge: (typeof SAYFALAR)[number][2]) => (
    <button key={s} aria-current={s === sayfa ? 'page' : undefined} onClick={() => { setSayfa(s); setAlt(undefined) }}>
      <span><Simge ad={simge} /></span>{ad}
    </button>
  )

  return (
    <ProfilAc.Provider value={setProfilId}>
    <div className="ekran ana-sayfa">
      <header className="ust">
        {alt && <button className="yuvarlak" aria-label="Geri" onClick={() => setAlt(undefined)}><Simge ad="geri" /></button>}
        <div>
          <h1>{baslik}</h1>
          <small>{sayfa === 'dersler' && !alt && yil ? `${yil.ad}${yil.donem ? ` · ${yil.donem}. Dönem` : ''}` : veri.ayarlar.okul}</small>
        </div>
        {sayfa === 'dersler' && !alt && (
          <button className="hesap-avatar" aria-label="Profil" onClick={() => setSayfa('profil')}>
            {(veri.ayarlar.ogretmen || '?').split(' ').filter(Boolean).slice(0, 2).map(k => k[0]).join('').toLocaleUpperCase('tr')}
          </button>
        )}
      </header>

      <main>
        <div className="liste tek">
          {sayfa === 'ana' && <AnaSayfa veri={veri} ac={dersAc} derslereGit={() => setSayfa('dersler')} kisayol={k => {
            if (k === 'notlar' || k === 'devam') setHizli(k)
            else if (k === 'ders') { setSayfa('dersler'); setYeniDers(n => n + 1) }
            else { setSayfa('profil'); setAlt('siniflar') }
          }} />}
          {sayfa === 'dersler' && <Dersler veri={veri} degistir={degistir} ac={id => setDersId(id)} siniflaraGit={() => { setSayfa('profil'); setAlt('siniflar') }} yeniDersIstegi={yeniDers} />}
          {sayfa === 'takvim' && <Takvim veri={veri} ac={dersAc} />}
          {sayfa === 'profil' && !alt && <Hesap veri={veri} git={setAlt} />}
          {sayfa === 'profil' && alt === 'siniflar' && <Siniflar veri={veri} veriDegis={veriDegis} />}
          {sayfa === 'profil' && alt === 'ayarlar' && <Ayarlar oturum={oturum} oturumDegis={oturumDegis} silindi={silindi} gorunum={gorunum} gorunumDegis={gorunumDegis} degistir={degistir} veriDegis={veriDegis} />}
        </div>
      </main>

      <nav className="gezinme">
        {nav(SAYFALAR[0][0], SAYFALAR[0][1], SAYFALAR[0][2])}
        {nav(SAYFALAR[1][0], SAYFALAR[1][1], SAYFALAR[1][2])}
        <button className="fab" aria-label="Hızlı işlem" onClick={() => setHizli('secenek')}><Simge ad="arti" /></button>
        {nav(SAYFALAR[2][0], SAYFALAR[2][1], SAYFALAR[2][2])}
        {nav(SAYFALAR[3][0], SAYFALAR[3][1], SAYFALAR[3][2])}
      </nav>

      {hizli === 'secenek' && (
        <AltSayfa baslik="Hızlı işlem" kapat={() => setHizli(undefined)}>
          <div className="menu-listesi">
            <button onClick={() => setHizli('notlar')}><span><strong>Not gir</strong><small>Ders seçin, notlar açılır</small></span></button>
            <button onClick={() => setHizli('devam')}><span><strong>Yoklama al</strong><small>Ders seçin, devamsızlık açılır</small></span></button>
            <button onClick={() => { setHizli(undefined); setSayfa('dersler'); setYeniDers(n => n + 1) }}><span><strong>Ders ekle</strong><small>Güncel dönemde yeni ders</small></span></button>
          </div>
        </AltSayfa>
      )}
      {hizli && hizli !== 'secenek' && (
        <AltSayfa baslik={hizli === 'devam' ? 'Yoklama alınacak ders' : 'Notu girilecek ders'} kapat={() => setHizli(undefined)}>
          <div className="menu-listesi">
            {donemDersleri.map(d => (
              <button key={d.id} onClick={() => dersAc(d.id, hizli)}>
                <span><strong>{d.ad}</strong><small>{veri.siniflar.find(s => s.id === d.sinifId)?.ad}</small></span>
              </button>
            ))}
            {!donemDersleri.length && <p className="bos">Bu dönemde henüz ders yok.</p>}
          </div>
        </AltSayfa>
      )}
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
