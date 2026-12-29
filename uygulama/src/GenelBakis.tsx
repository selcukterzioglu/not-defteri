import { useMemo, useState } from 'react'
import { bicimle, donemNotu, ortalama, temrinSonucu } from './hesap'
import { bugun, guncelYil, siniftakiler, tarihMetni } from './yil'
import { GUNLER, dersGunuNe, haftaninGunu, kapanma, sonDersGunu, donemAraligi } from './takvim'
import type { AnaSayfa } from './KenarMenu'
import type { Ders, Sinif, Veri, Yil } from './model'
import { Simge } from './Simge'

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const KISA_GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
const RENKLER = ['mavi', 'mercan', 'turkuaz', 'mor', 'turuncu'] as const

const iki = (n: number) => String(n).padStart(2, '0')
const tarihYaz = (y: number, m: number, d: number) => `${y}-${iki(m + 1)}-${iki(d)}`
function sinifOrtalamasi(sinif: Sinif, dersler: Ders[]) {
  const notlar: number[] = []
  const sinifDersleri = dersler.filter(d => d.sinifId === sinif.id)
  for (const o of siniftakiler(sinif)) {
    for (const d of sinifDersleri) {
      const n = donemNotu(d, o.id)
      if (n !== null) notlar.push(n)
    }
  }
  return ortalama(notlar)
}

/** Öğretmenin güncel yıl ve dönemindeki dersler. */
export function guncelDersler(veri: Veri, yil = guncelYil(veri)) {
  if (!yil || yil.donem < 1) return []
  return veri.dersler.filter(d => d.yil === yil.ad && d.donem === yil.donem)
}

interface Olay { tarih: string; baslik: string }

function yaklasanOlaylar(yil: Yil | undefined, bugunTarih: string): Olay[] {
  if (!yil?.takvim) return []
  const olaylar: Olay[] = []
  const ekle = (tarih: string | undefined, baslik: string) => {
    if (tarih && tarih >= bugunTarih) olaylar.push({ tarih, baslik })
  }
  ekle(yil.takvim.d1.bit, '1. dönem bitişi')
  ekle(yil.takvim.d2.bas, '2. dönem başlangıcı')
  ekle(yil.takvim.d2.bit, 'Eğitim yılı sonu')
  ekle(yil.takvim.ara1?.bas, 'Ara tatil başlangıcı')
  ekle(yil.takvim.ara2?.bas, 'Ara tatil başlangıcı')
  for (const t of yil.idari ?? []) ekle(t.tarih, t.aciklama || 'İdari tatil')
  return olaylar.sort((a, b) => a.tarih.localeCompare(b.tarih)).slice(0, 4)
}

export function GenelBakis({ veri, git, dersAc }: {
  veri: Veri
  git: (hedef: AnaSayfa) => void
  dersAc: (id: string) => void
}) {
  const yil = guncelYil(veri)
  const dersler = useMemo(() => guncelDersler(veri, yil), [veri, yil])
  const siniflar = useMemo(() => yil ? veri.siniflar.filter(s => s.yil === yil.ad) : [], [veri, yil])
  const sinifMetrikleri = useMemo(() => siniflar.map(s => ({ sinif: s, ogrenci: siniftakiler(s).length, ortalama: sinifOrtalamasi(s, dersler) })), [siniflar, dersler])
  const ogrenciSayisi = sinifMetrikleri.reduce((toplam, s) => toplam + s.ogrenci, 0)
  const temrinSayisi = dersler.reduce((toplam, d) => toplam + d.temrinler.length, 0)
  const bugunTarih = bugun()

  if (!yil) {
    return (
      <section className="genel-bos genel-bos-yil">
        <span className="genel-bos-simge"><Simge ad="takvim" /></span>
        <p className="genel-bos-ust">HENÜZ BİR EĞİTİM YILI YOK</p>
        <h1>Önce eğitim yılını açın</h1>
        <p>Sınıflar, dersler, temrinler ve notlar yıllık plana bağlıdır. 2026-2027 gibi bir eğitim yılı açarak başlayabilirsiniz.</p>
        <button className="kaydet" onClick={() => git('dersler')}><Simge ad="arti" /> Eğitim yılı aç</button>
      </section>
    )
  }

  const kpiler = [
    { ton: 'mavi', etiket: 'ÖĞRENCİLER', sayi: ogrenciSayisi, simge: 'sinif' as const, alt: 'Aktif öğrenci', sag: `${siniflar.length} sınıf` },
    { ton: 'mercan', etiket: 'DERSLER', sayi: dersler.length, simge: 'ders' as const, alt: 'Güncel dönem', sag: `${yil.donem}. dönem` },
    { ton: 'turkuaz', etiket: 'TEMRİNLER', sayi: temrinSayisi, simge: 'temrin' as const, alt: 'Bu dönem', sag: dersler.length ? `${dersler.filter(d => d.temrinler.length).length} derste` : 'Henüz yok' },
  ]

  const sinifSatirlari = sinifMetrikleri.slice(0, 3).map((s, i) => ({ ...s, renk: RENKLER[i % RENKLER.length] }))
  const grafikSiniflari = sinifMetrikleri.slice(0, 5)
  const olaylar = yaklasanOlaylar(yil, bugunTarih)
  const temrinSatirlari = dersler.flatMap(d => d.temrinler.map(t => ({ t, d }))).sort((a, b) => b.t.tarih.localeCompare(a.t.tarih)).slice(0, 4)

  return (
    <div className="genel">
      <h1 className="gizli-metin">Genel Bakış</h1>
      <div className="genel-duzen">
        <div className="genel-sol">
          <section className="genel-kpiler" aria-label="Özet bilgiler">
            {kpiler.map(k => (
              <article key={k.etiket} className={`genel-kpi ${k.ton}`}>
                <div className="genel-kpi-ust">
                  <span className="genel-kpi-simge"><Simge ad={k.simge} /></span>
                  <span className="genel-kpi-sayi"><strong>{k.sayi.toLocaleString('tr-TR')}</strong><small>{k.etiket}</small></span>
                </div>
                <div className="genel-kpi-alt"><span>{k.alt}</span><span>{k.sag}</span></div>
              </article>
            ))}
          </section>
          <div className="genel-paneller">
            <section className="genel-panel">
              <div className="genel-baslik">
                <h2>Derslerim</h2>
                <button className="genel-baglanti" onClick={() => git('dersler')}>Tümü <Simge ad="ileri" /></button>
              </div>
              {dersler.length === 0
                ? <div className="genel-kucuk-bos"><Simge ad="ders" /><p>Bu dönemde henüz ders yok.</p><button className="ekle" onClick={() => git('dersler')}><Simge ad="arti" /> Ders ekle</button></div>
                : <div className="genel-liste">
                  {dersler.slice(0, 4).map((d, i) => {
                    const sinif = veri.siniflar.find(s => s.id === d.sinifId)
                    const gunAdi = GUNLER[(sonDersGunu(d) ?? 1) - 1] ?? ''
                    return (
                      <button key={d.id} className="genel-ders" onClick={() => dersAc(d.id)}>
                        <span className={`genel-simge-kutu ${RENKLER[i % RENKLER.length]}`}><Simge ad="defter" /></span>
                        <span className="genel-ders-yazi"><strong>{d.ad}</strong><small>{sinif?.ad ?? 'Sınıf yok'} · {gunAdi}{d.temrinler.length ? ` · ${d.temrinler.length} temrin` : ''}</small></span>
                        <span className="genel-ders-ac">Aç <Simge ad="ileri" /></span>
                      </button>
                    )
                  })}
                </div>}
            </section>

            <section className="genel-siniflar">
              <div className="genel-baslik">
                <h2>Sınıflar</h2>
                <button className="genel-baglanti" onClick={() => git('siniflar')}>Tümü <Simge ad="ileri" /></button>
              </div>
              {sinifSatirlari.length === 0
                ? <div className="genel-kucuk-bos"><Simge ad="sinif" /><p>Önce bir sınıf ekleyin.</p><button className="ekle" onClick={() => git('siniflar')}><Simge ad="arti" /> Sınıf ekle</button></div>
                : <div className="genel-liste">
                  {sinifSatirlari.map(s => (
                    <button key={s.sinif.id} className="genel-ders" onClick={() => git('siniflar')}>
                      <span className={`genel-simge-kutu ${s.renk}`}><Simge ad="sinif" /></span>
                      <span className="genel-ders-yazi"><strong>{s.sinif.ad}</strong><small>{s.ogrenci} öğrenci{s.ortalama === null ? '' : ` · ort. ${bicimle(s.ortalama)}`}</small></span>
                      <span className="genel-ders-ac">Aç <Simge ad="ileri" /></span>
                    </button>
                  ))}
                </div>}
            </section>

            <section className="genel-panel genel-grafik">
              <div className="genel-baslik">
                <h2>Sınıf ortalamaları</h2>
                <span className="genel-rozet">100 üzerinden</span>
              </div>
              {grafikSiniflari.length === 0
                ? <div className="genel-kucuk-bos"><Simge ad="grafik" /><p>Grafik için sınıf ve not gerekli.</p></div>
                : <OrtalamaGrafigi siniflar={grafikSiniflari} />}
            </section>
          </div>
          <HaftalikProgram dersler={dersler} dersAc={dersAc} />
          <section className="genel-panel genel-son-temrinler">
            <div className="genel-baslik">
              <h2>Son temrinler</h2>
              <button className="genel-baglanti" onClick={() => git('dersler')}>Tümü <Simge ad="ileri" /></button>
            </div>
            {temrinSatirlari.length === 0
              ? <div className="genel-kucuk-bos genel-kucuk-bos-yatay"><Simge ad="temrin" /><p>Bu dönemde henüz temrin yok.</p></div>
              : <div className="temrin-liste">
                {temrinSatirlari.map(({ t, d }, i) => {
                  const sinif = veri.siniflar.find(s => s.id === d.sinifId)
                  const puanlar = Object.values(d.kayitlar[t.id] ?? {}).map(k => temrinSonucu(t, k)).filter((n): n is number => n !== null)
                  const ort = ortalama(puanlar)
                  return (
                    <button key={t.id} className="temrin-kart" onClick={() => dersAc(d.id)}>
                      <span className={`genel-simge-kutu ${RENKLER[i % RENKLER.length]}`}><Simge ad="temrin" /></span>
                      <span className="temrin-yazi"><strong>{t.ad}</strong><small>{tarihMetni(t.tarih)} · {sinif?.ad ?? 'Sınıf yok'} · {d.ad}</small></span>
                      <span className="temrin-ort"><strong>{ort === null ? '–' : bicimle(ort)}</strong><small>ort.</small></span>
                    </button>
                  )
                })}
              </div>}
          </section>
        </div>

        <aside className="genel-sag">
          <AyTakvimi yil={yil} dersler={dersler} dersAc={dersAc} bugunTarih={bugunTarih} />
          <section className="genel-yaklasan">
            <div className="genel-baslik genel-yaklasan-baslik">
              <h2>Yaklaşan tarihler</h2>
            </div>
            {olaylar.length === 0
              ? <div className="genel-panel genel-kucuk-bos"><Simge ad="takvim" /><p>Yaklaşan bir tarih görünmüyor.</p></div>
              : olaylar.slice(0, 4).map(olay => {
                const [y, m, d] = olay.tarih.split('-')
                return (
                  <article key={`${olay.tarih}-${olay.baslik}`} className="genel-olay">
                    <div><strong>{olay.baslik}</strong><small>{y} · {GUNLER[haftaninGunu(olay.tarih) - 1]}</small></div>
                    <time dateTime={olay.tarih}><strong>{d}</strong><span>{AYLAR[Number(m) - 1]}</span></time>
                  </article>
                )
              })}
          </section>
        </aside>
      </div>
    </div>
  )
}

function HaftalikProgram({ dersler, dersAc }: { dersler: Ders[]; dersAc: (id: string) => void }) {
  const gunler = Array.from({ length: 7 }, (_, i) => ({ gun: i + 1, ad: GUNLER[i], kisa: KISA_GUNLER[i], dersler: dersler.filter(d => sonDersGunu(d) === i + 1) }))
  return (
    <section className="genel-panel genel-hafta">
      <div className="genel-baslik">
        <h2>Haftanın dersleri</h2>
        <span className="genel-rozet">{dersler.length} ders</span>
      </div>
      <div className="hafta-izgara">
        {gunler.map((g, i) => (
          <div key={g.gun} className={g.dersler.length ? 'hafta-gun' : 'hafta-gun bos'}>
            <div className="hafta-gun-ust"><span>{g.kisa}</span><small>{g.ad}</small></div>
            <span className="hafta-gun-dersler">
              {g.dersler.length
                ? g.dersler.map(d => (
                  <button key={d.id} className={`hafta-ders ${RENKLER[i % RENKLER.length]}`} title={d.ad} onClick={() => dersAc(d.id)}>
                    <strong>{d.ad}</strong>
                    <small>{d.temrinler.length ? `${d.temrinler.length} temrin` : 'Temrin yok'}</small>
                  </button>
                ))
                : <span className="hafta-bos">—</span>}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

function OrtalamaGrafigi({ siniflar }: { siniflar: { sinif: Sinif; ortalama: number | null }[] }) {
  return (
    <div className="ort-grafik" role="img" aria-label={`Sınıf ortalamaları: ${siniflar.map(s => `${s.sinif.ad} ${s.ortalama === null ? 'not yok' : bicimle(s.ortalama)}`).join(', ')}`}>
      <div className="ort-y eksen">{['100', '75', '50', '25', '0'].map(n => <span key={n}>{n}</span>)}</div>
      <div className="ort-govde">
        <div className="ort-izgara" aria-hidden="true">{[0, 25, 50, 75, 100].map(n => <span key={n} />)}</div>
        <div className="ort-sutunlar">
          {siniflar.map((s, i) => {
            const deger = s.ortalama === null ? 0 : Math.max(0, Math.min(100, s.ortalama))
            return (
              <div key={s.sinif.id} className="ort-sutun">
                <span className="ort-deger">{s.ortalama === null ? '–' : bicimle(s.ortalama)}</span>
                <span className={`ort-cubuk ${RENKLER[i % RENKLER.length]}`} style={{ height: `${Math.round(deger * 1.35)}px` }} />
              </div>
            )
          })}
        </div>
        <div className="ort-etiketler">
          {siniflar.map((s, i) => <span key={s.sinif.id}>{s.sinif.ad}</span>)}
        </div>
      </div>
    </div>
  )
}

function AyTakvimi({ yil, dersler, dersAc, bugunTarih }: {
  yil: Yil | undefined; dersler: Ders[]; dersAc: (id: string) => void; bugunTarih: string
}) {
  const [gorunen, setGorunen] = useState(() => {
    const [y, m] = bugunTarih.split('-').map(Number)
    return { y, m: m - 1 }
  })
  const [secili, setSecili] = useState(bugunTarih)
  const buAy = new Date(gorunen.y, gorunen.m, 1)
  const ayAdi = AYLAR[gorunen.m]
  const ilkGun = new Date(gorunen.y, gorunen.m, 1)
  const bosluk = (ilkGun.getDay() + 6) % 7
  const gunSayisi = new Date(gorunen.y, gorunen.m + 1, 0).getDate()
  const hucreler = useMemo(() => [...Array<null>(bosluk).fill(null), ...Array.from({ length: gunSayisi }, (_, i) => tarihYaz(gorunen.y, gorunen.m, i + 1))], [bosluk, gunSayisi, gorunen.y, gorunen.m])

  const dersGunleri = useMemo(() => {
    const harita = new Map<string, Ders[]>()
    for (const tarih of hucreler) {
      if (!tarih) continue
      const kapanan = kapanma(yil, tarih)
      const gun = haftaninGunu(tarih)
      harita.set(tarih, kapanan ? [] : dersler.filter(d => {
        const aralik = donemAraligi(yil, d)
        return !!aralik && tarih >= aralik.bas && tarih <= aralik.bit && dersGunuNe(d, tarih) === gun
      }))
    }
    return harita
  }, [hucreler, dersler, yil])

  const seciliDersler = useMemo(() => {
    const kapanan = kapanma(yil, secili)
    if (kapanan) return { liste: [], kapanan: kapanan.ad }
    const gun = haftaninGunu(secili)
    return {
      kapanan: undefined,
      liste: dersler.filter(d => {
        const aralik = donemAraligi(yil, d)
        return !!aralik && secili >= aralik.bas && secili <= aralik.bit && dersGunuNe(d, secili) === gun
      }),
    }
  }, [secili, dersler, yil])

  const gecir = (fark: number) => {
    const yeni = buAy.getMonth() + fark
    const g = { y: buAy.getFullYear() + Math.floor(yeni / 12), m: ((yeni % 12) + 12) % 12 }
    setGorunen(g)
    setSecili(tarihYaz(g.y, g.m, 1))
  }
  const buguneGit = () => {
    const [y, m] = bugunTarih.split('-').map(Number)
    setGorunen({ y, m: m - 1 })
    setSecili(bugunTarih)
  }

  return (
    <section className="genel-panel takvim-panel">
      <div className="takvim-ust">
        <h2>{ayAdi} {gorunen.y}</h2>
        <div className="takvim-dugmeler">
          {(gorunen.y !== Number(bugunTarih.slice(0, 4)) || gorunen.m !== Number(bugunTarih.slice(5, 7)) - 1) && <button onClick={buguneGit}>Bugün</button>}
          <button aria-label="Önceki ay" title="Önceki ay" onClick={() => gecir(-1)}><Simge ad="geri" /></button>
          <button aria-label="Sonraki ay" title="Sonraki ay" onClick={() => gecir(1)}><Simge ad="ileri" /></button>
        </div>
      </div>
      <div className="takvim-gunler" aria-hidden="true">{KISA_GUNLER.map(g => <span key={g}>{g}</span>)}</div>
      <div className="takvim-izgara">
        {hucreler.map((t, i) => t
          ? <button key={t} className={`${t === secili ? 'secili' : ''}${t === bugunTarih ? ' bugun' : ''}`} aria-label={tarihMetni(t)} aria-pressed={t === secili} title={tarihMetni(t)} onClick={() => setSecili(t)}>
              {Number(t.slice(-2))}
              {!!dersGunleri.get(t)?.length && <small aria-hidden="true" />}
            </button>
          : <span key={`bos-${i}`} />)}
      </div>
      <div className="takvim-alt">
        <strong>{tarihMetni(secili)} · {GUNLER[haftaninGunu(secili) - 1]}</strong>
        {seciliDersler.kapanan ? <span className="takvim-kapali">{seciliDersler.kapanan}</span>
          : seciliDersler.liste.length
            ? seciliDersler.liste.map(d => <button key={d.id} onClick={() => dersAc(d.id)}>{d.ad}</button>)
            : <span className="takvim-kapali">Ders yok</span>}
      </div>
    </section>
  )
}
