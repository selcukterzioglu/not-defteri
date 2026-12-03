// Bağlam ayrı ve bağımsız bir dosyada durur: kod canlı güncellenirken yeniden oluşturulursa
// açık ekranın araç düğmeleri (arama, yazdır, kaydet) kaybolur.
import { createContext } from 'react'

/** Sayfa başlığı ve araç çubuğunda açık ekranın doldurduğu yerler. */
export interface Yerler { durum: HTMLElement | null; araclar: HTMLElement | null }
export const YerlerBaglami = createContext<Yerler>({ durum: null, araclar: null })
