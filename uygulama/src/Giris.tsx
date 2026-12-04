import { useEffect, useState } from 'react'
import { girisYap, kurtarmaylaGir, parolaylaGir, profilEkle, profiller, profilSil, type Oturum, type Profil } from './depo'
import { kasa } from './kasa'
import { EN_KISA_PAROLA } from './sifre'
import { Simge } from './Simge'

const sade = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleUpperCase('tr')
const basHarfler = (ad: string) => ad.trim().split(/\s+/).slice(0, 2).map(k => k[0]).join('').toLocaleUpperCase('tr')
const zaman = (t: number) =>
  t ? `Son giriş: ${new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Bu tarayıcıdaki mevcut veriler'
const mesaj = (e: unknown) => (e instanceof Error ? e.message : String(e))

const parolaHatasi = (parola: string, tekrar: string) =>
  parola.length < EN_KISA_PAROLA ? `Parola en az ${EN_KISA_PAROLA} karakter olmalı.` : parola !== tekrar ? 'Parolalar aynı değil.' : ''

export function Giris({ gir, kapat }: { gir: (o: Oturum) => void; kapat?: () => void }) {
  const [liste, setListe] = useState<Profil[]>()
  const [okunamadi, setOkunamadi] = useState('')
  const [secili, setSecili] = useState<Profil>()
  const [silinecek, setSilinecek] = useState<Profil>()
  const [yeni, setYeni] = useState<{ oturum: Oturum; kurtarma: string }>()
  const yenile = () => profiller().then(setListe, e => setOkunamadi(mesaj(e)))
  useEffect(() => void yenile(), [])

  async function sec(p: Profil) {
    setSilinecek(undefined)
    if (p.sifreli) return setSecili(p)
    try {
      gir(await girisYap(p.id))
    } catch (e) {
      alert(mesaj(e))
    }
  }

  const onayla = (p: Profil) => confirm(`${p.ad} kullanıcısı ve tüm dersleri, sınıfları, notları silinsin mi? Bu işlem geri alınamaz.`)
  /** false: parola yanlış. */
  async function sil(p: Profil, parola?: string) {
    if (!await profilSil(p.id, parola)) return false
    setSecili(undefined)
    setSilinecek(undefined)
    await yenile()
    return true
  }

  return (
    <div className="giris">
      <section className="giris-liste" aria-labelledby="onceki">
        <strong className="marka"><span><Simge ad="defter" /></span>Not Defteri</strong>
        <h2 id="onceki">Kayıtlı kullanıcılar</h2>
        {liste?.length === 0 && <p>Henüz kayıtlı kullanıcı yok.</p>}
        <ul>
          {liste?.map(p => (
            <li key={p.id}>
              <button className="kisi" aria-current={secili?.id === p.id || undefined} onClick={() => void sec(p)}>
                <span className="avatar" aria-hidden="true">{basHarfler(p.ad)}</span>
                <span>
                  <strong>{p.sifreli && <><Simge ad="kilit" /> </>}{p.ad}</strong>
                  {p.okul && <small>{p.okul}</small>}
                  <small>{p.sifreli ? 'Parolalı · ' : ''}{zaman(p.sonGiris)}</small>
                </span>
              </button>
              <button className="kaldir" aria-label={`${p.ad} profilini sil`} title="Kullanıcıyı sil" onClick={() => {
                // Parolalı kullanıcı, başkası kazara silmesin diye önce parolasını ister
                if (p.sifreli) return setSilinecek(p)
                if (onayla(p)) void sil(p).catch(e => alert(mesaj(e)))
              }}><Simge ad="sil" /></button>
            </li>
          ))}
        </ul>
        {kapat && <button className="programi-kapat" onClick={kapat}><Simge ad="kapat" /> Uygulamayı kapat</button>}
      </section>

      <main className="giris-form">
        {okunamadi ? (
          <section className="kart dolgu" role="alert">
            <h1>Kayıtlar okunamadı</h1>
            <p className="uyari">{okunamadi}</p>
            <p className="ipucu">Hiçbir dosya değiştirilmedi. Sayfayı yenileyin; sürerse programı kapatıp yeniden açın.</p>
          </section>
        ) : !liste ? null : yeni ? (
          <Kurtarma kurtarma={yeni.kurtarma} devam={() => gir(yeni.oturum)} />
        ) : silinecek ? (
          <SilmeOnayi key={silinecek.id} profil={silinecek} sil={parola => sil(silinecek, parola)} vazgec={() => setSilinecek(undefined)} />
        ) : secili ? (
          <ParolaGirisi key={secili.id} profil={secili} gir={gir} vazgec={() => setSecili(undefined)} />
        ) : (
          <YeniKullanici liste={liste} gir={gir} sifreliAcildi={setYeni} />
        )}
      </main>
    </div>
  )
}

function YeniKullanici({ liste, gir, sifreliAcildi }: { liste: Profil[]; gir: (o: Oturum) => void; sifreliAcildi: (y: { oturum: Oturum; kurtarma: string }) => void }) {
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
  const hazir = !!ad.trim() && !ayni && sifreli !== undefined && !hata && !suruyor

  return (
    <form className="kart dolgu" onSubmit={async e => {
      e.preventDefault()
      if (!hazir) return
      setSuruyor(true)
      try {
        const { oturum, kurtarma } = await profilEkle(ad.trim(), okul.trim(), sifreli ? parola : undefined)
        if (kurtarma) sifreliAcildi({ oturum, kurtarma })
        else gir(oturum)
      } catch (e) {
        alert(`Kullanıcı kaydedilemedi: ${mesaj(e)}`)
        setSuruyor(false)
      }
    }}>
      <h1>Yeni kullanıcı</h1>
      <p className="ipucu">{liste.length ? 'Adınız listede varsa üzerine tıklayın. İlk kez giriyorsanız aşağıyı doldurun.' : 'Başlamak için adınızı yazın.'}</p>
      <label className="alan">Ad Soyad <input value={ad} onChange={e => setAd(e.target.value)} required autoFocus autoComplete="off" /></label>
      <label className="alan">Okul adı (isteğe bağlı) <input value={okul} onChange={e => setOkul(e.target.value)} autoComplete="off" /></label>
      <fieldset className="giris-bicimi">
        <legend>Giriş biçimi</legend>
        <label className="secim-satiri">
          <input type="radio" name="bicim" checked={sifreli === true} disabled={!sifrelenebilir} onChange={() => setSifreli(true)} />
          <span><strong>Parolalı (şifreli)</strong><small>Veriler şifrelenir; parola bilinmeden açılamaz.</small></span>
        </label>
        <label className="secim-satiri">
          <input type="radio" name="bicim" checked={sifreli === false} onChange={() => setSifreli(false)} />
          <span><strong>Parolasız (şifresiz)</strong><small>Tek tıkla girilir; dosyaya erişen herkes verileri okuyabilir.</small></span>
        </label>
      </fieldset>
      {sifreli && (
        <>
          <label className="alan">Parola <input type="password" value={parola} onChange={e => setParola(e.target.value)} autoComplete="new-password" /></label>
          <label className="alan">Parola (tekrar) <input type="password" value={tekrar} onChange={e => setTekrar(e.target.value)} autoComplete="new-password" /></label>
          {hata && (parola || tekrar) && <p className="ipucu">{hata}</p>}
        </>
      )}
      {ayni && <p className="uyari">Bu adla bir kullanıcı var; listeden seçin.</p>}
      <button className="kaydet" disabled={!hazir}>{suruyor ? 'Oluşturuluyor…' : 'Kullanıcı oluştur'}</button>
      <p className="deneme-notu">
        <Simge ad="uyari" /> {kasa.dosyada ? 'Veriler programın yanındaki "veri" klasöründe saklanır.' : 'Deneme sürümü: veriler yalnız bu tarayıcıda saklanır.'}
      </p>
    </form>
  )
}

function Kurtarma({ kurtarma, devam }: { kurtarma: string; devam: () => void }) {
  const [yazildi, setYazildi] = useState(false)
  return (
    <section className="kart dolgu">
      <h1>Kurtarma anahtarınız</h1>
      <p>Parolanızı unutursanız verilerinize yalnız bu anahtarla ulaşabilirsiniz. <strong>Bir daha gösterilmeyecek.</strong></p>
      <p className="kurtarma-anahtari">{kurtarma}</p>
      <p className="uyari">Kâğıda yazın ve bellekten ayrı bir yerde saklayın. Parola ve bu anahtar birlikte kaybolursa veriler açılamaz.</p>
      <label className="secim-satiri"><input type="checkbox" checked={yazildi} onChange={e => setYazildi(e.target.checked)} /> Anahtarı yazıp sakladım</label>
      <button className="kaydet" disabled={!yazildi} onClick={devam}>Devam et</button>
    </section>
  )
}

function ParolaGirisi({ profil, gir, vazgec }: { profil: Profil; gir: (o: Oturum) => void; vazgec: () => void }) {
  const [unuttum, setUnuttum] = useState(false)
  const [parola, setParola] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [kurtarma, setKurtarma] = useState('')
  const [hata, setHata] = useState('')
  const [suruyor, setSuruyor] = useState(false)

  return (
    <form className="kart dolgu" onSubmit={async e => {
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
        setHata(mesaj(e))
      }
      setSuruyor(false)
    }}>
      <h1>{profil.ad}</h1>
      {unuttum && (
        <label className="alan">Kurtarma anahtarı <input value={kurtarma} onChange={e => setKurtarma(e.target.value)} required autoFocus autoComplete="off" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" /></label>
      )}
      <label className="alan">{unuttum ? 'Yeni parola' : 'Parola'}
        <input type="password" value={parola} onChange={e => setParola(e.target.value)} required autoFocus={!unuttum} autoComplete={unuttum ? 'new-password' : 'current-password'} />
      </label>
      {unuttum && <label className="alan">Yeni parola (tekrar) <input type="password" value={tekrar} onChange={e => setTekrar(e.target.value)} required autoComplete="new-password" /></label>}
      {hata && <p className="uyari" role="alert">{hata}</p>}
      <button className="kaydet" disabled={suruyor}>{suruyor ? 'Açılıyor…' : unuttum ? 'Parolayı yenile ve gir' : 'Giriş yap'}</button>
      <div className="satir">
        <button type="button" onClick={vazgec}>Vazgeç</button>
        <button type="button" onClick={() => { setUnuttum(!unuttum); setParola(''); setTekrar(''); setHata('') }}>{unuttum ? 'Parola ile gir' : 'Parolamı unuttum'}</button>
      </div>
    </form>
  )
}

function SilmeOnayi({ profil, sil, vazgec }: { profil: Profil; sil: (parola: string) => Promise<boolean>; vazgec: () => void }) {
  const [parola, setParola] = useState('')
  const [hata, setHata] = useState('')
  const [suruyor, setSuruyor] = useState(false)
  return (
    <form className="kart dolgu" onSubmit={async e => {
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
      <h1>Kullanıcıyı sil</h1>
      <p><strong>{profil.ad}</strong> parolalı bir kullanıcı. Silmek için parolasını yazın.</p>
      <p className="uyari">Kullanıcının tüm dersleri, sınıfları ve notları silinir. Bu işlem geri alınamaz.</p>
      <label className="alan">Parola <input type="password" value={parola} onChange={e => setParola(e.target.value)} required autoFocus autoComplete="off" /></label>
      <p className="ipucu">Parolanızı unuttuysanız aynı kutuya kurtarma anahtarını yazabilirsiniz.</p>
      {hata && <p className="uyari" role="alert">{hata}</p>}
      <button className="tehlike" disabled={suruyor}>{suruyor ? 'Denetleniyor…' : 'Kullanıcıyı sil'}</button>
      <button type="button" onClick={vazgec}>Vazgeç</button>
    </form>
  )
}
