import { Simge } from './Simge'

export function KodAciklamasi() {
  return (
    <p className="ipucu">
      <strong>D</strong>: Devamsız (puan girilmişse o puan geçerlidir, girilmemişse 0 olarak ortalamaya katılır) ·{' '}
      <strong>R</strong>: Raporlu · <strong>İ</strong>: İzinli · <strong>F</strong>: Faaliyet (R, İ ve F ortalamaya katılmaz) ·{' '}
      <strong>-</strong>: Kod yok (puan girilmişse geçerlidir, girilmemişse ortalamaya katılmaz)
    </p>
  )
}

export function SinavAciklamasi() {
  return (
    <p className="ipucu">
      <strong>G</strong>: Sınava girmedi. Bir soruya yazmak yeterlidir, öğrencinin tüm soruları G olur.
      Yazılı notu 0 sayılır, sınav analizine alınmaz.
    </p>
  )
}

/** Not ekranındaki açıklama kutusu. */
export function KodKarti({ girmedi }: { girmedi?: boolean }) {
  return (
    <section className="kod-karti">
      <h3><Simge ad="bilgi" /> Özel Durum Kodları ve Hesaplama Kuralları</h3>
      <ul>
        <li><b className="kod kod-d">D</b> Devamsız <small>(puan yoksa 0 sayılır)</small></li>
        <li><b className="kod kod-r">R</b> Raporlu <small>(ortalamaya katılmaz)</small></li>
        <li><b className="kod kod-r">İ</b> İzinli <small>(ortalamaya katılmaz)</small></li>
        <li><b className="kod kod-r">F</b> Faaliyet <small>(ortalamaya katılmaz)</small></li>
        <li><b className="kod">-</b> Kod yok <small>(puan yoksa ortalamaya katılmaz)</small></li>
      </ul>
      {girmedi && <p>
        <b className="kod kod-g">G</b>
        <span>Sınava girmedi (kazanım bazlı girişte). Bir soruya yazmak yeterlidir, öğrencinin tüm soruları <strong>G</strong> olur.
          Yazılı notu 0 sayılır, sınav analizine alınmaz.</span>
      </p>}
    </section>
  )
}
