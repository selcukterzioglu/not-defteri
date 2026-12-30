import { bilgiVer, onayIste } from './ileti'
import { useState } from 'react'
import { Araclar, SayfaBasligi } from './arayuz'
import { YerlerBaglami } from './yerler'
import type { Oturum } from './depo'
import { Simge } from './Simge'
import { IdariTatiller } from './IdariTatiller'
import { GorunumAyari } from './GorunumAyari'
import { Hakkinda } from './Hakkinda'
import { GuncellemeAyari } from './Guncelleme'
import { bosVeri, type Veri } from './model'
import type { Degistir } from './ortak'
import { ayrilabilir, useTaslak } from './taslak'
import { sirDogruMu, type Kilit } from './sifre'
import { Pencere } from './Pencere'
import { yedekAc, type AcilanYedek } from './yedek'
import { Esitle } from './Esitle'
import { parolasizGirisAyarla, profiller } from './depo'
import { useEffect } from 'react'
import { baslaticiIstegi } from './kasa'
import { yedekIndir } from './yedekIndir'
import { tarihMetni } from './yil'

const ALANLAR = [['okul', 'Okul adı'], ['ogretmen', 'Öğretmen adı'], ['mudur', 'Müdür adı']] as const

export function Ayarlar({ veri, degistir, yukle, kilit, oturum }: { veri: Veri; degistir: Degistir; yukle: (v: Veri) => void; kilit: Kilit; oturum: Oturum }) {
  const [parolasiz, setParolasiz] = useState(false)
  useEffect(() => { void profiller().then(l => setParolasiz(!!l.find(p => p.id === oturum.id)?.parolasizGiris)) }, [oturum.id])
  const t = useTaslak(veri.ayarlar, ayarlar => degistir(v => void (v.ayarlar = ayarlar)))
  const [durum, setDurum] = useState<HTMLElement | null>(null)
  const [araclar, setAraclar] = useState<HTMLElement | null>(null)
  const [sonuc, setSonuc] = useState<{ tamam: boolean; metin: string }>()

  const [sifreli, setSifreli] = useState<Uint8Array<ArrayBuffer>>()
  const [parola, setParola] = useState('')
  const [anahtarGorunur, setAnahtarGorunur] = useState(false)
  const [siliniyor, setSiliniyor] = useState(false)
  const [esitleniyor, setEsitleniyor] = useState(false)

  async function yedekle() {
    if (t.degisti) return bilgiVer('Yedeklemeden önce ayarları kaydedin ya da değişiklikleri geri alın.')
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

  async function uygula(yedek: AcilanYedek | 'gecersiz') {
    if (yedek === 'gecersiz') return setSonuc({ tamam: false, metin: 'Bu dosya geçerli bir Not Defteri yedeği değil. Veriler değiştirilmedi.' })
    const { ayarlar, siniflar, dersler } = yedek.veri
    if (!await ayrilabilir() || !await onayIste(
      `Yedek: ${ayarlar.ogretmen || 'Adsız öğretmen'}${yedek.tarih && `, ${tarihMetni(yedek.tarih)}`}, ${siniflar.length} sınıf, ${dersler.length} ders.\n\n` +
      'Bu kullanıcının mevcut tüm verileri silinip yedek yüklensin mi?', { evet: 'Yedeği yükle', tehlike: true })) return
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
          <label key={alan} className="alan">{etiket} <input name={alan} autoComplete="off" value={t.taslak[alan]} onChange={e => t.degistir(a => void (a[alan] = e.target.value))} /></label>
        ))}
      </section>
      <section className="kart dolgu">
        <div className="satir ara">
          <div><strong>Koordinatörlük</strong><p className="ipucu">Göreviniz yoksa kapatın: menüden kalkar, girdikleriniz saklanır.</p></div>
          <label className="secim-satiri">
            <input name="koordinatorluk-gorevi" type="checkbox" role="switch" checked={!veri.koordinatorluk?.gorevYok}
              onChange={e => { const gorevli = e.target.checked; degistir(v => void (v.koordinatorluk = { ...v.koordinatorluk, gorevYok: !gorevli || undefined })) }} />
            Koordinatörlük görevim var
          </label>
        </div>
      </section>
      <GorunumAyari />
      <IdariTatiller veri={veri} degistir={degistir} />
      {baslaticiIstegi() && (
        <section className="kart dolgu">
          <div className="satir ara">
            <div><strong>Telefonla eşitle</strong><p className="ipucu">Verileri QR kodla telefona ya da telefondan bu bilgisayara aktarın. İnternet gerekmez.</p>
              <p className="ipucu">Telefon ile bilgisayar aynı ağa bağlı olmalı ya da bilgisayar telefonun bağlantı noktasına (kablosuz veya USB üzerinden) bağlanmalıdır.</p></div>
            <button className="kaydet" onClick={async () => { if (await ayrilabilir()) setEsitleniyor(true) }}>QR kodu göster</button>
          </div>
        </section>
      )}
      <section className="kart dolgu">
        <div className="satir ara">
          <div><strong>Yedekle</strong><p className="ipucu">Tüm sınıflar, dersler ve notlar şifreli bir zip dosyasına indirilir. İsterseniz bu dosyayı kendi bulut alanınıza yükleyin.</p></div>
          <button className="kaydet" onClick={() => void yedekle()}><Simge ad="indir" /> Yedeği indir</button>
        </div>
        <div className="satir ara cizgili">
          <div><strong>Geri yükle</strong><p className="ipucu">Yedek dosyasındaki veriler bu profildekilerin yerine geçer.</p></div>
          <label className="dosya-dugmesi">
            <Simge ad="yukle" /> Yedek dosyası seç
            <input name="yedek-dosyasi" type="file" accept=".zip,.json,application/zip,application/json" onChange={e => {
              const dosya = e.target.files?.[0]
              e.target.value = ''
              if (dosya) void geriYukle(dosya)
            }} />
          </label>
        </div>
        {sifreli && (
          <form className="satir" autoComplete="off" onSubmit={e => { e.preventDefault(); void sifreliYukle() }}>
            <label className="alan">Yedek şifreli: dosya anahtarı ya da parolası <input name="yedek-parola" type="password" value={parola} onChange={e => setParola(e.target.value)} required autoComplete="off" /></label>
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
      {!kilit.baslik.parolasiz && (
        <section className="kart dolgu">
          <label className="satir ara">
            <div><strong>Girişte parola sorma</strong><p className="ipucu">Açıkken bu kullanıcı parola sorulmadan açılır; dosya anahtarı bu bilgisayarda saklanır. Ortak bilgisayarlarda açmayın.</p></div>
            <input type="checkbox" role="switch" checked={parolasiz}
              onChange={async e => { const acik = e.target.checked; await parolasizGirisAyarla(oturum, acik); setParolasiz(acik) }} />
          </label>
        </section>
      )}
      <section className="kart dolgu">
        <div className="satir ara">
          <div><strong>Tüm verileri sil</strong><p className="ipucu">Tüm dersler, sınıflar ve notlar silinir.</p></div>
          <button className="tehlike" onClick={async () => { if (await ayrilabilir()) setSiliniyor(true) }}>Tümünü sil</button>
        </div>
      </section>
      <GuncellemeAyari />
      <Hakkinda />
      {esitleniyor && <Esitle veri={veri} anahtar={kilit.kurtarma ?? ''} yukle={v => void yukle(v)} kapat={() => setEsitleniyor(false)} />}
      {siliniyor && (
        <Pencere alt={false} baslik="Tüm verileri sil" altBaslik={veri.ayarlar.ogretmen} kapat={() => setSiliniyor(false)}>
          <TumunuSil kilit={kilit} sil={() => {
            setSiliniyor(false)
            yukle({ ...bosVeri(), ayarlar: veri.ayarlar })
            void bilgiVer('Tüm veriler silindi.')
          }} />
        </Pencere>
      )}
    </div>
  )
}

/** Silmeden önce parola ya da dosya anahtarı doğrulanır. */
function TumunuSil({ kilit, sil }: { kilit: Kilit; sil: () => void }) {
  const [sir, setSir] = useState('')
  const [hata, setHata] = useState('')
  const [suruyor, setSuruyor] = useState(false)
  const parolasiz = kilit.baslik.parolasiz
  return (
    <form className="giris-formu" onSubmit={async e => {
      e.preventDefault()
      setSuruyor(true)
      setHata('')
      if (await sirDogruMu(kilit, sir)) return sil()
      setHata(`${parolasiz ? 'Dosya anahtarı' : 'Parola ya da anahtar'} yanlış. Veriler silinmedi.`)
      setSuruyor(false)
    }}>
      <p className="uyari">Tüm dersler, sınıflar, notlar ve planlar silinir. Bu işlem geri alınamaz.</p>
      <label className="alan">{parolasiz ? 'Dosya anahtarı' : 'Parola ya da dosya anahtarı'}
        <input name="silme-anahtari" type={parolasiz ? 'text' : 'password'} value={sir} onChange={e => setSir(e.target.value)} required data-odak autoComplete="off" spellCheck={false} />
      </label>
      {hata && <p className="uyari" role="alert">{hata}</p>}
      <button className="tehlike" disabled={suruyor}>{suruyor ? 'Denetleniyor…' : 'Tüm verileri sil'}</button>
    </form>
  )
}
