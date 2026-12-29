// Fotoğraf kırpma: resim büyütülüp küçültülür ve kaydırılır, çerçevenin içi alınır.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react'
import { BOY, EN, fotoKes } from './foto'

const EN_COK = 6
/** olcek: çerçeveyi tam dolduran boyuta göre büyütme; x, y: resim merkezinin çerçeve merkezinden uzaklığı. */
interface Konum { olcek: number; x: number; y: number }
interface Nokta { x: number; y: number }

export function Kirp({ dosya, ipucu, tamam, hata, vazgec }: {
  dosya: Blob; ipucu: string; tamam: (foto: string) => void; hata: (e: unknown) => void; vazgec: () => void
}) {
  const [adres, setAdres] = useState('')
  const [resim, setResim] = useState<{ en: number; boy: number }>()
  const [cerceve, setCerceve] = useState<{ en: number; boy: number }>()
  const [konum, setKonum] = useState<Konum>({ olcek: 1, x: 0, y: 0 })
  const alan = useRef<HTMLDivElement>(null)
  const parmaklar = useRef(new Map<number, Nokta>())

  useEffect(() => {
    const a = URL.createObjectURL(dosya)
    setAdres(a)
    return () => URL.revokeObjectURL(a)
  }, [dosya])
  // Ekran dönünce çerçeve yeniden ölçülür
  useEffect(() => {
    const kutu = alan.current!
    const olcer = new ResizeObserver(() => setCerceve({ en: kutu.offsetWidth, boy: kutu.offsetHeight }))
    olcer.observe(kutu)
    return () => olcer.disconnect()
  }, [])

  const kapla = resim && cerceve ? Math.max(cerceve.en / resim.en, cerceve.boy / resim.boy) : 0
  /** Çerçevede boşluk kalmayacak biçimde sınırlar. */
  function sinirla(k: Konum): Konum {
    if (!resim || !cerceve) return k
    const olcek = Math.min(EN_COK, Math.max(1, k.olcek))
    const payX = (resim.en * kapla * olcek - cerceve.en) / 2
    const payY = (resim.boy * kapla * olcek - cerceve.boy) / 2
    return { olcek, x: Math.min(payX, Math.max(-payX, k.x)), y: Math.min(payY, Math.max(-payY, k.y)) }
  }
  /** `merkez` noktasındaki ayrıntı yerinde kalarak büyütür, sonra kaydırır. */
  function oynat(carpan: number, merkez: Nokta, kayma: Nokta) {
    setKonum(k => {
      const olcek = Math.min(EN_COK, Math.max(1, k.olcek * carpan))
      const c = olcek / k.olcek
      return sinirla({ olcek, x: merkez.x - (merkez.x - k.x) * c + kayma.x, y: merkez.y - (merkez.y - k.y) * c + kayma.y })
    })
  }

  function tekerlek(e: WheelEvent) {
    const r = alan.current!.getBoundingClientRect()
    oynat(Math.exp(-e.deltaY * 0.0015), { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }, { x: 0, y: 0 })
  }

  /** İlk iki parmağın orta noktası (çerçeve merkezine göre) ve aralığı. */
  function olcum() {
    const [a, b = a] = [...parmaklar.current.values()]
    const r = alan.current!.getBoundingClientRect()
    return { orta: { x: (a.x + b.x) / 2 - r.left - r.width / 2, y: (a.y + b.y) / 2 - r.top - r.height / 2 }, ara: Math.hypot(a.x - b.x, a.y - b.y) }
  }
  function surukle(e: PointerEvent) {
    if (!parmaklar.current.has(e.pointerId)) return
    const once = olcum()
    parmaklar.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const simdi = olcum()
    oynat(once.ara && simdi.ara ? simdi.ara / once.ara : 1, once.orta, { x: simdi.orta.x - once.orta.x, y: simdi.orta.y - once.orta.y })
  }
  const birak = (e: PointerEvent) => void parmaklar.current.delete(e.pointerId)

  function kullan() {
    if (!resim || !cerceve) return
    const k = sinirla(konum)
    const s = kapla * k.olcek
    const en = cerceve.en / s
    const boy = cerceve.boy / s
    void fotoKes(dosya, { x: (resim.en - en) / 2 - k.x / s, y: (resim.boy - boy) / 2 - k.y / s, en, boy }).then(tamam, hata)
  }

  function tus(e: KeyboardEvent<HTMLDivElement>) {
    const adim = e.shiftKey ? 40 : 10
    const yon = e.key === 'ArrowLeft' ? [-1, 0] : e.key === 'ArrowRight' ? [1, 0] : e.key === 'ArrowUp' ? [0, -1] : e.key === 'ArrowDown' ? [0, 1] : undefined
    if (!yon) return
    e.preventDefault()
    oynat(1, { x: 0, y: 0 }, { x: yon[0] * adim, y: yon[1] * adim })
  }

  const g = sinirla(konum)
  return (
    <div className="kirp">
      <div className="kirp-sahne" role="group" tabIndex={0} aria-label="Fotoğraf kırpma alanı" aria-describedby="kirp-ipucu"
        onKeyDown={tus} onPointerMove={surukle} onPointerUp={birak} onPointerCancel={birak} onWheel={tekerlek}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); parmaklar.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }}>
        <div className="kirp-cerceve" ref={alan} style={{ aspectRatio: `${EN} / ${BOY}` }}>
          {adres && (
            <img src={adres} alt="" width={resim?.en} height={resim?.boy} draggable={false} onError={e => hata(e)}
              onLoad={e => setResim({ en: e.currentTarget.naturalWidth, boy: e.currentTarget.naturalHeight })}
              style={resim && { width: resim.en * kapla * g.olcek, transform: `translate(-50%, -50%) translate(${g.x}px, ${g.y}px)` }} />
          )}
        </div>
      </div>
      <div className="kirp-alt">
        <p id="kirp-ipucu">{ipucu}</p>
        <input type="range" aria-label="Büyütme" min={1} max={EN_COK} step={0.01} value={g.olcek}
          onChange={e => oynat(Number(e.target.value) / g.olcek, { x: 0, y: 0 }, { x: 0, y: 0 })} />
        <div>
          <button onClick={vazgec}>Vazgeç</button>
          <button className="ana koyu" disabled={!resim} onClick={kullan}>Kullan</button>
        </div>
      </div>
    </div>
  )
}
