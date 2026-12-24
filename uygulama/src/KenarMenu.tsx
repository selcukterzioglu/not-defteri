import { useEffect, useState } from 'react'
import { kilitliMi, yillaraGore } from './hesap'
import type { Veri } from './model'
import { gorunumSec, useGorunum } from './gorunum'
import { KILAVUZ_ADRESI } from './baglantilar'
import { MobilUygulama } from './MobilUygulama'
import { Simge } from './Simge'
import { arsivde } from './yil'

const SAYFALAR = [['dersler', 'Derslerim', 'ders'], ['siniflar', 'Sınıflar', 'sinif'], ['projeler', 'Projeler', 'proje'], ['plan', 'Yıllık Plan', 'takvim'], ['koordinatorluk', 'Koordinatörlük', 'isletme'], ['arsiv', 'Arşiv', 'arsiv'], ['ayarlar', 'Ayarlar', 'ayar']] as const
export type AnaSayfa = (typeof SAYFALAR)[number][0]

export function KenarMenu({ veri, sayfa, dersId, git, dersAc, cikis, kapat }: {
  veri: Veri; sayfa?: AnaSayfa; dersId?: string; git: (hedef: AnaSayfa) => void; dersAc: (id: string) => void; cikis: () => void; kapat?: () => void
}) {
  const { ogretmen, okul } = veri.ayarlar
  const koyu = useGorunum().tema === 'koyu'
  const guncelDersler = veri.dersler.filter(d => !arsivde(veri, d))
  // Dar ekranlarda menü üst çubuktaki düğmeyle açılan bir çekmecedir
  const [acik, setAcik] = useState(false)
  const [mobil, setMobil] = useState(false)
  useEffect(() => setAcik(false), [sayfa, dersId])
  useEffect(() => {
    if (!acik) return
    const kapat = (e: KeyboardEvent) => e.key === 'Escape' && setAcik(false)
    window.addEventListener('keydown', kapat)
    return () => window.removeEventListener('keydown', kapat)
  }, [acik])
  const acikDers = veri.dersler.find(d => d.id === dersId)
  const konum = acikDers
    ? `${veri.siniflar.find(s => s.id === acikDers.sinifId)?.ad} · ${acikDers.ad}`
    : SAYFALAR.find(([hedef]) => hedef === sayfa)?.[1]
  return (
    <>
    <header className="ust-cubuk yazdirma-disi">
      <button aria-label="Menüyü aç" aria-expanded={acik} onClick={() => setAcik(true)}><Simge ad="menu" /></button>
      <span><strong>{konum ?? 'Not Defteri'}</strong></span>
    </header>
    {acik && <div className="perde yazdirma-disi" onClick={() => setAcik(false)} />}
    {/* Menüde bir yere basınca (seçili olan dahil) çekmece kapanır */}
    <aside className={acik ? 'kenar acik' : 'kenar'} onClick={e => (e.target as Element).closest('nav button') && setAcik(false)}>
      <div className="marka-satiri">
        <strong className="marka"><span><Simge ad="defter" /></span>Not Defteri</strong>
        <button className="menu-kapat" aria-label="Menüyü kapat" onClick={() => setAcik(false)}>✕</button>
      </div>
      <nav aria-label="Ana menü">
        {SAYFALAR.filter(([hedef]) => hedef !== 'koordinatorluk' || !veri.koordinatorluk?.gorevYok).map(([hedef, ad, simge]) => (
          <button key={hedef} aria-current={sayfa === hedef ? 'page' : undefined} onClick={() => git(hedef)}><Simge ad={simge} /> {ad}</button>
        ))}
      </nav>
      <nav className="kenar-dersler" aria-label="Derslere hızlı erişim">
        {guncelDersler.length === 0 && <p>Henüz ders yok.</p>}
        {yillaraGore(guncelDersler).map(y => (
          <div key={y.yil}>
            <p className="kenar-yil">{y.yil}</p>
            {y.donemler.map(g => (
              <section key={g.donem}>
                <h2>{g.donem}. Dönem</h2>
                {g.dersler.map(d => (
                  <button key={d.id} aria-current={d.id === dersId ? 'page' : undefined} title={d.ad} onClick={() => dersAc(d.id)}>
                    <span className="kenar-sinif">{veri.siniflar.find(s => s.id === d.sinifId)?.ad}</span>
                    <span className="kenar-ad">{d.ad}</span>
                    {kilitliMi(veri.dersler, d) && <span title={d.bendeDegil ? 'Bu ders bende değil' : 'Salt okunur'}><Simge ad="kilit" /></span>}
                  </button>
                ))}
              </section>
            ))}
          </div>
        ))}
      </nav>
      <footer>
        <strong>{ogretmen || 'Öğretmen alanı'}</strong>
        {okul && <small>{okul}</small>}
        <a className="kenar-baglanti" href={KILAVUZ_ADRESI} target="_blank" rel="noopener noreferrer"><Simge ad="kilavuz" /> Kullanma kılavuzu</a>
        <button onClick={() => setMobil(true)}><Simge ad="telefon" /> Mobil uygulama</button>
        <button onClick={() => gorunumSec({ tema: koyu ? 'acik' : 'koyu' })}><Simge ad={koyu ? 'gunes' : 'ay'} /> {koyu ? 'Aydınlık mod' : 'Karanlık mod'}</button>
        <button onClick={cikis}><Simge ad="cikis" /> Çıkış</button>
        {kapat && <button onClick={kapat}><Simge ad="kapat" /> Uygulamayı kapat</button>}
      </footer>
    </aside>
    {mobil && <MobilUygulama kapat={() => setMobil(false)} />}
    </>
  )
}
