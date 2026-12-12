import { useState } from 'react'
import { degerPuani, katilmaz } from '@ortak/deger'
import { bicimle, birinciDonemDersi, donemNotu, GECME_NOTU, ikiUygulamaVar, sekmeAcik, seneSonu, sinifOzeti, uygulama } from '@ortak/hesap'
import type { Cizelge, Deger, Kod, Yazili } from '@ortak/model'
import { cizelgeMetni, enYuksek, ogrencininSorulari, perfToplami, performansMetni, yaziliNotu } from '@ortak/performans'
import { Ozet, Panel, PuanKarti, kodRengi } from './Giris'
import { SinavDuzenle } from './Duzenle'
import { SinavAnalizi } from './SinavAnalizi'
import { Onay, useGenis, useSor, OgrenciAdi } from './ortak'
import type { SekmeOzelligi } from './Ders'

type Alan = 'y1' | 'y2' | 'proje' | 'birinciDonem'
const AD: Record<Alan, string> = { y1: '1. Yazılı', y2: '2. Yazılı', proje: 'Proje', birinciDonem: '1. Dönem' }

export function Notlar({ veri, ders, ogrenciler, tumu, degistir, kilitli, tanimAc, kalici }: SekmeOzelligi) {
  const genis = useGenis()
  const { sor, soru } = useSor()
  const alanlar: Alan[] = ders.donem === 2 ? ['y1', 'y2', ...(ders.mesem ? [] : ['proje'] as const), 'birinciDonem'] : ['y1', 'y2']
  /** 2. dönemde 1. dönem notu o dersin 1. dönem kaydından gelir; kaydı yoksa elle girilir. */
  const birinciDers = birinciDonemDersi(veri.dersler, ders)
  const kayittan = (id: string) => (birinciDers ? donemNotu(birinciDers, id) : null)
  const [odak, setOdak] = useState<Alan>('y1')
  const [secili, setSecili] = useState<string>()
  const sira = ogrenciler.findIndex(o => o.id === secili)
  const ogrenci = ogrenciler[sira]

  /** Soru tanımı penceresi açık olan yazılı. */
  const [tanim, setTanim] = useState<Yazili>()
  const [analiz, setAnaliz] = useState<Yazili>()
  const sinif = veri.siniflar.find(x => x.id === ders.sinifId)
  /** Girilen soru puanları silinip G yazılacak öğrenci. */
  const [girmedi, setGirmedi] = useState<string>()
  const deger = (id: string, a: Alan): Deger | undefined => ders.notlar[id]?.[a]
  /** Kazanım bazlı yazılıda not sorulardan hesaplanır. */
  const sinavdan = (a: Alan) => (a === 'proje' || a === 'birinciDonem' ? undefined : ders.sinavlar?.[a])
  const metin = (id: string, a: Alan) => {
    const sinav = sinavdan(a)
    if (sinav) return cizelgeMetni(sinav, id)
    if (a === 'birinciDonem' && kayittan(id) !== null) return bicimle(kayittan(id))
    const d = deger(id, a)
    return d === undefined ? '' : typeof d === 'number' ? bicimle(d) : d
  }
  const girilebilir = (id: string, a: Alan) => a === 'proje' ? !!ders.notlar[id]?.projeAldi : a === 'birinciDonem' ? kayittan(id) === null : true
  /** Proje almayan öğrencide pencere "Proje aldı" seçimi için açılır. */
  const secilebilir = (id: string, a: Alan) => a === 'proje' || girilebilir(id, a)

  async function projeIsaretle(id: string, ad: string, aldi: boolean) {
    const n = ders.notlar[id]
    if (!aldi && (n?.proje !== undefined || n?.projeGorevi) && !await sor(`${ad} için girilen proje konusu ve notu silinsin mi?`, 'Sil')) return
    degistir(t => {
      const x = (t.notlar[id] ??= {})
      if (aldi) x.projeAldi = true
      else {
        delete x.projeAldi
        delete x.projeGorevi
        delete x.proje
        if (!Object.keys(x).length) delete t.notlar[id]
      }
    })
  }

  function yaz(id: string, a: Alan, d: Deger | undefined) {
    degistir(taslak => {
      const n = (taslak.notlar[id] ??= {})
      if (d === undefined) delete n[a]
      else if (a === 'birinciDonem') n.birinciDonem = typeof d === 'number' ? d : undefined
      else n[a] = d
    })
  }

  const sinavYaz = (islem: (c: Cizelge) => void) => degistir(t => islem(t.sinavlar![odak as Yazili]!))
  const soruYaz = (id: string, soru: string, p: number | undefined) => sinavYaz(c => {
    const k = (c.puanlar[id] ??= {})
    if (p === undefined) delete k[soru]
    else k[soru] = p
    if (!Object.keys(k).length) delete c.puanlar[id]
  })
  /** Girmedi: öğrencinin soru puanları silinir. */
  const girmediYaz = (id: string) => sinavYaz(c => {
    delete c.puanlar[id]
    ;(c.kodlar ??= {})[id] = 'G'
  })
  const sinav = sinavdan(odak)
  const g = !!ogrenci && sinav?.kodlar?.[ogrenci.id] === 'G'
  /** BEP öğrencisi sınıftan ayrı sorular cevaplar. */
  const sorular = sinav && ogrenci ? ogrencininSorulari(sinav, ogrenci) : []

  const ozet = sinifOzeti(tumu.map(o => donemNotu(ders, o.id)))
  const eksik = tumu.filter(o => girilebilir(o.id, odak) && (sinav ? !cizelgeMetni(sinav, o.id) : deger(o.id, odak) === undefined)).length
  const d = ogrenci && deger(ogrenci.id, odak)

  /** Dönem notunun parçaları; tablette sütun, telefonda satır altı. */
  const parcalar: [string, (id: string) => string][] = [
    ['1. Perf.', id => performansMetni(ders, id, 'p1')],
    ['2. Perf.', id => performansMetni(ders, id, 'p2')],
    ...(sekmeAcik(ders, 'temrinler') ? [['Uyg.', (id: string) => bicimle(uygulama(ders, id, 1))] as [string, (id: string) => string]] : []),
    ...(sekmeAcik(ders, 'temrinler') && ikiUygulamaVar(ders) ? [['Uyg. 2', (id: string) => bicimle(uygulama(ders, id, 2))] as [string, (id: string) => string]] : []),
    ...(ders.donem === 2 ? [['Sene sonu', (id: string) => bicimle(seneSonu(kayittan(id) ?? ders.notlar[id]?.birinciDonem, donemNotu(ders, id)))] as [string, (id: string) => string]] : []),
  ]

  const notPuani = (id: string, a: Alan) =>
    sinavdan(a) ? yaziliNotu(ders, id, a as 'y1') : a === 'birinciDonem' && kayittan(id) !== null ? kayittan(id) : degerPuani(deger(id, a))
  const kutu = (id: string, a: Alan) => {
    const m = metin(id, a)
    const puan = notPuani(id, a)
    const renk = /^[0-9]/.test(m) ? (puan !== null && puan < GECME_NOTU ? 'kirmizi' : '') : kodRengi(m)
    return (
      <button className={`puan-kutusu ${renk} ${secili === id && odak === a ? 'secili' : ''}`} disabled={kilitli ? !m : !secilebilir(id, a)}
        aria-label={AD[a]} onClick={() => { setOdak(a); setSecili(id) }}>
        {m || '—'}
      </button>
    )
  }
  const sonuc = (id: string) => {
    const n = donemNotu(ders, id)
    return <b className={n !== null && n < GECME_NOTU ? 'dusuk' : 'sonuc'}>{n === null ? '—' : bicimle(n)}</b>
  }

  return (
    <div className="iki-bolme">
      <div className="liste">
        <dl className="ozet">
          <div><dt>Sınıf ort.</dt><dd>{bicimle(ozet.ortalama) || '—'}</dd></div>
          <div><dt>Geçen</dt><dd className="yesil">{ozet.gecen}</dd></div>
          <div><dt>Baraj altı</dt><dd className={ozet.kalan ? 'dusuk' : undefined}>{ozet.kalan}</dd></div>
        </dl>
        {eksik > 0 && <p className="ipucu">{AD[odak]}: {eksik} öğrenci için henüz girilmedi.</p>}

        {genis && (
          <div className="yan-yana">
            {(['y1', 'y2'] as const).map(y => (
              <span key={y} className="yan-yana">
                {!kilitli && (
                  <button onClick={() => tanimAc(() => setTanim(y))}>
                    {AD[y]}: {sinavdan(y) ? `soruları düzenle (${sinavdan(y)!.olcutler.length})` : 'kazanım bazlı giriş'}
                  </button>
                )}
                {sinavdan(y) && <button onClick={() => setAnaliz(y)}>{AD[y]} analizi</button>}
              </span>
            ))}
          </div>
        )}

        {genis ? (
          <table className="cetvel">
            <thead>
              <tr><th>No</th><th>Ad Soyad</th>{alanlar.map(a => <th key={a}>{AD[a]}</th>)}{parcalar.map(([ad]) => <th key={ad}>{ad}</th>)}<th>Dönem</th></tr>
            </thead>
            <tbody>
              {ogrenciler.map(o => (
                <tr key={o.id} className={o.id === secili ? 'secili' : ''}>
                  <td>{o.no}</td><td className="ad">{o.ad}</td>
                  {alanlar.map(a => <td key={a}>{kutu(o.id, a)}</td>)}
                  {parcalar.map(([ad, al]) => <td key={ad}>{al(o.id) || '—'}</td>)}
                  <td>{sonuc(o.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <>
            <div className="bolumlu">
              {alanlar.map(a => <button key={a} aria-pressed={odak === a} onClick={() => setOdak(a)}>{AD[a]}</button>)}
            </div>
            {(odak === 'y1' || odak === 'y2') && (!kilitli || sinav) && (
              <div className="yan-yana">
                {!kilitli && (
                  <button onClick={() => tanimAc(() => setTanim(odak))}>
                    {sinav ? `Soruları düzenle (${sinav.olcutler.length})` : 'Kazanım bazlı giriş kur'}
                  </button>
                )}
                {sinav && <button onClick={() => setAnaliz(odak)}>Sınav analizi</button>}
              </div>
            )}
            {ogrenciler.map(o => (
              <article key={o.id} className="satir">
                <div onClick={() => secilebilir(o.id, odak) && setSecili(o.id)}>
                  <OgrenciAdi no={o.no} ad={o.ad} />
                  <span className="doluluk"><span style={{ width: `${notPuani(o.id, odak) ?? 0}%` }} /></span>
                  <small>
                    {parcalar.map(([ad, al]) => <span key={ad}>{ad} {al(o.id) || '—'}</span>)}
                    <span>Dönem {sonuc(o.id)}</span>
                  </small>
                </div>
                {kutu(o.id, odak)}
              </article>
            ))}
          </>
        )}
        {sinav && <p className="ipucu">{AD[odak]} kazanım bazlı: not sorulardan hesaplanır. G: sınava girmedi, 0 sayılır.</p>}
        {odak === 'birinciDonem' && (
          <p className="ipucu">{birinciDers
            ? '1. dönem notları bu dersin 1. dönem kaydından geliyor. Orada notu olmayan öğrenciye elle girebilirsiniz.'
            : 'Bu dersin 1. dönem kaydı bulunamadı (aynı yıl, sınıf ve ders adı). 1. dönem notlarını elle girebilirsiniz.'}</p>
        )}
      </div>

      <Panel ogrenciler={ogrenciler} sira={sira} baslik={AD[odak]} tam
        git={a => setSecili(ogrenciler[sira + a]?.id)} kapat={() => setSecili(undefined)}
        ozet={ogrenci && girilebilir(ogrenci.id, odak) && (sinav ? (
          <Ozet kodlar={[['G', 'Girmedi']]} kod={g ? 'G' : undefined}
            kodSec={k => {
              if (!k) sinavYaz(c => void delete c.kodlar?.[ogrenci.id])
              else if (sinav.puanlar[ogrenci.id]) setGirmedi(ogrenci.id)
              else girmediYaz(ogrenci.id)
            }}
            puan={g ? 0 : perfToplami(sorular, sinav.puanlar[ogrenci.id]) ?? undefined} enFazla={enYuksek(sorular) || 100}
            tumuTam={() => sinavYaz(c => void (c.puanlar[ogrenci.id] = Object.fromEntries(ogrencininSorulari(c, ogrenci).map(s => [s.id, s.puan]))))} />
        ) : odak === 'birinciDonem' ? (
          <Ozet kodlar={[]} kod={undefined} kodSec={() => {}} puan={typeof d === 'number' ? d : undefined} enFazla={100} tumuTam={() => yaz(ogrenci.id, odak, 100)} />
        ) : (
          <Ozet kod={typeof d === 'string' ? d : undefined} kodSec={(k: Kod | undefined) => yaz(ogrenci.id, odak, k)}
            puan={typeof d === 'number' ? d : undefined} enFazla={100} tumuTam={() => yaz(ogrenci.id, odak, 100)} />
        ))}>
        {ogrenci && odak === 'proje' && (
          <>
            <label className="anahtar-satiri">
              <strong>Proje aldı</strong>
              <input type="checkbox" role="switch" disabled={kilitli} checked={!!ders.notlar[ogrenci.id]?.projeAldi}
                onChange={e => void projeIsaretle(ogrenci.id, ogrenci.ad, e.target.checked)} />
            </label>
            {ders.notlar[ogrenci.id]?.projeAldi && (
              <label className="alan-satiri">Proje görevi
                <input type="text" placeholder="Proje konusu..." disabled={kilitli} value={ders.notlar[ogrenci.id]?.projeGorevi ?? ''}
                  onChange={e => { const v = e.target.value; degistir(t => void (((t.notlar[ogrenci.id] ??= {}).projeGorevi = v || undefined))) }} />
              </label>
            )}
          </>
        )}
        {ogrenci && (!girilebilir(ogrenci.id, odak) ? (
          odak === 'proje' ? null : <p className="bos">1. dönem notu {bicimle(kayittan(ogrenci.id))}: 1. dönem kaydından gelir.</p>
        ) : sinav ? (
          ogrenci.bep && !sorular.length ? <p className="bos">BEP öğrencisi: soruları henüz tanımlanmadı. "Soruları düzenle" ile BEP sorularını ekleyin.</p>
            : sorular.map((s, i) => (
              <PuanKarti key={s.id} etiket={`${ogrenci.bep ? 'BEP · ' : ''}${i + 1}. soru · ${s.ad}`} puan={sinav.puanlar[ogrenci.id]?.[s.id]} enFazla={s.puan}
                yaz={p => soruYaz(ogrenci.id, s.id, p)} kapali={g} />
            ))
        ) : (
          <PuanKarti etiket={AD[odak]} puan={typeof d === 'number' ? d : undefined} enFazla={100}
            yaz={p => yaz(ogrenci.id, odak, p)} kapali={typeof d === 'string' && d !== 'D'} />
        ))}
        {ogrenci && !sinav && katilmaz(d) && <p className="ipucu">Bu kod ortalamaya katılmaz. Puan girmek için koda yeniden dokunup kaldırın.</p>}
      </Panel>
      {girmedi && (
        <Onay metin="Girilen soru puanları silinip sınava girmedi (G) yazılsın mı?" evet="G yaz"
          onEvet={() => { girmediYaz(girmedi); setGirmedi(undefined) }} onHayir={() => setGirmedi(undefined)} />
      )}
      {soru}
      {analiz && sinif && ders.sinavlar?.[analiz] && <SinavAnalizi ayarlar={veri.ayarlar} ders={ders} sinif={sinif} yazili={analiz} kapat={() => setAnaliz(undefined)} />}
      {tanim && <SinavDuzenle bepVar={tumu.some(o => o.bep)} ders={ders} yazili={tanim} kalici={kalici} kapat={() => setTanim(undefined)} />}
    </div>
  )
}
