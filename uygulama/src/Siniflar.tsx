import { useState } from 'react'
import { listeCoz } from './giris'
import { kilitliMi } from './hesap'
import { yeniId, type Sinif, type Veri } from './model'
import type { Degistir } from './ortak'
import { PdfAktar } from './PdfAktar'
import { Araclar, SayfaBasligi, YerlerBaglami } from './arayuz'
import { Simge } from './Simge'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri } from './Yazdirma'
import { ayrilabilir, useTaslak } from './taslak'

export function Siniflar({ veri, degistir }: { veri: Veri; degistir: Degistir }) {
  const [secili, setSecili] = useState(veri.siniflar[0]?.id)
  const sinif = veri.siniflar.find(s => s.id === secili)
  const [durum, setDurum] = useState<HTMLElement | null>(null)
  const [araclar, setAraclar] = useState<HTMLElement | null>(null)

  function yeniSinif() {
    if (!ayrilabilir()) return
    const id = yeniId()
    degistir(v => void v.siniflar.push({ id, ad: 'Yeni sınıf', ogrenciler: [] }))
    setSecili(id)
  }

  return (
    <>
      <SayfaBasligi baslik="Sınıflar" aciklama="Şubeleri yönetin, e-Okul PDF'inden veya Excel'den öğrenci aktarın.">
        <div className="satir"><div ref={setDurum} /><div className="satir" ref={setAraclar} /></div>
      </SayfaBasligi>
      <div className="satir yazdirma-disi">
        {veri.siniflar.map(s => (
          <button key={s.id} className={s.id === secili ? 'koyu' : ''} onClick={() => s.id !== secili && ayrilabilir() && setSecili(s.id)}>
            {s.ad || '(adsız)'} <small>({s.ogrenciler.length})</small>
          </button>
        ))}
        <button className="ekle" onClick={yeniSinif}><Simge ad="arti" /> Yeni sınıf</button>
      </div>
      <section className="kart dolgu aktar"><PdfAktar veri={veri} degistir={degistir} sec={setSecili} /></section>
      <YerlerBaglami.Provider value={{ durum, araclar }}>
        {sinif && <SinifDuzenle key={sinif.id} veri={veri} sinif={sinif} degistir={degistir} />}
      </YerlerBaglami.Provider>
    </>
  )
}

function SinifDuzenle({ veri, sinif: kayitli, degistir }: { veri: Veri; sinif: Sinif; degistir: Degistir }) {
  const [metin, setMetin] = useState('')
  const [atlanan, setAtlanan] = useState<string[]>([])
  const t = useTaslak(kayitli, yeni => degistir(v => {
    const silinen = kayitli.ogrenciler.filter(o => !yeni.ogrenciler.some(x => x.id === o.id))
    v.siniflar[v.siniflar.findIndex(s => s.id === yeni.id)] = yeni
    // Listeden çıkarılan öğrencilerin notları da silinir
    for (const d of v.dersler.filter(x => x.sinifId === yeni.id)) {
      for (const o of silinen) {
        delete d.notlar[o.id]
        for (const k of Object.values(d.kayitlar)) delete k[o.id]
        for (const c of [...Object.values(d.performans ?? {}), ...Object.values(d.sinavlar ?? {})]) {
          delete c.puanlar[o.id]
          delete c.kodlar?.[o.id]
        }
      }
    }
  }))
  const sinif = t.taslak
  const degistirS = t.degistir
  const kullanan = veri.dersler.some(d => d.sinifId === sinif.id)
  // Salt okunur dersi olan sınıftan öğrenci çıkarılamaz: çizelgeden de kaybolurdu
  const kilitliSinif = veri.dersler.some(d => d.sinifId === sinif.id && kilitliMi(veri.dersler, d))

  function ekle() {
    const sonuc = listeCoz(metin, sinif.ogrenciler)
    degistirS(s => void s.ogrenciler.push(...sonuc.eklenen))
    setAtlanan(sonuc.atlanan)
    setMetin('')
  }

  function kaydet() {
    if (!sinif.ad.trim()) return alert('Sınıf adı boş olamaz.')
    if (metin.trim()) return alert('Yazdığınız satırlar henüz listeye eklenmedi. "Listeye ekle"ye basın ya da kutuyu boşaltın.')
    t.kaydet()
  }

  const [yazdir, setYazdir] = useState(false)
  if (yazdir) {
    return (
      <CizelgeOnizleme ayarlar={veri.ayarlar} sinif={sinif} baslik="Sınıf Listesi" kapat={() => setYazdir(false)}
        sutunlar={OGRENCI_SUTUNLARI} satirlar={ogrenciHucreleri(sinif).map(x => x.hucreler)} />
    )
  }

  return (
    <>
      <Araclar taslak={t} kaydet={kaydet} yazdir={() => setYazdir(true)} />
      <section className="kart dolgu">
        <div className="alanlar">
          <label className="alan">Sınıf adı <input value={sinif.ad} onChange={e => degistirS(s => void (s.ad = e.target.value))} /></label>
          <button className="tehlike" disabled={kullanan} title={kullanan ? 'Bu sınıfa bağlı ders var' : ''}
            onClick={() => confirm(`${sinif.ad} sınıfı silinsin mi?`) && degistir(v => void (v.siniflar = v.siniflar.filter(s => s.id !== sinif.id)))}>
            <Simge ad="sil" /> Sınıfı sil
          </button>
        </div>
      </section>
      <div className="kaydir kart">
      <table className="tablo liste-tablo">
        <thead><tr><th>Sıra</th><th className="sol">Okul no</th><th className="ad">Ad Soyad</th><th>İşlem</th></tr></thead>
        <tbody key={t.surum}>
          {sinif.ogrenciler.map((o, i) => (
            <tr key={o.id}>
              <td className="soluk">{i + 1}</td>
              <td>
                <input className="puan" inputMode="numeric" aria-label={`${o.ad} okul no`} defaultValue={o.no} key={o.no}
                  onBlur={e => {
                    const no = Number(e.target.value)
                    if (no === o.no) return
                    if (!Number.isInteger(no) || no <= 0 || sinif.ogrenciler.some(x => x.id !== o.id && x.no === no)) {
                      alert('Geçersiz ya da başka öğrencide kayıtlı numara.')
                      e.target.value = String(o.no)
                    } else degistirS(s => void (s.ogrenciler[i].no = no))
                  }} />
              </td>
              <td className="ad">
                <input aria-label={`${o.no} ad soyad`} value={o.ad} onChange={e => degistirS(s => void (s.ogrenciler[i].ad = e.target.value))} />
              </td>
              <td>
                <button className="tehlike" disabled={kilitliSinif && kayitli.ogrenciler.some(x => x.id === o.id)}
                  title={kilitliSinif ? 'Salt okunur 1. dönem kaydı olan sınıftan öğrenci çıkarılamaz' : ''} onClick={() => {
                  if (!confirm(`${o.ad} listeden çıkarılsın mı? Kaydettiğinizde bu sınıfın derslerindeki notları da silinir.`)) return
                  degistirS(x => void (x.ogrenciler = x.ogrenciler.filter(y => y.id !== o.id)))
                }}>Sil</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <section className="kart dolgu">
      <h3 className="kart-basligi">Öğrenci ekle</h3>
      <p className="ipucu">Her satıra okul numarası ve ad soyad yazın ya da Excel'den yapıştırın.</p>
      <textarea className="yapistir" rows={5} value={metin} onChange={e => setMetin(e.target.value)} placeholder={'101 Ali Örnek\n102 Ayşe Deneme'} />
      <div><button onClick={ekle} disabled={!metin.trim()}>Listeye ekle</button></div>
      {atlanan.length > 0 && <div className="uyari">Eklenemeyen satırlar:<ul>{atlanan.map(a => <li key={a}>{a}</li>)}</ul></div>}
      </section>
    </>
  )
}
