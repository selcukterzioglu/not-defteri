// e-Okul "Sınıf Listesi" çıktısını çözer. Yalnız okul numarası ve ad soyad alınır.
export interface PdfSinif {
  ad: string
  ogrenciler: { no: number; ad: string }[]
  /** Listenin altında yazan toplam öğrenci sayısı. */
  beklenen?: number
}

export function pdfListeCoz(sayfalar: string[][]): PdfSinif[] {
  const siniflar: PdfSinif[] = []
  let sinif: PdfSinif | undefined
  for (const sayfa of sayfalar) {
    for (const satir of sayfa) {
      const baslik = satir.match(/(\d+)\.\s*Sınıf\s*\/\s*(\S+)\s+Şubesi/)
      if (baslik) {
        const ad = baslik[1] + baslik[2]
        sinif = siniflar.find(s => s.ad === ad)
        if (!sinif) siniflar.push((sinif = { ad, ogrenciler: [] }))
        continue
      }
      if (!sinif) continue
      const ogrenci = satir.match(/^\d+\s+(\d+)\s+(.+?)\s+(?:Erkek|Kız)(?:\s|$)/)
      if (ogrenci) {
        const no = Number(ogrenci[1])
        if (!sinif.ogrenciler.some(o => o.no === no)) sinif.ogrenciler.push({ no, ad: ogrenci[2].replace(/\s+/g, ' ') })
      }
      const toplam = satir.match(/Toplam Öğrenci Sayısı\s*:\s*(\d+)/)
      if (toplam) sinif.beklenen = Number(toplam[1])
    }
  }
  return siniflar
}
