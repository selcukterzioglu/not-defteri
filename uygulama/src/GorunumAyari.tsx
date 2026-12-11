import { gorunumSec, useGorunum, VURGULAR } from './gorunum'

export function GorunumAyari() {
  const g = useGorunum()
  return (
    <section className="kart dolgu">
      <div className="gorunum-satiri">
        <strong>Görünüm</strong>
        <div className="sekmeler" role="group" aria-label="Tema">
          {([['acik', 'Aydınlık'], ['koyu', 'Karanlık']] as const).map(([tema, ad]) => (
            <button key={tema} className={g.tema === tema ? 'secili' : ''} aria-pressed={g.tema === tema} onClick={() => gorunumSec({ tema })}>{ad}</button>
          ))}
        </div>
      </div>
      <div className="gorunum-satiri">
        <strong>Ana renk</strong>
        <div className="renkler" role="group" aria-label="Ana renk">
          {VURGULAR.map(([vurgu, ad, acik, koyu]) => (
            <button key={vurgu} aria-pressed={g.vurgu === vurgu} onClick={() => gorunumSec({ vurgu })}>
              <span className="renk-noktasi" style={{ background: g.tema === 'koyu' ? koyu : acik }} aria-hidden="true" /> {ad}
            </button>
          ))}
        </div>
      </div>
      <p className="ipucu">Seçim hemen uygulanır ve bu tarayıcıda saklanır. Çıktılar her zaman açık renklidir.</p>
    </section>
  )
}
