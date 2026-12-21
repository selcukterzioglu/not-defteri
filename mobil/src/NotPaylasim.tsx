// Öğretmenler arası not paylaşımı; kurallar masaüstüyle aynıdır (@ortak/paylasim).
import { useState } from 'react'
import type { Ders, Sinif, Veri } from '@ortak/model'
import {
  aktarimParcalari, ayrilanOlarakEkle, ogrencileriEsle, paylasilabilir, paylasimAdi, paylasimCoz, paylasimHazirla, paylasimMetni, paylasimUygula,
  type PaylasimDosyasi,
} from '@ortak/paylasim'
import { bugun, siniftakiler, tarihMetni } from '@ortak/yil'
import { kasa } from './kasa'
import { TamEkran } from './ortak'

type Ozellik = { veri: Veri; ders: Ders; sinif: Sinif; kilitli: boolean; degistir: (islem: (d: Ders, s: Sinif) => void) => void }

function b64(metin: string) {
  const b = new TextEncoder().encode(metin)
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}

const degis = (k: Set<string>, ad: string, acik: boolean) => { const y = new Set(k); if (acik) y.add(ad); else y.delete(ad); return y }

export function NotPaylasim({ kapat, ...p }: Ozellik & { kapat: () => void }) {
  const [yon, setYon] = useState<'gonder' | 'al'>('gonder')
  const [bilgi, setBilgi] = useState('')
  return (
    <TamEkran baslik="Not paylaşımı" kapat={kapat}>
      <p className="ipucu">Derse birlikte giren öğretmenler notları dosyayla paylaşır. Dosya şifresizdir; yalnız seçtiğiniz notları ve öğrencileri içerir.</p>
      <div className="bolumlu">
        <button aria-pressed={yon === 'gonder'} onClick={() => { setYon('gonder'); setBilgi('') }}>Dosyaya aktar</button>
        <button aria-pressed={yon === 'al'} onClick={() => { setYon('al'); setBilgi('') }}>Dosyadan al</button>
      </div>
      {bilgi ? <p className="yedek-kutusu" role="status">{bilgi}</p>
        : yon === 'gonder' ? <Gonder {...p} bitti={setBilgi} /> : <Al {...p} bitti={setBilgi} />}
    </TamEkran>
  )
}

function Gonder({ veri, ders, sinif, bitti }: Ozellik & { bitti: (m: string) => void }) {
  const ogrenciler = siniftakiler(sinif)
  const [secilenOgrenciler, setOgrenciler] = useState(() => new Set(ogrenciler.map(o => o.id)))
  const parcalar = paylasilabilir(ders, ogrenciler.map(o => o.id))
  const [secilenParcalar, setParcalar] = useState(() => new Set<string>())
  const [hata, setHata] = useState('')

  async function kaydet() {
    const dosya = paylasimHazirla(veri, ders, [...secilenParcalar], [...secilenOgrenciler])
    try {
      const { kaydedildi } = await kasa.dosyaKaydet({ ad: paylasimAdi(dosya), icerik: b64(paylasimMetni(dosya)), tur: 'application/json' })
      if (kaydedildi) bitti(`"${paylasimAdi(dosya)}" kaydedildi. Dosyayı diğer öğretmene gönderin; o da bu derste "Not paylaşımı → Dosyadan al" ile aktarır.`)
    } catch (e) {
      console.error(e)
      setHata('Dosya kaydedilemedi.')
    }
  }

  if (!parcalar.length) return <p className="bos">Bu derste paylaşılacak not yok.</p>
  return (
    <>
      <strong className="alt-baslik">Notlar</strong>
      {parcalar.map(x => (
        <label key={x.anahtar} className="anahtar-satiri">
          <span><strong>{x.ad}</strong><small>{x.ogrenci ? `${x.ogrenci} öğrencide not var` : 'Henüz not girilmemiş (yalnız tanımı gider)'}</small></span>
          <input type="checkbox" checked={secilenParcalar.has(x.anahtar)} onChange={e => setParcalar(k => degis(k, x.anahtar, e.target.checked))} />
        </label>
      ))}
      <strong className="alt-baslik">Öğrenciler ({secilenOgrenciler.size}/{ogrenciler.length})</strong>
      <button onClick={() => setOgrenciler(secilenOgrenciler.size === ogrenciler.length ? new Set() : new Set(ogrenciler.map(o => o.id)))}>
        {secilenOgrenciler.size === ogrenciler.length ? 'Hiçbirini seçme' : 'Tümünü seç'}
      </button>
      {ogrenciler.map(o => (
        <label key={o.id} className="anahtar-satiri">
          <span><strong>{o.no} · {o.ad}</strong></span>
          <input type="checkbox" checked={secilenOgrenciler.has(o.id)} onChange={e => setOgrenciler(k => degis(k, o.id, e.target.checked))} />
        </label>
      ))}
      {hata && <p className="hata" role="alert">{hata}</p>}
      <button className="ana genis" disabled={!secilenParcalar.size || !secilenOgrenciler.size} onClick={() => void kaydet()}>Dosyayı kaydet</button>
    </>
  )
}

function Al({ ders, sinif, kilitli, degistir, bitti }: Ozellik & { bitti: (m: string) => void }) {
  const [dosya, setDosya] = useState<PaylasimDosyasi>()
  const [hata, setHata] = useState('')
  const [secilen, setSecilen] = useState(new Set<string>())
  const [ekle, setEkle] = useState(false)

  if (kilitli) return <p className="uyari-seridi">Bu ders salt okunur; başka öğretmenden not alınamaz.</p>

  if (!dosya) {
    return (
      <>
        <p className="ipucu">Diğer öğretmenin "Dosyaya aktar" ile hazırladığı dosyayı seçin. Öğrenciler okul numarasıyla eşleştirilir.</p>
        <label className="dosya-sec">
          Paylaşım dosyası seç (.json)
          <input type="file" accept=".json,application/json,text/plain" onChange={async e => {
            const secilenDosya = e.target.files?.[0]
            e.target.value = ''
            if (!secilenDosya) return
            const sonuc = paylasimCoz(await secilenDosya.text())
            if (typeof sonuc === 'string') return setHata(sonuc)
            setHata('')
            setDosya(sonuc)
            setSecilen(new Set(aktarimParcalari(sonuc, ders, ogrencileriEsle(sonuc, sinif)).filter(x => !x.uyari).map(x => x.anahtar)))
          }} />
        </label>
        {hata && <p className="hata" role="alert">{hata}</p>}
      </>
    )
  }

  const eksikler = ogrencileriEsle(dosya, sinif).bulunamayan
  // Eklenecek öğrenciler de sayılsın diye önizleme sınıfın kopyası üzerinde yapılır
  const hedefSinif = ekle ? structuredClone(sinif) : sinif
  if (ekle) ayrilanOlarakEkle(hedefSinif, dosya, bugun())
  const eslesme = ogrencileriEsle(dosya, hedefSinif, ekle)
  const parcalar = aktarimParcalari(dosya, ders, eslesme)
  const farkliDers = dosya.ders.ad.trim().toLocaleUpperCase('tr') !== ders.ad.trim().toLocaleUpperCase('tr') || dosya.ders.sinif !== sinif.ad

  return (
    <>
      <div className="yedek-kutusu">
        <strong>{dosya.ogretmen || 'Adsız öğretmen'}</strong>
        <small>{dosya.ders.sinif} · {dosya.ders.ad} · {dosya.ders.yil}, {dosya.ders.donem}. dönem · {tarihMetni(dosya.tarih)}</small>
        {farkliDers && <p className="hata">Dosya başka bir ders ya da sınıf için hazırlanmış. Doğru dersi açtığınızdan emin olun.</p>}
        <small>{dosya.ogrenciler.length} öğrenciden {eslesme.ogrenci.size} tanesi bu sınıfta eşleşti.</small>
        {eksikler.length > 0 && <small className="uyari">Bu sınıfta bulunamadı{!ekle && ' (aktarılmayacak)'}: {eksikler.map(o => `${o.no} ${o.ad}`).join(', ')}</small>}
        {eslesme.adiFarkli.length > 0 && <small className="uyari">Numarası tutup adı farklı: {eslesme.adiFarkli.map(o => `${o.no} ${o.dosyada} → ${o.burada}`).join(', ')}</small>}
      </div>
      {eksikler.length > 0 && (
        <label className="anahtar-satiri">
          <span><strong>Sınıfa "Ayrıldı" olarak ekle</strong><small>Bulunamayanlar sınıfa eklenir ve notları aktarılır</small></span>
          <input type="checkbox" checked={ekle} onChange={e => setEkle(e.target.checked)} />
        </label>
      )}
      {parcalar.map(x => (
        <label key={x.anahtar} className="anahtar-satiri">
          <span>
            <strong>{x.ad}</strong>
            <small>{x.ogrenci} öğrencinin notu · {x.durum}</small>
            {x.uyari && <small className="uyari">{x.uyari}</small>}
          </span>
          <input type="checkbox" checked={secilen.has(x.anahtar)} onChange={e => setSecilen(k => degis(k, x.anahtar, e.target.checked))} />
        </label>
      ))}
      <p className="ipucu">Seçilen bölümlerde dosyada notu olan öğrencilerin bu dersteki notları gelenle değişir; diğer öğrencilerin notlarına dokunulmaz.</p>
      <button className="ana genis" disabled={!secilen.size || !eslesme.ogrenci.size} onClick={() => {
        degistir((d, s) => {
          if (ekle) ayrilanOlarakEkle(s, dosya, bugun())
          paylasimUygula(d, dosya, ogrencileriEsle(dosya, s, ekle), [...secilen])
        })
        bitti(`${secilen.size} bölümde ${eslesme.ogrenci.size} öğrencinin notları aktarıldı.`)
      }}>Notları aktar</button>
      <button className="genis" onClick={() => setDosya(undefined)}>Başka dosya</button>
    </>
  )
}
