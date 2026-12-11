// Bağlam ayrı ve bağımsız bir dosyada durur: kod canlı güncellenirken yeniden oluşturulursa
// açık ekranın araç düğmeleri (arama, yazdır, kaydet) kaybolur.
import { createContext } from 'react'

/** Sayfa başlığı ve araç çubuğunda açık ekranın doldurduğu yerler. */
/** tamBaslik ve tamSon: tam ekranda araç çubuğunda listenin başlığı/gezinmesi ve "Tam ekrandan çık" düğmesi. */
export interface Yerler { durum: HTMLElement | null; araclar: HTMLElement | null; tamBaslik?: HTMLElement | null; tamSon?: HTMLElement | null }
export const YerlerBaglami = createContext<Yerler>({ durum: null, araclar: null })

/** Listenin tüm pencereyi kaplaması. Çizelge yeniden kurulsa da (Geri al) açık kalsın diye üstte tutulur. */
export const TamEkranBaglami = createContext<{ tam: boolean; ayarla: (tam: boolean) => void }>({ tam: false, ayarla: () => {} })

/** Çıktı ekranında yazılan diğer ders öğretmenlerini derse kaydeder. */
export const OgretmenBaglami = createContext<(dersId: string, adlar: string[]) => void>(() => {})
