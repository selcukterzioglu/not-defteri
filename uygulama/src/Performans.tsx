import { useState } from 'react'
import { OlcutDuzenle } from './OlcutDuzenle'
import { yeniId, type Ders, type Kod, type PerfCizelge, type PerfTuru, type Sinif, type Veri } from './model'
import { Hucre, type Degistir } from './ortak'
import { dagit, digerHedef, elleGirilmis, enYuksek, perfSonucu, perfToplami, varsayilanCizelge, yeniPuan, yuzMu } from './performans'
import { KodAciklamasi } from './KodAciklamasi'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri, YazdirDugmesi } from './Yazdirma'
import { ayrilabilir, KaydetCubugu, useTaslak } from './taslak'

const TURLER: [PerfTuru, string][] = [['dersIci', 'Ders içi'], ['uygulama', 'Uygulama']]

interface Ozellik { kilitli: boolean; veri: Veri; ders: Ders; sinif: Sinif; degistir: Degistir }

export function Performans(p: Ozellik) {
  const [tur, setTur] = useState<PerfTuru>('dersIci')
  return (
    <>
      <div className="satir">
        {TURLER.map(([t, ad]) => (
          <button key={t} className={t === tur ? 'secili' : ''} onClick={() => t !== tur && ayrilabilir() && setTur(t)}>
            Performans: {ad}
          </button>
        ))}
      </div>
      <Cizelge key={tur} tur={tur} {...p} />
    </>
  )
}

function Cizelge({ tur, kilitli, veri, ders, sinif, degistir }: Ozellik & { tur: PerfTuru }) {
  const diger = ders.performans?.[tur === 'dersIci' ? 'uygulama' : 'dersIci']
  // Henüz kaydedilmemiş çizelge, diğerinin kullanmadığı performans notunu alır
  const ilk = ders.performans?.[tur] ??
    { ...varsayilanCizelge[tur], hedef: diger ? digerHedef(diger.hedef) : varsayilanCizelge[tur].hedef }
  const t = useTaslak<PerfCizelge>(ilk, yeni =>
    degistir(v => {
      const d = v.dersler.find(x => x.id === ders.id)!
      d.performans = { ...d.performans, [tur]: yeni }
      // İki çizelge iki ayrı performans notuna yazar
      for (const [ad, c] of Object.entries(d.performans)) if (ad !== tur) c.hedef = digerHedef(yeni.hedef)
    }),
  )
  const { olcutler, puanlar, hedef } = t.taslak
  const sinir = enYuksek(olcutler)
  const kayitlar = Object.values(puanlar)
  const digerleri = veri.dersler.filter(d => d.id !== ders.id && d.performans?.[tur]).map(d => ({
    id: d.id,
    etiket: `${veri.siniflar.find(s => s.id === d.sinifId)?.ad} ${d.ad}`,
    olcutler: d.performans![tur]!.olcutler,
  }))

  function kaydet() {
    if (!yuzMu(olcutler)) return alert(`Ölçüt puanlarının toplamı ${sinir}. Kaydetmek için tam 100 olmalı.`)
    t.kaydet()
  }

  function toplamYaz(ogrenciId: string, ad: string, toplam: number | undefined) {
    if (elleGirilmis(olcutler, puanlar[ogrenciId]) &&
      !confirm(`${ad} için ölçüt puanları elle girilmiş. Yerine yeni toplam ${toplam === undefined ? '(boş)' : toplam} dağıtılsın mı?`))
      return false
    t.degistir(c => {
      if (toplam === undefined) delete c.puanlar[ogrenciId]
      else c.puanlar[ogrenciId] = dagit(toplam, c.olcutler)
    })
  }

  const [yazdir, setYazdir] = useState(false)
  if (yazdir) {
    const sayi = (n: number | null | undefined) => n?.toLocaleString('tr-TR') ?? ''
    return (
      <CizelgeOnizleme ayarlar={veri.ayarlar} ders={ders} sinif={sinif} kapat={() => setYazdir(false)}
        baslik={`${tur === 'dersIci' ? 'Ders İçi Performans' : 'Performans Uygulama'} Değerlendirme Ölçeği`}
        sutunlar={[...OGRENCI_SUTUNLARI, ...olcutler.map(o => ({ ad: o.ad, alt: o.puan, dik: true })), { ad: 'Kod' }, { ad: 'Toplam', alt: sinir }]}
        satirlar={ogrenciHucreleri(sinif).map(({ o, hucreler }) => [
          ...hucreler, ...olcutler.map(x => sayi(puanlar[o.id]?.[x.id])), t.taslak.kodlar?.[o.id] ?? '', sayi(perfSonucu(t.taslak, o.id)),
        ])}
        ek={<KodAciklamasi />} />
    )
  }

  if (kilitli && !ders.performans?.[tur]) return <p>Bu çizelge 1. dönemde kullanılmadı.</p>

  return (
    <div key={t.surum}>
      {!kilitli && <KaydetCubugu {...t} kaydet={kaydet} />}
      <div className="satir"><YazdirDugmesi degisti={t.degisti} ac={() => setYazdir(true)} /></div>
      <fieldset className="kilit" disabled={kilitli}>
      <div className="satir">
        <label>Bu çizelgenin notu:{' '}
          <select value={hedef} onChange={e => t.degistir(c => void (c.hedef = e.target.value as PerfCizelge['hedef']))}>
            <option value="p1">1. Performans</option>
            <option value="p2">2. Performans</option>
          </select>
        </label>
        <small className="ipucu">Diğer çizelge {hedef === 'p1' ? '2.' : '1.'} Performans notuna yazılır.</small>
        {!ders.performans?.[tur] && <small className="ipucu">Çizelge henüz kaydedilmedi; ölçütler örnek olarak hazır geldi.</small>}
      </div>
      <details>
        <summary>Ölçütler ({olcutler.length} ölçüt, {sinir} puan)</summary>
        {digerleri.length > 0 && (
          <div className="satir">
            <select value="" aria-label="Başka dersten ölçüt kopyala" onChange={e => {
              const kaynak = digerleri.find(d => d.id === e.target.value)!
              if (kayitlar.length && !confirm('Ölçütler değişince bu çizelgedeki puanlar silinecek. Devam edilsin mi?')) return
              t.degistir(c => {
                c.olcutler = kaynak.olcutler.map(o => ({ ...o, id: yeniId() }))
                c.puanlar = {}
              })
            }}>
              <option value="" disabled>Başka dersten ölçüt kopyala…</option>
              {digerleri.map(d => <option key={d.id} value={d.id}>{d.etiket}</option>)}
            </select>
          </div>
        )}
        <OlcutDuzenle
          olcutler={olcutler}
          asan={(id, s) => kayitlar.some(k => (k[id] ?? 0) > s)}
          degistir={(id, islem) => t.degistir(c => islem(c.olcutler.find(o => o.id === id)!))}
          ekle={() => t.degistir(c => void c.olcutler.push({ id: yeniId(), ad: '', puan: yeniPuan(c.olcutler) }))}
          sil={id => {
            if (kayitlar.some(k => k[id] !== undefined) && !confirm('Bu ölçüte girilen puanlar da silinecek. Devam edilsin mi?')) return
            t.degistir(c => {
              c.olcutler = c.olcutler.filter(o => o.id !== id)
              for (const [ogrenci, k] of Object.entries(c.puanlar)) {
                delete k[id]
                if (!Object.keys(k).length) delete c.puanlar[ogrenci]
              }
            })
          }} />
      </details>
      {!yuzMu(olcutler) && <p className="uyari">Ölçüt puanlarının toplamı {sinir}; 100 olmalı.</p>}
      <p className="ipucu">
        Toplam yazarsanız puan ölçütlere ağırlıklarına göre dağıtılır. Dağıtılan puanları elle değiştirebilirsiniz; toplam yeniden hesaplanır.
      </p>
      <div className="kaydir">
        <table>
          <thead>
            <tr>
              <th>No</th><th className="ad">Ad Soyad</th>
              {olcutler.map(o => <th key={o.id}>{o.ad}<br /><small>{o.puan}</small></th>)}
              <th className="ortalama">Toplam<br /><small>{sinir}</small></th>
              <th>Kod</th><th>Sonuç</th>
            </tr>
          </thead>
          <tbody>
            {sinif.ogrenciler.map(o => {
              const kod = t.taslak.kodlar?.[o.id]
              const kapali = kod === 'R' || kod === 'İ'
              return (
              <tr key={o.id}>
                <td>{o.no}</td><td className="ad">{o.ad}</td>
                {olcutler.map(ol => (
                  <td key={ol.id}>
                    <Hucre sutun={ol.id} etiket={`${o.ad} ${ol.ad}`} enFazla={ol.puan} kodlar={false} kapali={kapali} deger={puanlar[o.id]?.[ol.id]}
                      kaydet={d => t.degistir(c => {
                        const k = (c.puanlar[o.id] ??= {})
                        if (d === undefined) delete k[ol.id]
                        else k[ol.id] = d as number
                        if (!Object.keys(k).length) delete c.puanlar[o.id]
                      })} />
                  </td>
                ))}
                <td className="ortalama">
                  <Hucre sutun="toplam" etiket={`${o.ad} toplam`} enFazla={sinir} kodlar={false} kapali={kapali}
                    deger={perfToplami(olcutler, puanlar[o.id]) ?? undefined}
                    kaydet={d => toplamYaz(o.id, o.ad, d as number | undefined)} />
                </td>
                <td>
                  <select aria-label={`${o.ad} kod`} value={kod ?? ''} onChange={e => t.degistir(c => {
                    const kodlar = (c.kodlar ??= {})
                    if (e.target.value) kodlar[o.id] = e.target.value as Kod
                    else delete kodlar[o.id]
                  })}>
                    <option value="">-</option>
                    {['D', 'R', 'İ'].map(x => <option key={x}>{x}</option>)}
                  </select>
                </td>
                <td><strong>{perfSonucu(t.taslak, o.id)?.toLocaleString('tr-TR')}</strong></td>
              </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      </fieldset>
      {!kilitli && <KaydetCubugu {...t} kaydet={kaydet} />}
      <KodAciklamasi />
    </div>
  )
}
