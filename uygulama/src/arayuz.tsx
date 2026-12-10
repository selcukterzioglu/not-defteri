// Ekranların ortak görünüm parçaları.
import { createContext, Fragment, useContext, useState } from 'react'
import { createPortal } from 'react-dom'
import { bicimle, GECME_NOTU, donemNotu, sinifOzeti } from './hesap'
import type { Ders, Ogrenci, Sinif } from './model'
import { Simge } from './Simge'
import { YazdirDugmesi } from './Yazdirma'
import { YerlerBaglami } from './yerler'
import { ogrenciSirasi, siniftakiler, tarihMetni } from './yil'

interface Taslak { degisti: boolean; kaydedildi: boolean; kaydet: () => void; vazgec: () => void }

/** Açık ekranın arama, geri al, yazdır ve kaydet düğmeleri. */
export function Araclar({ taslak, kaydet, kilitli, yazdir, arama }: {
  taslak?: Taslak; kaydet?: () => void; kilitli?: boolean; yazdir?: () => void; arama?: React.ReactNode
}) {
  const yer = useContext(YerlerBaglami)
  const yazilabilir = taslak && !kilitli
  return (
    <>
      {yer.durum && yazilabilir && createPortal(
        <span role="status" className={taslak.degisti ? 'durum bekliyor' : taslak.kaydedildi ? 'durum tamamlandi' : ''}>
          {taslak.degisti ? 'Kaydedilmemiş değişiklikler' : taslak.kaydedildi ? '✓ Kaydedildi' : ''}
        </span>, yer.durum)}
      {yer.araclar && createPortal(
        <>
          {arama}
          {yazilabilir && <button aria-label="Değişiklikleri geri al" title="Değişiklikleri geri al" onClick={taslak.vazgec} disabled={!taslak.degisti}><Simge ad="gerial" /> <span className="geri-al-yazisi">Geri al</span></button>}
          {yazdir && <YazdirDugmesi degisti={taslak?.degisti} ac={yazdir}><Simge ad="yazdir" /> Yazdır</YazdirDugmesi>}
          {yazilabilir && <button className="kaydet" onClick={kaydet ?? taslak.kaydet}><Simge ad="kaydet" /> Kaydet</button>}
        </>, yer.araclar)}
    </>
  )
}

const kucuk = (s: string) => s.toLocaleLowerCase('tr')

/** Aramada satırlar kaldırılmaz, gizlenir: yarım ya da hatalı giriş kaybolmasın. */
export function useArama() {
  const [aranan, setAranan] = useState('')
  return {
    gizli: (o: Ogrenci) => !kucuk(`${o.no} ${o.ad}`).includes(kucuk(aranan.trim())),
    kutu: (
      <label className="arama">
        <Simge ad="ara" />
        <input type="search" aria-label="Öğrenci ara" placeholder="Ara..." title="Ad ya da okul numarasıyla ara" value={aranan} onChange={e => setAranan(e.target.value)} />
      </label>
    ),
  }
}

/** Ekranda bir öğrencinin adından profilini açar; sağlanmadığı yerde ad düz yazıdır. */
export const ProfilAc = createContext<((ogrenciId: string) => void) | undefined>(undefined)

const basHarfler = (ad: string) => {
  const k = ad.trim().split(/\s+/)
  return ((k[0]?.[0] ?? '') + (k.length > 1 ? k[k.length - 1][0] : '')).toLocaleUpperCase('tr')
}

export const Avatar = ({ o }: { o: Ogrenci }) => o.foto
  ? <img className="avatar" src={o.foto} alt="" />
  : <span className="avatar" aria-hidden="true">{basHarfler(o.ad)}</span>

export function OgrenciAdi({ o }: { o: Ogrenci }) {
  const profilAc = useContext(ProfilAc)
  const ad = <><Avatar o={o} />{o.ad}</>
  return (
    <td className="ad ayrac">
      {/* Sekme tuşuyla puan hücreleri arasında gezerken ada uğranmaz */}
      {profilAc ? <button className="ad-dugmesi" tabIndex={-1} title="Öğrenci profili" onClick={() => profilAc(o.id)}>{ad}</button> : ad}
      {/* Göze batmasın diye yalnız adla aynı renkte bir nokta; ne olduğu üzerine gelince ve ekran okuyucuda söylenir */}
      {o.bep && <span className="bep-isareti" title="BEP / kaynaştırma öğrencisi"><span className="gizli-metin">BEP öğrencisi</span></span>}
      {o.ayrildi && <small className="ayrildi">Ayrıldı: {tarihMetni(o.ayrildi)}</small>}
    </td>
  )
}

/** Tablo satırları: ayrılan öğrenciler altta ayrı bir başlıkla gösterilir. */
export function OgrenciSatirlari({ sinif, sutun, satir }: { sinif: Sinif; sutun: number; satir: (o: Ogrenci, sira: number) => React.ReactNode }) {
  const liste = ogrenciSirasi(sinif)
  return liste.map((o, i) => (
    <Fragment key={o.id}>
      {o.ayrildi && !liste[i - 1]?.ayrildi && <tr className="ayrilan-basligi"><th colSpan={sutun}><span>Ayrılan öğrenciler</span></th></tr>}
      {satir(o, i)}
    </Fragment>
  ))
}

export const Rozet = ({ not, mavi }: { not: number | null; mavi?: boolean }) =>
  not === null ? <span className="yok">—</span>
    : <span className={`rozet ${not < GECME_NOTU ? 'dusuk' : mavi ? 'mavi' : ''}`}>{bicimle(not)}</span>

export function OzetKartlari({ ders, sinif }: { ders: Ders; sinif: Sinif }) {
  const ozet = sinifOzeti(siniftakiler(sinif).map(o => donemNotu(ders, o.id)))
  return (
    <div className="ozet-kartlari">
      <div className="ozet-kart"><small>Sınıf ort.</small><strong>{ozet.ortalama === null ? '–' : ozet.ortalama.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</strong></div>
      <div className="ozet-kart gecen"><small>Geçen</small><strong>{ozet.gecen} / {ozet.sayi}</strong></div>
      <div className="ozet-kart kalan"><small>Baraj altı</small><strong>{ozet.kalan} / {ozet.sayi}</strong></div>
    </div>
  )
}

export function SayfaBasligi({ baslik, aciklama, children }: { baslik: string; aciklama: string; children?: React.ReactNode }) {
  return (
    <div className="sayfa-basligi yazdirma-disi">
      <div><h1>{baslik}</h1><p>{aciklama}</p></div>
      {children}
    </div>
  )
}
