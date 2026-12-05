import type { Veri } from './model'
import type { Kilit } from './sifre'
import { yedekAdi, yedekPaketle } from './yedek'

/** Yedeği şifreli zip olarak indirir, dosya adını döndürür. */
export async function yedekIndir(veri: Veri, kilit: Kilit) {
  const adres = URL.createObjectURL(new Blob([await yedekPaketle(veri, kilit)], { type: 'application/zip' }))
  const bag = document.createElement('a')
  bag.href = adres
  bag.download = yedekAdi(veri)
  bag.click()
  // İndirme başlamadan adres geri alınmasın
  setTimeout(() => URL.revokeObjectURL(adres), 1000)
  return bag.download
}
