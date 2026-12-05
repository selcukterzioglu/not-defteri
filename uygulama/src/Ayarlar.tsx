import { useState } from 'react'
import { Araclar, SayfaBasligi } from './arayuz'
import { YerlerBaglami } from './yerler'
import { Simge } from './Simge'
import { IdariTatiller } from './IdariTatiller'
import { GorunumAyari } from './GorunumAyari'
import { denemeVerisi } from './deneme'
import { bosVeri, type Veri } from './model'
import type { Degistir } from './ortak'
import { ayrilabilir, useTaslak } from './taslak'
import type { Kilit } from './sifre'
import { yedekAc, type AcilanYedek } from './yedek'
import { yedekIndir } from './yedekIndir'
import { tarihMetni } from './yil'

const ALANLAR = [['okul', 'Okul adı'], ['ogretmen', 'Öğretmen adı'], ['mudur', 'Müdür adı']] as const

export function Ayarlar({ veri, degistir, yukle, kilit }: { veri: Veri; degistir: Degistir; yukle: (v: Veri) => void; kilit: Kilit }) {
  const t = useTaslak(veri.ayarlar, ayarlar => degistir(v => void (v.ayarlar = ayarlar)))
  const [durum, setDurum] = useState<HTMLElement | null>(null)
  const [araclar, setAraclar] = useState<HTMLElement | null>(null)
  const adiKoru = (yeni: Veri): Veri => ({
    ...yeni,
    ayarlar: { ...yeni.ayarlar, ogretmen: veri.ayarlar.ogretmen || yeni.ayarlar.ogretmen, okul: veri.ayarlar.okul || yeni.ayarlar.okul },
  })
  const [sonuc, setSonuc] = useState<{ tamam: boolean; metin: string }>()

  const [sifreli, setSifreli] = useState<Uint8Array<ArrayBuffer>>()
  const [parola, setParola] = useState('')
  const [anahtarGorunur, setAnahtarGorunur] = useState(false)

  async function yedekle() {
    if (t.degisti) return alert('Yedeklemeden önce ayarları kaydedin ya da değişiklikleri geri alın.')
    setSonuc({ tamam: true, metin: `✓ Yedek indirildi: ${await yedekIndir(veri, kilit)}` })
  }

  async function geriYukle(dosya: File) {
    setSonuc(undefined)
    setSifreli(undefined)
    const icerik = new Uint8Array(await dosya.arrayBuffer())
    // Bu kullanıcının kendi yedeği anahtar sorulmadan açılır
    const yedek = await yedekAc(icerik, [kilit.kurtarma ?? ''])
    if (yedek !== 'sir') return uygula(yedek)
    setParola('')
    setSifreli(icerik)
  }

  /** Başka anahtarla alınmış yedek, o anahtarla ya da alındığı sıradaki parolayla açılır. */
  async function sifreliYukle() {
    const yedek = await yedekAc(sifreli!, [parola])
    if (yedek === 'sir') return setSonuc({ tamam: false, metin: 'Parola ya da anahtar yanlış. Veriler değiştirilmedi.' })
    setSonuc(undefined)
    setSifreli(undefined)
    uygula(yedek)
  }

  function uygula(yedek: AcilanYedek | 'gecersiz') {
    if (yedek === 'gecersiz') return setSonuc({ tamam: false, metin: 'Bu dosya geçerli bir Not Defteri yedeği değil. Veriler değiştirilmedi.' })
    const { ayarlar, siniflar, dersler } = yedek.veri
    if (!ayrilabilir() || !confirm(
      `Yedek: ${ayarlar.ogretmen || 'Adsız öğretmen'}${yedek.tarih && `, ${tarihMetni(yedek.tarih)}`}, ${siniflar.length} sınıf, ${dersler.length} ders.\n\n` +
      'Bu kullanıcının mevcut tüm verileri silinip yedek yüklensin mi?')) return
    yukle(yedek.veri)
    setSonuc({ tamam: true, metin: '✓ Yedek yüklendi.' })
  }

  return (
    <div className="dar">
      <SayfaBasligi baslik="Ayarlar" aciklama="Okul bilgileri, görünüm, idari tatil ve yedekleme">
        <div className="satir"><div ref={setDurum} /><div className="satir" ref={setAraclar} /></div>
      </SayfaBasligi>
      <YerlerBaglami.Provider value={{ durum, araclar }}><Araclar taslak={t} /></YerlerBaglami.Provider>
      <section className="kart dolgu">
        {ALANLAR.map(([alan, etiket]) => (
          <label key={alan} className="alan">{etiket} <input value={t.taslak[alan]} onChange={e => t.degistir(a => void (a[alan] = e.target.value))} /></label>
        ))}
      </section>
      <section className="kart dolgu">
        <div className="satir ara">
          <div><strong>Koordinatörlük</strong><p className="ipucu">Göreviniz yoksa kapatın: menüden kalkar, girdikleriniz saklanır.</p></div>
          <label className="secim-satiri">
            <input type="checkbox" role="switch" checked={!veri.koordinatorluk?.gorevYok}
              onChange={e => { const gorevli = e.target.checked; degistir(v => void (v.koordinatorluk = { ...v.koordinatorluk, gorevYok: !gorevli || undefined })) }} />
            Koordinatörlük görevim var
          </label>
        </div>
      </section>
      <GorunumAyari />
      <IdariTatiller veri={veri} degistir={degistir} />
      <section className="kart dolgu">
        <div className="satir ara">
          <div><strong>Yedekle</strong><p className="ipucu">Tüm sınıflar, dersler ve notlar şifreli bir zip dosyasına indirilir. İsterseniz bu dosyayı kendi bulut alanınıza yükleyin.</p></div>
          <button className="kaydet" onClick={() => void yedekle()}><Simge ad="indir" /> Yedeği indir</button>
        </div>
        <div className="satir ara cizgili">
          <div><strong>Geri yükle</strong><p className="ipucu">Yedek dosyasındaki veriler bu profildekilerin yerine geçer.</p></div>
          <label className="dosya-dugmesi">
            <Simge ad="yukle" /> Yedek dosyası seç
            <input type="file" accept=".zip,.json,application/zip,application/json" onChange={e => {
              const dosya = e.target.files?.[0]
              e.target.value = ''
              if (dosya) void geriYukle(dosya)
            }} />
          </label>
        </div>
        {sifreli && (
          <form className="satir" onSubmit={e => { e.preventDefault(); void sifreliYukle() }}>
            <label className="alan">Yedek şifreli: dosya anahtarı ya da parolası <input type="password" value={parola} onChange={e => setParola(e.target.value)} required autoFocus autoComplete="off" /></label>
            <button className="kaydet">Yedeği aç</button>
            <button type="button" onClick={() => setSifreli(undefined)}>Vazgeç</button>
          </form>
        )}
        {sonuc && <p role="status" className={sonuc.tamam ? 'tamam' : 'uyari'}>{sonuc.metin}</p>}
        <p className="ipucu">Zip dosyasının parolası dosya anahtarınızdır{kilit.baslik.parolasiz ? '' : '; programda parolanızla da geri yüklenir'}.</p>
        <div className="satir ara cizgili">
          <div><strong>Dosya anahtarı</strong><p className="ipucu">Yedeği açmak ve verileri kurtarmak için gerekir; bellekten ayrı bir yerde saklayın.</p></div>
          {anahtarGorunur ? <p className="kurtarma-anahtari">{kilit.kurtarma}</p> : <button onClick={() => setAnahtarGorunur(true)}><Simge ad="kilit" /> Anahtarı göster</button>}
        </div>
      </section>
      <section className="kart dolgu">
        <div className="satir ara">
          <div><strong>Deneme verisi</strong><p className="ipucu">Mevcut verilerin yerine uydurma örnek veri yükler.</p></div>
          <button onClick={() => ayrilabilir() && confirm('Mevcut veriler silinip deneme verisi yüklensin mi?') && yukle(adiKoru(denemeVerisi()))}>
            Deneme verisi yükle
          </button>
        </div>
        <div className="satir ara cizgili">
          <div><strong>Tüm verileri sil</strong><p className="ipucu">Tüm dersler, sınıflar ve notlar silinir.</p></div>
          <button className="tehlike" onClick={() => ayrilabilir() && confirm('Tüm veriler silinsin mi?') && yukle({ ...bosVeri(), ayarlar: veri.ayarlar })}>Tümünü sil</button>
        </div>
      </section>
    </div>
  )
}
