import { bilgiVer, onayIste } from './ileti'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Araclar, OgrenciAdi, useArama } from './arayuz'
import { cizelgeKodlari, harfDuzelt, isaretle, isaretToplami, KOD_ALANI, kodHatasi, kodKullaniliyor, STANDART_KODLAR, VARSAYILAN_GOREVLER, type Tur } from './devam'
import type { Ders, DevamKodu, Ogrenci, Sinif, Veri } from './model'
import type { Degistir } from './ortak'
import { SabitTablo } from './SabitTablo'
import { Simge } from './Simge'
import { ayrilabilir, useTaslak } from './taslak'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri } from './Yazdirma'
import { dersHaftalari, DINI_SON_YIL, donemAraligi, GUNLER, haftaninGunu, kapanma, sonDersGunu, yarimGun, type Hafta, type Kapanma } from './takvim'
import { bugun, ogrenciSirasi, tarihMetni } from './yil'

interface Ozellik { kilitli: boolean; veri: Veri; ders: Ders; sinif: Sinif; degistir: Degistir }

const METIN = {
  devam: {
    cizelge: 'Devamsızlık ve Malzeme Çizelgesi', yapildi: 'Ders yapıldı', bos: 'işaretsiz öğrenci derste', gun: 'ders günü',
    tanimlar: 'Kendi işaretlerim', ornek: 'Örneğin Ö: Önlük getirmedi, M: Malzeme getirmedi.',
  },
  temizlik: {
    cizelge: 'Temizlik Çizelgesi', yapildi: 'Temizlik yapıldı', bos: 'işaretsiz öğrenciye görev yazılmadı', gun: 'temizlik günü',
    tanimlar: 'Temizlik Görevleri', ornek: 'Örneğin M: Masa, S: Süpürge, K: Koridor.',
  },
}

const RENKLER = ['kod-ozel', 'kod-r', 'kod-yesil', 'kod-gec', 'kod-d']

/** Devamsızlıkta standart işaretlerin rengi sabittir; temizlikte renkler tanım sırasıyla verilir. */
function renkVer(tur: Tur, kodlar: DevamKodu[]) {
  return (harf: string) => {
    if (tur === 'temizlik') return RENKLER[Math.max(0, kodlar.findIndex(k => k.harf === harf)) % RENKLER.length]
    return harf === 'D' ? 'kod-d' : harf === 'G' ? 'kod-gec' : STANDART_KODLAR.some(k => k.harf === harf) ? 'kod-r' : 'kod-ozel'
  }
}
type Renk = ReturnType<typeof renkVer>

const Isaretler = ({ liste, renk }: { liste: string[]; renk: Renk }) => <>{liste.map(h => <b key={h} className={`kod ${renk(h)}`}>{h}</b>)}</>

const KodListesi = ({ kodlar, renk }: { kodlar: DevamKodu[]; renk: Renk }) => (
  <ul className="kod-listesi">{kodlar.map(k => <li key={k.harf}><b className={`kod ${renk(k.harf)}`}>{k.harf}</b> {k.ad}</li>)}</ul>
)


const KISA_KAPALI = { ara: 'AT', resmi: 'RT', idari: 'İT' }
const UZUN_KAPALI: Record<Kapanma['tur'], string> = { ara: 'ARA TATİL', resmi: 'RESMİ TATİL', idari: 'İDARİ TATİL' }

/** Açık olan seçim kutusu: bir öğrenci hücresi ya da gün başlığı. */
interface Secim { tarih: string; ogrenci?: Ogrenci; capa: HTMLElement }

/** Öğrenci × dönem haftaları çizelgesi: devamsızlık ve temizlik aynı biçimde girilir. */
export function HaftalikCizelge({ tur, kilitli, veri, ders, sinif, degistir }: Ozellik & { tur: Tur }) {
  const metin = METIN[tur]
  const t = useTaslak(ders[tur] ?? {}, kayitlar => degistir(v => void (v.dersler.find(x => x.id === ders.id)![tur] = kayitlar)))
  // Kaydetmeden önce de taslaktaki işaretler gösterilir
  const [secim, setSecim] = useState<Secim>()
  const [yazdir, setYazdir] = useState(false)
  const arama = useArama()
  const kodlar = cizelgeKodlari(veri, tur)
  const renk = renkVer(tur, kodlar)
  const yil = veri.yillar.find(y => y.ad === ders.yil)
  const donem = donemAraligi(yil, ders)
  // Kaydetmeden önce de taslaktaki işaretler gösterilir
  const haftalar = dersHaftalari(yil, ders, t.taslak)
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
      if (!Object.keys(gun).length && !ders[tur]?.[tarih]) delete devam[tarih]
    })
  }

  if (yazdir) {
    // Çıktıda ekrandaki gibi dönemin tüm haftaları bulunur; tatiller kısaltmasıyla görünür
    const sutunlar = haftalar
    const aciklamali = haftalar.filter(h => h.kapali?.tur === 'idari' && h.kapali.ad.includes(':'))
    const idariAciklamalari = aciklamali.length ? ` (${aciklamali.map(h => `${kisa(h.tarih)} ${h.kapali!.ad.slice(h.kapali!.ad.indexOf(':') + 2)}`).join(', ')})` : ''
    return (
      <CizelgeOnizleme ayarlar={veri.ayarlar} ders={ders} sinif={sinif} baslik={metin.cizelge} kapat={() => setYazdir(false)}
        sutunlar={[...OGRENCI_SUTUNLARI, ...sutunlar.map(h => ({ ad: kisa(h.tarih), dik: true, alt: h.kapali && KISA_KAPALI[h.kapali.tur] })), ...kodlar.map(k => ({ ad: k.harf }))]}
        satirlar={ogrenciHucreleri(sinif).map(({ o, hucreler }) => {
          const toplam = isaretToplami(ders, o.id, g => !!kapanma(yil, g), tur)
          return [...hucreler, ...sutunlar.map(h => (h.kapali ? '' : (ders[tur]?.[h.tarih]?.[o.id] ?? []).join(' '))), ...kodlar.map(k => toplam[k.harf] ?? '')]
        })}
        ek={<p className="ipucu">{kodlar.map(k => `${k.harf}: ${k.ad}`).join(' · ')} · RT: Resmi tatil · İT: İdari tatil{idariAciklamalari} · AT: Ara tatil · Girilen {metin.gun}: {dersHaftalari(yil, ders, ders[tur]).filter(h => h.kayitli && !h.kapali).length}</p>} />
    )
  }

  const hucre = (h: Hafta, o: Ogrenci) => {
    const liste = t.taslak[h.tarih]?.[o.id] ?? []
    // Ayrılan öğrencinin kaydı görünür ama değiştirilemez
    return (
      <td key={h.tarih} className="gun-hucre">
        {kilitli || o.ayrildi ? <span><Isaretler liste={liste} renk={renk} /></span> : (
          <button aria-label={`${o.ad} ${tarihMetni(h.tarih)}${liste.length ? `: ${liste.join(' ')}` : ''}`} aria-haspopup="dialog"
            aria-expanded={secim?.tarih === h.tarih && secim.ogrenci?.id === o.id}
            onClick={e => setSecim({ tarih: h.tarih, ogrenci: o, capa: e.currentTarget })}>
            <Isaretler liste={liste} renk={renk} />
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
      {tur === 'devam' && (
        <section className="kart dolgu">
          <strong>Dönem haftaları{sonDersGunu(ders) && ` · ders günü ${GUNLER[sonDersGunu(ders)! - 1]}`}</strong>
          <p className="ipucu">
            {donem && `${tarihMetni(donem.bas)} – ${tarihMetni(donem.bit)} · `}
            {girilen.length} {metin.gun} girildi.{!kilitli && ` İşaretlemek için hücreye, "${metin.yapildi}" için tarihe tıklayın.`}
          </p>
        </section>
      )}
      {!donem && <p className="uyari">Dönem tarihleri girilmemiş: "Derslerim" sayfasındaki "Dönem tarihleri" bölümünden girin.</p>}
      {donem && Number(donem.bit.slice(0, 4)) > DINI_SON_YIL && (
        <p className="uyari">{DINI_SON_YIL} sonrasının dini bayram tarihleri tanımlı değil; o günleri Ayarlar sayfasından idari tatil olarak ekleyin.</p>
      )}
      {!ders.gun && !kilitli && <p className="uyari">Haftaların listelenmesi için "Ders ayarları" penceresinden ders gününü seçin.</p>}
      {/* Temizlikte önce görev tanımlanır; bölüm ekleme sırasında yer değiştirmez */}
      {tur === 'temizlik' && <IsaretTanimlari key="tanimlar" tur={tur} renk={renk} veri={veri} degistir={degistir} />}
      <SabitTablo kutu={kaydirma} tamEkran={tur === 'devam' ? 'Devamsızlık' : 'Temizlik'}>
        <table className="tablo devam-tablo">
          <thead>
            <tr>
              <th className="sabit-no">No</th><th className="ad ayrac">Ad Soyad</th>
              {haftalar.map(h => {
                const baslik = `${tarihMetni(h.tarih)} ${GUNLER[haftaninGunu(h.tarih) - 1]}${h.no ? `, ${h.no}. hafta` : ''}${h.kapali ? `, ${h.kapali.ad}` : ''}${yarimGun(h.tarih) ? ', öğleden sonra tatil' : ''}${h.programDisi ? ', ek gün' : ''}`
                // Tatil günlerinde seçenek yoktur; idari tatil Ayarlar sayfasından yönetilir
                const secenekli = !kilitli && !h.kapali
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
      </SabitTablo>
      {kodlar.length > 0 && <section className="kart dolgu"><KodListesi kodlar={kodlar} renk={renk} /></section>}
      {tur === 'devam' && <IsaretTanimlari key="tanimlar" tur={tur} renk={renk} veri={veri} degistir={degistir} />}

      {secim && secilenHafta && (
        <AcilirKutu key={`${secim.tarih}${secim.ogrenci?.id}`} capa={secim.capa} kapat={() => setSecim(undefined)}
          baslik={`${secim.ogrenci ? `${secim.ogrenci.ad} · ` : ''}${tarihMetni(secim.tarih)}`}>
          {secim.ogrenci ? (
            <>
              <div className="secenek-listesi">
                {kodlar.length === 0 && <p>Önce "{metin.tanimlar}" bölümünden tanım ekleyin.</p>}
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
              <label>
                <input type="checkbox" role="switch" checked={secilenHafta.kayitli} disabled={Object.keys(t.taslak[secim.tarih] ?? {}).length > 0}
                  onChange={e => t.degistir(devam => { if (e.target.checked) devam[secim.tarih] = {}; else delete devam[secim.tarih] })} />
                {' '}{metin.yapildi} <small>({metin.bos})</small>
              </label>
              {Object.keys(t.taslak[secim.tarih] ?? {}).length > 0 && (
                <button className="tehlike" onClick={async () => {
                  if (!await onayIste(`${tarihMetni(secim.tarih)} gününün tüm işaretleri silinsin mi?`, { evet: 'Sil', tehlike: true })) return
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

/** Öğretmenin kendi işaretleri tüm derslerinde ortaktır. */
function IsaretTanimlari({ tur, renk, veri, degistir }: { tur: Tur; renk: Renk; veri: Veri; degistir: Degistir }) {
  const metin = METIN[tur]
  const alan = KOD_ALANI[tur]
  const [harf, setHarf] = useState('')
  const [ad, setAd] = useState('')
  const kendi = veri[alan] ?? []
  const hata = kodHatasi(veri, harf, ad, tur)
  const [acikBaslar] = useState(!kendi.length && tur === 'temizlik')
  return (
    <details className="kart katlanir" open={acikBaslar}>
      <summary>{metin.tanimlar} <span className="cip">{kendi.length ? kendi.map(k => k.harf).join(' · ') : 'yok'}</span></summary>
      <div className="govde">
        <p className="ipucu">{metin.ornek} Tanımlar tüm derslerinizde geçerlidir.</p>
        {tur === 'temizlik' && kendi.length === 0 && (
          <p>
            <button type="button" className="kaydet" onClick={() => degistir(v => void (v[alan] = structuredClone(VARSAYILAN_GOREVLER)))}>
              <Simge ad="indir" /> Varsayılanları yükle ({VARSAYILAN_GOREVLER.map(k => `${k.harf}: ${k.ad}`).join(', ')})
            </button>
          </p>
        )}
        {kendi.map(k => (
          <div className="olcut-satiri" key={k.harf}>
            <b className={`kod ${renk(k.harf)}`}>{k.harf}</b>
            <input className="olcut-adi" aria-label={`${k.harf} açıklaması`} defaultValue={k.ad}
              onBlur={e => {
                const yeni = e.target.value.trim()
                if (!yeni) e.target.value = k.ad
                else if (yeni !== k.ad) degistir(v => void (v[alan]!.find(x => x.harf === k.harf)!.ad = yeni))
              }} />
            <button className="tehlike" aria-label={`${k.harf} işaretini sil`} onClick={() => {
              if (kodKullaniliyor(veri, k.harf, tur)) return void bilgiVer(`${k.harf} işareti girilmiş kayıtlarda kullanılıyor; silinemez.`)
              degistir(v => void (v[alan] = v[alan]!.filter(x => x.harf !== k.harf)))
            }}>Sil</button>
          </div>
        ))}
        <form className="alanlar" autoComplete="off" onSubmit={e => {
          e.preventDefault()
          if (hata) return
          degistir(v => void (v[alan] = [...(v[alan] ?? []), { harf: harfDuzelt(harf), ad: ad.trim() }]))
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
