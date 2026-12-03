// Devamsızlık ve malzeme işaretleri.
import type { Ders, DevamKodu, Veri } from './model'

export const STANDART_KODLAR: DevamKodu[] = [
  { harf: 'D', ad: 'Devamsız' }, { harf: 'G', ad: 'Geç' }, { harf: 'R', ad: 'Raporlu' },
  { harf: 'İ', ad: 'İzinli' }, { harf: 'F', ad: 'Faaliyet' },
]

/** Standartlar ve öğretmenin kendi tanımladıkları. */
export const devamKodlari = (veri: Veri) => [...STANDART_KODLAR, ...(veri.devamKodlari ?? [])]

export const harfDuzelt = (harf: string) => harf.trim().toLocaleUpperCase('tr')

/** Yeni işaret için hata metni; uygunsa boş. */
export function kodHatasi(veri: Veri, harf: string, ad: string) {
  const h = harfDuzelt(harf)
  if (!/^\p{L}{1,2}$/u.test(h)) return 'İşaret bir ya da iki harf olmalı.'
  if (devamKodlari(veri).some(k => k.harf === h)) return `${h} işareti zaten var.`
  return ad.trim() ? '' : 'Açıklama yazın.'
}

/** İşareti ekler ya da kaldırır; sıra tanım sırasıdır. */
export function isaretle(secili: string[], harf: string, sira: DevamKodu[]) {
  const yeni = secili.includes(harf) ? secili.filter(h => h !== harf) : [...secili, harf]
  const yer = (h: string) => sira.findIndex(k => k.harf === h)
  return yeni.sort((a, b) => yer(a) - yer(b))
}

/** Öğrencinin dönem boyunca aldığı işaretlerin sayıları. */
export function devamToplami(ders: Ders, ogrenciId: string, kapali: (tarih: string) => boolean = () => false) {
  const toplam: Record<string, number> = {}
  for (const [, gun] of Object.entries(ders.devam ?? {}).filter(([tarih]) => !kapali(tarih))) {
    for (const h of gun[ogrenciId] ?? []) toplam[h] = (toplam[h] ?? 0) + 1
  }
  return toplam
}

export const kodKullaniliyor = (veri: Veri, harf: string) =>
  veri.dersler.some(d => Object.values(d.devam ?? {}).some(gun => Object.values(gun).some(l => l.includes(harf))))
