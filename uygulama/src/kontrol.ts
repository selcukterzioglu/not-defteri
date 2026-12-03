import type { KontrolCizelgesi, Ogrenci } from './model'

export const KONTROL_TURLERI: [KontrolCizelgesi['tur'], string][] = [['onay', 'Onay kutusu'], ['metin', 'Metin']]

/** Sınıftaki öğrencilerden kaçının değeri girilmiş. */
export const doluSayisi = (c: KontrolCizelgesi, ogrenciler: Ogrenci[]) => ogrenciler.filter(o => c.degerler[o.id] !== undefined).length

/** Boş metin ve kaldırılan onay kayıtta tutulmaz. */
export function degerYaz(c: KontrolCizelgesi, ogrenciId: string, deger: boolean | string) {
  if (deger === false || deger === '') delete c.degerler[ogrenciId]
  else c.degerler[ogrenciId] = deger
}

export const degerMetni = (c: KontrolCizelgesi, ogrenciId: string) => {
  const d = c.degerler[ogrenciId]
  return d === true ? '✓' : d ?? ''
}
