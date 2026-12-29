import { bilgiVer, onayIste } from './ileti'
import { useContext, useState } from 'react'
import { listeCoz } from './giris'
import { kilitliMi } from './hesap'
import { yeniId, type Ogrenci, type Sinif, type Veri } from './model'
import type { Degistir } from './ortak'
import { PdfAktar, ResimliListe } from './PdfAktar'
import { Araclar, Avatar, ProfilAc, SayfaBasligi } from './arayuz'
import { YerlerBaglami } from './yerler'
import { Simge } from './Simge'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri } from './Yazdirma'
import { ayrilabilir, useTaslak } from './taslak'
import { bugun, guncelYil, ogrenciSirasi, siniftakiler } from './yil'

export function Siniflar({ veri, degistir }: { veri: Veri; degistir: Degistir }) {
  const yil = guncelYil(veri)?.ad
  const siniflar = veri.siniflar.filter(s => s.yil === yil)
  const [secili, setSecili] = useState(siniflar[0]?.id)
  const sinif = siniflar.find(s => s.id === secili)
  const [durum, setDurum] = useState<HTMLElement | null>(null)
  const [araclar, setAraclar] = useState<HTMLElement | null>(null)

  async function yeniSinif() {
    if (!await ayrilabilir()) return
    const id = yeniId()
    degistir(v => void v.siniflar.push({ id, yil: yil!, ad: 'Yeni sınıf', ogrenciler: [] }))
    setSecili(id)
  }

  if (!yil) return <SayfaBasligi baslik="Sınıflar" aciklama={'Önce "Derslerim" bölümünden eğitim öğretim yılını açın.'} />

  return (
    <>
      <SayfaBasligi baslik="Sınıflar" aciklama={`${yil} Eğitim Öğretim Yılı sınıfları. PDF'den sınıf listesi aktarabilirsiniz.`}>
        <div className="satir"><div ref={setDurum} /><div className="satir" ref={setAraclar} /></div>
      </SayfaBasligi>
      <div className="satir yazdirma-disi" role="group" aria-label="Sınıf seçimi">
        {siniflar.map(s => (
          <button key={s.id} className={s.id === secili ? 'koyu' : ''} aria-pressed={s.id === secili} onClick={async () => { if (s.id !== secili && await ayrilabilir()) setSecili(s.id) }}>
            {s.ad || '(adsız)'} <small>({siniftakiler(s).length})</small>
          </button>
        ))}
        <button className="ekle" onClick={yeniSinif}><Simge ad="arti" /> Yeni sınıf</button>
      </div>
      <section className="kart dolgu aktar"><PdfAktar yil={yil} veri={veri} degistir={degistir} sec={setSecili} /></section>
      <YerlerBaglami.Provider value={{ durum, araclar }}>
        {sinif && <SinifDuzenle key={sinif.id} veri={veri} sinif={sinif} degistir={degistir} />}
      </YerlerBaglami.Provider>
    </>
  )
}

function SinifDuzenle({ veri, sinif: kayitli, degistir }: { veri: Veri; sinif: Sinif; degistir: Degistir }) {
  const [metin, setMetin] = useState('')
  const [atlanan, setAtlanan] = useState<string[]>([])
  const profilAc = useContext(ProfilAc)
  const t = useTaslak(kayitli, yeni => degistir(v => {
    const silinen = kayitli.ogrenciler.filter(o => !yeni.ogrenciler.some(x => x.id === o.id))
    v.siniflar[v.siniflar.findIndex(s => s.id === yeni.id)] = yeni
    // Listeden çıkarılan öğrencilerin notları da silinir
    for (const d of v.dersler.filter(x => x.sinifId === yeni.id)) {
      for (const o of silinen) {
        delete d.notlar[o.id]
        for (const k of Object.values(d.kayitlar)) delete k[o.id]
        for (const gun of [...Object.values(d.devam ?? {}), ...Object.values(d.temizlik ?? {})]) delete gun[o.id]
        for (const c of d.kontroller ?? []) delete c.degerler[o.id]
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
  // Salt okunur dersi olan sınıftan öğrenci silinemez: notları da silinirdi. Ayrılan öğrenci "Ayrıldı" diye işaretlenir.
  const kilitliSinif = veri.dersler.some(d => d.sinifId === sinif.id && kilitliMi(veri.dersler, d))

  function ekle() {
    const sonuc = listeCoz(metin, sinif.ogrenciler)
    degistirS(s => {
      s.ogrenciler.push(...sonuc.eklenen)
      s.ogrenciler.sort((a, b) => a.no - b.no)
    })
    setAtlanan(sonuc.atlanan)
    setMetin('')
  }

  function ogrenciDegistir(id: string, islem: (o: Ogrenci) => void) {
    degistirS(s => {
      islem(s.ogrenciler.find(x => x.id === id)!)
      s.ogrenciler.sort((a, b) => a.no - b.no)
    })
  }

  const ayrilanlar = ogrenciSirasi(sinif).filter(o => o.ayrildi)
  const profilDugmesi = (o: Ogrenci) => (
    <button aria-label={`${o.ad} profili`} title="Fotoğraf, ortalamalar ve notlar" onClick={() => {
      // Profil kayıtlı listeden çalışır ve hemen yazar; kaydedilmemiş liste değişiklikleri kaybolmasın
      if (t.degisti) return bilgiVer('Profili açmadan önce sınıf listesindeki değişiklikleri kaydedin ya da geri alın.')
      profilAc?.(o.id)
    }}><Avatar o={o} /> Profil</button>
  )
  const silDugmesi = (o: Ogrenci) => (
    <button className="tehlike" aria-label={`${o.ad} sil`} disabled={kilitliSinif && kayitli.ogrenciler.some(x => x.id === o.id)}
      title={kilitliSinif ? 'Salt okunur dersi olan sınıftan öğrenci silinemez' : 'Yanlış eklenen kaydı sil'} onClick={async () => {
        if (!await onayIste(`${o.ad} kaydı silinsin mi? Kaydettiğinizde bu sınıfın derslerindeki notları da silinir.`, { evet: 'Sil', tehlike: true })) return
        degistirS(x => void (x.ogrenciler = x.ogrenciler.filter(y => y.id !== o.id)))
      }}>Sil</button>
  )

  function kaydet() {
    if (!sinif.ad.trim()) return bilgiVer('Sınıf adı boş olamaz.')
    if (metin.trim()) return bilgiVer('Yazdığınız satırlar henüz listeye eklenmedi. "Listeye ekle"ye basın ya da kutuyu boşaltın.')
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
          <label className="alan">Sınıf adı <input name="sinifAdi" value={sinif.ad} onChange={e => degistirS(s => void (s.ad = e.target.value))} /></label>
          <ResimliListe sinif={sinif} degistir={degistirS} />
          <button className="tehlike" disabled={kullanan} title={kullanan ? 'Bu sınıfa bağlı ders var' : ''}
            onClick={() => void onayIste(`${sinif.ad} sınıfı silinsin mi?`, { evet: 'Sil', tehlike: true }).then(e => e && degistir(v => void (v.siniflar = v.siniflar.filter(s => s.id !== sinif.id))))}>
            <Simge ad="sil" /> Sınıfı sil
          </button>
        </div>
      </section>
      <div className="kaydir kart">
      <table className="tablo liste-tablo">
        <thead><tr><th>Sıra</th><th className="sol">Okul no</th><th className="ad">Ad Soyad</th><th>İşlem</th></tr></thead>
        <tbody key={t.surum}>
          {siniftakiler(sinif).map((o, i) => (
            <tr key={o.id}>
              <td className="soluk">{i + 1}</td>
              <td>
                <input className="puan" name={`okul-no-${o.id}`} autoComplete="off" inputMode="numeric" aria-label={`${o.ad} okul no`} defaultValue={o.no} key={o.no}
                  onBlur={e => {
                    const no = Number(e.target.value)
                    if (no === o.no) return
                    if (!Number.isInteger(no) || no <= 0 || sinif.ogrenciler.some(x => x.id !== o.id && x.no === no)) {
                      bilgiVer('Geçersiz ya da başka öğrencide kayıtlı numara.')
                      e.target.value = String(o.no)
                    } else ogrenciDegistir(o.id, x => void (x.no = no))
                  }} />
              </td>
              <td className="ad">
                <input name={`ad-soyad-${o.id}`} autoComplete="off" aria-label={`${o.no} ad soyad`} value={o.ad} onChange={e => ogrenciDegistir(o.id, x => void (x.ad = e.target.value))} />
              </td>
              <td className="islem">
                {profilDugmesi(o)}
                <button aria-label={`${o.ad} ayrıldı`} onClick={() => ogrenciDegistir(o.id, x => void (x.ayrildi = bugun()))}>Ayrıldı</button>
                {silDugmesi(o)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {ayrilanlar.length > 0 && (
        <>
          <h3 className="grup-basligi">Ayrılan öğrenciler</h3>
          <div className="kaydir kart">
            <table className="tablo liste-tablo">
              <thead><tr><th>Sıra</th><th className="sol">Okul no</th><th className="ad">Ad Soyad</th><th className="sol">Ayrıldığı tarih</th><th>İşlem</th></tr></thead>
              <tbody>
                {ayrilanlar.map((o, i) => (
                  <tr key={o.id} className="ayrilan">
                    <td className="soluk">{i + 1}</td><td>{o.no}</td><td className="ad">{o.ad}</td>
                    <td><input type="date" name={`ayrilis-${o.id}`} aria-label={`${o.ad} ayrılış tarihi`} value={o.ayrildi}
                      onChange={e => e.target.value && ogrenciDegistir(o.id, x => void (x.ayrildi = e.target.value))} /></td>
                    <td className="islem">
                      {profilDugmesi(o)}
                      <button aria-label={`${o.ad} geri geldi`} onClick={() => ogrenciDegistir(o.id, x => void delete x.ayrildi)}>Geri geldi</button>
                      {silDugmesi(o)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="ipucu">
        Okuldan ya da sınıftan ayrılan öğrenciyi <strong>Ayrıldı</strong> ile işaretleyin: notları saklanır, yeni giriş kapanır.
        {kilitliSinif ? ' Salt okunur dersi olan bu sınıftan öğrenci silinemez.' : ' Sil yalnız yanlış eklenen kayıt içindir.'}
      </p>
      <section className="kart dolgu">
      <h3 className="kart-basligi">Öğrenci ekle</h3>
      <p className="ipucu">Her satıra okul numarası ve ad soyad yazın ya da listeyi yapıştırın.</p>
      <textarea className="yapistir" name="ogrenci-listesi" rows={5} aria-label="Öğrenci listesi (okul numarası ve ad soyad)" autoComplete="off" spellCheck={false} value={metin} onChange={e => setMetin(e.target.value)} placeholder={'101 Ali Örnek\n102 Ayşe Deneme'} />
      <div><button onClick={ekle} disabled={!metin.trim()}>Listeye ekle</button></div>
      {atlanan.length > 0 && <div className="uyari">Eklenemeyen satırlar:<ul>{atlanan.map(a => <li key={a}>{a}</li>)}</ul></div>}
      </section>
    </>
  )
}
