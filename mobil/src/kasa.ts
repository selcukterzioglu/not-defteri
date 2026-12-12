// Android'deki saklama (KasaPlugin.java). Tarayıcıda geliştirirken localStorage kullanılır.
import { Capacitor, registerPlugin } from '@capacitor/core'

interface Kasa {
  oku(s: { ad: string }): Promise<{ metin?: string }>
  yaz(s: { ad: string; metin: string }): Promise<void>
  sil(s: { ad: string }): Promise<void>
  anahtarSakla(s: { anahtar: string }): Promise<void>
  anahtarAl(): Promise<{ anahtar?: string }>
  /** tur: dosyanın MIME türü; verilmezse zip. */
  dosyaKaydet(s: { ad: string; icerik: string; tur?: string }): Promise<{ kaydedildi: boolean }>
  gecicileriSil(): Promise<void>
  /** Ekrandaki sayfanın yazdırma görünümünü PDF'e çevirmek için yazdırma penceresini açar. */
  yazdir(s: { ad: string }): Promise<void>
}

const tarayici: Kasa = {
  oku: async ({ ad }) => ({ metin: localStorage.getItem(`nd-${ad}`) ?? undefined }),
  yaz: async ({ ad, metin }) => localStorage.setItem(`nd-${ad}`, metin),
  sil: async ({ ad }) => localStorage.removeItem(`nd-${ad}`),
  anahtarSakla: async ({ anahtar }) => localStorage.setItem('nd-anahtar', anahtar),
  anahtarAl: async () => ({ anahtar: localStorage.getItem('nd-anahtar') || undefined }),
  gecicileriSil: async () => {},
  yazdir: async () => window.print(),
  async dosyaKaydet({ ad, icerik, tur = 'application/zip' }) {
    const bag = document.createElement('a')
    bag.href = `data:${tur};base64,${icerik}`
    bag.download = ad
    bag.click()
    return { kaydedildi: true }
  },
}

export const kasa = Capacitor.isNativePlatform() ? registerPlugin<Kasa>('Kasa') : tarayici
