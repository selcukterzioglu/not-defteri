import type { Veri } from './model'

/** Önceki sürümdeki "g" ve "d" kodları artık "D"dir. */
export function eskiKodlariTasi(veri: Veri): Veri {
  const yeni = (k: unknown) => (k === 'g' || k === 'd' ? 'D' : k)
  for (const ders of veri.dersler) {
    for (const not of Object.values(ders.notlar)) {
      const n = not as Record<string, unknown>
      for (const alan of ['y1', 'y2', 'proje']) if (alan in n) n[alan] = yeni(n[alan])
    }
    for (const temrin of Object.values(ders.kayitlar)) {
      for (const kayit of Object.values(temrin)) if (kayit.kod) kayit.kod = yeni(kayit.kod) as typeof kayit.kod
    }
  }
  // Yazılı sorularındaki D/R/İ kodları kaldırıldı; notlar aynı kalacak biçimde taşınır
  for (const ders of veri.dersler) {
    for (const sinav of Object.values(ders.sinavlar ?? {})) {
      for (const [ogrenci, kod] of Object.entries(sinav.kodlar ?? {})) {
        if (kod === 'G') continue
        if (kod === 'D' && !sinav.puanlar[ogrenci]) {
          sinav.kodlar![ogrenci] = 'G'
          continue
        }
        if (kod !== 'D') delete sinav.puanlar[ogrenci]
        delete sinav.kodlar![ogrenci]
      }
    }
  }
  // Eski "aktarma" seçeneği kaldırıldı: her çizelge bir performans notuna yazar
  for (const ders of veri.dersler) {
    const { dersIci, uygulama } = ders.performans ?? {}
    if (uygulama) uygulama.hedef ??= dersIci?.hedef === 'p1' ? 'p2' : 'p1'
    if (dersIci) dersIci.hedef ??= uygulama?.hedef === 'p2' ? 'p1' : 'p2'
  }
  return veri
}
