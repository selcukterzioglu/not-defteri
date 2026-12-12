// Bilgisayar olmadan başlamak: telefonda yeni kullanıcı. Kurallar masaüstündeki "Yeni kullanıcı" ile aynıdır.
import { useState } from 'react'
import { ParolaOlcutleri } from '@ortak/ParolaOlcutleri'
import { parolaKurali } from '@ortak/sifre'
import { yeniKullanici, type Oturum } from './depo'
import { useGeri } from './ortak'

export function YeniKullanici({ olustu, vazgec }: { olustu: (o: Oturum) => void; vazgec: () => void }) {
  const [ad, setAd] = useState('')
  const [okul, setOkul] = useState('')
  const [parolali, setParolali] = useState<boolean>()
  const [parola, setParola] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [suruyor, setSuruyor] = useState(false)
  const [hata, setHata] = useState('')
  useGeri(true, vazgec)
  const parolaTamam = parolali === false || (!!parolali && !parolaKurali(parola) && parola === tekrar)
  const hazir = !!ad.trim() && parolaTamam && !suruyor

  return (
    <form className="yedek-kutusu" onSubmit={async e => {
      e.preventDefault()
      if (!hazir) return
      setSuruyor(true)
      setHata('')
      try {
        olustu(await yeniKullanici(ad.trim(), okul.trim(), parolali ? parola : undefined))
      } catch (x) {
        console.error(x)
        setHata('Kullanıcı kaydedilemedi. Yeniden deneyin.')
        setSuruyor(false)
      }
    }}>
      <label>Ad Soyad<input type="text" autoComplete="off" value={ad} onChange={e => setAd(e.target.value)} /></label>
      <label>Okul adı (isteğe bağlı)<input type="text" autoComplete="off" value={okul} onChange={e => setOkul(e.target.value)} /></label>
      <fieldset className="giris-bicimi">
        <legend>Giriş biçimi</legend>
        <label className="secim-satiri">
          <input type="radio" name="bicim" checked={parolali === true} onChange={() => setParolali(true)} />
          <span><strong>Parolalı</strong><small>Uygulama açılırken parola sorulur.</small></span>
        </label>
        <label className="secim-satiri">
          <input type="radio" name="bicim" checked={parolali === false} onChange={() => setParolali(false)} />
          <span><strong>Parolasız</strong><small>Doğrudan açılır. Telefonun ekran kilidini açan herkes görebilir.</small></span>
        </label>
      </fieldset>
      {parolali && (
        <>
          <label>Parola<input type="password" autoComplete="new-password" value={parola} onChange={e => setParola(e.target.value)} /></label>
          <label>Parola (tekrar)<input type="password" autoComplete="new-password" value={tekrar} onChange={e => setTekrar(e.target.value)} /></label>
          <ParolaOlcutleri parola={parola} tekrar={tekrar} />
        </>
      )}
      {hata && <p className="hata" role="alert">{hata}</p>}
      <button className="ana genis" disabled={!hazir}>{suruyor ? 'Oluşturuluyor…' : 'Kullanıcı oluştur'}</button>
      <button type="button" className="genis" onClick={vazgec}>Vazgeç</button>
    </form>
  )
}

/** Yeni kullanıcıya bir kez gösterilir; sonradan Ayarlar'dan da bakılabilir. */
export function AnahtarEkrani({ anahtar, devam }: { anahtar: string; devam: () => void }) {
  return (
    <div className="yedek-kutusu">
      <strong>Dosya (kurtarma) anahtarınız</strong>
      <p>Verileriniz ve yedekleriniz bu anahtarla şifrelenir. Yedekten kurtarmak ve unutulan parolayı yenilemek için gerekir. <strong>Bir yere yazıp saklayın.</strong></p>
      <output className="anahtar">{anahtar}</output>
      <p className="ipucu">Telefon bozulur ya da uygulama silinirse verileriniz yalnız yedek dosyasından geri gelir. Ayarlar → Yedek al ile düzenli yedek alın.</p>
      <button className="ana genis" onClick={devam}>Anahtarı kaydettim, devam et</button>
    </div>
  )
}
