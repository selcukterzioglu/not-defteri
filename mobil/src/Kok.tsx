// Açılış: sözleşme ve ilk kurulum, parola ekranı, ardından uygulama.
import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { parolaKurali } from '@ortak/sifre'
import { SozlesmeOnayi } from '@ortak/Sozlesme'
import { App } from './App'
import { Simge } from './ortak'
import { anahtarlaAc, baslat, gorunumOku, gorunumYaz, kaydet, parolaylaAc, yedekYukle, type Durum, type Gorunum, type Oturum } from './depo'
import { YedekYukle } from './Yedek'
import { AnahtarEkrani, YeniKullanici } from './YeniKullanici'
import { Esitle } from './Esitle'

const ilkGorunum = (): Gorunum => ({ tema: matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik', vurgu: 'indigo' })

export function Kok() {
  const [durum, setDurum] = useState<Durum>()
  const [acilisHatasi, setAcilisHatasi] = useState(false)
  const [esitleniyor, setEsitleniyor] = useState(false)
  const [kuruluyor, setKuruluyor] = useState(false)
  /** Yeni kullanıcı kaydedildi; anahtarı gösterilene kadar uygulamaya geçilmez. */
  const [yeni, setYeni] = useState<Oturum>()
  const [yazmaHatasi, setYazmaHatasi] = useState(false)
  const [gorunum, setGorunum] = useState<Gorunum>(ilkGorunum)

  useEffect(() => {
    void gorunumOku().then(g => setGorunum(onceki => ({ ...onceki, ...g })))
    baslat().then(setDurum).catch(e => { console.error(e); setAcilisHatasi(true) })
  }, [])

  const { tema, vurgu } = gorunum
  useEffect(() => { Object.assign(document.documentElement.dataset, { tema, vurgu }) }, [tema, vurgu])
  // Saat ve pil simgeleri uygulamanın görünümüne uyar, telefonunkine değil
  useEffect(() => {
    const uygula = () => void SystemBars.setStyle({ style: tema === 'koyu' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
    // Ekran çevrilince Android kendi stiline döner; yeniden uygulanır
    const gecikmeli = () => setTimeout(uygula, 300)
    uygula()
    addEventListener('resize', gecikmeli)
    return () => removeEventListener('resize', gecikmeli)
  }, [tema])

  const ac = (oturum: Oturum) => setDurum({ tur: 'acik', oturum })
  const yaz = (oturum: Oturum) => kaydet(oturum).then(() => setYazmaHatasi(false), e => { console.error(e); setYazmaHatasi(true) })

  if (acilisHatasi) return <Sayfa><p className="hata">Kayıtlı veriler okunamadı. Uygulamayı kapatıp yeniden açın; veriler silinmedi.</p></Sayfa>
  if (!durum) return <div className="ekran iskelet" aria-busy="true" aria-label="Yükleniyor"><span /><span /><span /></div>
  if (durum.tur === 'kilitli') return <Sayfa><Kilit parolali={durum.parolali} ac={ac} /></Sayfa>
  if (yeni) return <Sayfa><AnahtarEkrani anahtar={yeni.kilit.kurtarma!} devam={() => { ac(yeni); setYeni(undefined); setKuruluyor(false) }} /></Sayfa>
  if (durum.tur === 'ilk') {
    return (
      <Sayfa>
        <SozlesmeOnayi>
          {kuruluyor ? <YeniKullanici olustu={setYeni} vazgec={() => setKuruluyor(false)} /> : (
            <>
              <button className="ana genis" onClick={() => setKuruluyor(true)}>Yeni kullanıcı oluştur</button>
              <p>Ya da bilgisayardaki Not Defteri'nden devam edin: <strong>Ayarlar → Yedeği indir</strong> ile aldığınız dosyayı telefona aktarıp seçin.</p>
              <YedekYukle yukle={async y => ac(await yedekYukle(y))} />
              <button className="genis" onClick={() => setEsitleniyor(true)}>Bilgisayardan QR ile aktar</button>
              {esitleniyor && <Esitle degis={o => { setEsitleniyor(false); ac(o) }} kapat={() => setEsitleniyor(false)} />}
            </>
          )}
        </SozlesmeOnayi>
      </Sayfa>
    )
  }

  const { oturum } = durum
  return (
    <>
      <App oturum={oturum}
        veriDegis={veri => { const yeni = { ...oturum, veri }; ac(yeni); void yaz(yeni) }}
        oturumDegis={ac}
        silindi={() => { setDurum({ tur: 'ilk' }); setYazmaHatasi(false); setGorunum(ilkGorunum()) }}
        gorunum={gorunum} gorunumDegis={g => { setGorunum(g); void gorunumYaz(g) }} />
      {yazmaHatasi && (
        <button className="yazma-hatasi" onClick={() => void yaz(oturum)}>Veriler telefona yazılamadı. Yeniden denemek için dokunun.</button>
      )}
    </>
  )
}

const Sayfa = ({ children }: { children: ReactNode }) => (
  <div className="ekran karsilama">
    <span className="logo-karosu" aria-hidden="true"><Simge ad="ders" /></span>
    <h1>Not Defteri</h1>
    <p className="tanitim">Ders notlarınız, yoklamanız ve temrinleriniz cebinizde.</p>
    {children}
  </div>
)

function Kilit({ parolali, ac }: { parolali: boolean; ac: (o: Oturum) => void }) {
  const [anahtarli, setAnahtarli] = useState(!parolali)
  const [sir, setSir] = useState('')
  const [yeni, setYeni] = useState('')
  const [hata, setHata] = useState('')
  const [bekle, setBekle] = useState(false)

  async function gonder(e: FormEvent) {
    e.preventDefault()
    const eksik = anahtarli && parolali ? parolaKurali(yeni) : ''
    if (eksik) return setHata(eksik)
    setBekle(true)
    setHata('')
    try {
      const oturum = anahtarli ? await anahtarlaAc(sir, parolali ? yeni : undefined) : await parolaylaAc(sir)
      if (oturum) return ac(oturum)
      setHata(anahtarli ? 'Dosya anahtarı yanlış.' : 'Parola yanlış.')
    } catch (x) {
      console.error(x)
      setHata('Veriler açılamadı. Yeniden deneyin.')
    }
    setBekle(false)
  }

  return (
    <form className="yedek-kutusu" onSubmit={gonder}>
      <label>{anahtarli ? 'Dosya anahtarı' : 'Parola'}
        <input type={anahtarli ? 'text' : 'password'} autoComplete="off" autoCapitalize={anahtarli ? 'characters' : 'off'} value={sir} onChange={e => setSir(e.target.value)} />
      </label>
      {anahtarli && parolali && (
        <label>Yeni parola
          <input type="password" autoComplete="new-password" value={yeni} onChange={e => setYeni(e.target.value)} />
        </label>
      )}
      {hata && <p className="hata" role="alert">{hata}</p>}
      <button className="ana genis" disabled={bekle || !sir}>{bekle ? 'Açılıyor…' : 'Giriş'}</button>
      {parolali && <button type="button" className="genis" onClick={() => { setAnahtarli(!anahtarli); setSir(''); setHata('') }}>{anahtarli ? 'Parolayla gir' : 'Parolamı unuttum'}</button>}
    </form>
  )
}
