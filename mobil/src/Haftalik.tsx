// Devamsızlık ve temizlik: tek hafta seçilir, öğrenciye dokununca açılan pencereden işaret verilir.
import { useEffect, useRef, useState } from 'react'
import { cizelgeKodlari, isaretle, type Tur } from '@ortak/devam'
import { dersHaftalari } from '@ortak/takvim'
import { bugun, tarihMetni } from '@ortak/yil'
import type { SekmeOzelligi } from './Ders'
import { kodRengi, Panel } from './Giris'
import { Bos } from './ortak'

const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
const gunAy = (t: string) => `${Number(t.slice(8))} ${AY[Number(t.slice(5, 7)) - 1]}`

export function Haftalik({ tur, veri, ders, ogrenciler, degistir }: SekmeOzelligi & { tur: Tur }) {
  const yil = veri.yillar.find(y => y.ad === ders.yil)
  const haftalar = dersHaftalari(yil, ders, ders[tur] ?? {})
  const kodlar = cizelgeKodlari(veri, tur)
  // Açılışta bugüne kadarki son açık ders günü
  const varsayilan = [...haftalar].reverse().find(h => h.tarih <= bugun() && !h.kapali)?.tarih ?? haftalar.find(h => !h.kapali)?.tarih
  const [tarih, setTarih] = useState(varsayilan)
  const [secili, setSecili] = useState<string>()
  const serit = useRef<HTMLDivElement>(null)
  useEffect(() => void serit.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }), [])

  const hafta = haftalar.find(h => h.tarih === tarih)
  if (!hafta) return <Bos>Dönem takvimi ya da ders günü tanımlı değil.</Bos>
  const gun = ders[tur]?.[hafta.tarih]

  const sira = ogrenciler.findIndex(o => o.id === secili)
  const ogrenci = ogrenciler[sira]
  const renk = (harf: string) => kodRengi(harf) || 'mor'

  const bas = (id: string, harf: string) => degistir(d => {
    const kayit = (d[tur] ??= {})
    const g = (kayit[hafta.tarih] ??= {})
    const yeni = isaretle(g[id] ?? [], harf, kodlar)
    if (yeni.length) g[id] = yeni
    else delete g[id]
    // Yanlışlıkla açılıp boşaltılan gün, işlenmiş sayılmaz
    if (!Object.keys(g).length && !veri.dersler.find(x => x.id === d.id)?.[tur]?.[hafta.tarih]) delete kayit[hafta.tarih]
  })
  const yapildi = (acik: boolean) => degistir(d => {
    const kayit = (d[tur] ??= {})
    if (acik) kayit[hafta.tarih] ??= {}
    else delete kayit[hafta.tarih]
  })

  return (
    <div className="iki-bolme">
    <div className="liste">
      <div className="seritli haftalar" ref={serit}>
        {haftalar.map(h => (
          <button key={h.tarih} aria-pressed={h.tarih === tarih} disabled={!!h.kapali} onClick={() => setTarih(h.tarih)}>
            <b>{gunAy(h.tarih)}</b>
            <small>{h.kapali ? 'Tatil' : h.tarih === bugun() ? 'Bugün' : h.no ? `${h.no}. hafta` : 'Ek'}{h.kayitli && !h.kapali ? ' ✓' : ''}</small>
          </button>
        ))}
      </div>

      <label className="anahtar-satiri">
        <span>
          <strong>{tur === 'devam' ? 'Ders yapıldı' : 'Temizlik yapıldı'} · {tarihMetni(hafta.tarih)}</strong>
          <small>{gun ? `${Object.keys(gun).length} öğrencide işaret var` : 'Henüz işlenmedi'}</small>
        </span>
        {/* İşaret varken kapatılamaz: işaretler silinmesin */}
        <input type="checkbox" checked={!!gun} disabled={!!gun && Object.keys(gun).length > 0} onChange={e => yapildi(e.target.checked)} />
      </label>

      {gun && (
        <div className="yoklama-ozeti" role="status">
          {kodlar.map(k => {
            const n = ogrenciler.filter(o => gun[o.id]?.includes(k.harf)).length
            return n > 0 && <span key={k.harf} className="cip"><b className={`kod ${renk(k.harf)}`}>{k.harf}</b>{k.ad} {n}</span>
          })}
          <span className="cip">İşaretsiz {ogrenciler.filter(o => !gun[o.id]?.length).length}</span>
        </div>
      )}

      <div className="yoklama">
        {ogrenciler.map(o => (
          <button key={o.id} className={o.id === secili ? 'secili' : ''} onClick={() => setSecili(o.id)}>
            <span className="harf-avatar" aria-hidden="true">{o.ad.split(' ').filter(Boolean).slice(0, 2).map(k => k[0]).join('').toLocaleUpperCase('tr')}</span>
            <span><i>{o.no}</i>{o.ad}</span>
            {(gun?.[o.id] ?? []).map(h => <b key={h} className={`kod ${renk(h)}`}>{h}</b>)}
          </button>
        ))}
      </div>
    </div>

      <Panel ogrenciler={ogrenciler} sira={sira} baslik={tarihMetni(hafta.tarih)}
        git={a => setSecili(ogrenciler[sira + a]?.id)} kapat={() => setSecili(undefined)}>
        {ogrenci && (
          <div className="isaretler">
            {kodlar.map(k => {
              const verilmis = !!gun?.[ogrenci.id]?.includes(k.harf)
              return (
                // Çoğunlukla tek işaret verilir: seçince pencere kapanır
                <button key={k.harf} className={verilmis ? `secili ${renk(k.harf)}` : ''} aria-pressed={verilmis}
                  onClick={() => { bas(ogrenci.id, k.harf); setSecili(undefined) }}>
                  <b className={`kod ${renk(k.harf)}`}>{k.harf}</b>{k.ad}
                </button>
              )
            })}
          </div>
        )}
      </Panel>
    </div>
  )
}
