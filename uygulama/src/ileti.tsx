// Tarayıcının alert/confirm kutuları yerine programın temasıyla, ortada açılan ileti penceresi.
import { useEffect, useRef, useSyncExternalStore } from 'react'

interface Secenek { evet?: string; tehlike?: boolean }
interface Ileti extends Secenek { no: number; metin: string; soru: boolean; coz: (evet: boolean) => void }

// Aynı anda gelen iletiler sırayla gösterilir
let kuyruk: Ileti[] = []
let sayac = 0
const dinleyenler = new Set<() => void>()
const duyur = () => dinleyenler.forEach(d => d())
const dinle = (d: () => void) => {
  dinleyenler.add(d)
  return () => void dinleyenler.delete(d)
}

const ekle = (metin: string, soru: boolean, secenek?: Secenek) => new Promise<boolean>(coz => {
  kuyruk = [...kuyruk, { ...secenek, no: ++sayac, metin, soru, coz }]
  duyur()
})
/** Yalnız "Tamam" düğmeli bilgi. */
export const bilgiVer = (metin: string) => ekle(metin, false).then(() => {})
/** Vazgeçilirse false döner. */
export const onayIste = (metin: string, secenek?: Secenek) => ekle(metin, true, secenek)

export function IletiKutusu() {
  const ileti = useSyncExternalStore(dinle, () => kuyruk[0])
  return ileti ? <Kutu key={ileti.no} ileti={ileti} /> : null
}

function Kutu({ ileti }: { ileti: Ileti }) {
  const pencere = useRef<HTMLDialogElement>(null)
  const bitti = useRef(false)
  useEffect(() => {
    // Hücreden çıkarken açıldığında tarayıcının odak taşıması bitsin diye bir tur beklenir
    const bekleyen = setTimeout(() => {
      const p = pencere.current!
      if (!p.open) p.showModal()
      p.querySelector<HTMLElement>('[data-odak]')?.focus()
    })
    return () => clearTimeout(bekleyen)
  }, [])
  function bitir(evet: boolean) {
    if (bitti.current) return
    bitti.current = true
    pencere.current!.close()
    kuyruk = kuyruk.filter(x => x !== ileti)
    duyur()
    ileti.coz(evet)
  }
  return (
    <dialog ref={pencere} role="alertdialog" className="pencere ileti" aria-labelledby={`ileti-${ileti.no}`}
      onCancel={e => { e.preventDefault(); bitir(false) }} onClose={() => bitir(false)}>
      <p id={`ileti-${ileti.no}`}>{ileti.metin}</p>
      <footer>
        {/* Silme sorularında Enter'a basmak silmesin diye imleç "Vazgeç"te başlar */}
        {ileti.soru && <button data-odak={ileti.tehlike || undefined} onClick={() => bitir(false)}>Vazgeç</button>}
        <button className={ileti.tehlike ? 'tehlike' : 'koyu'} data-odak={!ileti.tehlike || undefined} onClick={() => bitir(true)}>
          {ileti.soru ? ileti.evet ?? 'Devam et' : 'Tamam'}
        </button>
      </footer>
    </dialog>
  )
}
