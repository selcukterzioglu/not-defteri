// Temrin ve performansın ortak girişi: öğrenci listesi, pencerede toplam ve ölçüt ölçüt puan.
import { useState, type ReactNode } from 'react'
import { katilmaz, sifirSayilir } from '@ortak/deger'
import { bicimle } from '@ortak/hesap'
import type { Ogrenci, Olcut, TemrinKodu } from '@ortak/model'
import { dagit, enYuksek, perfToplami } from '@ortak/performans'
import { KODLAR, Ozet, Panel, PuanKarti, kodRengi } from './Giris'
import { OgrenciAdi } from './ortak'

export interface Kayit { kod?: TemrinKodu; puan?: number; olcut?: Record<string, number> }

/** Temrinde Devamsız'ın yanında DY: deney yapmadı. */
const TEMRIN_KODLARI: [TemrinKodu, string][] = [KODLAR[0], ['DY', 'Deney yapmadı'], ...KODLAR.slice(1)]

/**
 * `dagitilir`: performansta toplam seçilince ölçütlere ağırlıklarıyla dağıtılır;
 * temrinde ölçütler tek tek girilir. Ölçüt yoksa 100 üzerinden tek puan girilir.
 */
export function Olcutlu({ ogrenciler, olcutler, dagitilir, temrin, baslik, kayit, sonuc, yaz, ust, panelUst, secim }: {
  ogrenciler: Ogrenci[]; olcutler: Olcut[]; dagitilir: boolean; temrin?: boolean; baslik: string
  kayit: (id: string) => Kayit
  sonuc: (id: string) => number | null
  yaz: (id: string, degisiklik: (k: Kayit) => void) => void
  ust: ReactNode
  /** Giriş penceresinde öğrencinin üstünde görünür (temrinler arası geçiş). */
  panelUst?: ReactNode
  /** Seçili öğrenci dışarıda tutulursa başka temrine geçince pencere açık kalır. */
  secim?: [string | undefined, (id: string | undefined) => void]
}) {
  const yerel = useState<string>()
  const [secili, setSecili] = secim ?? yerel
  const sira = ogrenciler.findIndex(o => o.id === secili)
  const ogrenci = ogrenciler[sira]
  const k = ogrenci ? kayit(ogrenci.id) : {}
  const sinir = olcutler.length ? enYuksek(olcutler) : 100
  const toplam = olcutler.length ? perfToplami(olcutler, k.olcut) ?? undefined : k.puan
  // R, İ, F ve - ortalamaya katılmaz; masaüstündeki gibi puan girişi kapanır
  const kapali = !!k.kod && !sifirSayilir(k.kod)

  const toplamYaz = (p: number | undefined) => ogrenci && yaz(ogrenci.id, y => {
    if (olcutler.length) y.olcut = p === undefined ? {} : dagit(p, olcutler)
    else if (p === undefined) delete y.puan
    else y.puan = p
  })
  const olcutYaz = (id: string, p: number | undefined) => ogrenci && yaz(ogrenci.id, y => {
    const tablo = { ...y.olcut }
    if (p === undefined) delete tablo[id]
    else tablo[id] = p
    y.olcut = tablo
  })

  return (
    <div className="iki-bolme">
      <div className="liste">
        {ust}
        {ogrenciler.map(o => {
          const y = kayit(o.id)
          const s = sonuc(o.id)
          // Aktarımla gelen sınır aşımları kırmızı gösterilir
          const asan = (s ?? 0) > sinir || olcutler.some(x => (y.olcut?.[x.id] ?? 0) > x.puan)
          return (
            <article key={o.id} className={`satir ${o.id === secili ? 'secili' : ''}`} onClick={() => setSecili(o.id)}>
              <div>
                <OgrenciAdi no={o.no} ad={o.ad} />
                <span className="doluluk"><span style={{ width: `${((s ?? 0) / sinir) * 100}%` }} /></span>
              </div>
              <button className={`puan-kutusu ${katilmaz(y.kod) || y.kod === '-' ? kodRengi(y.kod) : asan ? 'asan' : s !== null && s < 50 ? 'kirmizi' : ''}`}
                title={asan ? 'Puan sınırı aşılmış' : undefined}>
                {y.kod && !sifirSayilir(y.kod) ? y.kod : s === null ? '—' : bicimle(s)}
                {sifirSayilir(y.kod) && <b className={`kod ${kodRengi(y.kod)}`}>{y.kod}</b>}
              </button>
            </article>
          )
        })}
      </div>

      <Panel ogrenciler={ogrenciler} sira={sira} baslik={baslik} tam
        git={a => setSecili(ogrenciler[sira + a]?.id)} kapat={() => setSecili(undefined)}
        ozet={ogrenci && (<>
          {panelUst}
          <Ozet kod={k.kod} puan={toplam} enFazla={sinir} kodlar={temrin ? TEMRIN_KODLARI : undefined}
            kodSec={kod => yaz(ogrenci.id, y => { if (kod) y.kod = kod; else delete y.kod })}
            tumuTam={() => yaz(ogrenci.id, y => {
              if (olcutler.length) y.olcut = Object.fromEntries(olcutler.map(o => [o.id, o.puan]))
              else y.puan = sinir
            })} />
        </>)}>
        {ogrenci && (
          <>
            {(dagitilir || !olcutler.length) && (
              <PuanKarti etiket={olcutler.length ? 'Toplam (dağıtılır)' : 'Puan'} puan={toplam} enFazla={sinir} yaz={toplamYaz} kapali={kapali} />
            )}
            {olcutler.map((o, i) => (
              <PuanKarti key={o.id} etiket={o.ad || `${i + 1}. ölçüt`} puan={k.olcut?.[o.id]} enFazla={o.puan} yaz={p => olcutYaz(o.id, p)} kapali={kapali} />
            ))}
          </>
        )}
      </Panel>
    </div>
  )
}
