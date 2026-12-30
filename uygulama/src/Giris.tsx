import { bilgiVer, onayIste } from './ileti'
import { useEffect, useState } from 'react'
import { anahtarlaGir, girisYap, kurtarmaylaGir, parolaylaGir, profilEkle, profiller, profilSil, profilYukle, type Oturum, type Profil } from './depo'
import { BozukDosya, kasa, yedektenAc } from './kasa'
import { Pencere } from './Pencere'
import { ParolaOlcutleri } from './ParolaOlcutleri'
import { parolaKurali } from './sifre'
import { Simge } from './Simge'
import { SozlesmeMetni, SozlesmeOnayi } from './Sozlesme'
import { yedekAc } from './yedek'

const sade = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleUpperCase('tr')
const basHarfler = (ad: string) => ad.trim().split(/\s+/).slice(0, 2).map(k => k[0]).join('').toLocaleUpperCase('tr')
const zaman = (t: number) =>
  t ? `Son giriş: ${new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Bu tarayıcıdaki mevcut veriler'
const RENKLER = ['#256d73', '#4a5f9e', '#d6760d', '#7a4a9a', '#2e7d46', '#a8455a']
/** Aynı kullanıcı her açılışta aynı rengi alır. */
const renk = (id: string) => RENKLER[[...id].reduce((t, h) => t + h.charCodeAt(0), 0) % RENKLER.length]
const mesaj = (e: unknown) => (e instanceof Error ? e.message : String(e))

const parolaHatasi = (parola: string, tekrar: string) => parolaKurali(parola) || (parola !== tekrar ? 'Parolalar aynı değil.' : '')

type Acik = { tur: 'yeni' } | { tur: 'yedek' } | { tur: 'sartlar' } | { tur: 'parola' | 'anahtar' | 'sil'; profil: Profil }
  | { tur: 'bozuk'; profil: Profil; hata: BozukDosya }

function GirisMarkasi() {
  return (
    <div className="giris-marka">
      <span><Simge ad="defter" /></span>
      <div><strong translate="no">Not Defteri</strong><small>Öğretmen panosu</small></div>
    </div>
  )
}

export function Giris({ gir, kapat }: { gir: (o: Oturum) => void; kapat?: () => void }) {
  const [liste, setListe] = useState<Profil[]>()
  const [okunamadi, setOkunamadi] = useState<unknown>()
  const [acik, setAcik] = useState<Acik>()
  const [yeni, setYeni] = useState<{ oturum: Oturum; kurtarma: string }>()
  const yenile = () => profiller().then(setListe, e => setOkunamadi(e ?? 'Bilinmeyen hata'))
  useEffect(() => void yenile(), [])
  /** Yeni verilen anahtar gösterilmeden uygulamaya geçilmez. */
  const ac = (oturum: Oturum) => (oturum.yeniAnahtar ? anahtarGoster({ oturum, kurtarma: oturum.yeniAnahtar }) : gir(oturum))
  function anahtarGoster(y: { oturum: Oturum; kurtarma: string }) {
    setAcik(undefined)
    setYeni(y)
  }

  async function sec(profil: Profil) {
    try {
      const oturum = (!profil.sifreli || profil.parolasizGiris) ? await girisYap(profil.id) : undefined
      if (oturum) ac(oturum)
      else setAcik(profil.sifreli ? { tur: 'parola', profil } : { tur: 'anahtar', profil })
    } catch (e) {
      if (e instanceof BozukDosya) setAcik({ tur: 'bozuk', profil, hata: e })
      else bilgiVer(mesaj(e))
    }
  }

  const onayla = (p: Profil) => onayIste(`${p.ad} kullanıcısı ve tüm dersleri, sınıfları, notları silinsin mi? Bu işlem geri alınamaz.`, { evet: 'Sil', tehlike: true })
  /** false: parola yanlış. */
  async function sil(p: Profil, parola?: string) {
    if (!await profilSil(p.id, parola)) return false
    setAcik(undefined)
    await yenile()
    return true
  }
  const kapatPencere = () => setAcik(undefined)

  if (okunamadi || yeni || !liste) {
    return (
      <main className="giris">
        <GirisMarkasi />
        {okunamadi instanceof BozukDosya ? (
          <section className="kart dolgu giris-kutu">
            <h1>Kayıtlar okunamadı</h1>
            <BozukUyarisi hata={okunamadi} acildi={() => { setOkunamadi(undefined); void yenile() }} />
          </section>
        ) : okunamadi ? (
          <section className="kart dolgu giris-kutu" role="alert">
            <h1>Kayıtlar okunamadı</h1>
            <p className="uyari">{mesaj(okunamadi)}</p>
            <p className="ipucu">Hiçbir dosya değiştirilmedi. Sayfayı yenileyin; sürerse programı kapatıp yeniden açın.</p>
          </section>
        ) : yeni && <Kurtarma kurtarma={yeni.kurtarma} devam={() => gir(yeni.oturum)} />}
      </main>
    )
  }

  return (
    <main className="giris">
      <GirisMarkasi />
      <h1>{liste.length ? 'Kim giriş yapıyor?' : 'Not Defteri\'ne hoş geldiniz'}</h1>
      <p className="giris-aciklama">{liste.length ? 'Devam etmek için profilinizi seçin veya yeni bir öğretmen hesabı ekleyin.' : 'Başlamak için bir öğretmen hesabı ekleyin ya da yedeğinizden oturum açın.'}</p>
      <ul className="profiller">
        {liste.map(p => (
          <li key={p.id}>
            <button className="kisi" title={zaman(p.sonGiris)} onClick={() => void sec(p)}>
              <span className="profil-avatar" style={{ background: renk(p.id) }} aria-hidden="true">
                {basHarfler(p.ad)}
                <span className={p.sifreli ? 'kilit-rozeti' : 'kilit-rozeti acik'}><Simge ad={p.sifreli ? 'kilit' : 'kilitAcik'} /></span>
              </span>
              <strong>{p.ad}</strong>
              {p.okul && <small>{p.okul}</small>}
              <span className="gizli-metin">{p.sifreli ? 'Parolalı' : 'Parolasız'}</span>
            </button>
            <button className="kaldir" aria-label={`${p.ad} profilini sil`} title="Kullanıcıyı sil" onClick={async () => {
              // Parolalı kullanıcı, başkası kazara silmesin diye önce parolasını ister
              if (p.sifreli) return setAcik({ tur: 'sil', profil: p })
              if (await onayla(p)) void sil(p).catch(e => bilgiVer(mesaj(e)))
            }}><Simge ad="sil" /></button>
          </li>
        ))}
        <li>
          <button className="kisi ekle" onClick={() => setAcik({ tur: 'yeni' })}>
            <span className="profil-avatar" aria-hidden="true"><Simge ad="arti" /></span>
            <strong>Yeni kullanıcı</strong>
          </button>
        </li>
      </ul>
      <p className="giris-notu">
        <Simge ad="uyari" /> {kasa.dosyada ? 'Veriler programın yanında saklanır; düzenli yedek alın.' : 'Veriler yalnız bu tarayıcıda saklanır; düzenli yedek alın.'}
      </p>
      <div className="satir giris-alt">
        <button onClick={() => setAcik({ tur: 'yedek' })}><Simge ad="yukle" /> Yedekten oturum aç / kurtar</button>
        {kapat && <button onClick={kapat}><Simge ad="kapat" /> Uygulamayı kapat</button>}
      </div>

      <p className="sartlar-notu">
        Bu yazılımı kullananlar kullanım şartlarını kabul etmiş sayılır.{' '}
        <button className="baglanti" onClick={() => setAcik({ tur: 'sartlar' })}>Kullanım şartları</button>
      </p>

      {acik && (
        <Pencere key={'profil' in acik ? acik.tur + acik.profil.id : acik.tur} alt={acik.tur === 'sartlar' ? undefined : false} genis={acik.tur === 'sartlar'} kapat={kapatPencere}
          baslik={acik.tur === 'yeni' ? 'Yeni kullanıcı' : acik.tur === 'bozuk' ? 'Veri dosyası okunamıyor' : acik.tur === 'yedek' ? 'Yedekten oturum aç' : acik.tur === 'sil' ? 'Kullanıcıyı sil' : acik.tur === 'sartlar' ? 'Kullanım şartları' : acik.profil.ad}
          altBaslik={'profil' in acik ? acik.profil.okul : ''}>
          {acik.tur === 'sartlar' ? <SozlesmeMetni />
            : acik.tur === 'yeni' ? <SozlesmeOnayi><YeniKullanici liste={liste} sifreliAcildi={anahtarGoster} /></SozlesmeOnayi>
            : acik.tur === 'yedek' ? <SozlesmeOnayi><YedektenAc gir={gir} sifreliAcildi={anahtarGoster} /></SozlesmeOnayi>
            : acik.tur === 'parola' ? <ParolaGirisi profil={acik.profil} gir={ac} />
            : acik.tur === 'anahtar' ? <AnahtarGirisi profil={acik.profil} gir={ac} />
            : acik.tur === 'bozuk' ? <BozukUyarisi hata={acik.hata} acildi={() => { const p = acik.profil; setAcik(undefined); void sec(p) }} />
            : <SilmeOnayi profil={acik.profil} sil={parola => sil(acik.profil, parola)} />}
        </Pencere>
      )}
    </main>
  )
}

function YeniKullanici({ liste, sifreliAcildi }: { liste: Profil[]; sifreliAcildi: (y: { oturum: Oturum; kurtarma: string }) => void }) {
  const [ad, setAd] = useState('')
  const [okul, setOkul] = useState('')
  const [sifreli, setSifreli] = useState<boolean>()
  const [parola, setParola] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [suruyor, setSuruyor] = useState(false)
  const ayni = liste.some(p => sade(p.ad) === sade(ad) && sade(p.okul) === sade(okul))
  const hata = sifreli ? parolaHatasi(parola, tekrar) : ''
  // Şifreleme yalnız güvenli adreste (başlatıcı, localhost) çalışır
  const sifrelenebilir = !!globalThis.crypto?.subtle
  const hazir = sifrelenebilir && !!ad.trim() && !ayni && sifreli !== undefined && !hata && !suruyor

  return (
    <form className="giris-formu" autoComplete="off" onSubmit={async e => {
      e.preventDefault()
      if (!hazir) return
      setSuruyor(true)
      try {
        const { oturum, kurtarma } = await profilEkle(ad.trim(), okul.trim(), sifreli ? parola : undefined)
        sifreliAcildi({ oturum, kurtarma })
      } catch (e) {
        bilgiVer(`Kullanıcı kaydedilemedi: ${mesaj(e)}`)
        setSuruyor(false)
      }
    }}>
      <label className="alan">Ad Soyad <input name="ad" value={ad} onChange={e => setAd(e.target.value)} required data-odak autoComplete="off" /></label>
      <label className="alan">Okul adı (isteğe bağlı) <input name="okul" value={okul} onChange={e => setOkul(e.target.value)} autoComplete="off" /></label>
      <fieldset className="giris-bicimi">
        <legend>Giriş biçimi</legend>
        <label className="secim-satiri">
          <input type="radio" name="bicim" checked={sifreli === true} disabled={!sifrelenebilir} onChange={() => setSifreli(true)} />
          <span><strong>Parolalı</strong><small>Parola ya da dosya anahtarı bilinmeden açılamaz.</small></span>
        </label>
        <label className="secim-satiri">
          <input type="radio" name="bicim" checked={sifreli === false} disabled={!sifrelenebilir} onChange={() => setSifreli(false)} />
          <span><strong>Parolasız</strong><small>Tek tıkla girilir. Dosyalar şifrelidir ama programı bellekten açan herkes girebilir.</small></span>
        </label>
      </fieldset>
      {sifreli && (
        <>
          <label className="alan">Parola <ParolaAlani name="parola" value={parola} onChange={e => setParola(e.target.value)} autoComplete="new-password" /></label>
          <label className="alan">Parola (tekrar) <ParolaAlani name="parola-tekrar" value={tekrar} onChange={e => setTekrar(e.target.value)} autoComplete="new-password" /></label>
          <ParolaOlcutleri parola={parola} tekrar={tekrar} />
        </>
      )}
      {!sifrelenebilir && <p className="uyari">Bu adreste şifreleme çalışmıyor; uygulamayı programdan ya da localhost adresinden açın.</p>}
      {ayni && <p className="uyari" role="alert">Bu adla bir kullanıcı var; listeden seçin.</p>}
      <button className="kaydet" disabled={!hazir}>{suruyor ? 'Oluşturuluyor…' : 'Kullanıcı oluştur'}</button>
    </form>
  )
}

function Kurtarma({ kurtarma, devam }: { kurtarma: string; devam: () => void }) {
  const [yazildi, setYazildi] = useState(false)
  return (
    <section className="kart dolgu giris-kutu">
      <h1>Dosya (kurtarma) anahtarınız</h1>
      <p>Verileriniz ve yedek zip dosyalarınız bu anahtarla şifrelenir. Yedekten kurtarmak ve unutulan parolayı yenilemek için gerekir. <strong>Saklayın.</strong></p>
      <p className="kurtarma-anahtari">{kurtarma}</p>
      <p className="uyari">Kâğıda yazın ve bellekten ayrı bir yerde saklayın. Anahtar kaybolursa başka yere taşınan yedekler (parolanız yoksa) açılamaz.</p>
      <label className="secim-satiri"><input type="checkbox" checked={yazildi} onChange={e => setYazildi(e.target.checked)} /> Anahtarı yazıp sakladım</label>
      <button className="kaydet" disabled={!yazildi} onClick={devam}>Devam et</button>
    </section>
  )
}

/** Parola kutusu; sağındaki düğmeyle yazılan görülür. */
function ParolaAlani(p: React.InputHTMLAttributes<HTMLInputElement>) {
  const [goster, setGoster] = useState(false)
  return (
    <span className="parola-alani">
      <input {...p} type={goster ? 'text' : 'password'} />
      <button type="button" className="goz" aria-pressed={goster} aria-label={goster ? 'Parolayı gizle' : 'Parolayı göster'} title={goster ? 'Parolayı gizle' : 'Parolayı göster'} onClick={() => setGoster(!goster)}>
        <Simge ad={goster ? 'gozKapali' : 'goz'} />
      </button>
    </span>
  )
}

function ParolaGirisi({ profil, gir }: { profil: Profil; gir: (o: Oturum) => void }) {
  const [unuttum, setUnuttum] = useState(false)
  const [parola, setParola] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [kurtarma, setKurtarma] = useState('')
  const [hata, setHata] = useState('')
  const [bozuk, setBozuk] = useState<BozukDosya>()
  const [suruyor, setSuruyor] = useState(false)

  return (
    <form className="giris-formu" onSubmit={async e => {
      e.preventDefault()
      const eksik = unuttum ? parolaHatasi(parola, tekrar) : ''
      if (eksik) return setHata(eksik)
      setSuruyor(true)
      setHata('')
      try {
        const oturum = unuttum ? await kurtarmaylaGir(profil.id, kurtarma, parola) : await parolaylaGir(profil.id, parola)
        if (oturum) return gir(oturum)
        setHata(unuttum ? 'Kurtarma anahtarı yanlış.' : 'Parola yanlış.')
      } catch (e) {
        if (e instanceof BozukDosya) setBozuk(e)
        else setHata(mesaj(e))
      }
      setSuruyor(false)
    }}>
      {bozuk && <BozukUyarisi hata={bozuk} acildi={() => { setBozuk(undefined); setHata('Yedek açıldı. Yeniden giriş yapın.') }} />}
      {unuttum && (
        <label className="alan">Kurtarma anahtarı <input name="kurtarma" value={kurtarma} onChange={e => setKurtarma(e.target.value)} required data-odak autoComplete="off" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" /></label>
      )}
      {!unuttum && <p className="ipucu">{profil.ad} için parolayı girin:</p>}
      <ParolaAlani name="parola" aria-label={unuttum ? 'Yeni parola' : 'Parola'} placeholder={unuttum ? 'Yeni parola…' : 'Parola…'} value={parola} onChange={e => setParola(e.target.value)} required data-odak autoComplete={unuttum ? 'new-password' : 'current-password'} />
      {unuttum && <label className="alan">Yeni parola (tekrar) <ParolaAlani name="parola-tekrar" value={tekrar} onChange={e => setTekrar(e.target.value)} required autoComplete="new-password" /></label>}
      {unuttum && <ParolaOlcutleri parola={parola} tekrar={tekrar} />}
      {hata && <p className="uyari" role="alert">{hata}</p>}
      <button className="kaydet" disabled={suruyor}>{suruyor ? 'Açılıyor…' : unuttum ? 'Parolayı yenile ve gir' : 'Giriş yap'}</button>
      <button type="button" className="baglanti" onClick={() => { setUnuttum(!unuttum); setParola(''); setTekrar(''); setHata('') }}>{unuttum ? 'Parola ile gir' : 'Parolamı unuttum'}</button>
    </form>
  )
}

function AnahtarGirisi({ profil, gir }: { profil: Profil; gir: (o: Oturum) => void }) {
  const [anahtar, setAnahtar] = useState('')
  const [hata, setHata] = useState('')
  const [bozuk, setBozuk] = useState<BozukDosya>()
  const [suruyor, setSuruyor] = useState(false)
  return (
    <form className="giris-formu" onSubmit={async e => {
      e.preventDefault()
      setSuruyor(true)
      setHata('')
      try {
        const oturum = await anahtarlaGir(profil.id, anahtar)
        if (oturum) return gir(oturum)
        setHata('Anahtar yanlış.')
      } catch (e) {
        if (e instanceof BozukDosya) setBozuk(e)
        else setHata(mesaj(e))
      }
      setSuruyor(false)
    }}>
      {bozuk && <BozukUyarisi hata={bozuk} acildi={() => { setBozuk(undefined); setHata('Yedek açıldı. Yeniden giriş yapın.') }} />}
      <p>Bu kullanıcının saklı anahtarı bulunamadı. Dosya anahtarını bir kez yazın.</p>
      <label className="alan">Dosya anahtarı <input name="anahtar" value={anahtar} onChange={e => setAnahtar(e.target.value)} required data-odak autoComplete="off" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" /></label>
      {hata && <p className="uyari" role="alert">{hata}</p>}
      <button className="kaydet" disabled={suruyor}>{suruyor ? 'Açılıyor…' : 'Giriş yap'}</button>
    </form>
  )
}

/** Yedek dosyasından yeni bir kullanıcı açar. */
function YedektenAc({ gir, sifreliAcildi }: { gir: (o: Oturum) => void; sifreliAcildi: (y: { oturum: Oturum; kurtarma: string }) => void }) {
  const [dosya, setDosya] = useState<File>()
  const [sir, setSir] = useState('')
  const [parola, setParola] = useState('')
  const [tekrar, setTekrar] = useState('')
  /** Parolalı kullanıcının yedeği anahtarla açıldıysa yeni parola istenir. */
  const [parolaGerek, setParolaGerek] = useState(false)
  const [hata, setHata] = useState('')
  const [suruyor, setSuruyor] = useState(false)
  const sifirla = () => { setParolaGerek(false); setHata('') }

  return (
    <form className="giris-formu" onSubmit={async e => {
      e.preventDefault()
      if (!dosya) return
      setSuruyor(true)
      setHata('')
      try {
        const yedek = await yedekAc(new Uint8Array(await dosya.arrayBuffer()), [sir])
        if (yedek === 'gecersiz') setHata('Bu dosya geçerli bir Not Defteri yedeği değil.')
        else if (yedek === 'sir') setHata(sir ? 'Anahtar ya da parola yanlış.' : 'Bu yedek şifreli; dosya anahtarını ya da parolayı yazın.')
        else if (yedek.parolali && !yedek.parola && !parolaGerek) setParolaGerek(true)
        else {
          const yeniParola = yedek.parolali ? yedek.parola ?? parola : undefined
          const eksik = yedek.parolali && !yedek.parola ? parolaHatasi(parola, tekrar) : ''
          if (eksik) setHata(eksik)
          else {
            const sonuc = await profilYukle(yedek, yeniParola)
            // Yedeğin anahtarı aynen geçerlidir; yeni anahtar verilmiş gibi yeniden gösterilmez
            return yedek.kurtarma ? gir(sonuc.oturum) : sifreliAcildi(sonuc)
          }
        }
      } catch (e) {
        setHata(`Yedek yüklenemedi: ${mesaj(e)}`)
      }
      setSuruyor(false)
    }}>
      <p className="ipucu">Yedek dosyasındaki tüm veriler yeni bir kullanıcı olarak açılır; listedeki kullanıcılar değişmez.</p>
      <label className="alan">Yedek dosyası (.zip ya da .json) <input name="yedek-dosyasi" type="file" accept=".zip,.json" required onChange={e => { setDosya(e.target.files?.[0]); sifirla() }} /></label>
      <label className="alan">Dosya anahtarı ya da parola <ParolaAlani name="yedek-parola" value={sir} onChange={e => { setSir(e.target.value); sifirla() }} autoComplete="off" /></label>
      {parolaGerek && (
        <>
          <p>Bu yedek parolalı bir kullanıcıya ait. Yeni parola belirleyin.</p>
          <label className="alan">Yeni parola <ParolaAlani name="yeni-parola" value={parola} onChange={e => setParola(e.target.value)} data-odak autoComplete="new-password" /></label>
          <label className="alan">Yeni parola (tekrar) <ParolaAlani name="parola-tekrar" value={tekrar} onChange={e => setTekrar(e.target.value)} autoComplete="new-password" /></label>
          <ParolaOlcutleri parola={parola} tekrar={tekrar} />
        </>
      )}
      {hata && <p className="uyari" role="alert">{hata}</p>}
      <button className="kaydet" disabled={!dosya || suruyor}>{suruyor ? 'Açılıyor…' : 'Yedeği aç'}</button>
    </form>
  )
}

function SilmeOnayi({ profil, sil }: { profil: Profil; sil: (parola: string) => Promise<boolean> }) {
  const [parola, setParola] = useState('')
  const [hata, setHata] = useState('')
  const [suruyor, setSuruyor] = useState(false)
  return (
    <form className="giris-formu" onSubmit={async e => {
      e.preventDefault()
      setSuruyor(true)
      setHata('')
      try {
        if (!await sil(parola)) setHata('Parola yanlış. Kullanıcı silinmedi.')
      } catch (e) {
        setHata(mesaj(e))
      }
      setSuruyor(false)
    }}>
      <p><strong>{profil.ad}</strong> parolalı bir kullanıcı. Silmek için parolasını yazın.</p>
      <p className="uyari">Kullanıcının tüm dersleri, sınıfları ve notları silinir. Bu işlem geri alınamaz.</p>
      <label className="alan">Parola <ParolaAlani name="parola" value={parola} onChange={e => setParola(e.target.value)} required data-odak autoComplete="off" /></label>
      <p className="ipucu">Parolanızı unuttuysanız aynı kutuya kurtarma anahtarını yazabilirsiniz.</p>
      {hata && <p className="uyari" role="alert">{hata}</p>}
      <button className="tehlike" disabled={suruyor}>{suruyor ? 'Denetleniyor…' : 'Kullanıcıyı sil'}</button>
    </form>
  )
}

/** Bellek düzgün çıkarılmadığında veri dosyası okunamaz; varsa son sağlam günlük yedekten açılır. */
function BozukUyarisi({ hata, acildi }: { hata: BozukDosya; acildi: () => void }) {
  const [sorun, setSorun] = useState('')
  const [suruyor, setSuruyor] = useState(false)
  const zaman = hata.yedek?.toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' })
  return (
    <div className="giris-formu" role="alert">
      <p className="uyari">Veri dosyası okunamıyor. Bellek “güvenle kaldır” denmeden çıkarılmış olabilir.</p>
      {zaman ? (
        <>
          <p className="ipucu">
            Program her gün ilk değişiklikten önce bir yedek alır. Veriler <strong>{zaman}</strong> tarihindeki hâliyle açılabilir;
            o andan sonra yapılan değişiklikler geri gelmez. Okunamayan dosya, taşınabilirse veri klasöründeki "bozuk" klasöründe saklanır.
          </p>
          {sorun && <p className="uyari">{sorun}</p>}
          <button type="button" className="kaydet" disabled={suruyor} onClick={async () => {
            setSuruyor(true)
            setSorun('')
            try {
              await yedektenAc(hata.ad)
              acildi()
            } catch (e) {
              setSorun(`Yedekten açılamadı: ${mesaj(e)}`)
              setSuruyor(false)
            }
          }}>{suruyor ? 'Açılıyor…' : 'Yedekten aç'}</button>
        </>
      ) : (
        <p className="ipucu">
          Okunabilen bir günlük yedek bulunamadı. Elinizde bir yedek dosyası varsa giriş ekranındaki "Yedekten oturum aç / kurtar" ile açabilirsiniz.
        </p>
      )}
    </div>
  )
}
