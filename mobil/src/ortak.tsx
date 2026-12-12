// Mobil ekranların ortak parçaları: simgeler, geri tuşu, onay penceresi.
import { App as Android } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect, useRef, useState, type ReactNode } from 'react'

const CIZIM = {
  ders: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
  sinif: 'M9 5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM3 20c0-4 2.500-6 6-6s6 2 6 6M16 5.500a3 3 0 0 1 0 6M17 14c2.500.500 4 2.500 4 6',
  ayar: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4',
  geri: 'M19 12H5M11 6l-6 6 6 6',
  ara: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM16 16l4 4',
  sol: 'M15 5l-7 7 7 7',
  sag: 'M9 5l7 7-7 7',
  kamera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z',
  kapat: 'M6 6l12 12M18 6L6 18',
  sil: 'M9 6h11v12H9l-6-6zM12 9l6 6M18 9l-6 6',
  onay: 'M5 12l5 5 9-10',
  kalem: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  ev: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6',
  takvim: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  kullanici: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 20c0-4 3.500-6 8-6s8 2 8 6',
  arti: 'M12 5v14M5 12h14',
  onayCizgi: 'M4 12l5 5L20 6',
  cop: 'M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
}

export const Simge = ({ ad }: { ad: keyof typeof CIZIM }) => (
  <svg className="simge" viewBox="0 0 24 24" aria-hidden="true"><path d={CIZIM[ad]} /></svg>
)

// Android geri tuşu en son açılan katmanı (pencere, panel, ekran) kapatır.
const katmanlar: { current: () => void }[] = []

if (Capacitor.isNativePlatform()) {
  Android.addListener('backButton', () => {
    const ust = katmanlar.at(-1)
    if (ust) ust.current()
    else Android.exitApp()
  })
}

export function useGeri(acik: boolean, kapat: () => void) {
  const son = useRef(kapat)
  son.current = kapat
  useEffect(() => {
    if (!acik) return
    katmanlar.push(son)
    return () => void katmanlar.splice(katmanlar.indexOf(son), 1)
  }, [acik])
}

export function Onay({ metin, evet, onEvet, onHayir }: { metin: string; evet: string; onEvet: () => void; onHayir: () => void }) {
  useGeri(true, onHayir)
  return (
    <div className="perde orta" onClick={onHayir}>
      <div className="pencere" role="alertdialog" onClick={e => e.stopPropagation()}>
        <p>{metin}</p>
        <div className="dugmeler">
          <button onClick={onHayir}>Vazgeç</button>
          <button className="ana" onClick={onEvet}>{evet}</button>
        </div>
      </div>
    </div>
  )
}

const GENIS = '(min-width: 840px)'

/** Tablet (geniş) düzeni mi. */
export function useGenis() {
  const [genis, setGenis] = useState(() => matchMedia(GENIS).matches)
  useEffect(() => {
    const m = matchMedia(GENIS)
    const dinle = () => setGenis(m.matches)
    m.addEventListener('change', dinle)
    return () => m.removeEventListener('change', dinle)
  }, [])
  return genis
}

export const Bos = ({ children }: { children: ReactNode }) => <p className="bos">{children}</p>

/** Sorulu işlemler için: `sor` evet/hayır sözü verir, `soru` ekrana konur. */
export function useSor() {
  const [soru, setSoru] = useState<{ metin: string; evet: string; yanit: (e: boolean) => void }>()
  const sor = (metin: string, evet = 'Tamam') => new Promise<boolean>(yanit => setSoru({ metin, evet, yanit }))
  const yanitla = (e: boolean) => { setSoru(undefined); soru?.yanit(e) }
  const ogesi = soru && <Onay metin={soru.metin} evet={soru.evet} onEvet={() => yanitla(true)} onHayir={() => yanitla(false)} />
  return { sor, soru: ogesi }
}

/** Başlıklı tam ekran sayfa; geri tuşu kapatır. */
export function TamEkran({ baslik, kapat, eylem, children }: { baslik: string; kapat: () => void; eylem?: ReactNode; children: ReactNode }) {
  useGeri(true, kapat)
  return (
    <div className="tam-ekran" role="dialog" aria-label={baslik}>
      <header className="ust">
        <button className="yuvarlak" aria-label="Kapat" onClick={kapat}><Simge ad="kapat" /></button>
        <div><h1>{baslik}</h1></div>
        {eylem}
      </header>
      <div className="form">{children}</div>
    </div>
  )
}

// Tasarım paketi bileşenleri (mobil-ui-paketi v1.1)

/** Alttan açılan sayfa; dışına dokununca ya da geri tuşuyla kapanır. */
export function AltSayfa({ baslik, kapat, children }: { baslik?: string; kapat: () => void; children: ReactNode }) {
  useGeri(true, kapat)
  return (
    <div className="perde" onClick={kapat}>
      <div className="alt-sayfa" role="dialog" aria-modal="true" aria-label={baslik} onClick={e => e.stopPropagation()}>
        <span className="tutamac" aria-hidden="true" />
        {baslik && <h2 className="sayfa-baslik">{baslik}</h2>}
        {children}
      </div>
    </div>
  )
}

export const Cip = ({ children, renk }: { children: ReactNode; renk?: 'yesil' | 'kirmizi' | 'sari' | 'mavi' | 'mor' }) => (
  <span className={`cip${renk ? ' ' + renk : ''}`}>{children}</span>
)

export const Ilerleme = ({ yuzde }: { yuzde: number }) => (
  <span className="ilerleme" role="progressbar" aria-valuenow={Math.round(yuzde)} aria-valuemin={0} aria-valuemax={100}>
    <span style={{ width: `${Math.max(0, Math.min(100, yuzde))}%` }} />
  </span>
)

export const BosDurum = ({ baslik, oneri, children }: { baslik: string; oneri?: string; children?: ReactNode }) => (
  <div className="bos-durum"><strong>{baslik}</strong>{oneri && <p>{oneri}</p>}{children}</div>
)

/** Listelerde öğrenci: numara solda ortalı, ad üst satırda, soyad alt satırda. */
export function OgrenciAdi({ no, ad }: { no: ReactNode; ad: string }) {
  const bosluk = ad.trim().lastIndexOf(' ')
  return (
    <strong className="ogrenci-adi">
      <i>{no}</i>
      <span>{bosluk < 0 ? ad : <>{ad.trim().slice(0, bosluk)} <br />{ad.trim().slice(bosluk + 1)}</>}</span>
    </strong>
  )
}
