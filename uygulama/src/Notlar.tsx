import { bicimle, donemNotu, ikiUygulamaVar, seneSonu, uygulama } from './hesap'
import type { Ayarlar, Ders, OgrenciNotu, Sinif, Yazili } from './model'
import { Hucre, type Degistir } from './ortak'
import { ayrilabilir, KaydetCubugu, useTaslak } from './taslak'
import { useState } from 'react'
import { SinavGiris } from './SinavGiris'
import { SinavRapor } from './SinavRapor'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri, YazdirDugmesi } from './Yazdirma'
import { KodAciklamasi, SinavAciklamasi } from './KodAciklamasi'
import { cizelgeMetni, performansMetni } from './performans'

const YAZILILAR = [['y1', '1. Yazılı'], ['y2', '2. Yazılı']] as const
const dusuk = (n: number | null) => (n !== null && n < 50 ? 'dusuk' : '')

export function Notlar({ kilitli, ayarlar, ders: kayitliDers, birinciDers, sinif, degistir }: {
  kilitli: boolean; ayarlar: Ayarlar; ders: Ders; birinciDers?: Ders; sinif: Sinif; degistir: Degistir
}) {
  const t = useTaslak(kayitliDers.notlar, notlar =>
    degistir(v => void (v.dersler.find(x => x.id === kayitliDers.id)!.notlar = notlar)))
  // Ortalamalar kaydetmeden önce de taslaktaki değerlerle gösterilir
  const ders: Ders = { ...kayitliDers, notlar: t.taslak }
  const ikinciGrup = ikiUygulamaVar(ders)

  function kaydet<A extends keyof OgrenciNotu>(ogrenciId: string, alan: A, deger: OgrenciNotu[A]) {
    t.degistir(notlar => {
      const n = (notlar[ogrenciId] ??= {})
      if (deger === undefined) delete n[alan]
      else n[alan] = deger
      if (Object.keys(n).length === 0) delete notlar[ogrenciId]
    })
  }

  const [sinav, setSinav] = useState<{ yazili: Yazili; rapor: boolean }>()
  const [yazdir, setYazdir] = useState(false)

  function sinavAc(yazili: Yazili, rapor = false) {
    if (!ayrilabilir()) return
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
          ...['1. Yazılı', '2. Yazılı', '1. Perf.', '2. Perf.', ikinciGrup ? 'Uygulama 1' : 'Uygulama',
            ...(ikinciGrup ? ['Uygulama 2'] : []), 'Proje görevi', 'Proje', ikiDonem ? '2. dönem notu' : 'Dönem notu',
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
            bicimle(uygulama(ders, o.id, 1)), ...(ikinciGrup ? [bicimle(uygulama(ders, o.id, 2))] : []),
            n.projeGorevi ?? '', String(n.proje ?? '').replace('.', ','), bicimle(toplam),
            ...(ikiDonem ? [bicimle(birinci), bicimle(seneSonu(birinci ?? undefined, toplam))] : []),
          ]
        })}
        ek={<><KodAciklamasi />{Object.keys(ders.sinavlar ?? {}).length > 0 && <SinavAciklamasi />}</>} />
    )
  }

  return (
    <>
    {!kilitli && <KaydetCubugu {...t} />}
    <div className="satir"><YazdirDugmesi degisti={t.degisti} ac={() => setYazdir(true)} /></div>
    {ders.donem === 2 && (
      <p className="ipucu">
        {birinciDers
          ? '1. dönem notları bu dersin 1. dönem kaydından geliyor. Orada notu olmayan öğrenciye elle girebilirsiniz.'
          : 'Bu dersin 1. dönem kaydı bulunamadı (aynı yıl, sınıf ve ders adı). 1. dönem notlarını elle girebilirsiniz.'}
      </p>
    )}
    <div className="kaydir" key={t.surum}>
      <table>
        <thead>
          <tr>
            <th>Sıra</th><th>No</th><th className="ad">Ad Soyad</th>
            {YAZILILAR.map(([alan, baslik]) => (
              <th key={alan}>
                {baslik}<br />
                {(!kilitli || ders.sinavlar?.[alan]) && (
                  <button aria-label={`${baslik} ${ders.sinavlar?.[alan] ? 'kazanım girişi' : 'kazanım bazlı gir'}`} onClick={() => sinavAc(alan)}>
                    {ders.sinavlar?.[alan] ? 'Kazanım girişi' : 'Kazanım bazlı gir'}
                  </button>
                )}
                {ders.sinavlar?.[alan] && (
                  <><br /><button aria-label={`${baslik} sınav analizi`} onClick={() => sinavAc(alan, true)}>Sınav analizi</button></>
                )}
              </th>
            ))}
            <th>1. Perf.</th><th>2. Perf.</th>
            <th>{ikinciGrup ? 'Uygulama 1' : 'Uygulama'}</th>
            {ikinciGrup && <th>Uygulama 2</th>}
            <th>Proje görevi</th><th>Proje</th><th>{ders.donem === 2 ? '2. dönem notu' : 'Dönem notu'}</th>
            {ders.donem === 2 && <><th>1. dönem notu</th><th>Sene sonu</th></>}
          </tr>
        </thead>
        <tbody>
          {sinif.ogrenciler.map((o, i) => {
            const n = ders.notlar[o.id] ?? {}
            const toplam = donemNotu(ders, o.id)
            const hucre = (alan: 'y1' | 'y2' | 'proje', baslik: string) => (
              <td key={alan}>
                <Hucre kapali={kilitli} sutun={alan} etiket={`${o.ad} ${baslik}`} deger={n[alan]} kaydet={d => kaydet(o.id, alan, d)} />
              </td>
            )
            const kayittan = birinciDers ? donemNotu(birinciDers, o.id) : null
            const yilSonu = seneSonu(kayittan ?? n.birinciDonem, toplam)
            return (
              <tr key={o.id}>
                <td>{i + 1}</td><td>{o.no}</td><td className="ad">{o.ad}</td>
                {YAZILILAR.map(([alan, baslik]) => ders.sinavlar?.[alan]
                  ? <td key={alan}>{cizelgeMetni(ders.sinavlar[alan], o.id)}</td>
                  : hucre(alan, baslik))}
                <td>{performansMetni(ders, o.id, 'p1')}</td>
                <td>{performansMetni(ders, o.id, 'p2')}</td>
                <td>{bicimle(uygulama(ders, o.id, 1))}</td>
                {ikinciGrup && <td>{bicimle(uygulama(ders, o.id, 2))}</td>}
                <td>
                  <input
                    aria-label={`${o.ad} proje görevi`}
                    disabled={kilitli}
                    value={n.projeGorevi ?? ''}
                    onChange={e => kaydet(o.id, 'projeGorevi', e.target.value || undefined)}
                  />
                </td>
                {hucre('proje', 'proje')}
                <td className={dusuk(toplam)}><strong>{bicimle(toplam)}</strong></td>
                {ders.donem === 2 && (
                  <>
                    <td className={dusuk(kayittan)}>
                      {kayittan !== null ? bicimle(kayittan) : (
                        <Hucre sutun="birinciDonem" etiket={`${o.ad} 1. dönem`} kodlar={false} deger={n.birinciDonem}
                          kaydet={d => kaydet(o.id, 'birinciDonem', d as number | undefined)} />
                      )}
                    </td>
                    <td className={dusuk(yilSonu)}>{bicimle(yilSonu)}</td>
                  </>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
    <KodAciklamasi />
    {Object.keys(ders.sinavlar ?? {}).length > 0 && <SinavAciklamasi />}
    </>
  )
}
