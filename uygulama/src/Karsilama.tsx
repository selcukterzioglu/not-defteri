// Açılışta kullanma kılavuzu bağlantısı; "Bir daha gösterme" işaretlenene kadar her açılışta gelir.
import { useEffect, useState } from 'react'
import { KILAVUZ_ADRESI } from './baglantilar'
import { gorunumSec, kilavuzGizliMi } from './gorunum'
import { kasa } from './kasa'
import { Pencere } from './Pencere'

/** Bu açılışta bir kez gösterilir; çıkış yapıp yeniden girince tekrar çıkmaz. */
let gosterildi = false

export function Karsilama() {
  const [acik, setAcik] = useState(false)
  const [gizle, setGizle] = useState(false)
  useEffect(() => {
    if (gosterildi) return
    gosterildi = true
    // Seçim okunduktan sonra bakılır; okunamazsa pencere yine de gelir
    kasa.oku('gorunum').then(() => undefined, () => undefined).then(() => setAcik(!kilavuzGizliMi()))
  }, [])
  if (!acik) return null
  const kapat = () => {
    if (gizle) gorunumSec({ kilavuzGizle: true })
    setAcik(false)
  }
  return (
    <Pencere baslik="Not Defteri'ne hoş geldiniz" altBaslik="Kullanma kılavuzu" kapat={kapat}
      alt={<button className="koyu" onClick={kapat}>Başla</button>}>
      <div className="karsilama">
        <p>Programın nasıl kullanılacağını resimli kullanma kılavuzundan öğrenebilirsiniz (internet gerekir). Kılavuza daha sonra sol menünün altındaki <strong>Kullanma kılavuzu</strong> düğmesinden de ulaşabilirsiniz.</p>
        <p><a className="kilavuz-baglantisi" href={KILAVUZ_ADRESI} target="_blank" rel="noopener noreferrer">Kullanma kılavuzunu aç</a></p>
        <label><input type="checkbox" checked={gizle} onChange={e => setGizle(e.target.checked)} /> Bir daha gösterme</label>
      </div>
    </Pencere>
  )
}
