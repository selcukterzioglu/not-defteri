// OYSS "Analiz ve Raporlama Ekranları Kullanım Rehberi"ndeki raporların hesapları.
import type { Cizelge } from './model'
import { perfToplami } from './performans'

/** Rehberde sınır değerleri yazmadığı için uygulamanın kabulleri. */
export const SINIRLAR = { yuksek: 75, orta: 50, kolay: 0.7, ortaGucluk: 0.4 }

export type Duzey = 'Yüksek' | 'Orta' | 'Düşük'
export const duzey = (yuzde: number): Duzey => (yuzde >= SINIRLAR.yuksek ? 'Yüksek' : yuzde >= SINIRLAR.orta ? 'Orta' : 'Düşük')
export const gucluk = (p: number) => (p >= SINIRLAR.kolay ? 'Kolay' : p >= SINIRLAR.ortaGucluk ? 'Orta' : 'Zor')

/** Rehberdeki öğrenci raporu metinleri. */
export const ONERI: Record<Duzey, string> = {
  Yüksek: 'Bu öğrenme çıktısına yönelik beklenen başarı düzeyine ulaştın. Edindiğin bilgi ve becerileri farklı durumlarda kullanarak yetkinliğini geliştirebilirsin.',
  Orta: 'Bu öğrenme çıktısına yönelik temel becerileri sergiledin. Eksiklerine ve gelişime açık yönlerine odaklanarak başarını artırabilirsin.',
  Düşük: 'Bu öğrenme çıktısıyla ilgili eksiklerini gözden geçirip daha çok çalışarak kendini geliştirebilirsin.',
}

/** Sınava giren: G işaretli olmayan ve en az bir soru puanı olan öğrenci. */
export function katildi(s: Cizelge, ogrenciId: string) {
  return s.kodlar?.[ogrenciId] !== 'G' && perfToplami(s.olcutler, s.puanlar[ogrenciId]) !== null
}

const ort = (d: number[]) => (d.length ? d.reduce((a, b) => a + b, 0) / d.length : null)
/** Sınava giren öğrencinin boş sorusu 0 sayılır. */
const puan = (s: Cizelge, ogrenciId: string, soruId: string) => s.puanlar[ogrenciId]?.[soruId] ?? 0

/** Madde güçlüğü: sorunun sınıf ortalaması / en yüksek puanı (0-1). */
export function maddeGucluk(s: Cizelge, katilan: string[], soruId: string): number | null {
  const soru = s.olcutler.find(o => o.id === soruId)
  const o = ort(katilan.map(id => puan(s, id, soruId)))
  return soru && soru.puan > 0 && o !== null ? o / soru.puan : null
}

export function istatistik(s: Cizelge, katilan: string[]) {
  const toplamlar = katilan.map(id => perfToplami(s.olcutler, s.puanlar[id]) ?? 0)
  if (!toplamlar.length) return null
  return {
    ortalama: ort(toplamlar)!,
    enDusuk: Math.min(...toplamlar),
    enYuksek: Math.max(...toplamlar),
    basariYuzdesi: (100 * toplamlar.filter(t => t >= 50).length) / toplamlar.length,
    /** 0-10, 10-20 … 90-100; alt sınır aralığa dahildir, 100 son aralıktadır. */
    dagilim: Array.from({ length: 10 }, (_, i) => toplamlar.filter(t => Math.min(9, Math.floor(t / 10)) === i).length),
  }
}

/** "FB.6.1.1. Metin" biçiminde yazılmış kazanımın kodunu ayırır. */
export function kodAyir(ad: string): { kod: string; metin: string } {
  const e = ad.trim().match(/^([A-ZÇĞİÖŞÜ]{1,8}(?:\.[A-ZÇĞİÖŞÜ0-9]+)+\.?)\s+(.+)$/s)
  return e ? { kod: e[1], metin: e[2] } : { kod: '', metin: ad.trim() }
}

/** Aynı öğrenme çıktısını ölçen soruları birleştirir; verilen öğrenciler için başarıyı hesaplar. */
export function ciktiAnalizi(s: Cizelge, ogrenciler: string[]) {
  const gruplar = new Map<string, Cizelge['olcutler']>()
  for (const soru of s.olcutler) {
    const ad = soru.ad.trim().replace(/\s+/g, ' ')
    gruplar.set(ad, [...(gruplar.get(ad) ?? []), soru])
  }
  return [...gruplar].map(([ad, sorular]) => {
    const enFazla = sorular.reduce((a, o) => a + o.puan, 0)
    const alinan = ort(ogrenciler.map(id => sorular.reduce((a, o) => a + puan(s, id, o.id), 0)))
    return { ad, soruSayisi: sorular.length, enFazla, alinan, yuzde: alinan !== null && enFazla ? (100 * alinan) / enFazla : null }
  })
}
