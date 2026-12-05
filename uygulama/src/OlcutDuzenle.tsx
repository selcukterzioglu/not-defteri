import { bilgiVer } from './ileti'
import type { Olcut } from './model'
import { enYuksek } from './performans'
import { Simge } from './Simge'

export const PuanCipi = ({ adet, toplam }: { adet: number; toplam: number }) => (
  <span className={`cip ${adet === 0 ? '' : toplam === 100 ? 'yesil' : 'sari'}`}>{adet ? `${adet} ölçüt · ${toplam} puan` : 'ölçüt yok, doğrudan puan'}</span>
)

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
      {olcutler.length > 0 && <progress aria-label="Ölçüt puanlarının toplamı" max={100} value={enYuksek(olcutler)} />}
      {olcutler.map((o, i) => (
        <div className="olcut-satiri" key={o.id}>
          <input className="olcut-adi" placeholder="Ölçüt adı" aria-label={`${i + 1}. ölçüt adı`} value={o.ad}
            onChange={e => degistir(o.id, x => void (x.ad = e.target.value))} />
          <input type="number" min={0} max={100} className="puan" aria-label={`${i + 1}. ölçüt puanı`} defaultValue={o.puan}
            key={o.puan}
            onBlur={e => {
              const puan = Math.min(100, Math.max(0, Number(e.target.value)))
              const engel = asan(o.id, puan)
              if (engel) bilgiVer('Bu ölçütte daha yüksek puan almış öğrenci var. Önce o puanları düzeltin.')
              else degistir(o.id, x => void (x.puan = puan))
              e.target.value = String(engel ? o.puan : puan)
            }} />
          <button className="tehlike" onClick={() => sil(o.id)}>Sil</button>
        </div>
      ))}
      <button className="ekle" onClick={ekle} disabled={enYuksek(olcutler) >= 100}><Simge ad="arti" /> Ölçüt ekle</button>
      {enYuksek(olcutler) >= 100 && <small className="ipucu"> Toplam 100 puana ulaştı; ölçüt eklemek için önce puanları azaltın.</small>}
    </>
  )
}
