import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ParolaOlcutleri } from '../src/ParolaOlcutleri'
import { kurtarmaUret, parolaKurali, yeniKilit } from '../src/sifre'
import { TakvimAlanlari, useTakvim } from '../src/TakvimAlanlari'
import { xlsxOku } from '../src/xlsxOku'
import { yedekAdi, yedekPaketle } from '../src/yedek'
import { dersDosyasiCoz, isaretler, veriOlustur, type CDers, type Cizelgeler, type Cozum } from './dersDosyasi'
import '../src/stil.css'

const mesaj = (e: unknown) => (e instanceof Error ? e.message : String(e))

function Aktarici() {
  const [okunan, setOkunan] = useState<{ cozum: Cozum; sira: number }>()
  const [hata, setHata] = useState('')

  async function sec(dosya: File) {
    setHata('')
    try {
      const cozum = dersDosyasiCoz(await xlsxOku(new Uint8Array(await dosya.arrayBuffer())))
      setOkunan(o => ({ cozum, sira: (o?.sira ?? 0) + 1 }))
    } catch (e) {
      setOkunan(undefined)
      setHata(`Dosya okunamadı: ${mesaj(e)}`)
    }
  }

  return (
    <main className="dar">
      <h1>Ders Dosyası Aktarıcı</h1>
      <p>Okulun Excel ders dosyasını Not Defteri'ne taşır. Dosya bu bilgisayardan çıkmaz; internet gerekmez, makrolar çalıştırılmaz.</p>
      <section className="kart dolgu">
        <label className="alan">1. Excel ders dosyası (.xlsm / .xlsx)
          <input type="file" accept=".xlsm,.xlsx" onChange={e => { const d = e.target.files?.[0]; if (d) void sec(d) }} />
        </label>
        {hata && <p className="uyari" role="alert">{hata}</p>}
      </section>
      {okunan && <Onizleme key={okunan.sira} cozum={okunan.cozum} />}
    </main>
  )
}

const adet = (r: object) => Object.keys(r).length

function ozet(d: CDers) {
  const girilen = d.temrinler.filter(t => adet(t.dogrudan) + adet(t.olcutPuanlari) + adet(t.kodlar)).length
  return [
    `${d.ogrenciler.length} öğrenci`,
    `${d.temrinler.length} temrin (${girilen} tanesinde not var)`,
    ...Object.entries(d.sinavlar).map(([y, s]) => `${y === 'y1' ? '1.' : '2.'} yazılı: ${s.olcutler.length} soru, ${adet(s.puanlar)} öğrenci`),
    ...Object.entries(d.performans).map(([t, p]) => `performans ${t === 'dersIci' ? 'ders içi' : 'uygulama'}: ${p.olcutler.length} ölçüt, ${adet(p.puanlar)} öğrenci`),
    `devamsızlık ve malzeme: ${adet(d.devam)} hafta`,
    `temizlik: ${adet(d.temizlik)} hafta`,
    ...(adet(d.kontrol) ? [`kontrol: ${adet(d.kontrol)} hafta`] : []),
  ].join(' · ')
}

const BASLIK: Record<Cizelgeler, string> = { devam: 'Devamsızlık ve malzeme', temizlik: 'Temizlik' }
const ACIKLAMA: Record<Cizelgeler, string> = {
  devam: 'D devamsız, G geç, R raporlu, İ izinli, F faaliyet, Ö önlük, M malzeme',
  temizlik: 'S süpürge, Ç çöp, M masa',
}

function Onizleme({ cozum }: { cozum: Cozum }) {
  const [ogretmen, setOgretmen] = useState('')
  const [okul, setOkul] = useState('')
  const [adlar, setAdlar] = useState(() => cozum.dersler.map(d => d.ad))
  const t = useTakvim(cozum.yil, cozum.takvim)
  const [listeler] = useState(() => ({ devam: isaretler(cozum, 'devam'), temizlik: isaretler(cozum, 'temizlik') }))
  const [esleme, setEsleme] = useState(() => {
    const ilk = (tur: Cizelgeler) => Object.fromEntries(listeler[tur].map(i => [i.yazi, i.oneri]))
    return { devam: ilk('devam'), temizlik: ilk('temizlik') }
  })
  const [parolali, setParolali] = useState<boolean>()
  // Parolasız dosyanın anahtarı; yeniden indirilince değişmez
  const [anahtar] = useState(kurtarmaUret)
  const [parola, setParola] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [durum, setDurum] = useState<{ tamam: boolean; metin: string; anahtar?: string }>()
  const [suruyor, setSuruyor] = useState(false)
  const parolaEksigi = parolali === undefined ? 'Giriş biçimini seçin.' : !parolali ? '' : parolaKurali(parola) ? 'Parola belirleyin.' : parola !== tekrar ? 'Parolalar aynı değil.' : ''
  const eksik = !ogretmen.trim() ? 'Öğretmen adını yazın.' : t.hata || parolaEksigi

  async function indir() {
    setSuruyor(true)
    setDurum(undefined)
    try {
      const veri = veriOlustur(cozum, { ogretmen, okul, takvim: t.takvim, dersAdlari: adlar, esleme })
      const { kilit } = parolali ? await yeniKilit(parola) : await yeniKilit(undefined, anahtar)
      const adres = URL.createObjectURL(new Blob([await yedekPaketle(veri, kilit)], { type: 'application/zip' }))
      const bag = document.createElement('a')
      bag.href = adres
      bag.download = yedekAdi(veri)
      bag.click()
      setTimeout(() => URL.revokeObjectURL(adres), 1000)
      setDurum({ tamam: true, metin: `✓ ${bag.download} indirildi. Not Defteri'nin giriş ekranında "Yedekten oturum aç / kurtar" deyip bu dosyayı seçin ve ${parolali ? 'parolanızı' : 'aşağıdaki dosya anahtarını'} yazın. Yükledikten sonra indirilen dosyayı silin.`, anahtar: parolali ? undefined : anahtar })
    } catch (e) {
      setDurum({ tamam: false, metin: `Dosya hazırlanamadı: ${mesaj(e)}` })
    }
    setSuruyor(false)
  }

  return (
    <>
      <section className="kart dolgu">
        <h2>2. Bulunanlar — {cozum.yil}, {cozum.donem}. dönem</h2>
        {cozum.dersler.map((d, i) => (
          <div key={i}>
            <label className="alan">{d.sinif} dersinin adı <input value={adlar[i]} onChange={e => setAdlar(a => a.map((x, k) => (k === i ? e.target.value : x)))} /></label>
            <p className="ipucu">{ozet(d)}</p>
          </div>
        ))}
        {cozum.uyarilar.length > 0 && (
          <details open>
            <summary className="uyari">{cozum.uyarilar.length} uyarı: yüklemeden önce okuyun</summary>
            <ul>{cozum.uyarilar.map((u, i) => <li key={i}>{u}</li>)}</ul>
          </details>
        )}
      </section>

      {(['devam', 'temizlik'] as const).filter(tur => listeler[tur].length).map(tur => (
        <section key={tur} className="kart dolgu">
          <h2>{BASLIK[tur]} işaretleri</h2>
          <p className="ipucu">Excel'de yazanın programdaki karşılığını denetleyin ({ACIKLAMA[tur]}). Birden çok harf yan yana yazılır; boş bırakılan aktarılmaz.</p>
          <div className="alanlar">
            {listeler[tur].map(i => (
              <label key={i.yazi} className="alan">"{i.yazi}" ({i.adet} kez)
                <input size={6} aria-label={`${BASLIK[tur]} ${i.yazi}`} value={esleme[tur][i.yazi]}
                  onChange={e => setEsleme(x => ({ ...x, [tur]: { ...x[tur], [i.yazi]: e.target.value.toLocaleUpperCase('tr') } }))} />
              </label>
            ))}
          </div>
        </section>
      ))}

      <section className="kart dolgu">
        <h2>3. Bilgileriniz</h2>
        <label className="alan">Öğretmen adı soyadı <input value={ogretmen} onChange={e => setOgretmen(e.target.value)} /></label>
        <label className="alan">Okul adı <input value={okul} onChange={e => setOkul(e.target.value)} /></label>
        <p className="ipucu">Dönem tarihleri: dosyadaki dönemin tarihleri haftalardan alındı, denetleyin; öteki dönemi de girin.</p>
        <TakvimAlanlari deger={t.deger} setDeger={t.setDeger} />
        <fieldset className="giris-bicimi">
          <legend>Giriş biçimi</legend>
          <label className="secim-satiri">
            <input type="radio" name="bicim" checked={parolali === true} onChange={() => { setParolali(true); setDurum(undefined) }} />
            <span><strong>Parolalı</strong><small>Programa parolayla girilir.</small></span>
          </label>
          <label className="secim-satiri">
            <input type="radio" name="bicim" checked={parolali === false} onChange={() => { setParolali(false); setDurum(undefined) }} />
            <span><strong>Parolasız</strong><small>Bir dosya anahtarı üretilir; program yüklerken bir kez sorar, sonra tek tıkla girilir.</small></span>
          </label>
        </fieldset>
        {parolali && (
          <>
            <label className="alan">Not Defteri parolanız <input type="password" value={parola} onChange={e => setParola(e.target.value)} autoComplete="new-password" /></label>
            <label className="alan">Parola (tekrar) <input type="password" value={tekrar} onChange={e => setTekrar(e.target.value)} autoComplete="new-password" /></label>
            <ParolaOlcutleri parola={parola} tekrar={tekrar} />
          </>
        )}
        <button className="kaydet" disabled={!!eksik || suruyor} onClick={() => void indir()}>{suruyor ? 'Hazırlanıyor…' : 'Program dosyasını indir'}</button>
        {eksik && <p className="ipucu">{eksik}</p>}
        {durum && <p role="status" className={durum.tamam ? 'tamam' : 'uyari'}>{durum.metin}</p>}
        {durum?.anahtar && (
          <>
            <p className="kurtarma-anahtari">{durum.anahtar}</p>
            <p className="uyari">Bu anahtarı şimdi yazın: sayfa kapanınca bir daha gösterilmez ve anahtar olmadan indirilen dosya açılamaz.</p>
          </>
        )}
      </section>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><Aktarici /></StrictMode>)
