import { degerPuani } from './deger'
import type { Cizelge, Ders, Olcut, PerfCizelge, PerfTuru, Yazili } from './model'

const yuvarla = (n: number) => Math.round(n * 100) / 100

export const enYuksek = (olcutler: Olcut[]) => yuvarla(olcutler.reduce((a, o) => a + o.puan, 0))

/**
 * Toplam puanı ölçütlere ağırlıklarına göre dağıtır. Parçaların toplamı verilen toplama
 * eşittir ve hiçbir ölçüt kendi üst sınırını aşmaz. Küsurdan artan puanlar önce küsuratı,
 * eşitlikte ağırlığı büyük olan ölçüte verilir.
 */
export function dagit(toplam: number, olcutler: Olcut[]): Record<string, number> {
  const sinir = enYuksek(olcutler)
  if (sinir <= 0) return {}
  const paylar = olcutler.map(o => (Math.min(toplam, sinir) * o.puan) / sinir)
  const verilen = paylar.map(p => Math.floor(p + 1e-9))
  let artan = yuvarla(Math.min(toplam, sinir) - verilen.reduce((a, b) => a + b, 0))
  const sira = olcutler.map((_, i) => i)
    .sort((a, b) => yuvarla(paylar[b] - verilen[b]) - yuvarla(paylar[a] - verilen[a]) || olcutler[b].puan - olcutler[a].puan)
  while (artan > 0) {
    const onceki = artan
    for (const i of sira) {
      const ek = Math.min(1, artan, yuvarla(olcutler[i].puan - verilen[i]))
      if (ek <= 0) continue
      verilen[i] = yuvarla(verilen[i] + ek)
      artan = yuvarla(artan - ek)
    }
    if (artan === onceki) break
  }
  return Object.fromEntries(olcutler.map((o, i) => [o.id, verilen[i]]))
}

/** Hiç ölçüt girilmemişse null. */
export function perfToplami(olcutler: Olcut[], puanlar: Record<string, number> | undefined): number | null {
  const girilen = olcutler.map(o => puanlar?.[o.id]).filter(p => p !== undefined)
  return girilen.length ? yuvarla(girilen.reduce((a, b) => a + b, 0)) : null
}

/** Ölçüt puanları elle değiştirilmiş mi (toplamdan dağıtılan halinden farklı mı). */
export function elleGirilmis(olcutler: Olcut[], puanlar: Record<string, number> | undefined) {
  const toplam = perfToplami(olcutler, puanlar)
  if (toplam === null) return false
  const dagitim = dagit(toplam, olcutler)
  return olcutler.some(o => puanlar?.[o.id] !== dagitim[o.id])
}

/** Temrinle aynı kurallar: R ve İ katılmaz; D'de puan varsa o puan, yoksa 0. Yazılıda G: 0. */
export function perfSonucu(c: Cizelge, ogrenciId: string): number | null {
  const kod = c.kodlar?.[ogrenciId]
  if (kod === 'G') return 0
  if (kod && kod !== 'D') return null
  return perfToplami(tumSorular(c), c.puanlar[ogrenciId]) ?? (kod === 'D' ? 0 : null)
}

/** Sınıfın ve BEP öğrencilerinin soruları; öğrencinin puanı yalnız kendi sorularında olur. */
export const tumSorular = (c: Cizelge) => (c.bepOlcutler?.length ? [...c.olcutler, ...c.bepOlcutler] : c.olcutler)

/** Öğrencinin cevapladığı sorular: BEP öğrencisinde BEP soruları. */
export const ogrencininSorulari = (c: Cizelge, o: { bep?: boolean }) => (o.bep ? c.bepOlcutler ?? [] : c.olcutler)

/** Tüm ölçüt ve kazanım puanlarının toplamı 100 olmalıdır. */
export const yuzMu = (olcutler: Olcut[]) => enYuksek(olcutler) === 100

/** Not listesinde gösterilecek metin: puan ya da kod. */
export function cizelgeMetni(c: Cizelge | undefined, ogrenciId: string): string {
  if (!c) return ''
  const kod = c.kodlar?.[ogrenciId]
  const sonuc = perfSonucu(c, ogrenciId)
  const puan = sonuc === null ? '' : sonuc.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
  if (!kod) return puan
  return kod === 'D' && sonuc ? `${puan} (D)` : kod
}

/** Yazılı notu: kazanım bazlı girildiyse sorulardan, değilse elle girilen değerden. */
export function yaziliNotu(ders: Ders, ogrenciId: string, yazili: Yazili): number | null {
  const sinav = ders.sinavlar?.[yazili]
  return sinav ? perfSonucu(sinav, ogrenciId) : degerPuani(ders.notlar[ogrenciId]?.[yazili])
}

/** Yeni ölçüt ya da sorunun hazır puanı: 10, 100'e daha az kaldıysa kalan. */
export const yeniPuan = (olcutler: Olcut[]) => Math.min(10, Math.max(0, yuvarla(100 - enYuksek(olcutler))))

export const digerHedef = (h: PerfCizelge['hedef']) => (h === 'p1' ? 'p2' : 'p1')

const cizelge = (ders: Ders, hedef: 'p1' | 'p2') => Object.values(ders.performans ?? {}).find(x => x.hedef === hedef)

/** 1. ya da 2. performans notu yalnız çizelgeden gelir. */
export function performansNotu(ders: Ders, ogrenciId: string, hedef: 'p1' | 'p2'): number | null {
  const c = cizelge(ders, hedef)
  return c ? perfSonucu(c, ogrenciId) : null
}

export const performansMetni = (ders: Ders, ogrenciId: string, hedef: 'p1' | 'p2') =>
  cizelgeMetni(cizelge(ders, hedef), ogrenciId)

const olcutler = (on: string, liste: [string, number][]): Olcut[] => liste.map(([ad, puan], i) => ({ id: `${on}${i}`, ad, puan }))

/** Örnek Excel çizelgelerindeki ölçütler; her derste değiştirilebilir. */
export const varsayilanCizelge: Record<PerfTuru, PerfCizelge> = {
  dersIci: {
    hedef: 'p2',
    puanlar: {},
    olcutler: olcutler('di', [
      ['Okula düzenli olarak devam eder ve derslere hep vaktinde gelme', 5],
      ['Ders araç ve gereçleriyle derse katılma', 10],
      ['Verilen ödevleri zamanında yapma', 10],
      ['Okul ve atölye kurallarına uyma', 5],
      ['Okul ve atölye kıyafet kurallarına uyma', 5],
      ['Okul araç ve gereçlerine sahip çıkma ve koruma', 5],
      ['Genel görgü ve ahlak kurallarına uyma', 5],
      ['Verilen sorumlulukları yerine getirme', 5],
      ['Derse hazırlıklı gelme ve derse etkili katılma', 50],
    ]),
  },
  uygulama: {
    hedef: 'p1',
    puanlar: {},
    olcutler: olcutler('pu', [
      ['Proje için gerekli el aletleri ve önlüğü iş yapım süresinde devamlı getirmesi', 10],
      ['Devre elemanlarının düzgün yerleştirilmesi', 10],
      ['Devrenin düzgün lehimlenmesi', 15],
      ['Devrenin istenilen özellikte çalışması', 15],
      ['Raporda istenilen konuların tam yazılması', 5],
      ['Raporun düzgün yazı ile yazılması', 8],
      ['Çizimlerin cetvel ile kurallara uygun çizilmesi', 7],
      ['Raporda kapak ve kaynakça hazırlanması', 5],
      ['Projeyi yaparken atölye ve iş güvenliği kurallarına uyma', 15],
      ['Raporun zamanında teslim edilmesi', 5],
      ['Devrenin zamanında teslim edilmesi', 5],
    ]),
  },
}
