import { kilitliMi } from './hesap'
import type { Veri } from './model'

/** Planın bağlanabileceği dersler: planın yılındakiler. */
export const yilDersleri = (veri: Veri, yil: string) => veri.dersler.filter(d => d.yil === yil)
  .sort((a, b) => a.donem - b.donem)

export function DersSecimi({ veri, yil, dersler, secili, degistir }: {
  veri: Veri; yil: string; dersler: Veri['dersler']; secili: (id: string) => boolean; degistir: (id: string, secildi: boolean) => void
}) {
  if (!dersler.length) return <p className="ipucu">Planı şimdi hazırlayabilirsiniz; {yil} yılında dersler açıldığında derse bağlarsınız (yeni ders formunda, ders ayarlarında ya da bu planın sayfasında).</p>
  return (
    <fieldset className="plan-dersleri">
      <legend>Bu planı izleyen dersler</legend>
      {dersler.map(d => {
        const baska = !secili(d.id) && veri.planlar?.find(p => p.id === d.planId)
        return (
          <label key={d.id} className="secim-satiri">
            <input type="checkbox" checked={secili(d.id)} disabled={kilitliMi(veri.dersler, d)} onChange={e => degistir(d.id, e.target.checked)} />
            <span>{veri.siniflar.find(s => s.id === d.sinifId)?.ad} · {d.ad} <small>{d.donem}. dönem{baska && ` · şu an: ${baska.ad}`}</small></span>
          </label>
        )
      })}
    </fieldset>
  )
}

/** Bir dersin izleyeceği plan; o yılın planı yoksa hiçbir şey göstermez. */
export function PlanSecimi({ veri, yil, deger, degistir }: { veri: Veri; yil: string; deger?: string; degistir: (planId?: string) => void }) {
  const planlar = (veri.planlar ?? []).filter(p => p.yil === yil).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))
  if (!planlar.length) return null
  return (
    <label className="alan">Yıllık plan
      <select value={deger ?? ''} onChange={e => degistir(e.target.value || undefined)}>
        <option value="">Bağlı değil</option>
        {planlar.map(p => <option key={p.id} value={p.id}>{p.ad}</option>)}
      </select>
    </label>
  )
}
