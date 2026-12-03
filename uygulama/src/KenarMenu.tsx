import { kilitliMi } from './hesap'
import type { Ders, Veri } from './model'
import { Simge } from './Simge'

const SAYFALAR = [['dersler', 'Derslerim', 'ders'], ['siniflar', 'Sınıflar', 'sinif'], ['ayarlar', 'Ayarlar', 'ayar']] as const
export type AnaSayfa = (typeof SAYFALAR)[number][0]

/** Dersler yıl ve döneme göre; en yeni dönem üstte. */
function donemler(dersler: Ders[]) {
  const gruplar = new Map<string, Ders[]>()
  for (const d of [...dersler].sort((a, b) => b.yil.localeCompare(a.yil) || b.donem - a.donem)) {
    const baslik = `${d.yil} · ${d.donem}. dönem`
    gruplar.set(baslik, [...(gruplar.get(baslik) ?? []), d])
  }
  return [...gruplar]
}

export function KenarMenu({ veri, sayfa, dersId, git, dersAc }: {
  veri: Veri; sayfa?: AnaSayfa; dersId?: string; git: (hedef: AnaSayfa) => void; dersAc: (id: string) => void
}) {
  const { ogretmen, okul } = veri.ayarlar
  return (
    <aside className="kenar">
      <strong className="marka"><span><Simge ad="defter" /></span>Not Defteri</strong>
      <nav aria-label="Ana menü">
        {SAYFALAR.map(([hedef, ad, simge]) => (
          <button key={hedef} aria-current={sayfa === hedef ? 'page' : undefined} onClick={() => git(hedef)}><Simge ad={simge} /> {ad}</button>
        ))}
      </nav>
      <nav className="kenar-dersler" aria-label="Derslere hızlı erişim">
        {veri.dersler.length === 0 && <p>Henüz ders yok.</p>}
        {donemler(veri.dersler).map(([baslik, dersler]) => (
          <section key={baslik}>
            <h2>{baslik}</h2>
            {dersler.map(d => (
              <button key={d.id} aria-current={d.id === dersId ? 'page' : undefined} title={d.ad} onClick={() => dersAc(d.id)}>
                <span className="kenar-sinif">{veri.siniflar.find(s => s.id === d.sinifId)?.ad}</span>
                <span className="kenar-ad">{d.ad}</span>
                {kilitliMi(veri.dersler, d) && <span title="Salt okunur"><Simge ad="kilit" /></span>}
              </button>
            ))}
          </section>
        ))}
      </nav>
      <footer>
        <strong>{ogretmen || 'Öğretmen alanı'}</strong>
        {okul && <small>{okul}</small>}
        <span className="etiket">● Deneme Sürümü</span>
      </footer>
    </aside>
  )
}
