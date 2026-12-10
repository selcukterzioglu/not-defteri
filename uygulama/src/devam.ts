// Haftalık çizelgelerin (devamsızlık ve malzeme, temizlik) işaretleri.
import type { Ders, DevamKodu, Veri } from './model'

export const STANDART_KODLAR: DevamKodu[] = [
  { harf: 'D', ad: 'Devamsız' }, { harf: 'G', ad: 'Geç' }, { harf: 'R', ad: 'Raporlu' },
  { harf: 'İ', ad: 'İzinli' }, { harf: 'F', ad: 'Faaliyet' },
]

export type Tur = 'devam' | 'temizlik'

/** Temizlik görevi tanımlanmamışken tek tıkla yüklenebilen liste. */
export const VARSAYILAN_GOREVLER: DevamKodu[] = [{ harf: 'M', ad: 'Masa' }, { harf: 'S', ad: 'Süpürge' }]

/** Öğretmenin tanımlarının tutulduğu alan. */
export const KOD_ALANI = { devam: 'devamKodlari', temizlik: 'temizlikKodlari' } as const

/** Devamsızlıkta standartlar ve öğretmeninkiler; temizlikte yalnız öğretmeninkiler. */
export const cizelgeKodlari = (veri: Veri, tur: Tur = 'devam') => [...(tur === 'devam' ? STANDART_KODLAR : []), ...(veri[KOD_ALANI[tur]] ?? [])]

export const harfDuzelt = (harf: string) => harf.trim().toLocaleUpperCase('tr')

/** Yeni işaret için hata metni; uygunsa boş. */
export function kodHatasi(veri: Veri, harf: string, ad: string, tur: Tur = 'devam') {
  const h = harfDuzelt(harf)
  if (!/^\p{L}{1,2}$/u.test(h)) return 'İşaret bir ya da iki harf olmalı.'
  if (cizelgeKodlari(veri, tur).some(k => k.harf === h)) return `${h} işareti zaten var.`
  return ad.trim() ? '' : 'Açıklama yazın.'
}

/** İşareti ekler ya da kaldırır; sıra tanım sırasıdır. */
export function isaretle(secili: string[], harf: string, sira: DevamKodu[]) {
  const yeni = secili.includes(harf) ? secili.filter(h => h !== harf) : [...secili, harf]
  const yer = (h: string) => sira.findIndex(k => k.harf === h)
  return yeni.sort((a, b) => yer(a) - yer(b))
}

/** Öğrencinin dönem boyunca aldığı işaretlerin sayıları. */
export function isaretToplami(ders: Ders, ogrenciId: string, kapali: (tarih: string) => boolean = () => false, tur: Tur = 'devam') {
  const toplam: Record<string, number> = {}
  for (const [, gun] of Object.entries(ders[tur] ?? {}).filter(([tarih]) => !kapali(tarih))) {
    for (const h of gun[ogrenciId] ?? []) toplam[h] = (toplam[h] ?? 0) + 1
  }
  return toplam
}

export const kodKullaniliyor = (veri: Veri, harf: string, tur: Tur = 'devam') =>
  veri.dersler.some(d => Object.values(d[tur] ?? {}).some(gun => Object.values(gun).some(l => l.includes(harf))))

const gelmedi = (ders: Pick<Ders, 'devam'>, tarih: string, ogrenciId: string) => !!ders.devam?.[tarih]?.[ogrenciId]?.includes('D')

/**
 * Tarihli temrinde, devamsızlık çizelgesinde o gün D işaretli öğrenci Devamsız (D) yazılır. Yalnız değişen
 * işaretlere bakılır: D yeni konduysa ya da temrinin tarihi yeni girildiyse yazılır, öğretmenin elle
 * değiştirdiği kod sonraki kayıtlarda yeniden yazılmaz. D kalkınca (ya da tarih değişince) puanı
 * girilmemiş D de kalkar. Tarihsiz temrinde kod öğretmence elle girilir.
 */
export function temrinDevamsizlari(yeni: Ders, eski: Ders | undefined) {
  for (const t of yeni.temrinler) {
    const eskiTarih = eski?.temrinler.find(x => x.id === t.id)?.tarih ?? ''
    const ogrenciler = new Set([
      ...Object.keys(yeni.devam?.[t.tarih] ?? {}),
      ...Object.keys((eski && eski.devam?.[t.tarih]) ?? {}),
      ...Object.keys((eski && eski.devam?.[eskiTarih]) ?? {}),
    ])
    for (const o of ogrenciler) {
      const simdi = !!t.tarih && gelmedi(yeni, t.tarih, o)
      const once = !!eskiTarih && !!eski && gelmedi(eski, eskiTarih, o)
      if (simdi === once) continue
      const kayitlar = (yeni.kayitlar[t.id] ??= {})
      const k = kayitlar[o]
      if (simdi) {
        if (!k?.kod) kayitlar[o] = { ...k, kod: 'D' }
      } else if (k?.kod === 'D' && k.puan === undefined && !Object.keys(k.olcut ?? {}).length) {
        delete kayitlar[o]
      }
      if (!Object.keys(kayitlar).length) delete yeni.kayitlar[t.id]
    }
  }
}
