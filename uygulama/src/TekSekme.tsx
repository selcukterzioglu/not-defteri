import { useSyncExternalStore } from 'react'
import { Simge } from './Simge'
import { sekmeKilidi, type SekmeDurumu } from './tekSekme'

let durum: SekmeDurumu = 'bakiliyor'
const dinleyenler = new Set<() => void>()

/** Uygulama çizilmeden önce bir kez çağrılır. */
export const sekmeBaslat = () => void sekmeKilidi(navigator.locks, yeni => {
  durum = yeni
  dinleyenler.forEach(d => d())
})

const dinle = (d: () => void) => {
  dinleyenler.add(d)
  return () => void dinleyenler.delete(d)
}

/** İçerik yalnız kilidi tutan sekmede çizilir. */
export function TekSekme({ children }: { children: React.ReactNode }) {
  const simdi = useSyncExternalStore(dinle, () => durum)
  if (simdi === 'acik') return children
  if (simdi === 'bakiliyor') return null
  return (
    <main className="baska-sekme">
      <section className="kart dolgu" role="alert">
        <h1><Simge ad="uyari" /> Not Defteri başka bir sekmede açık</h1>
        <p>Kayıtların birbirini ezmemesi için uygulama aynı anda tek sekmede ya da pencerede çalışır.</p>
        <p className="ipucu">Açık olan sekmeye geçin. Burada kullanmak için önce o sekmeyi kapatın.</p>
        <div><button className="kaydet" onClick={() => location.reload()}>Yeniden dene</button></div>
      </section>
    </main>
  )
}
