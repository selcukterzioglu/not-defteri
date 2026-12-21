import { bilgiVer } from './ileti'
import { Fragment, useContext, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Ayarlar, Ders, Sinif } from './model'
import { raporIndir } from './raporXlsx'
import { Simge } from './Simge'
import { OgretmenBaglami } from './yerler'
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

/**
 * Çıktıdaki imza alanları isteğe bağlıdır; her önizleme kapalı açılır. Meslek derslerinde
 * 3 öğretmene kadar yazılabilir.
 */
export function useImzalar(ayarlar: Ayarlar, ders?: Ders) {
  const meslek = !!ders && !ders.kultur
  const [secili, setSecili] = useState([false, false, false])
  const [mudur, setMudur] = useState(false)
  const kaydet = useContext(OgretmenBaglami)
  // Salt okunur derste kayıt değişmez; yazılan adlar yine de bu çıktıda görünür
  const [diger, setDiger] = useState(() => [0, 1].map(i => ders?.digerOgretmenler?.[i] ?? ''))
  const sec = (i: number, acik: boolean) => setSecili(s => s.map((eski, j) => (j === i ? acik : eski)))
  function yaz(i: number, ad: string) {
    const yeni = diger.map((eski, j) => (j === i - 1 ? ad : eski))
    setDiger(yeni)
    sec(i, !!ad.trim())
    kaydet(ders!.id, yeni)
  }
  const adlar = [ayarlar.ogretmen, ...(meslek ? diger : [])]
  const ogretmenler = adlar.filter((_, i) => secili[i])

  const satir = (etiket: string, acik: boolean, degistir: (a: boolean) => void, kisi: ReactNode) => (
    <div className="imza-satiri" key={etiket}>
      <label><input type="checkbox" role="switch" checked={acik} onChange={e => degistir(e.target.checked)} /> {etiket}</label>
      {kisi}
    </div>
  )
  const kayitli = (ad: string) => (ad ? <span>{ad}</span> : <small className="ipucu">Ayarlar'da boş</small>)
  const alan = (kisi: string, unvan: string) => <div>{kisi}<br />{unvan}<br /><br />İmza</div>
  return {
    secenekler: (
      <div className="imza-secenekleri">
        {adlar.map((ad, i) => satir(i === 0 ? 'Ders Öğretmeni' : `${i + 1}. öğretmen`, secili[i], a => sec(i, a),
          i === 0 ? kayitli(ad)
            : <input aria-label={`${i + 1}. öğretmenin adı`} value={ad} maxLength={60} placeholder="Adı soyadı" onChange={e => yaz(i, e.target.value)} />))}
        {satir('Müdür', mudur, setMudur, kayitli(ayarlar.mudur))}
      </div>
    ),
    // Tek alan seçilse de öğretmen solda, müdür sağda kalır
    imzalar: (ogretmenler.length > 0 || mudur) && (
      <div className="imzalar">
        {ogretmenler.length ? ogretmenler.map((ad, i) => <Fragment key={i}>{alan(ad, 'Ders Öğretmeni')}</Fragment>) : <div />}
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
  const { secenekler, imzalar } = useImzalar(baslik.ayarlar, baslik.ders)
  const rapor = useRef<HTMLDivElement>(null)
  return (
    <>
      <style>{`@media print { @page { size: A4 ${yon}; margin: 10mm; } }`}</style>
      <div className="cikti-araclari kart yazdirma-disi">
        <div className="satir">
          <button className="geri-dugmesi" onClick={kapat}>← Geri</button>
          <label>Sayfa{' '}
            <select value={yon} onChange={e => setYon(e.target.value)}>
              <option value="portrait">A4 dikey</option>
              <option value="landscape">A4 yatay</option>
            </select>
          </label>
          <button className="kaydet" onClick={() => window.print()}>Yazdır / PDF kaydet</button>
          <button onClick={() => raporIndir(rapor.current!, [baslik.sinif.ad, baslik.ders?.ad, baslik.baslik].filter(Boolean).join(' '), yon === 'landscape')}>
            <Simge ad="indir" /> Excel indir
          </button>
        </div>
        {secenekler}
      </div>
      <div ref={rapor} className={`rapor ${yon === 'landscape' ? 'yatay' : ''}`}>
      <RaporBaslik {...baslik} />
      <div className="kaydir">
        {/* Öğrenci sütunlarından başka sütun yoksa genişlik olağan dağılır */}
        <table className={sutunlar.length > OGRENCI_SUTUNLARI.length ? 'genis cizelge' : 'genis'}
          style={{ '--pay': `${100 / Math.max(1, sutunlar.length - OGRENCI_SUTUNLARI.length)}%` } as CSSProperties}>
          <thead>
            <tr>
              {sutunlar.map((s, i) => (
                <th key={i} className={[s.sol && 'metin', i < OGRENCI_SUTUNLARI.length && 'dar'].filter(Boolean).join(' ')}>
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
    </>
  )
}

export const OGRENCI_SUTUNLARI: Sutun[] = [{ ad: 'Sıra' }, { ad: 'No' }, { ad: 'Ad Soyad', sol: true }]
/** `ayrilanlarsiz`: ayrılan öğrenciler listeye alınmaz, sıra numaraları kalanlara göre verilir. */
export const ogrenciHucreleri = (sinif: Sinif, ayrilanlarsiz = false) => ogrenciSirasi(sinif).filter(o => !ayrilanlarsiz || !o.ayrildi).map((o, i) => ({
  o, hucreler: [i + 1, o.no, o.ayrildi ? `${o.ad}\n(ayrıldı: ${tarihMetni(o.ayrildi)})` : o.ad] as (string | number)[],
}))
