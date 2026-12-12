import { useState, type FormEvent } from 'react'
import { parolaKurali, sirDogruMu } from '@ortak/sifre'
import { parolaAyarla, yedekAl, yedekYukle, type Gorunum, type Oturum } from './depo'
import { YedekYukle } from './Yedek'
import { Esitle } from './Esitle'
import type { Veri } from '@ortak/model'
import { IdariTatiller, Isaretler, KullaniciSil, OkulBilgileri, TumunuSil } from './AyarBolumleri'

const VURGULAR = [
  ['mavi', '#007aff', '#0a84ff'], ['indigo', '#6366f1', '#818cf8'], ['mor', '#9333ea', '#c084fc'], ['sari', '#d97706', '#facc15'],
  ['turuncu', '#ea580c', '#fb923c'], ['yesil', '#10b981', '#34d399'], ['turkuaz', '#0e7490', '#148296'], ['pembe', '#db2777', '#f472b6'],
  ['mercan', '#e11d48', '#fca5a5'], ['nane', '#0d9488', '#5eead4'], ['lavanta', '#7c3aed', '#a78bfa'], ['kaya', '#475569', '#94a3b8'],
]

export function Ayarlar({ oturum, oturumDegis, silindi, gorunum, gorunumDegis, degistir, veriDegis }: {
  oturum: Oturum; oturumDegis: (o: Oturum) => void; silindi: () => void; gorunum: Gorunum; gorunumDegis: (g: Gorunum) => void
  degistir: (islem: (v: Veri) => void) => void; veriDegis: (v: Veri) => void
}) {
  const parolali = !oturum.kilit.baslik.parolasiz
  const [ileti, setIleti] = useState('')
  const [anahtarGorunur, setAnahtarGorunur] = useState(false)
  const [esitleniyor, setEsitleniyor] = useState(false)

  async function al() {
    setIleti('')
    try {
      if (await yedekAl(oturum)) setIleti(`Yedek kaydedildi. ${parolali ? 'Parolanızla ya da dosya anahtarınızla' : 'Dosya anahtarınızla'} açılır.`)
    } catch (e) {
      console.error(e)
      setIleti('Yedek kaydedilemedi.')
    }
  }

  return (
    <>
      <h2>Okul bilgileri</h2>
      <OkulBilgileri key={JSON.stringify(oturum.veri.ayarlar)} veri={oturum.veri} degistir={degistir} />

      <h2>İşaretler ve tatiller</h2>
      <Isaretler veri={oturum.veri} degistir={degistir} tur="devam" />
      <Isaretler veri={oturum.veri} degistir={degistir} tur="temizlik" />
      <IdariTatiller veri={oturum.veri} degistir={degistir} />

      <h2>Bilgisayar</h2>
      <button className="ana genis" onClick={() => setEsitleniyor(true)}>Bilgisayarla eşitle (QR)</button>
      {esitleniyor && <Esitle oturum={oturum} degis={oturumDegis} kapat={() => setEsitleniyor(false)} />}

      <h2>Yedek</h2>
      <button className="ana genis" onClick={al}>Yedek al</button>
      {ileti && <p className="ipucu" role="status">{ileti}</p>}
      <YedekYukle uyari="Telefondaki tüm kayıtlar bu yedekle değiştirilecek." yukle={async y => {
        oturumDegis(await yedekYukle(y, oturum))
        setIleti('Yedek yüklendi.')
      }} />

      <h2>Güvenlik</h2>
      <ParolaBolumu oturum={oturum} oturumDegis={oturumDegis} />
      <Korumali oturum={oturum} etiket={anahtarGorunur ? 'Dosya anahtarını gizle' : 'Dosya anahtarını göster'} gerekli={parolali && !anahtarGorunur}
        yap={() => setAnahtarGorunur(!anahtarGorunur)} />
      {anahtarGorunur && (
        <div className="yedek-kutusu">
          <output className="anahtar">{oturum.kilit.kurtarma}</output>
          <p className="ipucu">Yedekleri açar ve unutulan parolanın yerine geçer. Başkasının göremeyeceği bir yere yazın.</p>
        </div>
      )}

      <h2>Tehlikeli bölge</h2>
      <TumunuSil oturum={oturum} veriDegis={veriDegis} />
      <KullaniciSil oturum={oturum} silindi={silindi} />

      <h2>Görünüm</h2>
      <label className="anahtar-satiri">
        <strong>Karanlık görünüm</strong>
        <input type="checkbox" checked={gorunum.tema === 'koyu'} onChange={e => gorunumDegis({ ...gorunum, tema: e.target.checked ? 'koyu' : 'acik' })} />
      </label>
      <div className="satir dikey">
        <strong>Ana renk</strong>
        <div className="renkler">
          {VURGULAR.map(([ad, acik, koyu]) => <button key={ad} aria-label={ad} aria-pressed={gorunum.vurgu === ad} style={{ background: gorunum.tema === 'koyu' ? koyu : acik }} onClick={() => gorunumDegis({ ...gorunum, vurgu: ad })} />)}
        </div>
      </div>
    </>
  )
}

/** Parolalı kullanımda işlemden önce parola (ya da dosya anahtarı) yeniden istenir. */
function Korumali({ oturum, etiket, gerekli, yap }: { oturum: Oturum; etiket: string; gerekli: boolean; yap: () => void }) {
  const [soruluyor, setSoruluyor] = useState(false)
  const [sir, setSir] = useState('')
  const [hata, setHata] = useState('')
  if (!soruluyor) return <button className="genis" onClick={() => (gerekli ? setSoruluyor(true) : yap())}>{etiket}</button>
  return (
    <form className="yedek-kutusu" onSubmit={async e => {
      e.preventDefault()
      if (!await sirDogruMu(oturum.kilit, sir)) return setHata('Parola yanlış.')
      setSoruluyor(false); setSir(''); setHata(''); yap()
    }}>
      <label>{etiket}: parolanız<input type="password" autoFocus value={sir} onChange={e => setSir(e.target.value)} /></label>
      {hata && <p className="hata" role="alert">{hata}</p>}
      <button className="ana genis" disabled={!sir}>Devam</button>
      <button type="button" className="genis" onClick={() => { setSoruluyor(false); setSir(''); setHata('') }}>Vazgeç</button>
    </form>
  )
}

function ParolaBolumu({ oturum, oturumDegis }: { oturum: Oturum; oturumDegis: (o: Oturum) => void }) {
  const parolali = !oturum.kilit.baslik.parolasiz
  const [form, setForm] = useState<'yeni' | 'kaldir'>()
  const [parola, setParola] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [eski, setEski] = useState('')
  const [hata, setHata] = useState('')
  const [bekle, setBekle] = useState(false)
  const kapat = () => { setForm(undefined); setParola(''); setTekrar(''); setEski(''); setHata(''); setBekle(false) }

  async function gonder(e: FormEvent) {
    e.preventDefault()
    const sorun = form === 'yeni' ? parolaKurali(parola) || (parola !== tekrar ? 'Parolalar aynı değil.' : '') : ''
    if (sorun) return setHata(sorun)
    setBekle(true)
    try {
      if (parolali && !await sirDogruMu(oturum.kilit, eski)) { setBekle(false); return setHata('Şimdiki parola yanlış.') }
      oturumDegis(await parolaAyarla(oturum, form === 'yeni' ? parola : ''))
      kapat()
    } catch (x) {
      console.error(x)
      setBekle(false)
      setHata('Parola ayarı kaydedilemedi.')
    }
  }

  if (!form) {
    return (
      <>
        <p className="ipucu">Veriler şifreli saklanır. {parolali ? 'Uygulama açılırken parola sorulur.' : 'Parola sorulmaz: telefonunuzun ekran kilidini açan herkes görebilir.'}</p>
        <button className="genis" onClick={() => setForm('yeni')}>{parolali ? 'Parolayı değiştir' : 'Açılışta parola sor'}</button>
        {parolali && <button className="genis" onClick={() => setForm('kaldir')}>Parola sormayı kaldır</button>}
      </>
    )
  }

  return (
    <form className="yedek-kutusu" onSubmit={gonder}>
      {parolali && <label>Şimdiki parola<input type="password" value={eski} onChange={e => setEski(e.target.value)} /></label>}
      {form === 'yeni' && (
        <>
          <label>Yeni parola<input type="password" autoComplete="new-password" value={parola} onChange={e => setParola(e.target.value)} /></label>
          <label>Yeni parola (tekrar)<input type="password" autoComplete="new-password" value={tekrar} onChange={e => setTekrar(e.target.value)} /></label>
          <p className="ipucu">En az 8 karakter, büyük ve küçük harf, bir özel karakter.</p>
        </>
      )}
      {hata && <p className="hata" role="alert">{hata}</p>}
      <button className="ana genis" disabled={bekle}>{form === 'yeni' ? 'Parolayı kaydet' : 'Parolayı kaldır'}</button>
      <button type="button" className="genis" onClick={kapat}>Vazgeç</button>
    </form>
  )
}
