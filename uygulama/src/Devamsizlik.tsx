import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Araclar, OgrenciAdi, useArama } from './arayuz'
import { devamKodlari, devamToplami, harfDuzelt, isaretle, kodHatasi, kodKullaniliyor, STANDART_KODLAR } from './devam'
import type { Ders, DevamKodu, Ogrenci, Sinif, Veri } from './model'
import type { Degistir } from './ortak'
import { Simge } from './Simge'
import { ayrilabilir, useTaslak } from './taslak'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri } from './Yazdirma'
import { dersGunuNe, dersHaftalari, DINI_SON_YIL, donemAraligi, GUNLER, gunDegistir, haftaninGunu, kapanma, sonDersGunu, yarimGun, type Hafta, type Kapanma } from './takvim'
import { bugun, ogrenciSirasi, tarihMetni } from './yil'

interface Ozellik { kilitli: boolean; veri: Veri; ders: Ders; sinif: Sinif; degistir: Degistir }

const renk = (harf: string) =>
  harf === 'D' ? 'kod-d' : harf === 'G' ? 'kod-gec' : STANDART_KODLAR.some(k => k.harf === harf) ? 'kod-r' : 'kod-ozel'

const Isaretler = ({ liste }: { liste: string[] }) => <>{liste.map(h => <b key={h} className={`kod ${renk(h)}`}>{h}</b>)}</>

const KodListesi = ({ kodlar }: { kodlar: DevamKodu[] }) => (
  <ul className="kod-listesi">{kodlar.map(k => <li key={k.harf}><b className={`kod ${renk(k.harf)}`}>{k.harf}</b> {k.ad}</li>)}</ul>
)


const KISA_KAPALI = { ara: 'AT', resmi: 'RT', idari: 'İT' }
const UZUN_KAPALI: Record<Kapanma['tur'], string> = { ara: 'ARA TATİL', resmi: 'RESMİ TATİL', idari: 'İDARİ TATİL' }

/** Açık olan seçim kutusu: bir öğrenci hücresi ya da gün başlığı. */
interface Secim { tarih: string; ogrenci?: Ogrenci; capa: HTMLElement }

export function Devamsizlik({ kilitli, veri, ders, sinif, degistir }: Ozellik) {
  const t = useTaslak(ders.devam ?? {}, devam => degistir(v => void (v.dersler.find(x => x.id === ders.id)!.devam = devam)))
  // Kaydetmeden önce de taslaktaki işaretler gösterilir
  const gosterilen: Ders = { ...ders, devam: t.taslak }
  const [secim, setSecim] = useState<Secim>()
  const [yazdir, setYazdir] = useState(false)
  const [ekGun, setEkGun] = useState('')
  const arama = useArama()
  const kodlar = devamKodlari(veri)
  const yil = veri.yillar.find(y => y.ad === ders.yil)
  const donem = donemAraligi(yil, ders)
  const haftalar = dersHaftalari(yil, gosterilen)
  const girilen = haftalar.filter(h => h.kayitli && !h.kapali)
  const kisa = (g: string) => tarihMetni(g).slice(0, 5)
  const siradaki = haftalar.find(h => h.tarih >= bugun())?.tarih
  const ogrenciler = ogrenciSirasi(sinif).filter(o => !arama.gizli(o))
  const siniftaki = ogrenciler.filter(o => !o.ayrildi)
  const ayrilan = ogrenciler.filter(o => o.ayrildi)

  // Tablo bu haftaya kaydırılmış açılır
  const kaydirma = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const kutu = kaydirma.current
    const sutun = kutu?.querySelector<HTMLElement>('th[aria-current]')
    if (kutu && sutun) kutu.scrollLeft = sutun.offsetLeft - kutu.clientWidth / 2
  }, [haftalar.length, yazdir])

  function isaretDegistir(tarih: string, ogrenciId: string, harf: string | null) {
    t.degistir(devam => {
      const gun = (devam[tarih] ??= {})
      const yeni = harf === null ? [] : isaretle(gun[ogrenciId] ?? [], harf, kodlar)
      if (yeni.length) gun[ogrenciId] = yeni
      else delete gun[ogrenciId]
      // Yanlışlıkla açılıp boşaltılan gün, işlenmiş ders günü sayılmaz
      if (!Object.keys(gun).length && !ders.devam?.[tarih]) delete devam[tarih]
    })
  }

  function idariTatil(tarih: string, kapat: boolean) {
    if (kapat && !confirm(`${tarihMetni(tarih)} idari tatil olarak kapatılsın mı? Bu gün tüm derslerinizde kapanır; girilmiş işaretler saklanır ama sayılmaz.`)) return
    degistir(v => {
      const y = v.yillar.find(x => x.ad === ders.yil)!
      const digerleri = (y.idari ?? []).filter(g => g !== tarih)
      y.idari = kapat ? [...digerleri, tarih].sort() : digerleri
    })
    setSecim(undefined)
  }

  function gunEkle() {
    const kapali = kapanma(yil, ekGun)
    if (kapali) return alert(`${tarihMetni(ekGun)} · ${kapali.ad}. Bu gün kapalı.`)
    t.degistir(devam => void (devam[ekGun] ??= {}))
    setEkGun('')
  }

  if (yazdir) {
    // Çizelgede tatil haftaları da kısaltmasıyla görünür
    const sutunlar = haftalar.filter(h => h.kayitli || h.kapali || h.tarih <= bugun())
    return (
      <CizelgeOnizleme ayarlar={veri.ayarlar} ders={ders} sinif={sinif} baslik="Devamsızlık ve Malzeme Çizelgesi" kapat={() => setYazdir(false)}
        sutunlar={[...OGRENCI_SUTUNLARI, ...sutunlar.map(h => ({ ad: kisa(h.tarih), dik: true, alt: h.kapali && KISA_KAPALI[h.kapali.tur] })), ...kodlar.map(k => ({ ad: k.harf }))]}
        satirlar={ogrenciHucreleri(sinif).map(({ o, hucreler }) => {
          const toplam = devamToplami(ders, o.id, g => !!kapanma(yil, g))
          return [...hucreler, ...sutunlar.map(h => (h.kapali ? '' : (ders.devam?.[h.tarih]?.[o.id] ?? []).join(' '))), ...kodlar.map(k => toplam[k.harf] ?? '')]
        })}
        ek={<p className="ipucu">{kodlar.map(k => `${k.harf}: ${k.ad}`).join(' · ')} · RT: Resmi tatil · İT: İdari tatil · AT: Ara tatil · Girilen ders günü: {dersHaftalari(yil, ders).filter(h => h.kayitli && !h.kapali).length}</p>} />
    )
  }

  const hucre = (h: Hafta, o: Ogrenci) => {
    const liste = t.taslak[h.tarih]?.[o.id] ?? []
    // Ayrılan öğrencinin kaydı görünür ama değiştirilemez
    return (
      <td key={h.tarih} className="gun-hucre">
        {kilitli || o.ayrildi ? <span><Isaretler liste={liste} /></span> : (
          <button aria-label={`${o.ad} ${tarihMetni(h.tarih)}${liste.length ? `: ${liste.join(' ')}` : ''}`} aria-haspopup="dialog"
            aria-expanded={secim?.tarih === h.tarih && secim.ogrenci?.id === o.id}
            onClick={e => setSecim({ tarih: h.tarih, ogrenci: o, capa: e.currentTarget })}>
            <Isaretler liste={liste} />
          </button>
        )}
      </td>
    )
  }

  const satir = (o: Ogrenci, i: number) => (
    <tr key={o.id} className={o.ayrildi ? 'ayrilan' : ''}>
      <td className="soluk sabit-no">{o.no}</td><OgrenciAdi o={o} />
      {haftalar.map(h => {
        if (!h.kapali) return hucre(h, o)
        // Tatil sütunu sınıftaki öğrenciler boyunca tek hücredir
        if (o.ayrildi) return <td key={h.tarih} className={`tatil ${h.kapali.tur}`} />
        return i === 0 && (
          <td key={h.tarih} rowSpan={siniftaki.length} className={`tatil ${h.kapali.tur}`} title={h.kapali.ad}>
            <span>{UZUN_KAPALI[h.kapali.tur]}</span>
          </td>
        )
      })}
    </tr>
  )

  const secilenHafta = haftalar.find(h => h.tarih === secim?.tarih)

  return (
    <>
      <Araclar taslak={t} kilitli={kilitli} arama={arama.kutu} yazdir={() => setYazdir(true)} />
      <section className="kart dolgu">
        <div className="satir ara">
          <div>
            <strong>Dönem haftaları{sonDersGunu(ders) && ` · ders günü ${GUNLER[sonDersGunu(ders)! - 1]}`}</strong>
            <p className="ipucu">
              {donem ? `${tarihMetni(donem.bas)} – ${tarihMetni(donem.bit)}` : 'Dönem tarihleri girilmemiş: "Derslerim" sayfasındaki "Dönem tarihleri" bölümünden girin.'}
              {' · '}{girilen.length} ders günü girildi.{!kilitli && ' İşaretlemek için hücreye, tatil ve gün seçenekleri için tarihe tıklayın.'}
            </p>
          </div>
          {!kilitli && (
            <div className="satir">
              <input type="date" aria-label="Ek ders günü" value={ekGun} onChange={e => setEkGun(e.target.value)} />
              <button disabled={!ekGun || haftalar.some(h => h.tarih === ekGun)} onClick={gunEkle}><Simge ad="arti" /> Ek gün</button>
            </div>
          )}
        </div>
        {donem && Number(donem.bit.slice(0, 4)) > DINI_SON_YIL && (
          <p className="uyari">{DINI_SON_YIL} sonrasının dini bayram tarihleri tanımlı değil; o günleri idari tatil olarak kapatın.</p>
        )}
        {!ders.gun && !kilitli && <GunSecimi ders={ders} degistir={degistir} />}
      </section>
      <div className="kaydir kart" ref={kaydirma}>
        <table className="tablo devam-tablo">
          <thead>
            <tr>
              <th className="sabit-no">No</th><th className="ad ayrac">Ad Soyad</th>
              {haftalar.map(h => {
                const baslik = `${tarihMetni(h.tarih)} ${GUNLER[haftaninGunu(h.tarih) - 1]}${h.no ? `, ${h.no}. hafta` : ''}${h.kapali ? `, ${h.kapali.ad}` : ''}${yarimGun(h.tarih) ? ', öğleden sonra tatil' : ''}${h.programDisi ? ', ek gün' : ''}`
                // Resmi ve ara tatil kendiliğinden kapanır; açılacak seçeneği yoktur
                const secenekli = !kilitli && (!h.kapali || h.kapali.tur === 'idari')
                const sinifi = ['gun-baslik', h.kapali && `tatil ${h.kapali.tur}`, h.kayitli && !h.kapali && 'girildi', h.programDisi && 'ek'].filter(Boolean).join(' ')
                return (
                  <th key={h.tarih} className={sinifi} title={baslik} aria-current={h.tarih === siradaki ? 'date' : undefined}>
                    {secenekli
                      ? <button aria-label={`${tarihMetni(h.tarih)} gün seçenekleri`} aria-haspopup="dialog" onClick={e => setSecim({ tarih: h.tarih, capa: e.currentTarget })}><span>{tarihMetni(h.tarih)}</span></button>
                      : <span>{tarihMetni(h.tarih)}</span>}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {siniftaki.map(satir)}
            {ayrilan.length > 0 && <tr className="ayrilan-basligi"><th colSpan={2}>Ayrılan öğrenciler</th><th colSpan={haftalar.length || 1} /></tr>}
            {ayrilan.map(satir)}
          </tbody>
        </table>
      </div>
      <section className="kart dolgu"><KodListesi kodlar={kodlar} /></section>
      {ders.gun && !kilitli && <GunDegisikligi ders={ders} degistir={degistir} />}
      <IsaretTanimlari veri={veri} degistir={degistir} />

      {secim && secilenHafta && (
        <AcilirKutu key={`${secim.tarih}${secim.ogrenci?.id}`} capa={secim.capa} kapat={() => setSecim(undefined)}
          baslik={`${secim.ogrenci ? `${secim.ogrenci.ad} · ` : ''}${tarihMetni(secim.tarih)}`}>
          {secim.ogrenci ? (
            <>
              <div className="secenek-listesi">
                {kodlar.map(k => {
                  const secili = !!t.taslak[secim.tarih]?.[secim.ogrenci!.id]?.includes(k.harf)
                  return (
                    <button key={k.harf} aria-pressed={secili} onClick={() => isaretDegistir(secim.tarih, secim.ogrenci!.id, k.harf)}>
                      <b className={`kod ${renk(k.harf)}`}>{k.harf}</b> {k.ad}
                    </button>
                  )
                })}
              </div>
              <footer>
                <button onClick={() => isaretDegistir(secim.tarih, secim.ogrenci!.id, null)}>Temizle</button>
                <button className="koyu" onClick={() => { secim.capa.focus(); setSecim(undefined) }}>Tamam</button>
              </footer>
            </>
          ) : (
            <div className="gun-secenekleri">
              {secilenHafta.kapali ? null : (
                <label>
                  <input type="checkbox" checked={secilenHafta.kayitli} disabled={Object.keys(t.taslak[secim.tarih] ?? {}).length > 0}
                    onChange={e => t.degistir(devam => { if (e.target.checked) devam[secim.tarih] = {}; else delete devam[secim.tarih] })} />
                  {' '}Ders yapıldı <small>(işaretsiz öğrenci derste)</small>
                </label>
              )}
              <label>
                <input type="checkbox" checked={secilenHafta.kapali?.tur === 'idari'} onChange={e => idariTatil(secim.tarih, e.target.checked)} /> İdari tatil
              </label>
              {Object.keys(t.taslak[secim.tarih] ?? {}).length > 0 && (
                <button className="tehlike" onClick={() => {
                  if (!confirm(`${tarihMetni(secim.tarih)} gününün tüm işaretleri silinsin mi?`)) return
                  t.degistir(devam => void delete devam[secim.tarih])
                  setSecim(undefined)
                }}><Simge ad="sil" /> Günün işaretlerini sil</button>
              )}
            </div>
          )}
        </AcilirKutu>
      )}
    </>
  )
}

/** Tıklanan hücrenin üstünde (yer yoksa altında) açılan seçim kutusu. */
function AcilirKutu({ capa, baslik, kapat, children }: { capa: HTMLElement; baslik: string; kapat: () => void; children: React.ReactNode }) {
  const kutu = useRef<HTMLDivElement>(null)
  const kapatRef = useRef(kapat)
  kapatRef.current = kapat

  useLayoutEffect(() => {
    function yerlestir() {
      const k = kutu.current!
      const c = capa.getBoundingClientRect()
      const ust = c.top - k.offsetHeight - 6
      const sol = c.left + c.width / 2 - k.offsetWidth / 2
      k.style.top = `${Math.max(8, ust >= 8 ? ust : Math.min(c.bottom + 6, innerHeight - k.offsetHeight - 8))}px`
      k.style.left = `${Math.max(8, Math.min(sol, document.documentElement.clientWidth - k.offsetWidth - 8))}px`
    }
    yerlestir()
    kutu.current!.querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true })
    addEventListener('scroll', yerlestir, true)
    addEventListener('resize', yerlestir)
    return () => {
      removeEventListener('scroll', yerlestir, true)
      removeEventListener('resize', yerlestir)
    }
  }, [capa])

  useEffect(() => {
    const disari = (e: PointerEvent) => {
      if (!kutu.current!.contains(e.target as Node) && !capa.contains(e.target as Node)) kapatRef.current()
    }
    const tus = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      capa.focus()
      kapatRef.current()
    }
    document.addEventListener('pointerdown', disari)
    document.addEventListener('keydown', tus)
    return () => {
      document.removeEventListener('pointerdown', disari)
      document.removeEventListener('keydown', tus)
    }
  }, [capa])

  return (
    <div ref={kutu} className="acilir" role="dialog" aria-label={baslik}>
      <header><strong>{baslik}</strong><button aria-label="Kapat" onClick={kapat}>✕</button></header>
      {children}
    </div>
  )
}

const GunSecenekleri = () => <>{GUNLER.map((g, i) => <option key={g} value={i + 1}>{g}</option>)}</>

/** Ders günü girilmemiş eski dersler için. */
function GunSecimi({ ders, degistir }: { ders: Ders; degistir: Degistir }) {
  return (
    <label className="alan">Haftaların listelenmesi için dersin gününü seçin
      <select value="" onChange={e => degistir(v => void (v.dersler.find(x => x.id === ders.id)!.gun = Number(e.target.value)))}>
        <option value="" disabled>Seçin</option>
        <GunSecenekleri />
      </select>
    </label>
  )
}

function GunDegisikligi({ ders, degistir }: { ders: Ders; degistir: Degistir }) {
  const [tarih, setTarih] = useState(bugun)
  const [gun, setGun] = useState(0)
  const degisimler = ders.gunDegisimleri ?? []
  const dersiDegistir = (islem: (d: Ders) => void) => degistir(v => islem(v.dersler.find(x => x.id === ders.id)!))
  const ayni = !!gun && dersGunuNe(ders, tarih) === gun
  return (
    <details className="kart katlanir">
      <summary>Ders gününü değiştir <span className="cip">{GUNLER[sonDersGunu(ders)! - 1]}</span></summary>
      <div className="govde">
        <p className="ipucu">Ders programı değiştiğinde kullanın. Seçtiğiniz tarihten önceki haftalar ve girilmiş kayıtlar değişmez.</p>
        <p className="ipucu">Başlangıçtaki gün: {GUNLER[ders.gun! - 1]}{degisimler.map(d => ` → ${tarihMetni(d.tarih)} tarihinden itibaren ${GUNLER[d.gun - 1]}`)}</p>
        <form className="alanlar" onSubmit={e => {
          e.preventDefault()
          if (!tarih || !gun || ayni) return
          dersiDegistir(d => gunDegistir(d, tarih, gun))
          setGun(0)
        }}>
          <label className="alan">Bu tarihten itibaren <input type="date" value={tarih} onChange={e => setTarih(e.target.value)} /></label>
          <label className="alan">Yeni ders günü
            <select value={gun} onChange={e => setGun(Number(e.target.value))}>
              <option value={0} disabled>Seçin</option>
              <GunSecenekleri />
            </select>
          </label>
          <button className="kaydet" disabled={!tarih || !gun || ayni}>Günü değiştir</button>
          {degisimler.length > 0 && (
            <button type="button" className="tehlike" onClick={() => dersiDegistir(d => void d.gunDegisimleri!.pop())}>Son değişikliği geri al</button>
          )}
          {ayni && <span className="ipucu form-notu">Ders o tarihte zaten bu günde.</span>}
        </form>
      </div>
    </details>
  )
}

function GunPenceresi({ tarih, gunSec, kapat, kilitli, veri, ders, sinif, degistir }: Ozellik & {
  tarih: string; gunSec: (t: string) => void; kapat: () => void
}) {
  const kayitli = ders.devam?.[tarih]
  const dersiDegistir = (islem: (d: Ders) => void) => degistir(v => islem(v.dersler.find(x => x.id === ders.id)!))
  const t = useTaslak(kayitli ?? {}, yeni => dersiDegistir(d => void (d.devam = { ...d.devam, [tarih]: yeni })))
  const kodlar = devamKodlari(veri)
  const kapali = kapanma(veri.yillar.find(y => y.ad === ders.yil), tarih)
  const salt = kilitli || !!kapali
  const pencere = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!pencere.current?.open) pencere.current?.showModal()
  }, [])
  const vazgec = () => ayrilabilir() && kapat()

  return (
    <dialog ref={pencere} className="pencere" aria-labelledby="gun-basligi" onCancel={e => { e.preventDefault(); vazgec() }}>
      <header>
        <h2 id="gun-basligi">{salt ? 'Devamsızlık' : kayitli ? 'Devamsızlığı düzenle' : 'Devamsızlık girişi'}</h2>
        <button aria-label="Pencereyi kapat" onClick={vazgec}>✕</button>
      </header>
      <div className="pencere-ust">
        <label className="alan">Ders günü
          <input type="date" value={tarih} onChange={e => e.target.value && ayrilabilir() && gunSec(e.target.value)} />
        </label>
        <KodListesi kodlar={kodlar} />
        {kapali && <p className="uyari kapali-notu">{tarihMetni(tarih)} · {kapali.ad}. Bu gün kapalı, giriş yapılamaz.</p>}
      </div>
      <ul className="yoklama">
        {ogrenciSirasi(sinif).map(o => {
          const secili = t.taslak[o.id] ?? []
          // Ayrılan öğrencinin kaydı görünür ama değiştirilemez
          const girisKapali = salt || !!o.ayrildi
          return (
            <li key={o.id} className={o.ayrildi ? 'ayrildi-satir' : ''}>
              <span className="yoklama-ad"><small>{o.no}</small> {o.ad}{o.ayrildi && <small> (ayrıldı: {tarihMetni(o.ayrildi)})</small>}</span>
              <span className="secim" role="group" aria-label={`${o.ad} işaretleri`}>
                {kodlar.map(k => (
                  <button key={k.harf} className={secili.includes(k.harf) ? `kod ${renk(k.harf)} secildi` : 'kod'} title={k.ad}
                    aria-label={`${o.ad} ${k.ad}`} aria-pressed={secili.includes(k.harf)} disabled={girisKapali}
                    onClick={() => t.degistir(g => {
                      const yeni = isaretle(g[o.id] ?? [], k.harf, kodlar)
                      if (yeni.length) g[o.id] = yeni
                      else delete g[o.id]
                    })}>{k.harf}</button>
                ))}
              </span>
            </li>
          )
        })}
      </ul>
      <footer>
        {kayitli && !salt && (
          <button className="tehlike" onClick={() => {
            if (!confirm(`${tarihMetni(tarih)} gününün tüm kaydı silinsin mi?`)) return
            dersiDegistir(d => void delete d.devam?.[tarih])
            kapat()
          }}><Simge ad="sil" /> Günü sil</button>
        )}
        <span className="ipucu">İşaretlenmeyen öğrenci derste sayılır.</span>
        <button onClick={vazgec}>{salt ? 'Kapat' : 'Vazgeç'}</button>
        {!salt && <button className="kaydet" onClick={() => { t.kaydet(); kapat() }}><Simge ad="kaydet" /> Kaydet</button>}
      </footer>
    </dialog>
  )
}

/** Öğretmenin kendi işaretleri tüm derslerinde ortaktır. */
function IsaretTanimlari({ veri, degistir }: { veri: Veri; degistir: Degistir }) {
  const [harf, setHarf] = useState('')
  const [ad, setAd] = useState('')
  const kendi = veri.devamKodlari ?? []
  const hata = kodHatasi(veri, harf, ad)
  return (
    <details className="kart katlanir">
      <summary>Kendi işaretlerim <span className="cip">{kendi.length ? kendi.map(k => k.harf).join(' · ') : 'yok'}</span></summary>
      <div className="govde">
        <p className="ipucu">Örneğin Ö: Önlük getirmedi, M: Malzeme getirmedi. Tanımlar tüm derslerinizde geçerlidir.</p>
        {kendi.map(k => (
          <div className="olcut-satiri" key={k.harf}>
            <b className="kod kod-ozel">{k.harf}</b>
            <input className="olcut-adi" aria-label={`${k.harf} açıklaması`} defaultValue={k.ad}
              onBlur={e => {
                const yeni = e.target.value.trim()
                if (!yeni) e.target.value = k.ad
                else if (yeni !== k.ad) degistir(v => void (v.devamKodlari!.find(x => x.harf === k.harf)!.ad = yeni))
              }} />
            <button className="tehlike" aria-label={`${k.harf} işaretini sil`} onClick={() => {
              if (kodKullaniliyor(veri, k.harf)) return alert(`${k.harf} işareti girilmiş kayıtlarda kullanılıyor; silinemez.`)
              degistir(v => void (v.devamKodlari = v.devamKodlari!.filter(x => x.harf !== k.harf)))
            }}>Sil</button>
          </div>
        ))}
        <form className="alanlar" onSubmit={e => {
          e.preventDefault()
          if (hata) return
          degistir(v => void (v.devamKodlari = [...(v.devamKodlari ?? []), { harf: harfDuzelt(harf), ad: ad.trim() }]))
          setHarf('')
          setAd('')
        }}>
          <label className="alan">İşaret <input className="puan" maxLength={2} value={harf} onChange={e => setHarf(e.target.value)} /></label>
          <label className="alan genis-alan">Açıklama <input value={ad} onChange={e => setAd(e.target.value)} /></label>
          <button className="ekle" disabled={!!hata}><Simge ad="arti" /> İşaret ekle</button>
          {(harf || ad) && hata && <span className="uyari form-notu">{hata}</span>}
        </form>
      </div>
    </details>
  )
}
