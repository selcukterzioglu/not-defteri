// Güncelleme işlerini başlatıcı program yapar; burada yalnız ona sorulur.
import { baslaticiIstegi } from './kasa'

export type Aralik = 'acilis' | 'gunluk' | 'haftalik' | 'kapali'
export interface Yayin { surum: string; boyut: number }
export interface Bilgi { surum: string; aralik: Aralik; sonDenetim: string; yeni: Yayin | null; hata?: string }
export interface Ilerleme { asama: '' | 'indiriliyor' | 'dogrulaniyor' | 'kopyalaniyor' | 'bitti' | 'hata'; yapilan: number; toplam: number; hata?: string }

async function istek(yol: string, secenek?: RequestInit) {
  const gonder = baslaticiIstegi()
  if (!gonder) throw new Error('Güncelleme yalnız USB sürümünde yapılır.')
  return gonder(`guncelleme${yol}`, secenek)
}

export const bilgiAl = async () => await (await istek('')).json() as Bilgi
/** zorla: seçilen sıklığa bakmadan hemen sorulur. */
export const denetle = async (zorla = false) => await (await istek(`/denetle${zorla ? '?zorla=1' : ''}`, { method: 'POST' })).json() as Bilgi
export const aralikSec = async (aralik: Aralik) => void await istek('/ayar', { method: 'PUT', body: JSON.stringify({ aralik }) })
export const kur = async () => void await istek('/kur', { method: 'POST' })
export const ilerlemeAl = async () => await (await istek('/ilerleme')).json() as Ilerleme
export const yenidenBaslat = async () => void await istek('/yeniden', { method: 'POST' })

let bekle: (() => Promise<boolean>) | undefined
/** Açık oturumun bekleyen kaydını bitiren işlev; dönen işlev kaydı siler. */
export function yazmayiBekleyen(islev: () => Promise<boolean>) {
  bekle = islev
  return () => { if (bekle === islev) bekle = undefined }
}
/** false: son değişiklikler yazılamadı. */
export const yazmaBitsin = async () => bekle ? bekle() : true
