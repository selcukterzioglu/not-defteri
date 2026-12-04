import type { Veri } from './model'
import { sifrele, type Kilit } from './sifre'
import { yedekAdi, yedekMetni } from './yedek'

/** Yedek dosyasını indirir, dosya adını döndürür. Şifreli kullanıcının yedeği de şifrelidir. */
export async function yedekIndir(veri: Veri, kilit?: Kilit) {
  const metin = kilit ? await sifrele(kilit, yedekMetni(veri)) : yedekMetni(veri)
  const adres = URL.createObjectURL(new Blob([metin], { type: 'application/json' }))
  const bag = document.createElement('a')
  bag.href = adres
  bag.download = yedekAdi(veri)
  bag.click()
  // İndirme başlamadan adres geri alınmasın
  setTimeout(() => URL.revokeObjectURL(adres), 1000)
  return bag.download
}
