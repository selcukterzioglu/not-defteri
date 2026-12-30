import { useEffect, useRef, useState } from 'react'
import { kilitliMi, yillaraGore } from './hesap'
import type { Veri } from './model'
import { gorunumSec, useGorunum } from './gorunum'
import { KILAVUZ_ADRESI } from './baglantilar'
import { MobilUygulama } from './MobilUygulama'
import { Simge } from './Simge'
import { arsivde } from './yil'

const ilkHarfler = (ad: string) => {
  const p = ad.trim().split(/\s+/)
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toLocaleUpperCase('tr')
}

const SAYFALAR = [['genel', 'Genel Bakış', 'panel'], ['dersler', 'Derslerim', 'ders'], ['siniflar', 'Sınıflar', 'sinif'], ['projeler', 'Projeler', 'proje'], ['plan', 'Yıllık Plan', 'takvim'], ['koordinatorluk', 'Koordinatörlük', 'isletme'], ['arsiv', 'Arşiv', 'arsiv'], ['ayarlar', 'Ayarlar', 'ayar']] as const
export type AnaSayfa = (typeof SAYFALAR)[number][0]

export function KenarMenu({ veri, sayfa, dersId, git, dersAc, cikis, kapat, yeniDers }: {
  veri: Veri; sayfa?: AnaSayfa; dersId?: string; git: (hedef: AnaSayfa) => void; dersAc: (id: string) => void; cikis: () => void; kapat?: () => void; yeniDers: () => void
}) {
  const { ogretmen, okul } = veri.ayarlar
  const koyu = useGorunum().tema === 'koyu'
  const guncelDersler = veri.dersler.filter(d => !arsivde(veri, d))
  // Dar ekranlarda menü üst çubuktaki düğmeyle açılan bir çekmecedir
  const [acik, setAcik] = useState(false)
  const [genis, setGenis] = useState(false)
  const [mobil, setMobil] = useState(false)
  const kenar = useRef<HTMLElement>(null)
  const odakGeri = useRef<HTMLElement | null>(null)
  useEffect(() => setAcik(false), [sayfa, dersId])
  useEffect(() => {
    if (!acik) return
    const aktif = document.activeElement
    odakGeri.current = aktif instanceof HTMLElement ? aktif : null
    const kutu = kenar.current
    let odakKaresi = requestAnimationFrame(() => kutu?.querySelector<HTMLElement>('.menu-kapat')?.focus())
    const kapat = (e: KeyboardEvent) => e.key === 'Escape' && setAcik(false)
    const odak = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !kutu) return
      const odaklanabilir = [...kutu.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(el => el.getClientRects().length > 0)
      if (!odaklanabilir.length) return
      const ilk = odaklanabilir[0]
      const son = odaklanabilir[odaklanabilir.length - 1]
      if (e.shiftKey && document.activeElement === ilk) { e.preventDefault(); son.focus() }
      else if (!e.shiftKey && document.activeElement === son) { e.preventDefault(); ilk.focus() }
    }
    window.addEventListener('keydown', kapat)
    window.addEventListener('keydown', odak)
    return () => {
      cancelAnimationFrame(odakKaresi)
      window.removeEventListener('keydown', kapat)
      window.removeEventListener('keydown', odak)
      odakGeri.current?.focus()
    }
  }, [acik])
  const acikDers = veri.dersler.find(d => d.id === dersId)
  const konum = acikDers
    ? `${veri.siniflar.find(s => s.id === acikDers.sinifId)?.ad} · ${acikDers.ad}`
    : SAYFALAR.find(([hedef]) => hedef === sayfa)?.[1]
  return (
    <>
    <header className="ust-cubuk yazdirma-disi">
      <button aria-label="Menüyü aç" aria-expanded={acik} aria-controls="ana-menu" onClick={() => setAcik(true)}><Simge ad="menu" /></button>
      <span><strong>{konum ?? 'Not Defteri'}</strong></span>
      <button className="ust-ekle" aria-label="Ders ekle" title="Ders ekle" onClick={yeniDers}><Simge ad="arti" /></button>
    </header>
    {acik && <button type="button" className="perde yazdirma-disi" aria-label="Menüyü kapat" tabIndex={-1} onClick={() => setAcik(false)} />}
    {/* Menüde bir yere basınca (seçili olan dahil) çekmece kapanır */}
    <aside ref={kenar} id="ana-menu" className={`kenar${genis ? ' genis' : ''}${acik ? ' acik' : ''}`} role={acik ? 'dialog' : undefined} aria-modal={acik || undefined} aria-label={acik ? 'Gezinme menüsü' : undefined} onClick={e => (e.target as Element).closest('nav button') && setAcik(false)}>
      <div className="marka-satiri">
        <div className="marka" title={ogretmen || 'Not Defteri'}>
          <span className="panel-avatar" aria-hidden="true">{ilkHarfler(ogretmen || 'Öğretmen')}</span>
          <span className="marka-yazi"><strong>{ogretmen || 'Öğretmen alanı'}</strong></span>
        </div>
        <button className="kenar-genislet" aria-label={genis ? 'Menüyü daralt' : 'Menüyü genişlet'} aria-pressed={genis} title={genis ? 'Menüyü daralt' : 'Menüyü genişlet'} onClick={() => setGenis(g => !g)}><Simge ad={genis ? 'geri' : 'ileri'} /></button>
        <button className="menu-kapat" aria-label="Menüyü kapat" onClick={() => setAcik(false)}>✕</button>
      </div>
      {okul && <p className="kenar-okul">{okul}</p>}
      <nav aria-label="Ana menü">
        {SAYFALAR.filter(([hedef]) => hedef !== 'koordinatorluk' || !veri.koordinatorluk?.gorevYok).map(([hedef, ad, simge]) => (
          <button key={hedef} aria-current={sayfa === hedef ? 'page' : undefined} aria-label={ad} title={ad} onClick={() => git(hedef)}><Simge ad={simge} /><span className="kenar-etiket">{ad}</span></button>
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
        <a className="kenar-baglanti" href={KILAVUZ_ADRESI} target="_blank" rel="noopener noreferrer" aria-label="Kullanma kılavuzu" title="Kullanma kılavuzu"><Simge ad="kilavuz" /><span className="kenar-etiket">Kullanma kılavuzu</span></a>
        <button aria-label="Mobil uygulama" title="Mobil uygulama" onClick={() => setMobil(true)}><Simge ad="telefon" /><span className="kenar-etiket">Mobil uygulama</span></button>
        <button aria-label={koyu ? 'Aydınlık mod' : 'Karanlık mod'} title={koyu ? 'Aydınlık mod' : 'Karanlık mod'} onClick={() => gorunumSec({ tema: koyu ? 'acik' : 'koyu' })}><Simge ad={koyu ? 'gunes' : 'ay'} /><span className="kenar-etiket">{koyu ? 'Aydınlık mod' : 'Karanlık mod'}</span></button>
        <button aria-label="Çıkış" title="Çıkış" onClick={cikis}><Simge ad="cikis" /><span className="kenar-etiket">Çıkış</span></button>
        {kapat && <button aria-label="Uygulamayı kapat" title="Uygulamayı kapat" onClick={kapat}><Simge ad="kapat" /><span className="kenar-etiket">Uygulamayı kapat</span></button>}
      </footer>
    </aside>
    {mobil && <MobilUygulama kapat={() => setMobil(false)} />}
    </>
  )
}
