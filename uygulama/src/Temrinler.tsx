import { bilgiVer, onayIste } from './ileti'
import { Fragment, useContext, useState } from 'react'
import { bicimle, ikiUygulamaVar, temrinAsimi, temrinSonucu, uygulama } from './hesap'
import { yeniId, type Ders, type Grup, type Sinif, type Temrin, type TemrinKaydi, type TemrinKodu, type Veri } from './model'
import { Hucre, type Degistir } from './ortak'
import { ayrilabilir, useTaslak } from './taslak'
import { TemrinAktar } from './TemrinAktar'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri } from './Yazdirma'
import { sifirSayilir } from './deger'
import { KodAciklamasi, KodKarti, TEMRIN_KODLARI, temrinKodRengi } from './KodAciklamasi'
import { Araclar, OgrenciAdi, OgrenciSatirlari, Rozet, useArama } from './arayuz'
import { SabitTablo } from './SabitTablo'
import { TamEkranBaglami } from './yerler'
import { Pencere } from './Pencere'
import { Simge } from './Simge'
import { katilmaz } from './deger'
import { OlcutDuzenle, PuanCipi } from './OlcutDuzenle'
import { dagit, elleGirilmis, enYuksek, perfToplami, yeniPuan, yuzMu } from './performans'
import { tarihGunAy, tarihMetni } from './yil'

interface Ozellik { kilitli: boolean; veri: Veri; ders: Ders; sinif: Sinif; degistir: Degistir }

const kopyala = (t: Temrin): Temrin => ({ ...t, id: yeniId(), tarih: '', olcutler: t.olcutler.map(o => ({ ...o, id: yeniId() })) })

export function Temrinler({ kilitli, veri, ders, sinif, degistir }: Ozellik) {
  /** Düzenleme ekranında açık olan temrin; yeni temrin kaydedilene kadar derste yoktur. */
  const [acik, setAcik] = useState<Temrin>()
  /** İki uygulama notu olan derste listede görünen uygulama. */
  const [secilenGrup, setGrup] = useState<Grup>(1)
  const [ekleAcik, setEkleAcik] = useState(false)
  const [pdfAcik, setPdfAcik] = useState(false)
  const tamEkranda = useContext(TamEkranBaglami).tam
  const dersiDegistir = (islem: (d: Ders) => void) => degistir(v => islem(v.dersler.find(x => x.id === ders.id)!))
  const ikili = ikiUygulamaVar(ders)
  const gruplar: Grup[] = ikili ? [1, 2] : [1]
  const ikinciDolu = ders.temrinler.some(t => t.grup === 2)
  const digerleri = veri.dersler.filter(d => d.id !== ders.id).flatMap(d =>
    d.temrinler.map(t => ({ t, etiket: `${veri.siniflar.find(s => s.id === d.sinifId)?.ad} ${d.ad}: ${t.ad}` })),
  )
  const grupta = (grup: Grup) => ders.temrinler.filter(t => t.grup === grup)
  const aktifGrup: Grup = ikili ? secilenGrup : 1
  /** Düzenleme ekranında önceki/sonraki ile gezilen sıra: önce Uygulama 1, sonra Uygulama 2. */
  const sirali = gruplar.flatMap(grupta)
  const temrineGit = (t: Temrin) => { setGrup(t.grup); setAcik(t) }

  const [yazdir, setYazdir] = useState(false)
  const [siralama, setSiralama] = useState(false)
  const arama = useArama()
  const hucreMetni = (t: Temrin, ogrenciId: string) => {
    const k = ders.kayitlar[t.id]?.[ogrenciId]
    const sonuc = temrinSonucu(t, k)
    // Devamsız ya da deney yapmamış olup puan alan öğrencide ikisi birlikte görünür
    return k?.kod && sifirSayilir(k.kod) ? (sonuc ? `${bicimle(sonuc)} (${k.kod})` : k.kod) : (k?.kod ?? bicimle(sonuc))
  }

  if (acik) {
    return <TemrinDuzenle key={acik.id} kilitli={kilitli} ayarlar={veri.ayarlar} ilk={acik} ikili={ikili} ders={ders} sinif={sinif} dersiDegistir={dersiDegistir}
      sirali={sirali} git={temrineGit} kapat={grup => { if (grup) setGrup(grup); setAcik(undefined) }} />
  }

  if (yazdir) {
    return (
      <CizelgeOnizleme ayarlar={veri.ayarlar} ders={ders} sinif={sinif} baslik="Temrin Not Çizelgesi" kapat={() => setYazdir(false)}
        sutunlar={[
          ...OGRENCI_SUTUNLARI,
          ...gruplar.flatMap(g => [
            ...grupta(g).map(t => ({ ad: t.ad, dik: true, alt: t.tarih ? tarihGunAy(t.tarih) : undefined })),
            { ad: ikili ? `Uygulama ${g}` : 'Uygulama' },
          ]),
        ]}
        satirlar={ogrenciHucreleri(sinif).map(({ o, hucreler }) => [
          ...hucreler,
          ...gruplar.flatMap(g => [...grupta(g).map(t => hucreMetni(t, o.id)), bicimle(uygulama(ders, o.id, g))]),
        ])}
        ek={<KodAciklamasi temrin />} />
    )
  }

  const grupSekmeleri = (
      ikili && (
        <div className="sekmeler grup-sekmeleri" role="group" aria-label="Uygulama notu">
          {gruplar.map(g => (
            <button key={g} aria-pressed={g === aktifGrup} className={g === aktifGrup ? 'secili' : ''} onClick={() => setGrup(g)}>
              Uygulama {g} temrinleri <span className="cip">{grupta(g).length}</span>
            </button>
          ))}
        </div>
      )
  )

  const gecis = grupta(aktifGrup).length > 0 && (
    <>
      {!kilitli && grupta(aktifGrup).length > 1 && (
        <button aria-haspopup="dialog" onClick={() => setSiralama(true)}><Simge ad="liste" /> Temrinleri sırala</button>
      )}
      <select aria-label="Temrine git" value="" onChange={e => setAcik(grupta(aktifGrup).find(t => t.id === e.target.value))}>
        <option value="" disabled>Temrine git…</option>
        {grupta(aktifGrup).map(t => <option key={t.id} value={t.id}>{t.ad}{t.tarih ? ` (${tarihMetni(t.tarih)})` : ''}</option>)}
      </select>
    </>
  )
  // Tam ekranda sekmeler ve geçiş araç çubuğundaki başlıkta; değilse geçiş "Temrin ekle"nin solunda
  const listeAraci = (
    <>
      {tamEkranda && grupSekmeleri}
      {tamEkranda && <div className="satir temrin-gecis">{gecis}</div>}
    </>
  )
  const hucre = (t: Temrin, ogrenciId: string) => {
    const k = ders.kayitlar[t.id]?.[ogrenciId]
    const sonuc = temrinSonucu(t, k)
    if (!k?.kod) return sonuc === null ? <span className="yok">—</span> : <strong>{bicimle(sonuc)}</strong>
    return (
      <>
        {sifirSayilir(k.kod) && sonuc ? <strong>{bicimle(sonuc)} </strong> : null}
        <b className={`kod ${temrinKodRengi(k.kod)}`}>{k.kod}</b>
      </>
    )
  }

  /** Aynı uygulama grubundaki komşusuyla yer değiştirir; sıra listede, yazdırmada ve temrinler arası geçişte geçerlidir. */
  const tasi = (t: Temrin, yon: -1 | 1) => dersiDegistir(d => {
    const grup = d.temrinler.filter(x => x.grup === t.grup)
    const komsu = grup[grup.findIndex(x => x.id === t.id) + yon]
    if (!komsu) return
    const i = d.temrinler.findIndex(x => x.id === t.id)
    const j = d.temrinler.findIndex(x => x.id === komsu.id)
    ;[d.temrinler[i], d.temrinler[j]] = [d.temrinler[j], d.temrinler[i]]
  })

  const asimSayisi = (t: Temrin) => sinif.ogrenciler.filter(o => temrinAsimi(t, ders.kayitlar[t.id]?.[o.id])).length

  return (
    <>
      <Araclar arama={arama.kutu} yazdir={() => setYazdir(true)} />
      {siralama && (
        <Pencere baslik="Temrinleri sırala" altBaslik={ikili ? `Uygulama ${aktifGrup}` : ders.ad} kapat={() => setSiralama(false)} alt={false}>
          <p className="ipucu">Okları kullanarak temrinleri yukarı ya da aşağı taşıyın. Sıra hemen kaydedilir.</p>
          <ol className="siralama-listesi">
            {grupta(aktifGrup).map((t, i, liste) => (
              <li key={t.id}>
                <span className="siralama-no">{i + 1}</span>
                <span className="siralama-ad">{t.ad}{t.tarih && <small>{tarihMetni(t.tarih)}</small>}</span>
                <button aria-label={`${t.ad} yukarı taşı`} title="Yukarı taşı" disabled={i === 0} onClick={() => tasi(t, -1)}>↑</button>
                <button aria-label={`${t.ad} aşağı taşı`} title="Aşağı taşı" disabled={i === liste.length - 1} onClick={() => tasi(t, 1)}>↓</button>
              </li>
            ))}
          </ol>
        </Pencere>
      )}
      {ekleAcik && (
        <Pencere baslik="Temrin ekle" altBaslik={ders.ad} kapat={() => setEkleAcik(false)}>
          <div className="aktar">
            {ikili && (
              <label>Eklenecek uygulama{' '}
                <select value={aktifGrup} onChange={e => setGrup(Number(e.target.value) as Grup)}>
                  <option value={1}>Uygulama 1</option>
                  <option value={2}>Uygulama 2</option>
                </select>
              </label>
            )}
            <div className="satir">
              <button className="kaydet" onClick={() => {
                setEkleAcik(false)
                setAcik({ id: yeniId(), ad: `Temrin ${grupta(aktifGrup).length + 1}`, tarih: '', grup: aktifGrup, olcutler: [] })
              }}><Simge ad="arti" /> Yeni temrin</button>
              <button aria-haspopup="dialog" onClick={() => { setEkleAcik(false); setPdfAcik(true) }}><Simge ad="dosya" /> PDF'ten temrin ekle</button>
            </div>
            {digerleri.length > 0 && (
              <select value="" aria-label="Başka dersten temrin kopyala"
                onChange={e => {
                  const k = kopyala(digerleri.find(x => x.t.id === e.target.value)!.t)
                  setEkleAcik(false)
                  setAcik({ ...k, grup: aktifGrup })
                }}>
                <option value="" disabled>Başka dersten kopyala…</option>
                {digerleri.map(x => <option key={x.t.id} value={x.t.id}>{x.etiket}</option>)}
              </select>
            )}
          </div>
        </Pencere>
      )}
      {pdfAcik && <TemrinAktar ders={ders} ikili={ikili} ilkGrup={aktifGrup} kapat={() => setPdfAcik(false)}
        ekle={yeni => dersiDegistir(d => void d.temrinler.push(...yeni))} />}
      <section className="kart dolgu">
        <div className="satir ara">
          {!tamEkranda && grupSekmeleri}
          <div className="satir temrin-gecis">
            {gecis}
            {!kilitli && (
              <button className="kaydet" aria-haspopup="dialog" onClick={() => setEkleAcik(true)}><Simge ad="arti" /> Temrin ekle</button>
            )}
          </div>
        </div>
      </section>
      <SabitTablo key={aktifGrup} tamEkran="Temrinler" arac={tamEkranda ? listeAraci : undefined}>
        <table className="tablo">
          <thead>
            <tr>
              <th className="sabit-no">No</th><th className="ad ayrac">Ad Soyad</th>
              {[aktifGrup].map(grup => (
                <Fragment key={grup}>
                  {grupta(grup).map(t => (
                    <th key={t.id} className="temrin ayrac">
                      {t.ad}
                      {asimSayisi(t) > 0 && <small className="uyari">{asimSayisi(t)} öğrencide sınır aşımı</small>}
                      <small>{t.tarih ? tarihMetni(t.tarih) : 'Tarih yok'}</small>
                      <button aria-label={`${t.ad} ${kilitli ? 'görüntüle' : 'düzenle'}`} onClick={() => setAcik(t)}><Simge ad="kalem" /> {kilitli ? 'Görüntüle' : 'Düzenle'}</button>
                    </th>
                  ))}
                  <th className="vurgu ayrac">{ikili ? `Uygulama ${grup}` : 'Uygulama'}</th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            <OgrenciSatirlari sinif={sinif} sutun={3 + grupta(aktifGrup).length} satir={o => (
              <tr className={o.ayrildi ? 'ayrilan' : ''} hidden={arama.gizli(o)}>
                <td className="soluk sabit-no">{o.no}</td><OgrenciAdi o={o} />
                {[aktifGrup].map(grup => (
                  <Fragment key={grup}>
                    {grupta(grup).map(t => {
                      const asan = temrinAsimi(t, ders.kayitlar[t.id]?.[o.id])
                      return <td key={t.id} className={asan ? 'ayrac asan' : 'ayrac'} title={asan ? 'Puan sınırı aşılmış' : undefined}>{hucre(t, o.id)}</td>
                    })}
                    <td className="vurgu ayrac"><Rozet mavi not={uygulama(ders, o.id, grup)} /></td>
                  </Fragment>
                ))}
              </tr>
            )} />
          </tbody>
        </table>
      </SabitTablo>
      <KodKarti temrin />
    </>
  )
}

function TemrinDuzenle({ kilitli, ayarlar, ilk, ikili, ders, sinif, dersiDegistir, sirali, git, kapat }: {
  kilitli: boolean; ayarlar: Veri['ayarlar']; ilk: Temrin; ikili: boolean; ders: Ders; sinif: Sinif; dersiDegistir: (islem: (d: Ders) => void) => void
  /** Önceki/sonraki ile gezilen kayıtlı temrinler. */
  sirali: Temrin[]; git: (t: Temrin) => void
  /** Listeye dönerken açılacak uygulama sekmesi. */
  kapat: (grup?: Grup) => void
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
  const dagitimli = olcutlu && !!temrin.toplamdanDagit
  const kayitlar = Object.values(ogrenciKayitlari)

  async function olcutEkle() {
    if (!olcutlu && kayitlar.some(k => k.puan !== undefined) &&
      !await onayIste('Bu temrine doğrudan puan girilmiş. Ölçüt eklenirse o puanlar hesaba katılmaz. Devam edilsin mi?')) return
    degistirT(x => void x.olcutler.push({ id: yeniId(), ad: '', puan: yeniPuan(x.olcutler) }))
  }

  async function toplamYaz(ogrenciId: string, ad: string, toplam: number | undefined) {
    if (elleGirilmis(temrin.olcutler, ogrenciKayitlari[ogrenciId]?.olcut) &&
      !await onayIste(`${ad} için ölçüt puanları elle girilmiş. Yerine yeni toplam ${toplam === undefined ? '(boş)' : toplam} dağıtılsın mı?`))
      return false
    kayitDegistir(ogrenciId, k => {
      if (toplam === undefined) delete k.olcut
      else k.olcut = dagit(toplam, temrin.olcutler)
    })
  }

  function kaydet() {
    if (!temrin.ad.trim()) return bilgiVer('Temrin adı boş olamaz.')
    if (olcutlu && !yuzMu(temrin.olcutler)) return bilgiVer(`Ölçüt puanlarının toplamı ${toplamPuan}. Kaydetmek için tam 100 olmalı.`)
    t.kaydet()
  }

  const [olcutPenceresi, setOlcutPenceresi] = useState(false)
  const tamEkranda = useContext(TamEkranBaglami).tam
  const [bilgiPenceresi, setBilgiPenceresi] = useState(!kayitliTemrin)
  const sira = sirali.findIndex(x => x.id === ilk.id)
  /** Kaydedilmemiş değişiklik varsa önce sorulur. */
  const gec = async (hedef: Temrin) => { if (hedef.id !== ilk.id && await ayrilabilir()) git(hedef) }

  const gecisAraci = sirali.length > 1 && (
    <div className="satir temrin-gecis temrin-gecis-orta" aria-label="Temrinler arası geçiş">
      <button disabled={sira <= 0} aria-label="Önceki temrin" title="Önceki temrin" onClick={() => gec(sirali[sira - 1])}><Simge ad="geri" /></button>
      <select aria-label="Temrine geç" value={kayitliTemrin ? ilk.id : ''} onChange={e => gec(sirali.find(x => x.id === e.target.value)!)}>
        {!kayitliTemrin && <option value="" disabled>Yeni temrin</option>}
        {(ikili ? [1, 2] as Grup[] : [1 as Grup]).map(g => {
          const secenekler = sirali.filter(x => x.grup === g).map(x => <option key={x.id} value={x.id}>{x.ad}{x.tarih ? ` (${tarihMetni(x.tarih)})` : ''}</option>)
          return ikili ? <optgroup key={g} label={`Uygulama ${g}`}>{secenekler}</optgroup> : secenekler
        })}
      </select>
      <button disabled={sira < 0 || sira >= sirali.length - 1} aria-label="Sonraki temrin" title="Sonraki temrin" onClick={() => gec(sirali[sira + 1])}><Simge ad="ileri" /></button>
    </div>
  )

  const [yazdir, setYazdir] = useState(false)
  const arama = useArama()
  if (yazdir) {
    return (
      <CizelgeOnizleme ayarlar={ayarlar} ders={ders} sinif={sinif} kapat={() => setYazdir(false)}
        baslik={`${temrin.ad}${temrin.tarih ? ` (${tarihMetni(temrin.tarih)})` : ''}`}
        sutunlar={[
          ...OGRENCI_SUTUNLARI,
          ...temrin.olcutler.map(o => ({ ad: o.ad, alt: o.puan, dik: true })),
          ...(olcutlu ? [] : [{ ad: 'Puan' }]),
          { ad: 'Kod' }, { ad: olcutlu ? 'Toplam' : 'Sonuç' },
        ]}
        satirlar={ogrenciHucreleri(sinif).map(({ o, hucreler }) => {
          const k = ogrenciKayitlari[o.id]
          const puanlar = olcutlu ? temrin.olcutler.map(x => k?.olcut?.[x.id]) : [k?.puan]
          return [...hucreler, ...puanlar.map(p => bicimle(p ?? null)), k?.kod ?? '', bicimle(temrinSonucu(temrin, k))]
        })}
        ek={<KodAciklamasi temrin />} />
    )
  }

  return (
    <div key={t.surum}>
      <Araclar taslak={t} kaydet={kaydet} kilitli={kilitli} arama={arama.kutu} yazdir={kayitliTemrin ? () => setYazdir(true) : undefined} />
      <section className="kart dolgu">
        <div className="satir ara">
          <div className="satir">
            <button className="geri-dugmesi" onClick={async () => { if (await ayrilabilir()) kapat(kayitliTemrin?.grup ?? ilk.grup) }}><Simge ad="geri" /> Temrin listesi</button>
            <button aria-haspopup="dialog" onClick={() => setOlcutPenceresi(true)}><Simge ad="liste" /> Ölçütler <PuanCipi adet={temrin.olcutler.length} toplam={toplamPuan} /></button>
            {(kilitli || !kayitliTemrin) && <span className="cip">{kilitli ? kayitliTemrin?.ad : 'Yeni temrin (henüz kaydedilmedi)'}</span>}
          </div>
          {!tamEkranda && gecisAraci}
          {!kilitli && (
            <div className="satir">
              <button aria-haspopup="dialog" onClick={() => setBilgiPenceresi(true)}><Simge ad="kalem" /> Temrini düzenle</button>
              {kayitliTemrin && (
              <button className="tehlike" onClick={async () => {
              if (!await onayIste(`“${kayitliTemrin.ad}” ve girilen notları silinsin mi?`, { evet: 'Sil', tehlike: true })) return
              dersiDegistir(x => {
                x.temrinler = x.temrinler.filter(y => y.id !== ilk.id)
                delete x.kayitlar[ilk.id]
              })
              kapat()
            }}><Simge ad="sil" /> Temrini sil</button>
              )}
            </div>
          )}
        </div>
        {sinif.ogrenciler.some(o => temrinAsimi(temrin, ogrenciKayitlari[o.id])) && (
          <p className="uyari" role="status">Kırmızı işaretli puanlar sınırı aşıyor: {sinif.ogrenciler.filter(o => temrinAsimi(temrin, ogrenciKayitlari[o.id])).map(o => `${o.no} ${o.ad}`).join(', ')}</p>
        )}
      </section>

      {bilgiPenceresi && (
        <Pencere baslik="Temrini düzenle" altBaslik={temrin.ad || ders.ad} kapat={() => setBilgiPenceresi(false)}>
        <fieldset className="kilit alanlar" disabled={kilitli}>
          <label className="alan genis-alan">Temrin adı <input value={temrin.ad} onChange={e => degistirT(x => void (x.ad = e.target.value))} /></label>
          <label className="alan">Tarih <input type="date" value={temrin.tarih} onChange={e => degistirT(x => void (x.tarih = e.target.value))} /></label>
          {ikili && (
            <label className="alan">Grup
              <select value={temrin.grup} onChange={e => degistirT(x => void (x.grup = Number(e.target.value) as Grup))}>
                <option value={1}>Uygulama 1</option>
                <option value={2}>Uygulama 2</option>
              </select>
            </label>
          )}
        </fieldset>
        <p className="ipucu">
          {temrin.tarih
            ? 'Devamsızlık çizelgesinde bu gün D işaretli öğrenciler bu temrine Devamsız (D) olarak yazılır.'
            : 'Tarih girilirse devamsızlık çizelgesinde o gün D işaretli öğrenciler Devamsız (D) olarak yazılır; tarih yoksa kodları elle girin.'}
        </p>
        </Pencere>
      )}

      {olcutPenceresi && (
        <Pencere genis baslik="Değerlendirme ölçütleri" altBaslik={temrin.ad} kapat={() => setOlcutPenceresi(false)}>
        <fieldset className="kilit" disabled={kilitli}>
        <OlcutDuzenle
          olcutler={temrin.olcutler}
          asan={(id, sinir) => kayitlar.some(k => (k.olcut?.[id] ?? 0) > sinir)}
          degistir={(id, islem) => degistirT(x => islem(x.olcutler.find(o => o.id === id)!))}
          ekle={olcutEkle}
          sil={async id => {
            if (kayitlar.some(k => k.olcut?.[id] !== undefined) && !await onayIste('Bu ölçüte girilen puanlar da silinecek. Devam edilsin mi?', { tehlike: true })) return
            t.degistir(y => {
              y.temrin.olcutler = y.temrin.olcutler.filter(x => x.id !== id)
              for (const k of Object.values(y.kayitlar)) delete k.olcut?.[id]
            })
          }} />
          {olcutlu && (
            <label className="satir">
              <input type="checkbox" role="switch" checked={!!temrin.toplamdanDagit} disabled={kilitli}
                onChange={e => degistirT(x => { if (e.target.checked) x.toplamdanDagit = true; else delete x.toplamdanDagit })} />
              Toplam notu ölçütlere dağıt
            </label>
          )}
        </fieldset>
        {olcutlu && !yuzMu(temrin.olcutler) && <p className="uyari">Ölçüt puanlarının toplamı {toplamPuan}; 100 olmalı.</p>}
        <p className="ipucu">Ölçüt yoksa temrine doğrudan 100 üzerinden puan girilir. Değişiklikler temrinle birlikte "Kaydet" ile kaydedilir.</p>
        </Pencere>
      )}
      {olcutlu && !yuzMu(temrin.olcutler) && <p className="uyari">Ölçüt puanlarının toplamı {toplamPuan}; 100 olmalı.</p>}
      <SabitTablo tamEkran={temrin.ad} arac={tamEkranda ? gecisAraci : undefined}>
        <fieldset className="kilit" disabled={kilitli}>
          <table className="tablo sik">
            <thead>
              <tr>
                <th className="sabit-no">No</th><th className="ad ayrac">Ad Soyad</th>
                {temrin.olcutler.map(o => <th key={o.id} className="olcut ayrac" title={o.ad}><span>{o.ad}</span><small>{o.puan}</small></th>)}
                {!olcutlu && <th className="ayrac">Puan</th>}
                {dagitimli && <th className="vurgu ayrac">Dağıtım<br /><small>{toplamPuan}</small></th>}
                <th className="ayrac">Kod</th>
                <th className="sonuc">{olcutlu ? 'Toplam' : 'Sonuç'}</th>
              </tr>
            </thead>
            <tbody>
              <OgrenciSatirlari sinif={sinif} sutun={4 + (temrin.olcutler.length || 1) + (dagitimli ? 1 : 0)} satir={o => {
                const k = ogrenciKayitlari[o.id]
                const kapali = katilmaz(k?.kod) || !!o.ayrildi
                return (
                  <tr className={o.ayrildi ? 'ayrilan' : k?.kod === 'D' ? 'kod-d' : k?.kod === 'DY' ? 'kod-dy' : ''} hidden={arama.gizli(o)}>
                    <td className="soluk sabit-no">{o.no}</td><OgrenciAdi o={o} />
                    {temrin.olcutler.map(ol => (
                      <td key={ol.id} className="ayrac">
                        <Hucre sutun={ol.id} etiket={`${o.ad} ${ol.ad}`} enFazla={ol.puan} kodlar={false} kapali={kapali}
                          deger={k?.olcut?.[ol.id]}
                          kaydet={d => kayitDegistir(o.id, y => {
                            y.olcut ??= {}
                            if (d === undefined) delete y.olcut[ol.id]
                            else y.olcut[ol.id] = d as number
                          })} />
                      </td>
                    ))}
                    {dagitimli && (
                      <td className="vurgu ayrac">
                        <Hucre sutun="toplam" etiket={`${o.ad} toplam`} enFazla={toplamPuan} kodlar={false} kapali={kapali}
                          deger={perfToplami(temrin.olcutler, k?.olcut) ?? undefined}
                          kaydet={d => toplamYaz(o.id, o.ad, d as number | undefined)} />
                      </td>
                    )}
                    {!olcutlu && (
                      <td className="ayrac">
                        <Hucre sutun={temrin.id} etiket={`${o.ad} puan`} kodlar={false} kapali={kapali} deger={k?.puan}
                          kaydet={d => kayitDegistir(o.id, y => {
                            if (d === undefined) delete y.puan
                            else y.puan = d as number
                          })} />
                      </td>
                    )}
                    <td className="ayrac">
                      <select disabled={!!o.ayrildi} aria-label={`${o.ad} kod`} value={k?.kod ?? ''}
                        onChange={e => kayitDegistir(o.id, y => {
                          if (e.target.value) y.kod = e.target.value as TemrinKodu
                          else delete y.kod
                        })}>
                        <option value="">-</option>
                        {TEMRIN_KODLARI.map(([x, ad]) => <option key={x} value={x} title={ad}>{x}</option>)}
                      </select>
                    </td>
                    <td className={(temrinSonucu(temrin, k) ?? 0) > 100 ? 'sonuc asan' : 'sonuc'}><Rozet not={temrinSonucu(temrin, k)} /></td>
                  </tr>
                )
              }} />
            </tbody>
          </table>
        </fieldset>
      </SabitTablo>
      <KodKarti temrin />
    </div>
  )
}
