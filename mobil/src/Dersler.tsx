// Derslerim: eğitim yılı ve dönem açma, dönem tarihleri, ders ekleme ve arşiv. Kurallar masaüstüyle aynıdır.
import { useEffect, useState } from 'react'
import { bicimle, donemNotu, GECME_NOTU, kilitliMi, sekmeAcik, sekmeIsaretle, sinifOzeti, takvimYili, yilGecerli, yillaraGore, type SekmeSecenekleri } from '@ortak/hesap'
import { yeniId, type Ders, type Takvim, type Veri, type Yil } from '@ortak/model'
import { GUNLER, sonDersGunu, takvimHatasi } from '@ortak/takvim'
import { arsivde, guncelYil, ikinciDonemiAc, siniftakiler, yilSil } from '@ortak/yil'
import { SekmeSecimi } from './DersAyarlari'
import { BosDurum, Cip, Ilerleme, Simge, TamEkran, useSor } from './ortak'

type DegistirV = (islem: (v: Veri) => void) => void

export function Dersler({ veri, degistir, ac, siniflaraGit, yeniDersIstegi }: { veri: Veri; degistir: DegistirV; ac: (id: string) => void; siniflaraGit: () => void; yeniDersIstegi?: number }) {
  const { sor, soru } = useSor()
  const [yeniDers, setYeniDers] = useState(false)
  useEffect(() => { if (yeniDersIstegi) setYeniDers(true) }, [yeniDersIstegi])
  const [yilAc, setYilAc] = useState(false)
  const [tarihler, setTarihler] = useState(false)
  const yil = guncelYil(veri)
  const [ara, setAra] = useState('')
  const [donemFiltre, setDonemFiltre] = useState<'tumu' | 1 | 2 | 'arsiv'>('tumu')
  const arsiv = yillaraGore(veri.dersler.filter(d => arsivde(veri, d)))
  const uyar = (d: Ders) => {
    const q = ara.toLocaleLowerCase('tr').trim()
    return !q || d.ad.toLocaleLowerCase('tr').includes(q) || (veri.siniflar.find(x => x.id === d.sinifId)?.ad ?? '').toLocaleLowerCase('tr').includes(q)
  }

  if (!yil) {
    return (
      <>
        <p className="bos">Başlamak için eğitim öğretim yılını açın.</p>
        <button className="ana genis" onClick={() => setYilAc(true)}>Eğitim öğretim yılı aç</button>
        {yilAc && <YilAc veri={veri} degistir={degistir} kapat={() => setYilAc(false)} sor={sor} />}
        {soru}
      </>
    )
  }

  const siniflar = veri.siniflar.filter(s => s.yil === yil.ad)
  const dersler = veri.dersler.filter(d => d.yil === yil.ad)
  const donemiAc = (donem: 1 | 2) => degistir(v => {
    if (donem === 2) ikinciDonemiAc(v, yil.ad)
    else v.yillar.find(y => y.ad === yil.ad)!.donem = 1
  })
  // Güncel dönem üstte
  const donemler = ([2, 1] as const).filter(d => d <= yil.donem)

  return (
    <>
      {yil.donem === 0 && (
        <div className="yedek-kutusu">
          <strong>Yıla başlarken</strong>
          <p className="ipucu">✓ {yil.ad} yılı açıldı</p>
          <p className="ipucu">{yil.takvim ? '✓ Dönem tarihleri girildi' : '• Dönem tarihlerini girin'}</p>
          <p className="ipucu">{siniflar.length ? `✓ ${siniflar.length} sınıf açıldı` : '• Sınıfları açın'}</p>
          {!siniflar.length && <button className="genis" onClick={siniflaraGit}>Sınıflar</button>}
          <button className="ana genis" disabled={!siniflar.length || !yil.takvim} onClick={() => donemiAc(1)}>1. Dönemi aç</button>
        </div>
      )}
      <label className="arama"><Simge ad="ara" />
        <input type="search" placeholder="Ders ya da sınıf ara..." aria-label="Ders ara" value={ara} onChange={e => setAra(e.target.value)} />
      </label>
      <div className="cipler" role="group" aria-label="Dönem">
        {([['tumu', 'Tümü'], [1, '1. Dönem'], [2, '2. Dönem'], ['arsiv', 'Arşiv']] as ['tumu' | 1 | 2 | 'arsiv', string][]).map(([f, ad]) => (
          <button key={f} aria-pressed={donemFiltre === f} onClick={() => setDonemFiltre(f)}>{ad}</button>
        ))}
      </div>
      <button className="genis" onClick={() => setTarihler(true)}>Dönem tarihleri{yil.takvim ? '' : ' (girilmedi)'}</button>

      {donemler.filter(d => donemFiltre === 'tumu' || donemFiltre === d).map(donem => {
        const grup = dersler.filter(d => d.donem === donem && uyar(d))
        return (
          <section key={donem} className="kartlar-bolumu">
            <h2>{donem}. Dönem</h2>
            {grup.length ? <div className="kartlar">{grup.map(d => <DersKarti key={d.id} veri={veri} ders={d} ac={ac} />)}</div>
              : <BosDurum baslik="Henüz ders yok" oneri="Aşağıdaki düğmeyle bu döneme ders ekleyin." />}
          </section>
        )
      })}
      {yil.donem > 0 && <button className="ana genis" onClick={() => setYeniDers(true)}>+ Yeni ders ({yil.donem}. dönem)</button>}
      {yil.donem === 1 && (
        <button className="genis" disabled={!dersler.length} onClick={async () => {
          if (await sor('2. dönem açılsın mı? 1. dönem dersleri 2. döneme aktarılır ve 1. dönem kayıtları salt okunur olur.', '2. Dönemi aç')) donemiAc(2)
        }}>2. Dönemi aç</button>
      )}
      {dersler.length === 0
        ? <button className="genis tehlike" onClick={async () => { if (await sor(`${yil.ad} yılı ve bu yılın sınıfları silinsin mi?`, 'Sil')) degistir(v => yilSil(v, yil.ad)) }}>{yil.ad} yılını sil</button>
        : <button className="genis" onClick={() => setYilAc(true)}>+ Yeni eğitim öğretim yılı aç</button>}

      {arsiv.length > 0 && (donemFiltre === 'tumu' || donemFiltre === 'arsiv') && (
        <details className="sinif" open={donemFiltre === 'arsiv'}>
          <summary><strong>Arşiv</strong><small>Önceki yılların dersleri</small></summary>
          {arsiv.map(y => (
            <div key={y.yil} className="arsiv-yili">
              {y.donemler.map(g => (
                <div key={g.donem}>
                  <h2>{y.yil} · {g.donem}. Dönem</h2>
                  <div className="kartlar">{g.dersler.filter(uyar).map(d => <DersKarti key={d.id} veri={veri} ders={d} ac={ac} />)}</div>
                </div>
              ))}
            </div>
          ))}
        </details>
      )}

      {yeniDers && <YeniDers veri={veri} yil={yil} degistir={degistir} kapat={() => setYeniDers(false)} ac={ac} />}
      {yilAc && <YilAc veri={veri} degistir={degistir} kapat={() => setYilAc(false)} sor={sor} />}
      {tarihler && <DonemTarihleri yil={yil} degistir={degistir} kapat={() => setTarihler(false)} />}
      {soru}
    </>
  )
}

export function DersKarti({ veri, ders: d, ac }: { veri: Veri; ders: Ders; ac: (id: string) => void }) {
  const sinif = veri.siniflar.find(s => s.id === d.sinifId)
  const mevcut = siniftakiler(sinif)
  const notlar = mevcut.map(o => donemNotu(d, o.id))
  const ozet = sinifOzeti(notlar)
  const yuzde = mevcut.length ? (ozet.sayi / mevcut.length) * 100 : 0
  const gun = sonDersGunu(d)
  const kilitli = kilitliMi(veri.dersler, d)
  const notlu = ozet.ortalama === null ? '' : ozet.ortalama < GECME_NOTU ? 'kirmizi' : 'yesil'
  return (
    <button className="ders-karti" onClick={() => ac(d.id)}>
      <span className="ders-baslik">
        <Cip renk={d.mesem ? 'sari' : undefined}>{sinif?.ad}</Cip>
        <strong>{d.ad}</strong>
        <Simge ad="sag" />
      </span>
      <span className="ders-ilerleme"><span>{ozet.sayi}/{mevcut.length} not girildi</span><b>%{Math.round(yuzde)}</b></span>
      <Ilerleme yuzde={yuzde} />
      <span className="ders-alt">
        <small>
          {mevcut.length} öğrenci{sekmeAcik(d, 'temrinler') ? ` · ${d.temrinler.length} temrin` : ''}{d.mesem ? ' · MESEM' : ''}{d.kultur ? ' · Kültür' : ''}
          {gun ? ` · ${GUNLER[gun - 1]}` : ''}{kilitli ? (d.bendeDegil ? ' · bende değil' : ' · salt okunur') : ''}
        </small>
        <b className={`not-rozeti ${notlu}`}>{bicimle(ozet.ortalama) || '—'}</b>
      </span>
    </button>
  )
}

const BOS = { bas: '', bit: '' }
const TAKVIM_ALANLARI = [['d1', '1. dönem'], ['ara1', '1. dönem ara tatili (isteğe bağlı)'], ['d2', '2. dönem'], ['ara2', '2. dönem ara tatili (isteğe bağlı)']] as const

/** Boş bırakılan ara tatil kaydedilmez. */
function useTakvim(yilAdi: string, ilk?: Takvim) {
  const [deger, setDeger] = useState<Takvim>(ilk ?? { d1: BOS, d2: BOS })
  const takvim: Takvim = { d1: deger.d1, d2: deger.d2 }
  for (const ara of ['ara1', 'ara2'] as const) if (deger[ara]?.bas || deger[ara]?.bit) takvim[ara] = deger[ara]
  return { deger, setDeger, takvim, hata: takvimHatasi(yilAdi, takvim) }
}

function TakvimAlanlari({ deger, setDeger }: { deger: Takvim; setDeger: (t: Takvim) => void }) {
  return (
    <>
      {TAKVIM_ALANLARI.map(([alan, ad]) => (
        <section key={alan}>
          <strong className="alt-baslik">{ad}</strong>
          <div className="yan-yana">
            {(['bas', 'bit'] as const).map(uc => (
              <label key={uc}>{uc === 'bas' ? 'Başlangıç' : 'Bitiş'}
                <input type="date" value={deger[alan]?.[uc] ?? ''}
                  onChange={e => setDeger({ ...deger, [alan]: { ...(deger[alan] ?? BOS), [uc]: e.target.value } })} />
              </label>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

function YilAc({ veri, degistir, kapat, sor }: { veri: Veri; degistir: DegistirV; kapat: () => void; sor: (m: string, e?: string) => Promise<boolean> }) {
  const guncel = guncelYil(veri)?.ad
  const [ad, setAd] = useState(() => {
    if (!guncel) return takvimYili()
    const ilk = Number(guncel.slice(0, 4)) + 1
    return `${ilk}-${ilk + 1}`
  })
  const gecerli = yilGecerli(ad) && (!guncel || ad.trim() > guncel)
  const t = useTakvim(ad.trim())
  async function kaydet() {
    if (!gecerli || t.hata) return
    if (guncel && !await sor(`${ad.trim()} yılı açılsın mı? ${guncel} dersleri arşive taşınır.`, 'Yılı aç')) return
    degistir(v => void v.yillar.push({ ad: ad.trim(), donem: 0, takvim: t.takvim }))
    kapat()
  }
  return (
    <TamEkran baslik="Yeni eğitim öğretim yılı" kapat={kapat} eylem={<button className="ana" disabled={!gecerli || !!t.hata} onClick={kaydet}>Aç</button>}>
      <label>Eğitim öğretim yılı<input type="text" value={ad} onChange={e => setAd(e.target.value)} /></label>
      {!gecerli && <p className="hata">{guncel ? `${guncel} yılından sonraki bir yılı` : 'Yılı'} 2026-2027 biçiminde yazın.</p>}
      <TakvimAlanlari deger={t.deger} setDeger={t.setDeger} />
      {gecerli && t.hata && <p className="ipucu">{t.hata}</p>}
    </TamEkran>
  )
}

function DonemTarihleri({ yil, degistir, kapat }: { yil: Yil; degistir: DegistirV; kapat: () => void }) {
  const t = useTakvim(yil.ad, yil.takvim)
  return (
    <TamEkran baslik={`${yil.ad} dönem tarihleri`} kapat={kapat}
      eylem={<button className="ana" disabled={!!t.hata} onClick={() => { degistir(v => void (v.yillar.find(y => y.ad === yil.ad)!.takvim = t.takvim)); kapat() }}>Kaydet</button>}>
      <TakvimAlanlari deger={t.deger} setDeger={t.setDeger} />
      {t.hata && <p className="ipucu">{t.hata}</p>}
    </TamEkran>
  )
}

function YeniDers({ veri, yil, degistir, kapat, ac }: { veri: Veri; yil: Yil; degistir: DegistirV; kapat: () => void; ac: (id: string) => void }) {
  const siniflar = veri.siniflar.filter(s => s.yil === yil.ad)
  const [sinifId, setSinifId] = useState(siniflar[0]?.id ?? '')
  const [ad, setAd] = useState('')
  const [gun, setGun] = useState(0)
  const [secenek, setSecenek] = useState<SekmeSecenekleri>({})
  const donem = yil.donem as 1 | 2
  const ayni = veri.dersler.some(d =>
    d.yil === yil.ad && d.donem === donem && d.sinifId === sinifId && d.ad.toLocaleLowerCase('tr') === ad.trim().toLocaleLowerCase('tr'))
  const hazir = !!sinifId && !!ad.trim() && !!gun && !ayni
  function kaydet() {
    if (!hazir) return
    const id = yeniId()
    degistir(v => void v.dersler.push({ id, yil: yil.ad, donem, sinifId, ad: ad.trim(), gun, ...secenek, temrinler: [], notlar: {}, kayitlar: {} }))
    kapat()
    ac(id)
  }
  return (
    <TamEkran baslik={`Yeni ders (${donem}. dönem)`} kapat={kapat} eylem={<button className="ana" disabled={!hazir} onClick={kaydet}>Kaydet</button>}>
      {!siniflar.length ? <p className="bos">Önce Sınıflar bölümünden bir sınıf ekleyin.</p> : (
        <>
          <label>Sınıf
            <select value={sinifId} onChange={e => setSinifId(e.target.value)}>
              {siniflar.map(s => <option key={s.id} value={s.id}>{s.ad}</option>)}
            </select>
          </label>
          <label>Ders adı<input type="text" value={ad} onChange={e => setAd(e.target.value)} /></label>
          {ayni && <p className="hata">Bu ders zaten var.</p>}
          <label>Ders günü
            <select value={gun} onChange={e => setGun(Number(e.target.value))}>
              <option value={0} disabled>Seçin</option>
              {GUNLER.map((g, i) => <option key={g} value={i + 1}>{g}</option>)}
            </select>
          </label>
          <SekmeSecimi ders={secenek}
            turSec={(tur, acik) => setSecenek(s => ({ ...s, [tur]: acik || undefined }))}
            sekmeSec={(sekme, acik) => setSecenek(s => { const yeni = { ...s }; sekmeIsaretle(yeni, sekme, acik); return yeni })} />
        </>
      )}
    </TamEkran>
  )
}
