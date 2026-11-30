import { Fragment, useState } from 'react'
import { bicimle, ikiUygulamaVar, temrinSonucu, uygulama } from './hesap'
import { yeniId, type Ders, type Grup, type Kod, type Sinif, type Temrin, type TemrinKaydi, type Veri } from './model'
import { Hucre, type Degistir } from './ortak'
import { ayrilabilir, KaydetCubugu, useTaslak } from './taslak'
import { TemrinAktar } from './TemrinAktar'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri, YazdirDugmesi } from './Yazdirma'
import { KodAciklamasi } from './KodAciklamasi'
import { OlcutDuzenle } from './OlcutDuzenle'
import { enYuksek, yeniPuan, yuzMu } from './performans'

interface Ozellik { kilitli: boolean; veri: Veri; ders: Ders; sinif: Sinif; degistir: Degistir }

const kopyala = (t: Temrin): Temrin => ({ ...t, id: yeniId(), tarih: '', olcutler: t.olcutler.map(o => ({ ...o, id: yeniId() })) })

export function Temrinler({ kilitli, veri, ders, sinif, degistir }: Ozellik) {
  /** Düzenleme ekranında açık olan temrin; yeni temrin kaydedilene kadar derste yoktur. */
  const [acik, setAcik] = useState<Temrin>()
  const dersiDegistir = (islem: (d: Ders) => void) => degistir(v => islem(v.dersler.find(x => x.id === ders.id)!))
  const ikili = ikiUygulamaVar(ders)
  const gruplar: Grup[] = ikili ? [1, 2] : [1]
  const ikinciDolu = ders.temrinler.some(t => t.grup === 2)
  const digerleri = veri.dersler.filter(d => d.id !== ders.id).flatMap(d =>
    d.temrinler.map(t => ({ t, etiket: `${veri.siniflar.find(s => s.id === d.sinifId)?.ad} ${d.ad}: ${t.ad}` })),
  )
  const grupta = (grup: Grup) => ders.temrinler.filter(t => t.grup === grup)

  const [yazdir, setYazdir] = useState(false)
  const hucreMetni = (t: Temrin, ogrenciId: string) => {
    const k = ders.kayitlar[t.id]?.[ogrenciId]
    const sonuc = temrinSonucu(t, k)
    // Devamsız olup puan alan öğrencide ikisi birlikte görünür
    return k?.kod === 'D' ? (sonuc ? `${bicimle(sonuc)} (D)` : 'D') : (k?.kod ?? bicimle(sonuc))
  }

  if (acik) {
    return <TemrinDuzenle key={acik.id} kilitli={kilitli} ayarlar={veri.ayarlar} ilk={acik} ikili={ikili} ders={ders} sinif={sinif} dersiDegistir={dersiDegistir}
      kapat={() => setAcik(undefined)} />
  }

  if (yazdir) {
    return (
      <CizelgeOnizleme ayarlar={veri.ayarlar} ders={ders} sinif={sinif} baslik="Temrin Not Çizelgesi" kapat={() => setYazdir(false)}
        sutunlar={[
          ...OGRENCI_SUTUNLARI,
          ...gruplar.flatMap(g => [
            ...grupta(g).map(t => ({ ad: t.ad, dik: true, alt: t.tarih ? t.tarih.split('-').reverse().slice(0, 2).join('.') : undefined })),
            { ad: ikili ? `Uygulama ${g}` : 'Uygulama' },
          ]),
        ]}
        satirlar={ogrenciHucreleri(sinif).map(({ o, hucreler }) => [
          ...hucreler,
          ...gruplar.flatMap(g => [...grupta(g).map(t => hucreMetni(t, o.id)), bicimle(uygulama(ders, o.id, g))]),
        ])}
        ek={<KodAciklamasi />} />
    )
  }

  return (
    <>
      <div className="satir">
        <label>
          <input type="checkbox" checked={ikili} disabled={ikinciDolu || kilitli}
            onChange={e => dersiDegistir(d => void (d.ikiUygulama = e.target.checked))} />{' '}
          Bu derste 2. uygulama notu var
        </label>
        {ikinciDolu && !kilitli && <small className="ipucu">Kapatmak için önce Uygulama 2 temrinlerini silin ya da Uygulama 1'e taşıyın.</small>}
      </div>
      <div className="satir">
        <YazdirDugmesi ac={() => setYazdir(true)} />
        {!kilitli && gruplar.map(grup => (
          <button key={grup} className="kaydet"
            onClick={() => setAcik({ id: yeniId(), ad: `Temrin ${grupta(grup).length + 1}`, tarih: '', grup, olcutler: [] })}>
            + Temrin ekle{ikili && ` (Uygulama ${grup})`}
          </button>
        ))}
        {!kilitli && digerleri.length > 0 && (
          <select value="" aria-label="Başka dersten temrin kopyala"
            onChange={e => {
              const t = kopyala(digerleri.find(x => x.t.id === e.target.value)!.t)
              setAcik(ikili ? t : { ...t, grup: 1 })
            }}>
            <option value="" disabled>Başka dersten kopyala…</option>
            {digerleri.map(x => <option key={x.t.id} value={x.t.id}>{x.etiket}</option>)}
          </select>
        )}
      </div>
      {!kilitli && <TemrinAktar ders={ders} ikili={ikili} ekle={yeni => dersiDegistir(d => void d.temrinler.push(...yeni))} />}
      {ders.temrinler.length === 0 && <p>Henüz temrin yok.</p>}
      <div className="kaydir">
        <table>
          <thead>
            <tr>
              <th>No</th><th className="ad">Ad Soyad</th>
              {gruplar.map(grup => (
                <Fragment key={grup}>
                  {grupta(grup).map(t => (
                    <th key={t.id}>
                      {t.ad}
                      {t.tarih && <><br /><small>{t.tarih.split('-').reverse().join('.')}</small></>}
                      <br />
                      <button aria-label={`${t.ad} ${kilitli ? 'görüntüle' : 'düzenle'}`} onClick={() => setAcik(t)}>{kilitli ? 'Görüntüle' : 'Düzenle'}</button>
                    </th>
                  ))}
                  <th className="ortalama">{ikili ? `Uygulama ${grup}` : 'Uygulama'}</th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {sinif.ogrenciler.map(o => (
              <tr key={o.id}>
                <td>{o.no}</td><td className="ad">{o.ad}</td>
                {gruplar.map(grup => (
                  <Fragment key={grup}>
                    {grupta(grup).map(t => <td key={t.id}>{hucreMetni(t, o.id)}</td>)}
                    <td className="ortalama"><strong>{bicimle(uygulama(ders, o.id, grup))}</strong></td>
                  </Fragment>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <KodAciklamasi />
    </>
  )
}

function TemrinDuzenle({ kilitli, ayarlar, ilk, ikili, ders, sinif, dersiDegistir, kapat }: {
  kilitli: boolean; ayarlar: Veri['ayarlar']; ilk: Temrin; ikili: boolean; ders: Ders; sinif: Sinif; dersiDegistir: (islem: (d: Ders) => void) => void; kapat: () => void
}) {
  const kayitliTemrin = ders.temrinler.find(x => x.id === ilk.id)
  const t = useTaslak(
    { temrin: kayitliTemrin ?? ilk, kayitlar: ders.kayitlar[ilk.id] ?? {} },
    yeni => dersiDegistir(d => {
      const i = d.temrinler.findIndex(x => x.id === ilk.id)
      if (i < 0) d.temrinler.push(yeni.temrin)
      else d.temrinler[i] = yeni.temrin
      d.kayitlar[ilk.id] = yeni.kayitlar
      d.ikiUygulama = ikili
    }),
  )
  const { temrin, kayitlar: ogrenciKayitlari } = t.taslak
  const degistirT = (islem: (x: Temrin) => void) => t.degistir(y => islem(y.temrin))
  const kayitDegistir = (ogrenciId: string, islem: (k: TemrinKaydi) => void) =>
    t.degistir(y => islem((y.kayitlar[ogrenciId] ??= {})))
  const toplamPuan = enYuksek(temrin.olcutler)
  const olcutlu = temrin.olcutler.length > 0
  const kayitlar = Object.values(ogrenciKayitlari)

  function olcutEkle() {
    if (!olcutlu && kayitlar.some(k => k.puan !== undefined) &&
      !confirm('Bu temrine doğrudan puan girilmiş. Ölçüt eklenirse o puanlar hesaba katılmaz. Devam edilsin mi?')) return
    degistirT(x => void x.olcutler.push({ id: yeniId(), ad: '', puan: yeniPuan(x.olcutler) }))
  }

  function kaydet() {
    if (!temrin.ad.trim()) return alert('Temrin adı boş olamaz.')
    if (olcutlu && !yuzMu(temrin.olcutler)) return alert(`Ölçüt puanlarının toplamı ${toplamPuan}. Kaydetmek için tam 100 olmalı.`)
    t.kaydet()
  }

  const cubuk = !kilitli && <KaydetCubugu {...t} kaydet={kaydet} />

  const [yazdir, setYazdir] = useState(false)
  if (yazdir) {
    return (
      <CizelgeOnizleme ayarlar={ayarlar} ders={ders} sinif={sinif} kapat={() => setYazdir(false)}
        baslik={`${temrin.ad}${temrin.tarih ? ` (${temrin.tarih.split('-').reverse().join('.')})` : ''}`}
        sutunlar={[
          ...OGRENCI_SUTUNLARI,
          ...temrin.olcutler.map(o => ({ ad: o.ad, alt: o.puan, dik: true })),
          ...(olcutlu ? [] : [{ ad: 'Puan' }]),
          { ad: 'Kod' }, { ad: 'Sonuç' },
        ]}
        satirlar={ogrenciHucreleri(sinif).map(({ o, hucreler }) => {
          const k = ogrenciKayitlari[o.id]
          const puanlar = olcutlu ? temrin.olcutler.map(x => k?.olcut?.[x.id]) : [k?.puan]
          return [...hucreler, ...puanlar.map(p => bicimle(p ?? null)), k?.kod ?? '', bicimle(temrinSonucu(temrin, k))]
        })}
        ek={<KodAciklamasi />} />
    )
  }

  return (
    <div key={t.surum}>
      <div className="satir">
        <button onClick={() => ayrilabilir() && kapat()}>← Temrin listesi</button>
        {kayitliTemrin && <YazdirDugmesi degisti={t.degisti} ac={() => setYazdir(true)} />}
        <strong>{kilitli ? kayitliTemrin?.ad : kayitliTemrin ? 'Temrini düzenle' : 'Yeni temrin (henüz kaydedilmedi)'}</strong>
      </div>
      {cubuk}
      <fieldset className="kilit" disabled={kilitli}>
      <div className="satir">
        <label>Ad <input value={temrin.ad} onChange={e => degistirT(x => void (x.ad = e.target.value))} /></label>
        <label>Tarih <input type="date" value={temrin.tarih} onChange={e => degistirT(x => void (x.tarih = e.target.value))} /></label>
        {ikili && (
          <label>Grup{' '}
            <select value={temrin.grup} onChange={e => degistirT(x => void (x.grup = Number(e.target.value) as Grup))}>
              <option value={1}>Uygulama 1</option>
              <option value={2}>Uygulama 2</option>
            </select>
          </label>
        )}
        {kayitliTemrin && (
          <button className="tehlike" onClick={() => {
            if (!confirm(`"${kayitliTemrin.ad}" ve girilen notları silinsin mi?`)) return
            dersiDegistir(x => {
              x.temrinler = x.temrinler.filter(y => y.id !== ilk.id)
              delete x.kayitlar[ilk.id]
            })
            kapat()
          }}>Temrini sil</button>
        )}
      </div>

      <details open={!kayitliTemrin}>
        <summary>Değerlendirme ölçütleri ({olcutlu ? `${temrin.olcutler.length} ölçüt, ${toplamPuan} puan` : 'yok, doğrudan puan'})</summary>
        <OlcutDuzenle
          olcutler={temrin.olcutler}
          asan={(id, sinir) => kayitlar.some(k => (k.olcut?.[id] ?? 0) > sinir)}
          degistir={(id, islem) => degistirT(x => islem(x.olcutler.find(o => o.id === id)!))}
          ekle={olcutEkle}
          sil={id => {
            if (kayitlar.some(k => k.olcut?.[id] !== undefined) && !confirm('Bu ölçüte girilen puanlar da silinecek. Devam edilsin mi?')) return
            t.degistir(y => {
              y.temrin.olcutler = y.temrin.olcutler.filter(x => x.id !== id)
              for (const k of Object.values(y.kayitlar)) delete k.olcut?.[id]
            })
          }} />
      </details>
      {olcutlu && !yuzMu(temrin.olcutler) && <p className="uyari">Ölçüt puanlarının toplamı {toplamPuan}; 100 olmalı.</p>}

      <div className="kaydir">
        <table>
          <thead>
            <tr>
              <th>No</th><th className="ad">Ad Soyad</th>
              {temrin.olcutler.map(o => <th key={o.id}>{o.ad}<br /><small>{o.puan}</small></th>)}
              {!olcutlu && <th>Puan</th>}
              <th>Kod</th>
              <th>{olcutlu ? 'Toplam' : 'Sonuç'}</th>
            </tr>
          </thead>
          <tbody>
            {sinif.ogrenciler.map(o => {
              const k = ogrenciKayitlari[o.id]
              const kapali = k?.kod === 'R' || k?.kod === 'İ'
              return (
                <tr key={o.id}>
                  <td>{o.no}</td><td className="ad">{o.ad}</td>
                  {temrin.olcutler.map(ol => (
                    <td key={ol.id}>
                      <Hucre sutun={ol.id} etiket={`${o.ad} ${ol.ad}`} enFazla={ol.puan} kodlar={false} kapali={kapali}
                        deger={k?.olcut?.[ol.id]}
                        kaydet={d => kayitDegistir(o.id, y => {
                          y.olcut ??= {}
                          if (d === undefined) delete y.olcut[ol.id]
                          else y.olcut[ol.id] = d as number
                        })} />
                    </td>
                  ))}
                  {!olcutlu && (
                    <td>
                      <Hucre sutun={temrin.id} etiket={`${o.ad} puan`} kodlar={false} kapali={kapali} deger={k?.puan}
                        kaydet={d => kayitDegistir(o.id, y => {
                          if (d === undefined) delete y.puan
                          else y.puan = d as number
                        })} />
                    </td>
                  )}
                  <td>
                    <select aria-label={`${o.ad} kod`} value={k?.kod ?? ''}
                      onChange={e => kayitDegistir(o.id, y => {
                        if (e.target.value) y.kod = e.target.value as Kod
                        else delete y.kod
                      })}>
                      <option value="">-</option>
                      {['D', 'R', 'İ'].map(x => <option key={x}>{x}</option>)}
                    </select>
                  </td>
                  <td><strong>{bicimle(temrinSonucu(temrin, k))}</strong></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      </fieldset>
      {cubuk}
      <KodAciklamasi />
    </div>
  )
}
