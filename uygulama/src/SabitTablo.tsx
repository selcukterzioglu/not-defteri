import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

/**
 * Büyük çizelgeler için kutu: başlık satırı üstte, ad sütunları solda sabit kalır. Tablo yana
 * sığmıyorsa sayfanın neresinde olunursa olunsun ekranın altında kaydırma çubuğu durur.
 */
export function SabitTablo({ kutu: disKutu, children }: { kutu?: RefObject<HTMLDivElement | null>; children: ReactNode }) {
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

  useEffect(() => {
    const izle = new ResizeObserver(() => olcRef.current())
    izle.observe(kutu.current!)
    izle.observe(kutu.current!.firstElementChild!)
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
    <div className="sabit-cerceve">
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
