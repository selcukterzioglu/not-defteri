import type { Olcut } from './model'
import { enYuksek } from './performans'

export function OlcutDuzenle({ olcutler, asan, degistir, ekle, sil }: {
  olcutler: Olcut[]
  /** Bu ölçütte verilen sınırdan yüksek puan almış öğrenci var mı. */
  asan: (olcutId: string, sinir: number) => boolean
  degistir: (olcutId: string, islem: (o: Olcut) => void) => void
  ekle: () => void
  sil: (olcutId: string) => void
}) {
  return (
    <>
      {olcutler.map((o, i) => (
        <div className="satir" key={o.id}>
          <input className="olcut-adi" placeholder="Ölçüt adı" aria-label={`${i + 1}. ölçüt adı`} value={o.ad}
            onChange={e => degistir(o.id, x => void (x.ad = e.target.value))} />
          <input type="number" min={0} max={100} className="puan" aria-label={`${i + 1}. ölçüt puanı`} defaultValue={o.puan}
            key={o.puan}
            onBlur={e => {
              const puan = Math.min(100, Math.max(0, Number(e.target.value)))
              const engel = asan(o.id, puan)
              if (engel) alert('Bu ölçütte daha yüksek puan almış öğrenci var. Önce o puanları düzeltin.')
              else degistir(o.id, x => void (x.puan = puan))
              e.target.value = String(engel ? o.puan : puan)
            }} />
          <button className="tehlike" onClick={() => sil(o.id)}>Sil</button>
        </div>
      ))}
      <button onClick={ekle} disabled={enYuksek(olcutler) >= 100}>+ Ölçüt</button>
      {enYuksek(olcutler) >= 100 && <small className="ipucu"> Toplam 100 puana ulaştı; ölçüt eklemek için önce puanları azaltın.</small>}
    </>
  )
}
