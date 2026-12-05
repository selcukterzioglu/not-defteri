import { bilgiVer } from './ileti'
import { useState, type ReactNode } from 'react'
import type { Ayarlar, Ders, Sinif } from './model'
import { ogrenciSirasi, tarihMetni } from './yil'

export function RaporBaslik({ ayarlar, ders, sinif, ustBilgi, baslik }: {
  ayarlar: Ayarlar; ders?: Ders; sinif: Sinif; ustBilgi?: string; baslik: string
}) {
  return (
    <div className="rapor-baslik">
      <strong>{ayarlar.okul}</strong>
      {ders && <div>{ders.yil} Eğitim Öğretim Yılı · {ustBilgi ?? `${ders.donem}. Dönem`}</div>}
      <div>{sinif.ad}{ders && ` · ${ders.ad}`}</div>
      <h3>{baslik}</h3>
    </div>
  )
}

/** Çıktıdaki imza alanları isteğe bağlıdır; her önizleme kapalı açılır. */
export function useImzalar(ayarlar: Ayarlar) {
  const [ogretmen, setOgretmen] = useState(false)
  const [mudur, setMudur] = useState(false)
  const kutu = (ad: string, acik: boolean, sec: (a: boolean) => void, kisi: string) => (
    <label>
      <input type="checkbox" role="switch" checked={acik} onChange={e => sec(e.target.checked)} /> {ad}
      {acik && !kisi && <small className="ipucu"> (ad Ayarlar'da boş)</small>}
    </label>
  )
  const alan = (kisi: string, unvan: string) => <div>{kisi}<br />{unvan}<br /><br />İmza</div>
  return {
    secenekler: (
      <>
        {kutu('Öğretmen adı ekle', ogretmen, setOgretmen, ayarlar.ogretmen)}
        {kutu('Müdür adı ekle', mudur, setMudur, ayarlar.mudur)}
      </>
    ),
    // Tek alan seçilse de öğretmen solda, müdür sağda kalır
    imzalar: (ogretmen || mudur) && (
      <div className="imzalar">
        {ogretmen ? alan(ayarlar.ogretmen, 'Ders Öğretmeni') : <div />}
        {mudur ? alan(ayarlar.mudur, 'Okul Müdürü') : <div />}
      </div>
    ),
  }
}

/** Kaydedilmemiş değişiklik varken çıktı alınmaz: kâğıt ile kayıt aynı olmalı. */
export function YazdirDugmesi({ degisti, ac, children = 'Yazdır' }: { degisti?: boolean; ac: () => void; children?: ReactNode }) {
  return (
    <button onClick={() => (degisti ? void bilgiVer('Yazdırmadan önce kaydedin ya da değişiklikleri geri alın.') : ac())}>
      {children}
    </button>
  )
}

export interface Sutun {
  ad: string
  alt?: string | number
  /** Uzun başlıklar dikey yazılır. */
  dik?: boolean
  sol?: boolean
}

export function CizelgeOnizleme({ sutunlar, satirlar, ek, kapat, ...baslik }: {
  ayarlar: Ayarlar; ders?: Ders; sinif: Sinif; baslik: string
  sutunlar: Sutun[]
  satirlar: (string | number)[][]
  ek?: ReactNode
  kapat: () => void
}) {
  const [yon, setYon] = useState(sutunlar.length > 10 ? 'landscape' : 'portrait')
  const { secenekler, imzalar } = useImzalar(baslik.ayarlar)
  return (
    <div className={`rapor ${yon === 'landscape' ? 'yatay' : ''}`}>
      <style>{`@media print { @page { size: A4 ${yon}; margin: 10mm; } }`}</style>
      <div className="satir yazdirma-disi">
        <button onClick={kapat}>← Geri</button>
        <label>Sayfa{' '}
          <select value={yon} onChange={e => setYon(e.target.value)}>
            <option value="portrait">A4 dikey</option>
            <option value="landscape">A4 yatay</option>
          </select>
        </label>
        {secenekler}
        <button className="kaydet" onClick={() => window.print()}>Yazdır / PDF kaydet</button>
      </div>
      <RaporBaslik {...baslik} />
      <div className="kaydir">
        <table className="genis">
          <thead>
            <tr>
              {sutunlar.map((s, i) => (
                <th key={i} className={s.sol ? 'metin' : ''}>
                  {s.dik ? <span className="dik">{s.ad}</span> : s.ad}
                  {s.alt !== undefined && <><br /><small>{s.alt}</small></>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {satirlar.map((satir, i) => (
              <tr key={i}>{satir.map((h, j) => <td key={j} className={sutunlar[j].sol ? 'metin' : ''}>{h}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {ek}
      {imzalar}
    </div>
  )
}

export const OGRENCI_SUTUNLARI: Sutun[] = [{ ad: 'Sıra' }, { ad: 'No' }, { ad: 'Ad Soyad', sol: true }]
export const ogrenciHucreleri = (sinif: Sinif) => ogrenciSirasi(sinif).map((o, i) => ({
  o, hucreler: [i + 1, o.no, o.ayrildi ? `${o.ad} (ayrıldı: ${tarihMetni(o.ayrildi)})` : o.ad] as (string | number)[],
}))
