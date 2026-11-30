import { denemeVerisi } from './deneme'
import { bosVeri, type Veri } from './model'
import type { Degistir } from './ortak'
import { ayrilabilir, KaydetCubugu, useTaslak } from './taslak'

const ALANLAR = [['okul', 'Okul adı'], ['ogretmen', 'Öğretmen adı'], ['mudur', 'Müdür adı']] as const

export function Ayarlar({ veri, degistir, yukle }: { veri: Veri; degistir: Degistir; yukle: (v: Veri) => void }) {
  const t = useTaslak(veri.ayarlar, ayarlar => degistir(v => void (v.ayarlar = ayarlar)))
  return (
    <>
      <h2>Ayarlar</h2>
      <KaydetCubugu {...t} />
      {ALANLAR.map(([alan, etiket]) => (
        <p key={alan}>
          <label>{etiket} <input size={50} value={t.taslak[alan]} onChange={e => t.degistir(a => void (a[alan] = e.target.value))} /></label>
        </p>
      ))}
      <h3>Deneme</h3>
      <div className="satir">
        <button onClick={() => ayrilabilir() && confirm('Mevcut veriler silinip deneme verisi yüklensin mi?') && yukle(denemeVerisi())}>
          Deneme verisi yükle
        </button>
        <button className="tehlike" onClick={() => ayrilabilir() && confirm('Tüm veriler silinsin mi?') && yukle(bosVeri())}>Tümünü sil</button>
      </div>
    </>
  )
}
