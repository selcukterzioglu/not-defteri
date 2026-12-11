// Yıllık Plan sayfası: dosyadan yükleme, haftalara göre inceleme ve derslere bağlama.
import { onayIste } from './ileti'
import { useState } from 'react'
import { SayfaBasligi } from './arayuz'
import { DbfOnizleme, type DbfBaslangici } from './DbfAktar'
import { DersSecimi, yilDersleri } from './DersSecimi'
import { FormTemrinleri, GunlukCikti, HaftaDuzenle, YillikCikti } from './PlanCiktilari'
import { yillikPlanXlsx } from './planCikti'
import { uretilenPlaniEkle } from './planUret'
import { Pencere } from './Pencere'
import { dersPlaniOku, guncelSatirlar, haftaNumaralari, planAdi, planEkle, planSil, satirOzeti, type OkunanPlan } from './dersPlani'
import { kilitliMi } from './hesap'
import { yeniId, type PlanSatiri, Veri, YillikPlan as Plan } from './model'
import type { Degistir } from './ortak'
import { Simge } from './Simge'
import { gunEkle } from './takvim'
import { bugun, guncelYil, tarihMetni } from './yil'

const takvimYiliAdi = () => {
  const [yil, ay] = bugun().split('-').map(Number)
  return ay >= 8 ? `${yil}-${yil + 1}` : `${yil - 1}-${yil}`
}

const haftaAraligi = (tarih?: string) => (tarih ? `${tarihMetni(tarih).slice(0, 5)} – ${tarihMetni(gunEkle(tarih, 4))}` : 'Tarihsiz')
const kucuk = (s: string) => s.toLocaleLowerCase('tr')

interface Okunan { plan: OkunanPlan; dosya: string }

export function YillikPlan({ veri, degistir, secili, sec, derslereGit }: { veri: Veri; degistir: Degistir; secili?: string; sec: (id?: string) => void; derslereGit: () => void }) {
  const planlar = [...(veri.planlar ?? [])].sort((a, b) => b.yil.localeCompare(a.yil) || a.ad.localeCompare(b.ad, 'tr'))
  const plan = planlar.find(p => p.id === secili) ?? planlar[0]
  const [okunan, setOkunan] = useState<Okunan>()
  const [hata, setHata] = useState('')
  const [okunuyor, setOkunuyor] = useState(false)
  const [form, setForm] = useState<DbfBaslangici>()
  const [cikti, setCikti] = useState<{ tur: 'yillik' } | { tur: 'gunluk'; sira: number }>()

  async function formOku(dosya: File) {
    setHata('')
    setOkunuyor(true)
    try {
      const [{ pdfTablo }, { dbfCoz }] = await Promise.all([import('./pdfYukle'), import('./dbfOku')])
      const bilgi = dbfCoz(await pdfTablo(new Uint8Array(await dosya.arrayBuffer())))
      if (bilgi) setForm({ bilgi, dosya: dosya.name })
      else setHata(`"${dosya.name}" ders bilgi formu olarak okunamadı. MEB'in "Ders Bilgi Formu" PDF'ini (taranmış resim değil) seçin.`)
    } catch (e) {
      console.error(e)
      setHata(`"${dosya.name}" okunamadı.`)
    }
    setOkunuyor(false)
  }

  async function yukle(dosya: File) {
    setHata('')
    setOkunuyor(true)
    const yeni = await dosya.arrayBuffer()
      .then(b => dersPlaniOku(new Uint8Array(b), dosya.name, guncelYil(veri)?.ad ?? takvimYiliAdi()))
      .catch(e => void console.error(e))
    setOkunuyor(false)
    if (yeni) return setOkunan({ plan: yeni, dosya: dosya.name })
    setHata(`"${dosya.name}" içinde yıllık plan okunamadı. Excel (.xlsx, .xlsm) ya da Word (.docx) dosyasında başlık satırında "AY", "HAFTA", "SAAT" sütunları olan ve her haftanın tarihi yazılı bir tablo olmalı. Eski .xls / .doc dosyalarını önce yeni biçimde kaydedin; PDF desteklenmiyor.`)
  }

  const dosyaDugmesi = (yazi: string, accept: string, oku: (d: File) => Promise<unknown>) => (
    <label className="dosya-dugmesi">
      <Simge ad="yukle" /> {okunuyor ? 'Okunuyor…' : yazi}
      <input type="file" accept={accept} disabled={okunuyor} onChange={e => {
        const dosya = e.target.files?.[0]
        e.target.value = ''
        if (dosya) void oku(dosya)
      }} />
    </label>
  )
  const dugme = <div className="satir">{dosyaDugmesi('Hazır plan yükle', '.xlsx,.xlsm,.docx', yukle)}{dosyaDugmesi('Ders bilgi formundan hazırla', '.pdf,application/pdf', formOku)}</div>

  if (plan && cikti) {
    return cikti.tur === 'yillik'
      ? <YillikCikti veri={veri} plan={plan} kapat={() => setCikti(undefined)} />
      : <GunlukCikti veri={veri} plan={plan} sira={cikti.sira} kapat={() => setCikti(undefined)} />
  }

  return (
    <div>
      <SayfaBasligi baslik="Yıllık Plan" aciklama="Derslerin ünitelendirilmiş yıllık planları, hafta hafta">{dugme}</SayfaBasligi>
      {hata && <p role="alert" className="uyari">{hata}</p>}
      {!guncelYil(veri)?.takvim && (
        <div className="kart dolgu">
          <p>Ders bilgi formundan plan hazırlamak için yalnız eğitim öğretim yılının açılmış ve dönem tarihlerinin girilmiş olması yeterli; sınıf ve ders gerekmez.{' '}
            <button onClick={derslereGit}>{guncelYil(veri) ? 'Dönem tarihlerini gir' : 'Eğitim öğretim yılını aç'}</button>
          </p>
        </div>
      )}
      {okunan && <Onizleme veri={veri} okunan={okunan} kapat={() => setOkunan(undefined)} kaydet={(ad, dersIds) => {
        const id = yeniId()
        degistir(v => planEkle(v, okunan.plan, ad, okunan.dosya, dersIds, id))
        sec(id)
        setOkunan(undefined)
      }} />}
      {form && <DbfOnizleme veri={veri} baslangic={form} kapat={() => setForm(undefined)} kaydet={(yeni, ad, dersIds) => {
        const id = form.eski?.id ?? yeniId()
        degistir(v => {
          if (form.eski) planSil(v, id)
          uretilenPlaniEkle(v, yeni, ad, form.dosya, dersIds, id)
        })
        sec(id)
        setForm(undefined)
      }} />}
      {!plan ? (
        <div className="kart dolgu bos-durum">
          <Simge ad="takvim" />
          <h3>Henüz yıllık plan yok</h3>
          <p className="ipucu">Okulunuzda hazırladığınız Excel ya da Word planını yükleyin ya da MEB ders bilgi formunun PDF'inden yıllık ve günlük planı hazırlatın; hangi hafta hangi konunun işleneceğini buradan ve ders ekranından görün.</p>
        </div>
      ) : (
        <>
          {planlar.length > 1 && (
            <label className="alan plan-secimi">Plan
              <select value={plan.id} onChange={e => sec(e.target.value)}>
                {planlar.map(p => <option key={p.id} value={p.id}>{p.ad} · {p.yil}</option>)}
              </select>
            </label>
          )}
          <PlanGorunumu key={plan.id} veri={veri} plan={plan} degistir={degistir} yazdir={() => setCikti({ tur: 'yillik' })} gunluk={sira => setCikti({ tur: 'gunluk', sira })}
            yenidenHazirla={() => setForm({ bilgi: plan.kaynak!.bilgi, dosya: plan.dosya, eski: plan })} />
        </>
      )}
    </div>
  )
}

function Onizleme({ veri, okunan: { plan, dosya }, kaydet, kapat }: { veri: Veri; okunan: Okunan; kaydet: (ad: string, dersIds: string[]) => void; kapat: () => void }) {
  const [ad, setAd] = useState(() => planAdi(dosya))
  const [dersIds, setDersIds] = useState<string[]>([])
  const nolar = haftaNumaralari(plan.satirlar)
  const hafta = new Set(nolar.filter(Boolean)).size
  const tarihler = plan.satirlar.flatMap(s => s.tarih ?? []).sort()
  const dersler = yilDersleri(veri, plan.yil).filter(d => !kilitliMi(veri.dersler, d))
  return (
    <Pencere baslik="Yıllık planı kontrol edin" altBaslik={dosya} kapat={kapat}
      alt={<><button onClick={kapat}>Vazgeç</button><button className="kaydet" onClick={() => kaydet(ad, dersIds)}><Simge ad="kaydet" /> Planı kaydet</button></>}>
      <label className="alan">Planın adı <input value={ad} onChange={e => setAd(e.target.value)} /></label>
      <p className="ozet">
        <span><strong>{plan.yil}</strong> eğitim yılı</span>
        <span><strong>{hafta}</strong> ders haftası</span>
        {tarihler.length > 0 && <span>{tarihMetni(tarihler[0])} – {tarihMetni(gunEkle(tarihler.at(-1)!, 4))}</span>}
      </p>
      <p className="ipucu">Sütunlar: {plan.sutunlar.join(' · ')}</p>
      {plan.uyarilar.length > 0 && (
        <div className="plan-uyarilari">
          <strong>Dosyada kontrol edilmesi gereken {plan.uyarilar.length} yer var</strong>
          <ul>{plan.uyarilar.map((u, i) => <li key={i}>{u}</li>)}</ul>
        </div>
      )}
      <DersSecimi veri={veri} yil={plan.yil} dersler={dersler} secili={id => dersIds.includes(id)}
        degistir={(id, secildi) => setDersIds(x => (secildi ? [...x, id] : x.filter(y => y !== id)))} />
    </Pencere>
  )
}

function Ayrintilar({ plan, satir }: { plan: Plan; satir: PlanSatiri }) {
  return (
    <dl className="plan-ayrintisi">
      {plan.sutunlar.map((s, i) => plan.metinler[satir.h[i]] && (
        <div key={i}><dt>{s}</dt><dd>{plan.metinler[satir.h[i]]}</dd></div>
      ))}
    </dl>
  )
}

function PlanGorunumu({ veri, plan, degistir, yazdir, gunluk, yenidenHazirla }: {
  veri: Veri; plan: Plan; degistir: Degistir; yazdir: () => void; gunluk: (sira: number) => void; yenidenHazirla: () => void
}) {
  const [duzenlenen, setDuzenlenen] = useState<number>()
  const [temrinAcik, setTemrinAcik] = useState(false)
  function excelIndir() {
    const adres = URL.createObjectURL(new Blob([yillikPlanXlsx(veri, plan)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    const a = document.createElement('a')
    a.href = adres
    a.download = `${plan.ad} ${plan.yil} yillik plan.xlsx`.replace(/[\\/:*?"<>|]/g, '-')
    a.click()
    URL.revokeObjectURL(adres)
  }
  const haftaDugmeleri = (sira: number) => (
    <div className="satir plan-hafta-dugmeleri">
      {plan.kaynak && <button onClick={() => gunluk(sira)}><Simge ad="yazdir" /> Günlük plan</button>}
      <button onClick={() => setDuzenlenen(sira)}>Haftayı düzelt</button>
    </div>
  )
  const [aranan, setAranan] = useState('')
  const [acik, setAcik] = useState<Set<number>>(() => new Set())
  const nolar = haftaNumaralari(plan.satirlar)
  const guncel = guncelSatirlar(plan, bugun())
  const bu = kucuk(aranan.trim())
  const gorunen = plan.satirlar.map((s, i) => ({ s, i })).filter(({ s }) =>
    !bu || kucuk([s.tatil ?? '', ...s.h.map(n => plan.metinler[n])].join(' ').replace(/\s+/g, ' ')).includes(bu))
  const ay = (t?: string) => (t ? new Date(`${gunEkle(t, 3)}T00:00:00Z`).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '')
  const hepsiAcik = gorunen.every(({ s, i }) => s.tatil || acik.has(i))

  return (
    <>
      <section className="kart dolgu">
        <div className="satir ara">
          <div><strong>{plan.ad}</strong><p className="ipucu">{plan.yil} · {new Set(nolar.filter(Boolean)).size} ders haftası · {plan.dosya}</p></div>
          <button className="tehlike" onClick={() => void onayIste(`"${plan.ad}" planı silinsin mi? Derslerin notları etkilenmez.`, { evet: 'Sil', tehlike: true }).then(e => e && degistir(v => planSil(v, plan.id)))}><Simge ad="sil" /> Planı sil</button>
        </div>
        <div className="satir">
          <button onClick={excelIndir}><Simge ad="indir" /> Excel olarak indir</button>
          <button onClick={yazdir}><Simge ad="yazdir" /> Yazdır / PDF</button>
          {plan.kaynak && <button onClick={() => setTemrinAcik(true)}><Simge ad="temrin" /> Temrinleri derse aktar</button>}
          {plan.kaynak && <button onClick={yenidenHazirla}>Formu düzelt, yeniden hazırla</button>}
        </div>
        <details className="aktar">
          <summary>Planı izleyen dersler ({veri.dersler.filter(d => d.planId === plan.id).length})</summary>
          <DersSecimi veri={veri} yil={plan.yil} dersler={yilDersleri(veri, plan.yil)} secili={id => veri.dersler.find(d => d.id === id)?.planId === plan.id}
            degistir={(id, secildi) => degistir(v => void (v.dersler.find(d => d.id === id)!.planId = secildi ? plan.id : undefined))} />
        </details>
      </section>

      <section className="kart dolgu bu-hafta">
        {guncel.satirlar.length ? (
          <>
            <p className="kart-basligi"><Simge ad="takvim" /> <strong>{guncel.buHafta ? 'Bu hafta' : 'Sıradaki hafta'}</strong> <span className="cip">{haftaAraligi(guncel.tarih)}</span></p>
            {guncel.satirlar.map((s, i) => (s.tatil ? <p key={i}>{s.tatil}</p> : <div key={i}><Ayrintilar plan={plan} satir={s} />{haftaDugmeleri(plan.satirlar.indexOf(s))}</div>))}
          </>
        ) : <p>Bu planın haftaları tamamlandı.</p>}
      </section>

      <div className="satir plan-araclari">
        <label className="arama"><Simge ad="ara" /><input type="search" aria-label="Planda ara" placeholder="Planda ara..." value={aranan} onChange={e => setAranan(e.target.value)} /></label>
        <button onClick={() => setAcik(new Set(hepsiAcik ? [] : gorunen.map(g => g.i)))}>{hepsiAcik ? 'Tümünü kapat' : 'Tümünü aç'}</button>
      </div>
      {duzenlenen !== undefined && <HaftaDuzenle plan={plan} sira={duzenlenen} degistir={degistir} kapat={() => setDuzenlenen(undefined)} />}
      {temrinAcik && <FormTemrinleri veri={veri} plan={plan} degistir={degistir} kapat={() => setTemrinAcik(false)} />}
      {!gorunen.length && <p className="ipucu">Aranan yazı planda yok.</p>}
      {gorunen.map(({ s, i }, n) => (
        <div key={i}>
          {ay(s.tarih) && ay(s.tarih) !== ay(gorunen[n - 1]?.s.tarih) && <h2 className="plan-ay-basligi">{ay(s.tarih)}</h2>}
          {s.tatil ? <p className="plan-tatil">{s.tatil}</p> : (
            <details className={s.tarih && s.tarih === guncel.tarih ? 'kart plan-haftasi guncel' : 'kart plan-haftasi'} open={acik.has(i)}
              onToggle={e => {
                const simdi = e.currentTarget.open
                setAcik(x => { if (x.has(i) === simdi) return x; const y = new Set(x); if (simdi) y.add(i); else y.delete(i); return y })
              }}>
              <summary>
                <span className="plan-no"><strong>{nolar[i]}. hafta</strong><small>{haftaAraligi(s.tarih)}{s.saat && ` · ${s.saat} saat`}</small></span>
                <span className="plan-ozeti">{satirOzeti(plan, s)}</span>
              </summary>
              {acik.has(i) && <><Ayrintilar plan={plan} satir={s} />{haftaDugmeleri(i)}</>}
            </details>
          )}
        </div>
      ))}
    </>
  )
}

/** Ders ekranında planın bu haftaki konusu. */
/** Ders ekranında araç çubuğundaki "Plan" düğmesi: bu haftanın (yoksa sıradaki haftanın) konusu ve ayrıntıları. */
export function PlanDugmesi({ plan, ac }: { plan: Plan; ac: () => void }) {
  const [acik, setAcik] = useState(false)
  const guncel = guncelSatirlar(plan, bugun())
  const kapat = () => setAcik(false)
  return (
    <>
      <button className="plan-dugmesi yazdirma-disi" aria-haspopup="dialog" title={guncel.satirlar.map(s => satirOzeti(plan, s)).join(' · ')}
        onClick={() => setAcik(true)}><Simge ad="takvim" /> Plan</button>
      {acik && (
        <Pencere genis baslik={!guncel.tarih ? 'Yıllık plan tamamlandı' : guncel.buHafta ? 'Bu hafta' : 'Sıradaki hafta'}
          altBaslik={`${plan.ad}${guncel.tarih ? ` · ${haftaAraligi(guncel.tarih)}` : ''}`} kapat={kapat}
          alt={<>
            <button onClick={kapat}>Kapat</button>
            <button className="kaydet" onClick={() => { kapat(); ac() }}><Simge ad="takvim" /> Yıllık planda aç</button>
          </>}>
          {!guncel.tarih ? <p>Planda bugünden sonra hafta kalmadı.</p>
            : guncel.satirlar.map((s, i) => s.tatil
              ? <p key={i}><strong>{s.tatil}</strong></p>
              : <div key={i}>
                  <p className="kart-basligi"><strong>{satirOzeti(plan, s)}</strong>{s.saat && <span className="cip">{s.saat} saat</span>}</p>
                  <Ayrintilar plan={plan} satir={s} />
                </div>)}
        </Pencere>
      )}
    </>
  )
}
