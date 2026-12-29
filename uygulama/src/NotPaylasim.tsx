// Aynı derse giren öğretmenlerle not paylaşımı: seçilen notlar şifresiz dosyaya yazılır, diğer öğretmen kendi dersine aktarır.
import { useState } from 'react'
import { bilgiVer } from './ileti'
import type { Ders, Sinif, Veri } from './model'
import {
  aktarimParcalari, ayrilanOlarakEkle, ogrencileriEsle, paylasilabilir, paylasimAdi, paylasimCoz, paylasimHazirla, paylasimMetni, paylasimUygula,
  type PaylasimDosyasi,
} from './paylasim'
import { Pencere } from './Pencere'
import { Simge } from './Simge'
import { ayrilabilir } from './taslak'
import { bugun, siniftakiler, tarihMetni } from './yil'

type Ozellik = { veri: Veri; ders: Ders; sinif: Sinif; kilitli: boolean; degistir: (islem: (d: Ders, s: Sinif) => void) => void }

export function NotPaylasim(p: Ozellik) {
  const [acik, setAcik] = useState(false)
  const [yon, setYon] = useState<'gonder' | 'al'>('gonder')
  const kapat = () => setAcik(false)
  return (
    <>
      <button className="ayar-dugmesi yazdirma-disi" aria-haspopup="dialog" onClick={async () => { if (await ayrilabilir()) setAcik(true) }}>
        <Simge ad="paylas" /> Not paylaşımı
      </button>
      {acik && (
        <Pencere genis baslik="Öğretmenler arası not paylaşımı" altBaslik={`${p.sinif.ad} · ${p.ders.ad}`} kapat={kapat} alt={false}>
          <p className="ipucu">Derse birlikte giren öğretmenler notları dosyayla paylaşır. Dosya şifresizdir; yalnız seçtiğiniz notları ve öğrencileri içerir.</p>
          <div className="sekmeler paylasim-sekmeleri" role="group" aria-label="Paylaşım yönü">
            <button className={yon === 'gonder' ? 'secili' : ''} aria-pressed={yon === 'gonder'} onClick={() => setYon('gonder')}><Simge ad="indir" /> Notları dosyaya aktar</button>
            <button className={yon === 'al' ? 'secili' : ''} aria-pressed={yon === 'al'} onClick={() => setYon('al')}><Simge ad="yukle" /> Dosyadan not al</button>
          </div>
          {yon === 'gonder' ? <Gonder {...p} kapat={kapat} /> : <Al {...p} kapat={kapat} />}
        </Pencere>
      )}
    </>
  )
}

function Gonder({ veri, ders, sinif, kapat }: Ozellik & { kapat: () => void }) {
  const ogrenciler = siniftakiler(sinif)
  const [secilenOgrenciler, setOgrenciler] = useState(() => new Set(ogrenciler.map(o => o.id)))
  const parcalar = paylasilabilir(ders, ogrenciler.map(o => o.id))
  const [secilenParcalar, setParcalar] = useState(() => new Set<string>())
  const degistir = (k: Set<string>, ad: string, acik: boolean) => { const y = new Set(k); if (acik) y.add(ad); else y.delete(ad); return y }

  function indir() {
    const dosya = paylasimHazirla(veri, ders, [...secilenParcalar], [...secilenOgrenciler])
    const adres = URL.createObjectURL(new Blob([paylasimMetni(dosya)], { type: 'application/json' }))
    const bag = document.createElement('a')
    bag.href = adres
    bag.download = paylasimAdi(dosya)
    bag.click()
    setTimeout(() => URL.revokeObjectURL(adres), 1000)
    kapat()
    bilgiVer(`"${bag.download}" indirildi. Dosyayı diğer öğretmene gönderin; o da bu dersinde "Not paylaşımı → Dosyadan not al" ile aktarır.`)
  }

  if (!parcalar.length) return <p className="uyari">Bu derste paylaşılacak not yok.</p>
  return (
    <>
      <div className="paylasim-ikili">
        <section>
          <div className="satir ara">
            <strong>Notlar</strong>
            <button onClick={() => setParcalar(secilenParcalar.size === parcalar.length ? new Set() : new Set(parcalar.map(x => x.anahtar)))}>
              {secilenParcalar.size === parcalar.length ? 'Hiçbiri' : 'Tümü'}
            </button>
          </div>
          <div className="secim-listesi paylasim-listesi">
            {parcalar.map(x => (
              <label key={x.anahtar} className="secim-satiri">
                <input type="checkbox" checked={secilenParcalar.has(x.anahtar)} onChange={e => setParcalar(k => degistir(k, x.anahtar, e.target.checked))} />
                <span>{x.ad}<small>{x.ogrenci ? `${x.ogrenci} öğrencide not var` : 'Henüz not girilmemiş (yalnız tanımı gider)'}</small></span>
              </label>
            ))}
          </div>
        </section>
        <section>
          <div className="satir ara">
            <strong>Öğrenciler ({secilenOgrenciler.size}/{ogrenciler.length})</strong>
            <button onClick={() => setOgrenciler(secilenOgrenciler.size === ogrenciler.length ? new Set() : new Set(ogrenciler.map(o => o.id)))}>
              {secilenOgrenciler.size === ogrenciler.length ? 'Hiçbiri' : 'Tümü'}
            </button>
          </div>
          <div className="secim-listesi paylasim-listesi">
            {ogrenciler.map(o => (
              <label key={o.id} className="secim-satiri">
                <input type="checkbox" checked={secilenOgrenciler.has(o.id)} onChange={e => setOgrenciler(k => degistir(k, o.id, e.target.checked))} />
                <span>{o.no} · {o.ad}</span>
              </label>
            ))}
          </div>
        </section>
      </div>
      <footer className="paylasim-alt">
        <button onClick={kapat}>Vazgeç</button>
        <button className="kaydet" disabled={!secilenParcalar.size || !secilenOgrenciler.size} onClick={indir}><Simge ad="indir" /> Dosyayı indir</button>
      </footer>
    </>
  )
}

function Al({ ders, sinif, kilitli, degistir, kapat }: Ozellik & { kapat: () => void }) {
  const [dosya, setDosya] = useState<PaylasimDosyasi>()
  const [hata, setHata] = useState('')
  const [secilen, setSecilen] = useState(new Set<string>())
  const [ekle, setEkle] = useState(false)

  if (kilitli) return <p className="uyari">Bu ders salt okunur; başka öğretmenden not alınamaz.</p>

  if (!dosya) {
    return (
      <>
        <p>Diğer öğretmenin "Notları dosyaya aktar" ile hazırladığı dosyayı seçin. Öğrenciler okul numarasıyla eşleştirilir.</p>
        <label className="dosya-dugmesi">
          <Simge ad="dosya" /> Paylaşım dosyası seç (.json)
          <input type="file" accept=".json,application/json" onChange={async e => {
            const secilenDosya = e.target.files?.[0]
            e.target.value = ''
            if (!secilenDosya) return
            const sonuc = paylasimCoz(await secilenDosya.text())
            if (typeof sonuc === 'string') return setHata(sonuc)
            setHata('')
            setDosya(sonuc)
            const e2 = ogrencileriEsle(sonuc, sinif)
            setSecilen(new Set(aktarimParcalari(sonuc, ders, e2).filter(x => !x.uyari).map(x => x.anahtar)))
          }} />
        </label>
        {hata && <p className="uyari" role="alert">{hata}</p>}
      </>
    )
  }

  const eksikler = ogrencileriEsle(dosya, sinif).bulunamayan
  // Eklenecek öğrenciler de sayılsın diye önizleme sınıfın bir kopyası üzerinde yapılır
  const hedefSinif = ekle ? structuredClone(sinif) : sinif
  if (ekle) ayrilanOlarakEkle(hedefSinif, dosya, bugun())
  const eslesme = ogrencileriEsle(dosya, hedefSinif, ekle)
  const parcalar = aktarimParcalari(dosya, ders, eslesme)
  const farkliDers = dosya.ders.ad.trim().toLocaleUpperCase('tr') !== ders.ad.trim().toLocaleUpperCase('tr') || dosya.ders.sinif !== sinif.ad

  function aktar() {
    degistir((d, s) => {
      if (ekle) ayrilanOlarakEkle(s, dosya!, bugun())
      paylasimUygula(d, dosya!, ogrencileriEsle(dosya!, s, ekle), [...secilen])
    })
    kapat()
    bilgiVer(`${secilen.size} bölümde ${eslesme.ogrenci.size} öğrencinin notları aktarıldı.`)
  }

  return (
    <>
      <div className="uyari-kutusu">
        <p><strong>{dosya.ogretmen || 'Adsız öğretmen'}</strong> · {dosya.okul}</p>
        <p>{dosya.ders.sinif} · {dosya.ders.ad} · {dosya.ders.yil}, {dosya.ders.donem}. dönem · {tarihMetni(dosya.tarih)} tarihli</p>
        {farkliDers && <p className="uyari">Dosya başka bir ders ya da sınıf için hazırlanmış. Doğru dersi açtığınızdan emin olun.</p>}
      </div>
      <p>{dosya.ogrenciler.length} öğrenciden {eslesme.ogrenci.size} tanesi bu sınıfta eşleşti.</p>
      {eksikler.length > 0 && (
        <>
          <p className="uyari">Bu sınıfta bulunamadı{!ekle && ' (aktarılmayacak)'}: {eksikler.map(o => `${o.no} ${o.ad}`).join(', ')}</p>
          <p><label><input type="checkbox" checked={ekle} onChange={e => setEkle(e.target.checked)} /> Bunları sınıfa "Ayrıldı" olarak ekle ve notlarını aktar</label></p>
        </>
      )}
      {eslesme.adiFarkli.length > 0 && (
        <p className="uyari">Numarası tutup adı farklı: {eslesme.adiFarkli.map(o => `${o.no} ${o.dosyada} → ${o.burada}`).join(', ')}</p>
      )}
      <div className="secim-listesi paylasim-listesi">
        {parcalar.map(x => (
          <label key={x.anahtar} className="secim-satiri">
            <input type="checkbox" checked={secilen.has(x.anahtar)}
              onChange={e => setSecilen(k => { const y = new Set(k); if (e.target.checked) y.add(x.anahtar); else y.delete(x.anahtar); return y })} />
            <span>
              {x.ad} <small>{x.ogrenci} öğrencinin notu · {x.durum}</small>
              {x.uyari && <small className="uyari">{x.uyari}</small>}
            </span>
          </label>
        ))}
      </div>
      <p className="ipucu">Seçilen bölümlerde dosyada notu olan öğrencilerin bu dersteki notları gelenle değişir; diğer öğrencilerin notlarına dokunulmaz.</p>
      <footer className="paylasim-alt">
        <button onClick={() => setDosya(undefined)}>Başka dosya</button>
        <button className="kaydet" disabled={!secilen.size || !eslesme.ogrenci.size} onClick={aktar}><Simge ad="yukle" /> Notları aktar</button>
      </footer>
    </>
  )
}
