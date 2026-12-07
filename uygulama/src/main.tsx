import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { kasaBaslat } from './kasa'
import { IletiKutusu } from './ileti'
import { Kok } from './Kok'
import { GuncellemePenceresi } from './Guncelleme'
import { gorunumBaslat } from './gorunum'
import { sekmeBaslat, TekSekme } from './TekSekme'
import '@fontsource-variable/inter'
import './stil.css'

const kok = createRoot(document.getElementById('root')!)
if (kasaBaslat()) {
  gorunumBaslat()
  sekmeBaslat()
  kok.render(<StrictMode><TekSekme><Kok /><GuncellemePenceresi /></TekSekme><IletiKutusu /></StrictMode>)
} else {
  gorunumBaslat()
  kok.render(
    <main className="baska-sekme">
      <section className="kart dolgu"><h1>Bu sayfa buradan açılamaz</h1><p>Not Defteri programını yeniden çalıştırın; doğru sayfayı kendisi açar.</p></section>
    </main>,
  )
}
