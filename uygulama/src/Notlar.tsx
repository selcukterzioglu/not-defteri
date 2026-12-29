import { onayIste } from './ileti'
import { bicimle, donemNotu, ikiUygulamaVar, sekmeAcik, seneSonu, uygulama } from './hesap'
import type { Ayarlar, Ders, OgrenciNotu, Sinif, Yazili } from './model'
import { Hucre, type Degistir } from './ortak'
import { ayrilabilir, useTaslak } from './taslak'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { SabitTablo } from './SabitTablo'
import { KazanimSimgesi, Simge } from './Simge'
import { SinavGiris } from './SinavGiris'
import { SinavRapor } from './SinavRapor'
import { Araclar, OgrenciAdi, OgrenciSatirlari, OzetKartlari, Rozet, useArama } from './arayuz'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri } from './Yazdirma'
import { KodAciklamasi, KodKarti, SinavAciklamasi } from './KodAciklamasi'
import { cizelgeMetni, performansMetni } from './performans'

const YAZILILAR = [['y1', '1. Yazılı'], ['y2', '2. Yazılı']] as const
/** Başka ekranda hesaplanan, burada yazılamayan değer. */
const Salt = ({ metin, kaynak }: { metin: string; kaynak: string }) => <span className="salt" title={kaynak}>{metin}</span>

export function Notlar({ ozetYeri, kilitli, ayarlar, ders: kayitliDers, birinciDers, sinif, degistir, sayfadanProje }: {
  ozetYeri: HTMLElement | null; kilitli: boolean; ayarlar: Ayarlar; ders: Ders; birinciDers?: Ders; sinif: Sinif; degistir: Degistir
  /** Projesi Projeler sayfasından yürütülen öğrenciler; proje sütunları burada değiştirilemez. */
  sayfadanProje?: Set<string>
}) {
  const t = useTaslak(kayitliDers.notlar, notlar =>
    degistir(v => void (v.dersler.find(x => x.id === kayitliDers.id)!.notlar = notlar)))
  // Ortalamalar kaydetmeden önce de taslaktaki değerlerle gösterilir
  const ders: Ders = { ...kayitliDers, notlar: t.taslak }
  const temrinli = sekmeAcik(ders, 'temrinler')
  const ikinciGrup = temrinli && ikiUygulamaVar(ders)
  const projeli = ders.donem === 2 && !ders.mesem

  function kaydet<A extends keyof OgrenciNotu>(ogrenciId: string, alan: A, deger: OgrenciNotu[A]) {
    t.degistir(notlar => {
      const n = (notlar[ogrenciId] ??= {})
      if (deger === undefined) delete n[alan]
      else n[alan] = deger
      if (Object.keys(n).length === 0) delete notlar[ogrenciId]
    })
  }

  /** Proje işareti kaldırılınca konusu ve notu da silinir. */
  async function projeIsaretle(ogrenciId: string, ad: string, aldi: boolean) {
    const n = ders.notlar[ogrenciId]
    if (!aldi && (n?.proje !== undefined || n?.projeGorevi) && !await onayIste(`${ad} için girilen proje konusu ve notu silinsin mi?`, { tehlike: true })) return
    t.degistir(notlar => {
      const x = (notlar[ogrenciId] ??= {})
      if (aldi) x.projeAldi = true
      else {
        delete x.projeAldi
        delete x.projeGorevi
        delete x.proje
        if (!Object.keys(x).length) delete notlar[ogrenciId]
      }
    })
  }

  const [sinav, setSinav] = useState<{ yazili: Yazili; rapor: boolean }>()
  const [yazdir, setYazdir] = useState(false)
  const arama = useArama()

  async function sinavAc(yazili: Yazili, rapor = false) {
    if (!await ayrilabilir()) return
    t.vazgec()
    setSinav({ yazili, rapor })
  }

  if (sinav) {
    const kapat = () => setSinav(undefined)
    return sinav.rapor
      ? <SinavRapor ayarlar={ayarlar} ders={kayitliDers} sinif={sinif} yazili={sinav.yazili} kapat={kapat} />
      : <SinavGiris key={sinav.yazili} kilitli={kilitli} ayarlar={ayarlar} yazili={sinav.yazili} ders={kayitliDers} sinif={sinif} degistir={degistir} kapat={kapat}
          analiz={() => setSinav({ yazili: sinav.yazili, rapor: true })} />
  }

  if (yazdir) {
    const ikiDonem = ders.donem === 2
    return (
      <CizelgeOnizleme ayarlar={ayarlar} ders={ders} sinif={sinif} baslik="Not Çizelgesi" kapat={() => setYazdir(false)}
        sutunlar={[
          ...OGRENCI_SUTUNLARI,
          ...['1. Yazılı', '2. Yazılı', '1. Perf.', '2. Perf.', ...(temrinli ? [ikinciGrup ? 'Uygulama 1' : 'Uygulama'] : []),
            ...(ikinciGrup ? ['Uygulama 2'] : []), ...(projeli ? ['Proje görevi', 'Proje'] : []), ikiDonem ? '2. dönem notu' : 'Dönem notu',
            ...(ikiDonem ? ['1. dönem notu', 'Sene sonu'] : [])].map(ad => ({ ad })),
        ]}
        satirlar={ogrenciHucreleri(sinif).map(({ o, hucreler }) => {
          const n = ders.notlar[o.id] ?? {}
          const toplam = donemNotu(ders, o.id)
          const birinci = (birinciDers ? donemNotu(birinciDers, o.id) : null) ?? n.birinciDonem ?? null
          return [
            ...hucreler,
            ...YAZILILAR.map(([a]) => (ders.sinavlar?.[a] ? cizelgeMetni(ders.sinavlar[a], o.id) : String(n[a] ?? '').replace('.', ','))),
            performansMetni(ders, o.id, 'p1'), performansMetni(ders, o.id, 'p2'),
            ...(temrinli ? [bicimle(uygulama(ders, o.id, 1))] : []), ...(ikinciGrup ? [bicimle(uygulama(ders, o.id, 2))] : []),
            ...(projeli ? [n.projeGorevi ?? '', String(n.proje ?? '').replace('.', ',')] : []), bicimle(toplam),
            ...(ikiDonem ? [bicimle(birinci), bicimle(seneSonu(birinci ?? undefined, toplam))] : []),
          ]
        })}
        ek={<><KodAciklamasi />{Object.keys(ders.sinavlar ?? {}).length > 0 && <SinavAciklamasi />}</>} />
    )
  }

  return (
    <>
    {ozetYeri && createPortal(<OzetKartlari ders={ders} sinif={sinif} />, ozetYeri)}
    <Araclar taslak={t} kilitli={kilitli} arama={arama.kutu} yazdir={() => setYazdir(true)} />
    {ders.donem === 2 && (
      <p className="ipucu">
        {birinciDers
          ? '1. dönem notları bu dersin 1. dönem kaydından geliyor. Orada notu olmayan öğrenciye elle girebilirsiniz.'
          : 'Bu dersin 1. dönem kaydı bulunamadı (aynı yıl, sınıf ve ders adı). 1. dönem notlarını elle girebilirsiniz.'}
      </p>
    )}
    {ders.mesem && <p className="ipucu">MESEM: dönem notu için 1. yazılı, 2. yazılı ve 1. performans girilmelidir. 2. performans girilirse ortalama 4'e, girilmezse 3'e bölünür.</p>}
    <SabitTablo key={t.surum} tamEkran="Notlar">
      <table className="tablo">
        <thead>
          <tr>
            <th className="sira">Sıra</th><th className="sabit-no">No</th><th className="ad ayrac">Ad Soyad</th>
            {YAZILILAR.map(([alan, baslik]) => (
              <th key={alan} className="yazili ayrac">
                <span className="yazili-baslik">
                  {baslik}
                  <span className="yazili-simgeler">
                    {(!kilitli || ders.sinavlar?.[alan]) && (
                      <button className="kazanim-gir" aria-label={`${baslik} kazanım gir`}
                        title={ders.sinavlar?.[alan] ? 'Kazanım girişini aç' : 'Notu kazanım bazlı gir'} onClick={() => sinavAc(alan)}>
                        <KazanimSimgesi /> Kazanım Gir
                      </button>
                    )}
                    {ders.sinavlar?.[alan] && (
                      <button aria-label={`${baslik} sınav analizi`} title="Sınav analizi" onClick={() => sinavAc(alan, true)}><Simge ad="grafik" /></button>
                    )}
                  </span>
                </span>
              </th>
            ))}
            <th>1. Perf.</th><th className={temrinli ? '' : 'ayrac'}>2. Perf.{ders.mesem && <small>isteğe bağlı</small>}</th>
            {temrinli && <th className={ikinciGrup ? '' : 'ayrac'}>{ikinciGrup ? 'Uygulama 1' : 'Uygulama'}</th>}
            {ikinciGrup && <th className="ayrac">Uygulama 2</th>}
            {projeli && <><th>Proje aldı</th><th className="sol">Proje görevi</th><th className="ayrac">Proje</th></>}
            <th className={ders.donem === 2 ? '' : 'sonuc'}>{ders.donem === 2 ? '2. dönem notu' : 'Dönem notu'}</th>
            {ders.donem === 2 && <><th>1. dönem notu</th><th>Sene sonu</th></>}
          </tr>
        </thead>
        <tbody>
          <OgrenciSatirlari sinif={sinif} sutun={8 + (temrinli ? 1 : 0) + (ikinciGrup ? 1 : 0) + (projeli ? 3 : 0) + (ders.donem === 2 ? 2 : 0)} satir={(o, i) => {
            const kapali = kilitli || !!o.ayrildi
            const n = ders.notlar[o.id] ?? {}
            const toplam = donemNotu(ders, o.id)
            const hucre = (alan: 'y1' | 'y2' | 'proje', baslik: string) => (
              <td key={alan} className="ayrac">
                <Hucre kapali={kapali} sutun={alan} etiket={`${o.ad} ${baslik}`} deger={n[alan]} kaydet={d => kaydet(o.id, alan, d)} />
              </td>
            )
            const kayittan = birinciDers ? donemNotu(birinciDers, o.id) : null
            const yilSonu = seneSonu(kayittan ?? n.birinciDonem, toplam)
            const sayfadan = !!sayfadanProje?.has(o.id)
            return (
              <tr className={o.ayrildi ? 'ayrilan' : ''} hidden={arama.gizli(o)}>
                <td className="soluk sira">{i + 1}</td><td className="soluk sabit-no">{o.no}</td>
                <OgrenciAdi o={o} />
                {YAZILILAR.map(([alan, baslik]) => ders.sinavlar?.[alan]
                  ? <td key={alan} className="ayrac"><Salt metin={cizelgeMetni(ders.sinavlar[alan], o.id)} kaynak="Kazanım girişinden gelir" /></td>
                  : hucre(alan, baslik))}
                <td><Salt metin={performansMetni(ders, o.id, 'p1')} kaynak="Performans sekmesinden gelir" /></td>
                <td className={temrinli ? '' : 'ayrac'}><Salt metin={performansMetni(ders, o.id, 'p2')} kaynak="Performans sekmesinden gelir" /></td>
                {temrinli && <td className={ikinciGrup ? '' : 'ayrac'}><Salt metin={bicimle(uygulama(ders, o.id, 1))} kaynak="Temrinler sekmesinden gelir" /></td>}
                {ikinciGrup && <td className="ayrac"><Salt metin={bicimle(uygulama(ders, o.id, 2))} kaynak="Temrinler sekmesinden gelir" /></td>}
                {projeli && (
                  <>
                    <td>
                      <input name={`proje-aldi-${o.id}`} type="checkbox" aria-label={`${o.ad} proje aldı`} disabled={kapali || sayfadan} title={sayfadan ? 'Projeler sayfasından yürütülüyor' : undefined} checked={!!n.projeAldi}
                        onChange={e => projeIsaretle(o.id, o.ad, e.target.checked)} />
                    </td>
                    <td className="sol">
                      {n.projeAldi ? (
                        <input className="proje" name={`proje-gorevi-${o.id}`} aria-label={`${o.ad} proje görevi`} placeholder={kapali ? '' : 'Proje konusu…'} disabled={kapali || sayfadan}
                          value={n.projeGorevi ?? ''} onChange={e => kaydet(o.id, 'projeGorevi', e.target.value || undefined)} />
                      ) : <span className="yok">—</span>}
                    </td>
                    {!n.projeAldi ? <td className="ayrac"><span className="yok">—</span></td>
                      : sayfadan ? <td className="ayrac"><Salt metin={String(n.proje ?? '')} kaynak="Projeler sayfasından gelir" /></td>
                      : hucre('proje', 'proje')}
                  </>
                )}
                <td className={ders.donem === 2 ? '' : 'sonuc'}>
                  {ders.mesem && toplam === null && !o.ayrildi && (ders.notlar[o.id] || performansMetni(ders, o.id, 'p1'))
                    ? <span className="cip sari" title="1. yazılı, 2. yazılı ve 1. performans girilmeli">Eksik</span>
                    : <Rozet not={toplam} />}
                </td>
                {ders.donem === 2 && (
                  <>
                    <td>
                      {kayittan !== null ? <Rozet not={kayittan} /> : (
                        <Hucre kapali={kapali} sutun="birinciDonem" etiket={`${o.ad} 1. dönem`} kodlar={false} deger={n.birinciDonem}
                          kaydet={d => kaydet(o.id, 'birinciDonem', d as number | undefined)} />
                      )}
                    </td>
                    <td><Rozet not={yilSonu} /></td>
                  </>
                )}
              </tr>
            )
          }} />
        </tbody>
      </table>
    </SabitTablo>
    <KodKarti girmedi />
    </>
  )
}
