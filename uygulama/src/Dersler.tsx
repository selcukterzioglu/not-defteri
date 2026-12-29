import { onayIste } from './ileti'
import { useEffect, useRef, useState } from 'react'
import { donemKilidi, kilitliMi, sekmeAcik, sekmeIsaretle, type SekmeSecenekleri, takvimYili, yilGecerli, yillaraGore } from './hesap'
import { eskiyenDuzeltmeler } from './koordinator'
import { yeniId, type Ders, type Veri, type Yil } from './model'
import type { Degistir } from './ortak'
import { SayfaBasligi } from './arayuz'
import { Simge } from './Simge'
import { SekmeSecimi } from './SekmeSecimi'
import { PlanSecimi } from './DersSecimi'
import { TakvimAlanlari, useTakvim } from './TakvimAlanlari'
import { GUNLER, sonDersGunu } from './takvim'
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
            <div className="satir ara"><span><span className="cip">{sinifAdi}</span>{d.mesem && <> <span className="cip sari">MESEM</span></>}{d.kultur && <> <span className="cip yesil">Kültür</span></>}</span><small title={`${d.yil} · ${d.donem}. dönem`}>{d.donem}. dönem</small></div>
            <h3>{d.ad}</h3>
            <p>{sonDersGunu(d) ? `${GUNLER[sonDersGunu(d)! - 1]} · ` : ''}{ogrenci} öğrenci{sekmeAcik(d, 'temrinler') && ` · ${d.temrinler.length} temrin`}{kilitli && <> · <Simge ad="kilit" /> {neden}</>}</p>
            <div className="alt">
              <button className="koyu" onClick={() => ac(d.id)}>Not defterini aç</button>
              <button className="tehlike" aria-label={`${sinifAdi} ${d.ad} dersini sil`} disabled={kilitli}
                title={kilitli ? `Silinemez: ${neden}` : 'Dersi sil'} onClick={() => void onayIste(`${sinifAdi} ${d.ad} dersi tüm notlarıyla silinsin mi?`, { evet: 'Sil', tehlike: true }).then(e => e && degistir(v => void (v.dersler = v.dersler.filter(x => x.id !== d.id))))}><Simge ad="sil" /></button>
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

export function Dersler({ veri, degistir, ac, siniflaraGit, planaGit, yeniDers, yeniDersKullanildi }: Ozellik & { siniflaraGit: () => void; planaGit: () => void; yeniDers?: number; yeniDersKullanildi?: () => void }) {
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
          <p>Yıllık planlar ders dağıtımı beklenmeden hazırlanabilir; derslere sonra bağlanır.{' '}
            <button onClick={planaGit}><Simge ad="takvim" /> Yıllık Plan</button>
          </p>
          <ol className="adimlar">
            <li className="tamam">✓ {yil.ad} yılı açıldı</li>
            <li className={siniflar.length ? 'tamam' : ''}>
              {siniflar.length ? `✓ ${siniflar.length} sınıf açıldı` : 'Sınıfları açın'}{' '}
              <button onClick={siniflaraGit}><Simge ad="sinif" /> Sınıflar</button>
            </li>
            <li>1. dönemi açıp dersleri tanımlayın{' '}
              <button className="kaydet" disabled={!siniflar.length || !yil.takvim} onClick={() => donemiAc(1)}>1. Dönemi aç</button>
              {!yil.takvim && <span className="uyari"> Önce aşağıdan dönem tarihlerini girin.</span>}
            </li>
          </ol>
        </section>
      )}
      <DonemTarihleri key={`${yil.ad}${!!yil.takvim}`} veri={veri} yil={yil} degistir={degistir} />
      {donemler.map(donem => {
        const grup = dersler.filter(d => d.donem === donem)
        return (
          <section key={donem}>
            <h2 className="grup-basligi">{donem}. Dönem</h2>
            {grup.length ? <DersKartlari dersler={grup} veri={veri} degistir={degistir} ac={ac} /> : <p className="ipucu">Bu dönemde henüz ders yok.</p>}
          </section>
        )
      })}
      {yil.donem > 0 && <YeniDers veri={veri} yil={yil} degistir={degistir} ac={ac} yeniDers={yeniDers} yeniDersKullanildi={yeniDersKullanildi} />}
      {yil.donem === 1 && (
        <section className="kart dolgu">
          <div className="satir ara">
            <div><strong>2. dönem</strong><p className="ipucu">1. dönem dersleri 2. döneme aktarılır.</p></div>
            <button className="ikincil" disabled={!dersler.length} onClick={() =>
              void onayIste('2. dönem açılsın mı? 1. dönem dersleri 2. döneme aktarılır ve 1. dönem kayıtları salt okunur olur.').then(e => e && donemiAc(2))}>
              2. Dönemi aç
            </button>
          </div>
        </section>
      )}
      {dersler.length === 0
        ? <p><button className="tehlike" onClick={() => void onayIste(`${yil.ad} yılı ve bu yılın sınıfları silinsin mi?`, { evet: 'Sil', tehlike: true }).then(e => e && degistir(v => yilSil(v, yil.ad)))}>{yil.ad} yılını sil</button></p>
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
  const t = useTakvim(ad.trim())
  return (
    <details className="kart katlanir" open={!guncel}>
      <summary><Simge ad="arti" /> Yeni eğitim öğretim yılı aç</summary>
      <form className="govde" autoComplete="off" onSubmit={async e => {
        e.preventDefault()
        if (!gecerli || t.hata || (guncel && !await onayIste(`${ad.trim()} yılı açılsın mı? ${guncel} dersleri arşive taşınır.`))) return
        degistir(v => void v.yillar.push({ ad: ad.trim(), donem: 0, takvim: t.takvim }))
      }}>
        <label className="alan">Eğitim öğretim yılı <input name="egitimYili" value={ad} onChange={e => setAd(e.target.value)} /></label>
        <TakvimAlanlari deger={t.deger} setDeger={t.setDeger} />
        <div className="satir">
          <button className="kaydet" disabled={!gecerli || !!t.hata}>Yılı aç</button>
          {!gecerli
            ? <span className="uyari">{guncel ? `${guncel} yılından sonraki bir yılı` : 'Yılı'} 2026-2027 biçiminde yazın.</span>
            : t.hata && <span className="ipucu">{t.hata}</span>}
        </div>
      </form>
    </details>
  )
}

/** Güncel yılın dönem ve tatil tarihleri sonradan düzeltilebilir. */
function DonemTarihleri({ veri, yil, degistir }: { veri: Veri; yil: Yil; degistir: Degistir }) {
  const t = useTakvim(yil.ad, yil.takvim)
  const [kaydedildi, setKaydedildi] = useState(false)
  const [acik] = useState(!yil.takvim)
  return (
    <details className="kart katlanir" open={acik}>
      <summary>Dönem tarihleri {!yil.takvim && <span className="cip sari">girilmedi</span>}</summary>
      <form className="govde" autoComplete="off" onSubmit={async e => {
        e.preventDefault()
        if (t.hata) return
        const eskiyen = eskiyenDuzeltmeler(veri, yil.ad, t.takvim)
        if (eskiyen.length && !await onayIste(`Yeni tarihlerle ${eskiyen.length} haftanın koordinatörlük formundaki yazısı değişiyor. Bu haftalarda elle yaptığınız düzeltmeler silinip yeni tarihlere göre yazılsın mı?`, { tehlike: true })) return
        degistir(v => {
          v.yillar.find(y => y.ad === yil.ad)!.takvim = t.takvim
          for (const tarih of eskiyen) delete v.koordinatorluk!.duzeltmeler![tarih]
        })
        setKaydedildi(true)
      }}>
        <TakvimAlanlari deger={t.deger} setDeger={d => { t.setDeger(d); setKaydedildi(false) }} />
        <div className="satir">
          <button className="kaydet" disabled={!!t.hata}>Tarihleri kaydet</button>
          {t.hata ? <span className="ipucu">{t.hata}</span> : kaydedildi && <span className="tamam" role="status">✓ Kaydedildi</span>}
        </div>
      </form>
    </details>
  )
}

function YeniDers({ veri, yil, degistir, ac, yeniDers, yeniDersKullanildi }: Ozellik & { yil: Yil; yeniDers?: number; yeniDersKullanildi?: () => void }) {
  const form = useRef<HTMLDetailsElement>(null)
  const [sinifId, setSinifId] = useState('')
  const [ad, setAd] = useState('')
  const [gun, setGun] = useState(0)
  const [planId, setPlanId] = useState<string>()
  const [secenek, setSecenek] = useState<SekmeSecenekleri>({})
  const siniflar = veri.siniflar.filter(s => s.yil === yil.ad)
  const donem = yil.donem as 1 | 2
  const secili = siniflar.some(s => s.id === sinifId) ? sinifId : siniflar[0]?.id
  const ayni = veri.dersler.some(d =>
    d.yil === yil.ad && d.donem === donem && d.sinifId === secili &&
    d.ad.toLocaleLowerCase('tr') === ad.trim().toLocaleLowerCase('tr'))
  useEffect(() => {
    if (!yeniDers || !form.current) return
    form.current.open = true
    const yumusak = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    form.current.scrollIntoView({ behavior: yumusak ? 'smooth' : 'auto', block: 'center' })
    if (window.matchMedia('(pointer: fine)').matches) form.current.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true })
    yeniDersKullanildi?.()
  }, [yeniDers])
  return (
    <details ref={form} className="kart katlanir">
      <summary><Simge ad="arti" /> Yeni ders ({donem}. dönem)</summary>
      {!secili ? <p className="govde">Önce "Sınıflar" bölümünden bir sınıf ekleyin.</p> : (
        <form className="alanlar govde" autoComplete="off" onSubmit={e => {
          e.preventDefault()
          const id = yeniId()
          degistir(v => void v.dersler.push({ id, yil: yil.ad, donem, sinifId: secili, ad: ad.trim(), gun, planId, ...secenek, temrinler: [], notlar: {}, kayitlar: {} }))
          ac(id)
        }}>
          <label className="alan">Sınıf
            <select name="sinif" value={secili} onChange={e => setSinifId(e.target.value)}>
              {siniflar.map(s => <option key={s.id} value={s.id}>{s.ad}</option>)}
            </select>
          </label>
          <label className="alan genis-alan">Ders adı <input name="dersAdi" value={ad} onChange={e => setAd(e.target.value)} required /></label>
          <label className="alan">Ders günü
            <select name="dersGunu" value={gun} onChange={e => setGun(Number(e.target.value))}>
              <option value={0} disabled>Seçin</option>
              {GUNLER.map((g, i) => <option key={g} value={i + 1}>{g}</option>)}
            </select>
          </label>
          <PlanSecimi veri={veri} yil={yil.ad} deger={planId} degistir={setPlanId} />
          <SekmeSecimi ders={secenek}
            turSec={(tur, acik) => setSecenek(s => ({ ...s, [tur]: acik || undefined }))}
            sekmeSec={(sekme, acik) => setSecenek(s => {
              const yeni = { ...s }
              sekmeIsaretle(yeni, sekme, acik)
              return yeni
            })} />
          <button className="kaydet" disabled={!ad.trim() || !gun || ayni}>Kaydet</button>
          {ayni && <span className="uyari" role="alert">Bu ders zaten var.</span>}
        </form>
      )}
    </details>
  )
}
