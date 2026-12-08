import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Simge } from './Simge'
import { TamEkranBaglami } from './yerler'

/**
 * Büyük çizelgeler için kutu: başlık satırı üstte, ad sütunları solda sabit kalır. Tablo yana
 * sığmıyorsa sayfanın neresinde olunursa olunsun ekranın altında kaydırma çubuğu durur.
 * tamEkran verilirse üstünde "Tam ekran göster" düğmesi olur; metin tam ekranda listenin başlığıdır.
 */
export function SabitTablo({ kutu: disKutu, tamEkran, children }: { kutu?: RefObject<HTMLDivElement | null>; tamEkran?: string; children: ReactNode }) {
  const ekran = useContext(TamEkranBaglami)
  const tam = tamEkran !== undefined && ekran.tam
  const { ayarla } = ekran
  useEffect(() => {
    if (!tam) return
    // Yakalama aşamasında bakılır: Esc açık bir pencereyi ya da kutuyu kapatıyorsa tam ekran kalır
    const tus = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open], .acilir')) ayarla(false) }
    addEventListener('keydown', tus, true)
    return () => removeEventListener('keydown', tus, true)
  }, [tam, ayarla])
  const icKutu = useRef<HTMLDivElement>(null)
  const kutu = disKutu ?? icKutu
  const [yer, setYer] = useState({ sol: 0, son: 0, x: 0, en: 0 })
  const olc = () => {
    const k = kutu.current!
    // Birkaç piksellik taşma için çubuk çıkarılmaz
    const tasma = k.scrollWidth - k.clientWidth
    const son = tasma > 4 ? tasma : 0
    const sol = Math.min(son, Math.round(k.scrollLeft))
    // Çubuk ekrana sabitlenir; yeri ve genişliği tabloyla aynıdır
    const { left: x, width: en } = k.getBoundingClientRect()
    setYer(y => (y.sol === sol && y.son === son && y.x === x && y.en === en ? y : { sol, son, x, en }))
  }
  const olcRef = useRef(olc)
  olcRef.current = olc

  // Ad dışındaki sütunların eşit payı sütun sayısına bağlıdır (stil.css)
  useLayoutEffect(() => {
    const tablo = kutu.current!.querySelector('table')!
    const sutun = tablo.tHead?.rows[0].querySelectorAll(':scope > :not(.sira, .sabit-no, .ad)').length
    if (sutun) tablo.style.setProperty('--pay', `${100 / sutun}%`)
  })

  useEffect(() => {
    const izle = new ResizeObserver(() => olcRef.current())
    izle.observe(kutu.current!)
    izle.observe(kutu.current!.querySelector('table')!)
    const boyut = () => olcRef.current()
    addEventListener('resize', boyut)
    return () => {
      izle.disconnect()
      removeEventListener('resize', boyut)
    }
  }, [kutu])

  /** Sabit sütunların dışında görünen alan kadar, biraz örtüşmeyle ilerler. */
  const sayfa = (yon: 1 | -1) => {
    const k = kutu.current!
    const sabit = [...k.querySelectorAll<HTMLElement>('thead .sabit-no, thead .ad')].reduce((a, h) => a + h.offsetWidth, 0)
    k.scrollBy({ left: yon * Math.max(80, (k.clientWidth - sabit) * .8), behavior: 'smooth' })
  }

  return (
    <div className={tam ? 'sabit-cerceve tam' : 'sabit-cerceve'}>
      {tamEkran !== undefined && (
        <div className="tam-satiri yazdirma-disi">
          {tam && <strong>{tamEkran}</strong>}
          <button type="button" onClick={() => ayarla(!tam)}>
            <Simge ad={tam ? 'kucult' : 'buyut'} /> {tam ? 'Tam ekrandan çık' : 'Tam ekran göster'}
          </button>
        </div>
      )}
      <div className="kaydir kart sabit-kutu" ref={kutu} onScroll={olc}>{children}</div>
      {yer.son > 0 && (
        <div className="yatay-cubuk yazdirma-disi" style={{ left: yer.x, width: yer.en }}>
          <button aria-label="Sola kaydır" disabled={yer.sol <= 0} onClick={() => sayfa(-1)}>‹</button>
          <input type="range" aria-label="Tabloyu sağa sola kaydır" min={0} max={yer.son} value={yer.sol}
            onChange={e => { kutu.current!.scrollLeft = Number(e.target.value) }} />
          <button aria-label="Sağa kaydır" disabled={yer.sol >= yer.son} onClick={() => sayfa(1)}>›</button>
        </div>
      )}
    </div>
  )
}
