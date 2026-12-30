import { bilgiVer, onayIste } from './ileti'
import { SabitTablo } from './SabitTablo'
import { Pencere } from './Pencere'
import { Simge } from './Simge'
import { useState } from 'react'
import { OlcutDuzenle, PuanCipi } from './OlcutDuzenle'
import { yeniId, type Ders, type Kod, type PerfCizelge, type PerfTuru, type Sinif, type Veri } from './model'
import { Hucre, type Degistir } from './ortak'
import { katilmaz } from './deger'
import { dagit, digerHedef, elleGirilmis, enYuksek, perfSonucu, perfToplami, varsayilanCizelge, yeniPuan, yuzMu } from './performans'
import { KodKarti } from './KodAciklamasi'
import { Araclar, OgrenciAdi, OgrenciSatirlari, Rozet, useArama } from './arayuz'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri } from './Yazdirma'
import { ayrilabilir, useTaslak } from './taslak'

const TURLER: [PerfTuru, string][] = [['dersIci', 'Ders içi'], ['uygulama', 'Uygulama']]

interface Ozellik { kilitli: boolean; veri: Veri; ders: Ders; sinif: Sinif; degistir: Degistir }

export function Performans(p: Ozellik) {
  const [tur, setTur] = useState<PerfTuru>('dersIci')
  const sekmeler = (
    <div className="sekmeler" role="group" aria-label="Performans türü">
      {TURLER.map(([t, ad]) => (
        <button key={t} className={t === tur ? 'secili' : ''} aria-pressed={t === tur} onClick={async () => { if (t !== tur && await ayrilabilir()) setTur(t) }}>
          Performans: {ad}
        </button>
      ))}
    </div>
  )
  return <Cizelge key={tur} tur={tur} sekmeler={sekmeler} {...p} />
}

function Cizelge({ tur, sekmeler, kilitli, veri, ders, sinif, degistir }: Ozellik & { tur: PerfTuru; sekmeler: React.ReactNode }) {
  const diger = ders.performans?.[tur === 'dersIci' ? 'uygulama' : 'dersIci']
  // Henüz kaydedilmemiş çizelge, diğerinin kullanmadığı performans notunu alır
  const ilk = ders.performans?.[tur] ??
    // MESEM'de zorunlu olan 1. performanstır: ilk açılan "Ders içi" çizelgesi ona yazar
    { ...varsayilanCizelge[tur], hedef: diger ? digerHedef(diger.hedef) : ders.mesem ? (tur === 'dersIci' ? 'p1' : 'p2') : varsayilanCizelge[tur].hedef }
  const t = useTaslak<PerfCizelge>(ilk, yeni =>
    degistir(v => {
      const d = v.dersler.find(x => x.id === ders.id)!
      d.performans = { ...d.performans, [tur]: yeni }
      // İki çizelge iki ayrı performans notuna yazar
      for (const [ad, c] of Object.entries(d.performans)) if (ad !== tur) c.hedef = digerHedef(yeni.hedef)
    }),
  )
  const { olcutler, puanlar, hedef, toplamdanDagit } = t.taslak
  const sinir = enYuksek(olcutler)
  const kayitlar = Object.values(puanlar)
  const digerleri = veri.dersler.filter(d => d.id !== ders.id && d.performans?.[tur]).map(d => ({
    id: d.id,
    etiket: `${veri.siniflar.find(s => s.id === d.sinifId)?.ad} ${d.ad}`,
    olcutler: d.performans![tur]!.olcutler,
  }))

  function kaydet() {
    if (!yuzMu(olcutler)) return bilgiVer(`Ölçüt puanlarının toplamı ${sinir}. Kaydetmek için tam 100 olmalı.`)
    t.kaydet()
  }

  async function toplamYaz(ogrenciId: string, ad: string, toplam: number | undefined) {
    if (elleGirilmis(olcutler, puanlar[ogrenciId]) &&
      !await onayIste(`${ad} için ölçüt puanları elle girilmiş. Yerine yeni toplam ${toplam === undefined ? '(boş)' : toplam} dağıtılsın mı?`))
      return false
    t.degistir(c => {
      if (toplam === undefined) delete c.puanlar[ogrenciId]
      else c.puanlar[ogrenciId] = dagit(toplam, c.olcutler)
    })
  }

  const [yazdir, setYazdir] = useState(false)
  const [olcutPenceresi, setOlcutPenceresi] = useState(false)
  const arama = useArama()
  if (yazdir) {
    const sayi = (n: number | null | undefined) => n?.toLocaleString('tr-TR') ?? ''
    return (
      <CizelgeOnizleme ayarlar={veri.ayarlar} ders={ders} sinif={sinif} kapat={() => setYazdir(false)}
        baslik={`${tur === 'dersIci' ? 'Ders İçi Performans' : 'Performans Uygulama'} Değerlendirme Ölçeği`}
        sutunlar={[...OGRENCI_SUTUNLARI, ...olcutler.map(o => ({ ad: o.ad, alt: o.puan, dik: true })), { ad: 'Toplam', alt: sinir }]}
        satirlar={ogrenciHucreleri(sinif, true).map(({ o, hucreler }) => [
          ...hucreler, ...olcutler.map(x => sayi(puanlar[o.id]?.[x.id])), sayi(perfSonucu(t.taslak, o.id)),
        ])} />
    )
  }

  if (kilitli && !ders.performans?.[tur])
    return <section className="kart dolgu">{sekmeler}<p>Bu çizelge 1. dönemde kullanılmadı.</p></section>

  return (
    <div key={t.surum}>
      <Araclar taslak={t} kaydet={kaydet} kilitli={kilitli} arama={arama.kutu} yazdir={() => setYazdir(true)} />
      <section className="kart dolgu">
        <div className="satir ara">
          <div className="satir">
            {sekmeler}
            <button aria-haspopup="dialog" onClick={() => setOlcutPenceresi(true)}><Simge ad="liste" /> Ölçütler <PuanCipi adet={olcutler.length} toplam={sinir} /></button>
          </div>
          <div className="satir">
            <label>Bu çizelgenin notu:{' '}
              <select value={hedef} disabled={kilitli} onChange={e => t.degistir(c => void (c.hedef = e.target.value as PerfCizelge['hedef']))}>
                <option value="p1">1. Performans</option>
                <option value="p2">2. Performans</option>
              </select>
            </label>
            <small className="ipucu">Diğer çizelge {hedef === 'p1' ? '2.' : '1.'} Performans notuna yazılır.</small>
          </div>
        </div>
      </section>
      {olcutPenceresi && (
      <Pencere genis baslik="Ölçütler" altBaslik={tur === 'dersIci' ? 'Ders içi performans' : 'Performans uygulama'} kapat={() => setOlcutPenceresi(false)}>
      <fieldset className="kilit" disabled={kilitli}>
        {digerleri.length > 0 && (
          <div className="satir">
            <select value="" aria-label="Başka dersten ölçüt kopyala" onChange={async e => {
              const kaynak = digerleri.find(d => d.id === e.target.value)!
              if (kayitlar.length && !await onayIste('Ölçütler değişince bu çizelgedeki puanlar silinecek. Devam edilsin mi?', { tehlike: true })) return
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
          sil={async id => {
            if (kayitlar.some(k => k[id] !== undefined) && !await onayIste('Bu ölçüte girilen puanlar da silinecek. Devam edilsin mi?', { tehlike: true })) return
            t.degistir(c => {
              c.olcutler = c.olcutler.filter(o => o.id !== id)
              for (const [ogrenci, k] of Object.entries(c.puanlar)) {
                delete k[id]
                if (!Object.keys(k).length) delete c.puanlar[ogrenci]
              }
            })
          }} />
      </fieldset>
      <label className="satir">
        <input type="checkbox" role="switch" checked={!!toplamdanDagit} disabled={kilitli}
          onChange={e => t.degistir(c => { if (e.target.checked) c.toplamdanDagit = true; else delete c.toplamdanDagit })} />
        Toplam notu ölçütlere dağıt
      </label>
      {!yuzMu(olcutler) && <p className="uyari">Ölçüt puanlarının toplamı {sinir}; 100 olmalı.</p>}
      <p className="ipucu">Değişiklikler puanlarla birlikte "Kaydet" ile kaydedilir.</p>
      </Pencere>
      )}
      {!yuzMu(olcutler) && <p className="uyari">Ölçüt puanlarının toplamı {sinir}; 100 olmalı.</p>}
      <SabitTablo tamEkran={tur === 'dersIci' ? 'Ders içi performans' : 'Performans uygulama'}>
        <fieldset className="kilit" disabled={kilitli}>
          <table className="tablo sik">
            <thead>
              <tr>
                <th className="sabit-no">No</th><th className="ad ayrac">Ad Soyad</th>
                {olcutler.map(o => <th key={o.id} className="olcut ayrac" title={o.ad}><span>{o.ad}</span><small>{o.puan}</small></th>)}
                {toplamdanDagit && <th className="vurgu ayrac">Dağıtım<br /><small>{sinir}</small></th>}
                <th className="ayrac">Kod</th><th className="sonuc">Toplam</th>
              </tr>
            </thead>
            <tbody>
              <OgrenciSatirlari sinif={sinif} sutun={4 + olcutler.length + (toplamdanDagit ? 1 : 0)} satir={o => {
                const kod = t.taslak.kodlar?.[o.id]
                const kapali = katilmaz(kod) || !!o.ayrildi
                return (
                <tr className={o.ayrildi ? 'ayrilan' : kod === 'D' ? 'kod-d' : ''} hidden={arama.gizli(o)}>
                  <td className="soluk sabit-no">{o.no}</td><OgrenciAdi o={o} />
                  {olcutler.map(ol => (
                    <td key={ol.id} className="ayrac">
                      <Hucre sutun={ol.id} etiket={`${o.ad} ${ol.ad}`} enFazla={ol.puan} kodlar={false} kapali={kapali} deger={puanlar[o.id]?.[ol.id]}
                        kaydet={d => t.degistir(c => {
                          const k = (c.puanlar[o.id] ??= {})
                          if (d === undefined) delete k[ol.id]
                          else k[ol.id] = d as number
                          if (!Object.keys(k).length) delete c.puanlar[o.id]
                        })} />
                    </td>
                  ))}
                  {toplamdanDagit && (
                    <td className="vurgu ayrac">
                      <Hucre sutun="toplam" etiket={`${o.ad} toplam`} enFazla={sinir} kodlar={false} kapali={kapali}
                        deger={perfToplami(olcutler, puanlar[o.id]) ?? undefined}
                        kaydet={d => toplamYaz(o.id, o.ad, d as number | undefined)} />
                    </td>
                  )}
                  <td className="ayrac">
                    <select disabled={!!o.ayrildi} aria-label={`${o.ad} kod`} value={kod ?? ''} onChange={e => t.degistir(c => {
                      const kodlar = (c.kodlar ??= {})
                      if (e.target.value) kodlar[o.id] = e.target.value as Kod
                      else delete kodlar[o.id]
                    })}>
                      <option value="">-</option>
                      {['D', 'R', 'İ', 'F'].map(x => <option key={x}>{x}</option>)}
                    </select>
                  </td>
                  <td className="sonuc"><Rozet not={perfSonucu(t.taslak, o.id)} /></td>
                </tr>
                )
              }} />
            </tbody>
          </table>
        </fieldset>
      </SabitTablo>
      <KodKarti />
    </div>
  )
}
