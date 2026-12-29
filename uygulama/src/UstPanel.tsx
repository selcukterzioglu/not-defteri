import { useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ProfilAc } from './arayuz'
import { guncelYil, siniftakiler } from './yil'
import { gorunumSec, useGorunum } from './gorunum'
import type { Kilit } from './sifre'
import type { Veri } from './model'
import { Simge } from './Simge'
import { yedekIndir } from './yedekIndir'

const kucuk = (s: string) => s.toLocaleLowerCase('tr')
const ilkHarfler = (ad: string) => {
  const p = ad.trim().split(/\s+/)
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toLocaleUpperCase('tr')
}

type Arama = { id: string; baslik: string; alt: string }
type Grup = { baslik: string; sonuclar: Arama[]; ac: (id: string) => void }

export function UstPanel({ veri, kilit, git, dersAc, yeniDers }: {
  veri: Veri
  kilit: Kilit
  git: (hedef: 'siniflar' | 'dersler') => void
  dersAc: (id: string) => void
  yeniDers: () => void
}) {
  const yil = guncelYil(veri)
  const profilAc = useContext(ProfilAc)
  const gorunum = useGorunum()
  const [aranan, setAranan] = useState('')
  const [odak, setOdak] = useState(false)
  const aramaRef = useRef<HTMLDivElement>(null)
  const aramaGirdi = useRef<HTMLInputElement>(null)

  const siniflar = useMemo(() => yil ? veri.siniflar.filter(s => s.yil === yil.ad) : [], [veri, yil])
  const dersler = useMemo(() => yil ? veri.dersler.filter(d => d.yil === yil.ad) : [], [veri, yil])
  const ogrenciler = useMemo(() => siniflar.flatMap(s => siniftakiler(s).map(o => ({ o, sinif: s }))), [siniflar])

  function kapat() {
    setAranan('')
    setOdak(false)
  }

  const gruplar = useMemo<Grup[]>(() => {
    const terim = kucuk(aranan.trim())
    if (!terim) return []
    const bulunanDers = dersler.filter(d => kucuk(d.ad).includes(terim))
      .slice(0, 4).map(d => ({ id: d.id, baslik: d.ad, alt: `${veri.siniflar.find(s => s.id === d.sinifId)?.ad ?? ''} · ${d.yil} ${d.donem}. dönem` }))
    const bulunanSinif = siniflar.filter(s => kucuk(s.ad).includes(terim))
      .slice(0, 3).map(s => ({ id: s.id, baslik: s.ad, alt: `${siniftakiler(s).length} öğrenci · ${s.yil}` }))
    const bulunanOgrenci = ogrenciler.filter(({ o }) => kucuk(`${o.no} ${o.ad}`).includes(terim))
      .slice(0, 4).map(({ o, sinif }) => ({ id: o.id, baslik: o.ad, alt: `${sinif.ad} · ${o.no}` }))
    const liste: Grup[] = [
      { baslik: 'Dersler', sonuclar: bulunanDers, ac: (id: string) => { kapat(); dersAc(id) } },
      { baslik: 'Sınıflar', sonuclar: bulunanSinif, ac: () => { kapat(); git('siniflar') } },
      { baslik: 'Öğrenciler', sonuclar: bulunanOgrenci, ac: (id: string) => { kapat(); profilAc?.(id) } },
    ]
    return liste.filter(g => g.sonuclar.length)
  }, [aranan, dersler, siniflar, ogrenciler, veri.siniflar, dersAc, git, profilAc])

  useEffect(() => {
    if (!odak) return
    const dis = (e: MouseEvent) => { if (!aramaRef.current?.contains(e.target as Node)) setOdak(false) }
    const tus = (e: KeyboardEvent) => { if (e.key === 'Escape') kapat() }
    document.addEventListener('mousedown', dis)
    document.addEventListener('keydown', tus)
    return () => {
      document.removeEventListener('mousedown', dis)
      document.removeEventListener('keydown', tus)
    }
  }, [odak])

  const sonucToplam = gruplar.reduce((t, g) => t + g.sonuclar.length, 0)
  const koyu = gorunum.tema === 'koyu'
  const dersFormuAc = () => yeniDers()

  return (
    <header className="ust-panel yazdirma-disi">
      <div className="panel-kimlik">
        <span className="panel-avatar" aria-hidden="true">{ilkHarfler(veri.ayarlar.ogretmen || 'Öğretmen')}</span>
        <div className="panel-kimlik-yazi">
          <strong>{veri.ayarlar.ogretmen || 'Adsız öğretmen'}</strong>
          <small title={veri.ayarlar.okul}>{veri.ayarlar.okul || 'Öğretmen alanı'}{yil && <> <span>·</span> {yil.ad}{yil.donem > 0 ? ` · ${yil.donem}. dönem` : ' · dönem açılmadı'}</>}</small>
        </div>
      </div>

      <div className="panel-arama" ref={aramaRef}>
        <label>
          <Simge ad="ara" />
          <input ref={aramaGirdi} name="genel-arama" type="search" value={aranan} placeholder="Öğrenci, sınıf veya ders ara…" aria-label="Öğrenci, sınıf veya ders ara" aria-controls={odak && aranan.trim() ? 'panel-arama-sonuclari' : undefined}
            onChange={e => { setAranan(e.target.value); setOdak(true) }} onFocus={() => setOdak(true)} onKeyDown={e => {
              if (e.key === 'ArrowDown' && odak && aranan.trim()) {
                const ilk = aramaRef.current?.querySelector<HTMLButtonElement>('.panel-sonuclar button')
                if (ilk) { e.preventDefault(); ilk.focus() }
              }
            }} autoComplete="off" />
          {aranan && <button type="button" className="panel-temizle" aria-label="Aramayı temizle" onClick={kapat}>×</button>}
        </label>
        <p className="gizli-metin" role="status" aria-live="polite">{odak && aranan.trim() ? (sonucToplam ? `${sonucToplam} sonuç bulundu` : 'Sonuç bulunamadı') : ''}</p>
        {odak && aranan.trim() && (
          <div className="panel-sonuclar" id="panel-arama-sonuclari" role="region" aria-label="Arama sonuçları" onKeyDown={(e: ReactKeyboardEvent<HTMLDivElement>) => {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
            const dugmeler = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('section > button')]
            const sira = dugmeler.indexOf(document.activeElement as HTMLButtonElement)
            if (sira < 0) return
            e.preventDefault()
            const yeni = dugmeler[sira + (e.key === 'ArrowDown' ? 1 : -1)]
            if (yeni) yeni.focus()
            else aramaGirdi.current?.focus()
          }}>
            {sonucToplam === 0
              ? <p className="panel-sonuc-yok">“{aranan.trim()}” için sonuç bulunamadı.</p>
              : gruplar.map(grup => (
                <section key={grup.baslik}>
                  <h3>{grup.baslik}</h3>
                  {grup.sonuclar.map(s => (
                    <button key={s.id} type="button" onClick={() => grup.ac(s.id)}>
                      <span><strong>{s.baslik}</strong><small>{s.alt}</small></span>
                      <Simge ad="ileri" />
                    </button>
                  ))}
                </section>
              ))}
          </div>
        )}
      </div>

      <div className="panel-islemler">
        <button className="panel-simge-dugme" title="Yedeği indir" aria-label="Yedeği indir" onClick={() => void yedekIndir(veri, kilit)}><Simge ad="indir" /></button>
        <button className="panel-simge-dugme" title={koyu ? 'Aydınlık mod' : 'Karanlık mod'} aria-label={koyu ? 'Aydınlık moda geç' : 'Karanlık moda geç'} onClick={() => gorunumSec({ tema: koyu ? 'acik' : 'koyu' })}><Simge ad={koyu ? 'gunes' : 'ay'} /></button>
        <button className="panel-ekle" onClick={dersFormuAc}><Simge ad="arti" /> Ders ekle</button>
      </div>
    </header>
  )
}
