import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Simge } from './Simge'
import { TamEkranBaglami, YerlerBaglami } from './yerler'

/**
 * Büyük çizelgeler için kutu: başlık satırı üstte, ad sütunları solda sabit kalır. Tablo yana
 * sığmıyorsa sayfanın neresinde olunursa olunsun ekranın altında kaydırma çubuğu durur.
 * tamEkran verilirse üstünde "Tam ekran göster" düğmesi olur; metin tam ekranda listenin başlığıdır.
 * arac: düğmenin yanında duran, tam ekranda da görünen denetimler.
 * Tam ekran dışında düğme, ekranın araç çubuğunda Yazdır'ın yanında simge olarak durur.
 */
export function SabitTablo({ kutu: disKutu, tamEkran, arac, children }: { kutu?: RefObject<HTMLDivElement | null>; tamEkran?: string; arac?: ReactNode; children: ReactNode }) {
  const ekran = useContext(TamEkranBaglami)
  const yerler = useContext(YerlerBaglami)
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
    const k = kutu.current
    if (!k) return // sekme değişirken gözlemci son bir kez tetiklenebilir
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

  useEffect(() => imleciIzle(kutu.current!), [kutu])

  /** Sabit sütunların dışında görünen alan kadar, biraz örtüşmeyle ilerler. */
  const sayfa = (yon: 1 | -1) => {
    const k = kutu.current!
    const sabit = [...k.querySelectorAll<HTMLElement>('thead .sabit-no, thead .ad')].reduce((a, h) => a + h.offsetWidth, 0)
    k.scrollBy({ left: yon * Math.max(80, (k.clientWidth - sabit) * .8), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  return (
    <div className={tam ? 'sabit-cerceve tam' : 'sabit-cerceve'}>
      {tamEkran !== undefined && (tam && yerler.tamBaslik && yerler.tamSon ? (
        // Tam ekranda başlık, gezinme ve çıkış düğmesi araç çubuğunda tek satırdadır
        <>
          {createPortal(<><strong>{tamEkran}</strong>{arac}</>, yerler.tamBaslik)}
          {createPortal(<button type="button" className="tam-ikon" aria-label="Tam ekrandan çık" title="Tam ekrandan çık" onClick={() => ayarla(false)}><Simge ad="kucult" /></button>, yerler.tamSon)}
        </>
      ) : (
        <>
          {(tam || arac || !yerler.araclar) && (
            <div className="tam-satiri yazdirma-disi">
              {tam && <strong>{tamEkran}</strong>}
              {arac}
              {(tam || !yerler.araclar) && (
                <button type="button" className="tam-ikon" aria-label={tam ? 'Tam ekrandan çık' : 'Tam ekran göster'} title={tam ? 'Tam ekrandan çık' : 'Tam ekran göster'} onClick={() => ayarla(!tam)}>
                  <Simge ad={tam ? 'kucult' : 'buyut'} />
                </button>
              )}
            </div>
          )}
          {!tam && yerler.araclar && createPortal(
            <button type="button" className="tam-ikon" aria-label="Tam ekran göster" title="Tam ekran göster" onClick={() => ayarla(true)}><Simge ad="buyut" /></button>,
            yerler.araclar)}
        </>
      ))}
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

const SABIT = '.sira, .sabit-no, .ad'

/**
 * Son gelinen hücrenin (fareyle ya da klavyeyle; yoksa seçim kutusu açık olanın) öğrenci adı ve sütun
 * başlığı işaretlenir. İşaret data-imlec ile konur: React sınıfları yenilese de silinmez. Sütun, yan yana
 * birleşen tatil hücreleri sırayı kaydırdığından konuma göre bulunur.
 */
function imleciIzle(kutu: HTMLElement) {
  let ustunde: HTMLTableCellElement | null = null
  let odakta: HTMLTableCellElement | null = null
  let etkin: HTMLTableCellElement | null = null
  const hucre = (hedef: EventTarget | null) => {
    const td = hedef instanceof Element ? hedef.closest<HTMLTableCellElement>('tbody td') : null
    return td && kutu.contains(td) && !td.matches(SABIT) && td.rowSpan === 1 ? td : null
  }
  function guncelle() {
    kutu.querySelectorAll('[data-imlec]').forEach(e => e.removeAttribute('data-imlec'))
    const td = etkin ?? hucre(kutu.querySelector('tbody td [aria-expanded=true]'))
    if (!td?.isConnected) return
    const tr = td.parentElement as HTMLTableRowElement
    tr.querySelectorAll(`:scope > :is(${SABIT})`).forEach(e => e.setAttribute('data-imlec', ''))
    const { left, right } = td.getBoundingClientRect()
    const orta = (left + right) / 2
    tr.closest('table')?.tHead?.querySelectorAll<HTMLElement>(`th:not(${SABIT})`).forEach(th => {
      const r = th.getBoundingClientRect()
      if (r.left <= orta && orta < r.right) th.setAttribute('data-imlec', '')
    })
  }
  // Klavyeyle gezerken tablo kayınca duran farenin altına gelen hücre sayılmaz: yalnız fare hareketi
  let fare = ''
  const uzerinde = (e: PointerEvent) => {
    const yer = `${e.clientX},${e.clientY}`
    const td = hucre(e.target)
    if (yer === fare || td === ustunde) return
    fare = yer
    ustunde = td
    etkin = ustunde ?? odakta
    guncelle()
  }
  const ayrildi = () => { ustunde = null; etkin = odakta; guncelle() }
  const odak = (e: FocusEvent) => { odakta = hucre(e.target); etkin = odakta ?? ustunde; guncelle() }
  const odakGitti = () => { odakta = null; etkin = ustunde; guncelle() }
  // Seçim kutusu açılıp kapanınca da yenilenir; odak kutuya geçse de hücre işaretli kalır
  const kutuIzle = new MutationObserver(guncelle)
  kutuIzle.observe(kutu, { subtree: true, attributeFilter: ['aria-expanded'] })
  kutu.addEventListener('pointermove', uzerinde)
  kutu.addEventListener('pointerleave', ayrildi)
  kutu.addEventListener('focusin', odak)
  kutu.addEventListener('focusout', odakGitti)
  return () => {
    kutuIzle.disconnect()
    kutu.removeEventListener('pointermove', uzerinde)
    kutu.removeEventListener('pointerleave', ayrildi)
    kutu.removeEventListener('focusin', odak)
    kutu.removeEventListener('focusout', odakGitti)
  }
}
