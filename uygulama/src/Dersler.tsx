import { useState } from 'react'
import { birinciDonemDersi, kilitliMi } from './hesap'
import { yeniId, type Ders, type Veri } from './model'
import type { Degistir } from './ortak'

export function Dersler({ veri, degistir, ac }: { veri: Veri; degistir: Degistir; ac: (id: string) => void }) {
  const [yil, setYil] = useState('2026-2027')
  const [donem, setDonem] = useState<1 | 2>(1)
  const [sinifId, setSinifId] = useState('')
  const [ad, setAd] = useState('')
  const sinifAdi = (id: string) => veri.siniflar.find(s => s.id === id)?.ad
  /** 2. dönemde seçilen 1. dönem dersinin kimliği; "diger" ise ders adı elle yazılır. */
  const [secim, setSecim] = useState('')
  const birinciler = donem === 2 ? veri.dersler.filter(d => d.donem === 1 && d.yil.trim() === yil.trim()) : []
  const acilmis = (birinci: Ders) => veri.dersler.some(d => d.donem === 2 && birinciDonemDersi([birinci], d))
  const secilen = birinciler.find(d => d.id === secim && !acilmis(d))
  const elle = birinciler.length === 0 || secim === 'diger'
  const yeni = {
    sinifId: secilen?.sinifId ?? (sinifId || veri.siniflar[0]?.id),
    ad: secilen?.ad ?? (elle ? ad.trim() : ''),
  }
  const ayni = veri.dersler.some(d =>
    d.yil === yil && d.donem === donem && d.sinifId === yeni.sinifId &&
    d.ad.toLocaleLowerCase('tr') === yeni.ad.toLocaleLowerCase('tr'))

  return (
    <>
      <h2>Derslerim</h2>
      {veri.dersler.length === 0 && <p>Henüz ders yok.</p>}
      <ul className="liste">
        {veri.dersler.map(d => (
          <li key={d.id}>
            <button onClick={() => ac(d.id)}>{d.yil} · {d.donem}. dönem · {sinifAdi(d.sinifId)} · {d.ad}{kilitliMi(veri.dersler, d) && ' 🔒'}</button>
            <button className="tehlike" disabled={kilitliMi(veri.dersler, d)}
              title={kilitliMi(veri.dersler, d) ? '2. dönemi açıldığı için silinemez' : ''} onClick={() => confirm(`${sinifAdi(d.sinifId)} ${d.ad} dersi tüm notlarıyla silinsin mi?`) &&
              degistir(v => void (v.dersler = v.dersler.filter(x => x.id !== d.id)))}>Sil</button>
          </li>
        ))}
      </ul>
      <h3>Yeni ders</h3>
      {veri.siniflar.length === 0 ? <p>Önce "Sınıflar" bölümünden bir sınıf ekleyin.</p> : (
        <form className="satir" onSubmit={e => {
          e.preventDefault()
          const id = yeniId()
          degistir(v => void v.dersler.push({ id, yil, donem, ...yeni, temrinler: [], notlar: {}, kayitlar: {} }))
          ac(id)
        }}>
          <label>Eğitim yılı <input value={yil} onChange={e => setYil(e.target.value)} required /></label>
          <label>Dönem{' '}
            <select value={donem} onChange={e => setDonem(Number(e.target.value) as 1 | 2)}>
              <option value={1}>1</option><option value={2}>2</option>
            </select>
          </label>
          {birinciler.length > 0 && (
            <fieldset className="secenekler">
              <legend>1. dönem dersleri</legend>
              {birinciler.map(d => (
                <label key={d.id}>
                  <input type="radio" name="birinci" checked={secim === d.id} disabled={acilmis(d)} onChange={() => setSecim(d.id)} />{' '}
                  {sinifAdi(d.sinifId)} · {d.ad}{acilmis(d) && <small className="ipucu"> (2. dönemi açılmış)</small>}
                </label>
              ))}
              <label>
                <input type="radio" name="birinci" checked={secim === 'diger'} onChange={() => setSecim('diger')} /> Diğer
              </label>
            </fieldset>
          )}
          {elle && (
            <>
              <label>Sınıf{' '}
                <select value={yeni.sinifId} onChange={e => setSinifId(e.target.value)}>
                  {veri.siniflar.map(s => <option key={s.id} value={s.id}>{s.ad}</option>)}
                </select>
              </label>
              <label>Ders adı <input value={ad} onChange={e => setAd(e.target.value)} required /></label>
            </>
          )}
          <button className="kaydet" disabled={!yeni.ad || ayni}>Kaydet</button>
          {ayni && <span className="uyari">Bu ders zaten var.</span>}
        </form>
      )}
    </>
  )
}
