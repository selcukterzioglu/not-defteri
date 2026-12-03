import { useState } from 'react'
import { donemKilidi, kilitliMi, takvimYili, yilGecerli, yillaraGore } from './hesap'
import { yeniId, type Ders, type Veri, type Yil } from './model'
import type { Degistir } from './ortak'
import { SayfaBasligi } from './arayuz'
import { Simge } from './Simge'
import { arsivde, guncelYil, ikinciDonemiAc, siniftakiler, yilSil } from './yil'

type Ozellik = { veri: Veri; degistir: Degistir; ac: (id: string) => void }

function DersKartlari({ dersler, veri, degistir, ac }: Ozellik & { dersler: Ders[] }) {
  return (
    <ul className="ders-kartlari">
      {dersler.map(d => {
        const sinifAdi = veri.siniflar.find(s => s.id === d.sinifId)?.ad
        const kilitli = kilitliMi(veri.dersler, d)
        const ogrenci = siniftakiler(veri.siniflar.find(s => s.id === d.sinifId)).length
        const neden = d.bendeDegil ? 'bu ders bende değil' : donemKilidi(veri.dersler, d) ? 'salt okunur' : ''
        return (
          <li key={d.id} className="kart dolgu">
            <div className="satir ara"><span className="cip">{sinifAdi}</span><small>{d.yil} · {d.donem}. dönem</small></div>
            <h3>{d.ad}</h3>
            <p>{ogrenci} öğrenci · {d.temrinler.length} temrin{kilitli && <> · <Simge ad="kilit" /> {neden}</>}</p>
            <div className="alt">
              <button className="koyu" onClick={() => ac(d.id)}>Not defterini aç</button>
              <button className="tehlike" aria-label={`${sinifAdi} ${d.ad} dersini sil`} disabled={kilitli}
                title={kilitli ? `Silinemez: ${neden}` : 'Dersi sil'} onClick={() => confirm(`${sinifAdi} ${d.ad} dersi tüm notlarıyla silinsin mi?`) &&
                  degistir(v => void (v.dersler = v.dersler.filter(x => x.id !== d.id)))}><Simge ad="sil" /></button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function Arsiv({ veri, degistir, ac }: Ozellik) {
  const yillar = yillaraGore(veri.dersler.filter(d => arsivde(veri, d)))
  return (
    <>
      <SayfaBasligi baslik="Arşiv" aciklama="Önceki eğitim öğretim yıllarının dersleri." />
      {yillar.length === 0 && <p className="ipucu">Arşiv boş. Yeni bir eğitim öğretim yılı açtığınızda önceki yılın dersleri buraya taşınır.</p>}
      {yillar.map(y => (
        <section key={y.yil}>
          <h2 className="yil-basligi">{y.yil}</h2>
          {y.donemler.map(g => (
            <div key={g.donem}>
              <h3 className="grup-basligi">{g.donem}. Dönem</h3>
              <DersKartlari dersler={g.dersler} veri={veri} degistir={degistir} ac={ac} />
            </div>
          ))}
        </section>
      ))}
    </>
  )
}

export function Dersler({ veri, degistir, ac, siniflaraGit }: Ozellik & { siniflaraGit: () => void }) {
  const yil = guncelYil(veri)

  if (!yil) {
    return (
      <>
        <SayfaBasligi baslik="Derslerim" aciklama="Başlamak için eğitim öğretim yılını açın." />
        <YilAc veri={veri} degistir={degistir} />
      </>
    )
  }

  const siniflar = veri.siniflar.filter(s => s.yil === yil.ad)
  const dersler = veri.dersler.filter(d => d.yil === yil.ad)
  const donemler = ([1, 2] as const).filter(d => d <= yil.donem)
  const donemiAc = (donem: 1 | 2) => degistir(v => {
    if (donem === 2) ikinciDonemiAc(v, yil.ad)
    else v.yillar.find(y => y.ad === yil.ad)!.donem = 1
  })

  return (
    <>
      <SayfaBasligi baslik="Derslerim" aciklama={`${yil.ad} Eğitim Öğretim Yılı`} />
      {yil.donem === 0 && (
        <section className="kart dolgu">
          <ol className="adimlar">
            <li className="tamam">✓ {yil.ad} yılı açıldı</li>
            <li className={siniflar.length ? 'tamam' : ''}>
              {siniflar.length ? `✓ ${siniflar.length} sınıf açıldı` : 'Sınıfları açın'}{' '}
              <button onClick={siniflaraGit}><Simge ad="sinif" /> Sınıflar</button>
            </li>
            <li>1. dönemi açıp dersleri tanımlayın{' '}
              <button className="kaydet" disabled={!siniflar.length} onClick={() => donemiAc(1)}>1. Dönemi aç</button>
            </li>
          </ol>
        </section>
      )}
      {donemler.map(donem => {
        const grup = dersler.filter(d => d.donem === donem)
        return (
          <section key={donem}>
            <h2 className="grup-basligi">{donem}. Dönem</h2>
            {grup.length ? <DersKartlari dersler={grup} veri={veri} degistir={degistir} ac={ac} /> : <p className="ipucu">Bu dönemde henüz ders yok.</p>}
          </section>
        )
      })}
      {yil.donem > 0 && <YeniDers veri={veri} yil={yil} degistir={degistir} ac={ac} />}
      {yil.donem === 1 && (
        <section className="kart dolgu">
          <div className="satir ara">
            <div><strong>2. dönem</strong><p className="ipucu">1. dönem dersleri 2. döneme aktarılır.</p></div>
            <button className="koyu" disabled={!dersler.length} onClick={() =>
              confirm('2. dönem açılsın mı? 1. dönem dersleri 2. döneme aktarılır ve 1. dönem kayıtları salt okunur olur.') && donemiAc(2)}>
              2. Dönemi aç
            </button>
          </div>
        </section>
      )}
      {dersler.length === 0
        ? <p><button className="tehlike" onClick={() => confirm(`${yil.ad} yılı ve bu yılın sınıfları silinsin mi?`) && degistir(v => yilSil(v, yil.ad))}>{yil.ad} yılını sil</button></p>
        : <YilAc key={yil.ad} veri={veri} degistir={degistir} />}
    </>
  )
}

function YilAc({ veri, degistir }: { veri: Veri; degistir: Degistir }) {
  const guncel = guncelYil(veri)?.ad
  const [ad, setAd] = useState(() => {
    if (!guncel) return takvimYili()
    const ilk = Number(guncel.slice(0, 4)) + 1
    return `${ilk}-${ilk + 1}`
  })
  const gecerli = yilGecerli(ad) && (!guncel || ad.trim() > guncel)
  return (
    <section className="kart dolgu">
      <h3 className="kart-basligi"><Simge ad="arti" /> Yeni eğitim öğretim yılı</h3>
      <form className="alanlar" onSubmit={e => {
        e.preventDefault()
        if (!gecerli || (guncel && !confirm(`${ad.trim()} yılı açılsın mı? ${guncel} dersleri arşive taşınır.`))) return
        degistir(v => void v.yillar.push({ ad: ad.trim(), donem: 0 }))
      }}>
        <label className="alan">Eğitim öğretim yılı <input value={ad} onChange={e => setAd(e.target.value)} /></label>
        <button className="kaydet" disabled={!gecerli}>Yılı aç</button>
        {!gecerli && <span className="uyari form-notu">{guncel ? `${guncel} yılından sonraki bir yılı` : 'Yılı'} 2026-2027 biçiminde yazın.</span>}
      </form>
    </section>
  )
}

function YeniDers({ veri, yil, degistir, ac }: Ozellik & { yil: Yil }) {
  const [sinifId, setSinifId] = useState('')
  const [ad, setAd] = useState('')
  const siniflar = veri.siniflar.filter(s => s.yil === yil.ad)
  const donem = yil.donem as 1 | 2
  const secili = siniflar.some(s => s.id === sinifId) ? sinifId : siniflar[0]?.id
  const ayni = veri.dersler.some(d =>
    d.yil === yil.ad && d.donem === donem && d.sinifId === secili &&
    d.ad.toLocaleLowerCase('tr') === ad.trim().toLocaleLowerCase('tr'))
  return (
    <section className="kart dolgu">
      <h3 className="kart-basligi"><Simge ad="arti" /> Yeni ders ({donem}. dönem)</h3>
      {!secili ? <p>Önce "Sınıflar" bölümünden bir sınıf ekleyin.</p> : (
        <form className="alanlar" onSubmit={e => {
          e.preventDefault()
          const id = yeniId()
          degistir(v => void v.dersler.push({ id, yil: yil.ad, donem, sinifId: secili, ad: ad.trim(), temrinler: [], notlar: {}, kayitlar: {} }))
          ac(id)
        }}>
          <label className="alan">Sınıf
            <select value={secili} onChange={e => setSinifId(e.target.value)}>
              {siniflar.map(s => <option key={s.id} value={s.id}>{s.ad}</option>)}
            </select>
          </label>
          <label className="alan genis-alan">Ders adı <input value={ad} onChange={e => setAd(e.target.value)} required /></label>
          <button className="kaydet" disabled={!ad.trim() || ayni}>Kaydet</button>
          {ayni && <span className="uyari">Bu ders zaten var.</span>}
        </form>
      )}
    </section>
  )
}
