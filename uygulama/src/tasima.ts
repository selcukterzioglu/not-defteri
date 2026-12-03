import { birinciDonemDersi, takvimYili } from './hesap'
import type { Veri, Yil } from './model'
import { numarayaGore } from './yil'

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
  if (!veri.yillar) yilModelineTasi(veri)
  // İdari tatiller önce yalnız tarihti; artık açıklama da tutulur
  for (const yil of veri.yillar) yil.idari &&= yil.idari.map(i => (typeof i === 'string' ? { tarih: i } : i))
  return numarayaGore(veri)
}

/** Yıl kaydı olmayan eski veri: yıllar derslerden çıkarılır, sınıflar yıllara bağlanır. Bir kez çalışır. */
function yilModelineTasi(veri: Veri) {
  for (const d of veri.dersler) d.yil = d.yil.trim()
  const adlar = [...new Set(veri.dersler.map(d => d.yil))].sort()
  if (!adlar.length && veri.siniflar.length) adlar.push(takvimYili())
  veri.yillar = adlar.map((ad): Yil => ({ ad, donem: Math.max(1, ...veri.dersler.filter(d => d.yil === ad).map(d => d.donem)) as 1 | 2 }))

  for (const sinif of [...veri.siniflar]) {
    const kullanan = [...new Set(veri.dersler.filter(d => d.sinifId === sinif.id).map(d => d.yil))].sort()
    sinif.yil = kullanan.pop() ?? adlar.at(-1)!
    // Birden çok yılda kullanılan sınıfın eski yılları ayrı kopya olur; öğrenci kimlikleri, dolayısıyla notlar korunur
    for (const yil of kullanan) {
      const id = `${sinif.id}@${yil}`
      veri.siniflar.push({ ...structuredClone(sinif), id, yil })
      for (const d of veri.dersler) if (d.sinifId === sinif.id && d.yil === yil) d.sinifId = id
    }
  }

  // Proje artık yalnız 2. dönemde görünür: 1. dönemde girilmiş olan 2. döneme geçer
  for (const d of veri.dersler) {
    for (const n of Object.values(d.notlar)) if (n.proje !== undefined || n.projeGorevi) n.projeAldi = true
  }
  for (const ikinci of veri.dersler.filter(d => d.donem === 2)) {
    for (const [id, n] of Object.entries(birinciDonemDersi(veri.dersler, ikinci)?.notlar ?? {})) {
      if (!n.projeAldi || ikinci.notlar[id]?.projeAldi) continue
      ikinci.notlar[id] = { ...ikinci.notlar[id], projeAldi: true, projeGorevi: n.projeGorevi, proje: n.proje }
    }
  }
}
