// Verinin dosyaya yedeklenmesi ve yedekten geri yüklenmesi.
import type { Veri } from './model'
import { eskiKodlariTasi } from './tasima'
import { bugun } from './yil'

const TUR = 'not-defteri-yedek'

export const yedekMetni = (veri: Veri) => JSON.stringify({ tur: TUR, tarih: bugun(), veri }, null, 1)

export function yedekAdi(veri: Veri) {
  const ad = veri.ayarlar.ogretmen.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
  return `${TUR}${ad && `-${ad}`}-${bugun()}.json`
}

const nesne = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const liste = (x: unknown, uygun: (o: Record<string, unknown>) => boolean) => Array.isArray(x) && x.every(o => nesne(o) && uygun(o))

/** Bozuk ya da başka türden dosya mevcut verinin yerine geçmemeli. */
export function yedekCoz(metin: string): { veri: Veri; tarih: string } | undefined {
  try {
    const { tur, tarih, veri } = JSON.parse(metin)
    if (tur !== TUR || !nesne(veri) || !nesne(veri.ayarlar)) return
    if (veri.yillar !== undefined && !liste(veri.yillar, y => typeof y.ad === 'string')) return
    if (!liste(veri.siniflar, s => typeof s.id === 'string' && liste(s.ogrenciler, o => typeof o.id === 'string'))) return
    if (!liste(veri.dersler, d => typeof d.id === 'string' && typeof d.yil === 'string' && Array.isArray(d.temrinler) && nesne(d.notlar) && nesne(d.kayitlar))) return
    if (veri.planlar !== undefined && !liste(veri.planlar, p => typeof p.id === 'string' && Array.isArray(p.sutunlar) && Array.isArray(p.metinler) && liste(p.satirlar, s => Array.isArray(s.h)))) return
    return { veri: eskiKodlariTasi(veri as unknown as Veri), tarih: String(tarih ?? '') }
  } catch {
    return
  }
}
