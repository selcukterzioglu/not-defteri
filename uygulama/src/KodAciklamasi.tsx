export function KodAciklamasi() {
  return (
    <p className="ipucu">
      <strong>D</strong>: Devamsız (puan girilmişse o puan geçerlidir, girilmemişse 0 olarak ortalamaya katılır) ·{' '}
      <strong>R</strong>: Raporlu · <strong>İ</strong>: İzinli (R ve İ ortalamaya katılmaz) ·{' '}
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
