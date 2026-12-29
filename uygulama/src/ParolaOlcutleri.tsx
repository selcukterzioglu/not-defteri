import { parolaKurali, parolaOlcutleri } from './sifre'

/** Parola yazılırken sağlanan ölçütler ✓, eksikler ✗ ile gösterilir; tekrar uyuşmazlığı altta yazar. */
export function ParolaOlcutleri({ parola, tekrar }: { parola: string; tekrar: string }) {
  return (
    <>
      <ul className="parola-olcutleri" aria-label="Parola ölçütleri" aria-live="polite">
        {parolaOlcutleri(parola).map(o => (
          <li key={o.ad} className={!parola ? undefined : o.tamam ? 'tamam' : 'eksik'}>
            <span aria-hidden="true">{!parola ? '•' : o.tamam ? '✓' : '✗'}</span> {o.ad}
            {parola && <span className="gizli-metin">{o.tamam ? ' sağlandı' : ' eksik'}</span>}
          </li>
        ))}
      </ul>
      {tekrar && !parolaKurali(parola) && parola !== tekrar && <p className="uyari" role="alert">Parolalar aynı değil.</p>}
    </>
  )
}
