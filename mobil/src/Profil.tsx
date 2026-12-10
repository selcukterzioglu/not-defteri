// Öğrenci profili: fotoğraf, derslerdeki durumu ve tarihli notlar (genel, ders içi, disiplin).
import { createContext, useEffect, useRef, useState } from 'react'
import { Kirp } from '@ortak/Kirp'
import { dersAdlari, dersOrtalamalari } from '@ortak/profil'
import { Gozlemler, Ortalamalar } from '@ortak/ProfilBolumleri'
import type { Ogrenci, Veri } from '@ortak/model'
import { kilitliMi } from '@ortak/hesap'
import { bugun, siniftakiler, tarihMetni } from '@ortak/yil'
import { kasa } from './kasa'
import { Onay, Simge, useGeri } from './ortak'

/** Herhangi bir ekrandan öğrencinin profilini açar. */
export const ProfilAc = createContext<(ogrenciId: string) => void>(() => {})

export function Avatar({ ogrenci }: { ogrenci: Ogrenci }) {
  const harfler = ogrenci.ad.split(' ').map(s => s[0]).filter(Boolean)
  return ogrenci.foto
    ? <img className="avatar" src={ogrenci.foto} alt="" />
    : <span className="avatar" aria-hidden="true">{harfler[0]}{harfler.length > 1 ? harfler.at(-1) : ''}</span>
}

export function Profil({ veri, ogrenciId, degistir, etiketDegistir, git, kapat, sil }: {
  veri: Veri; ogrenciId: string; degistir: (islem: (o: Ogrenci) => void) => void; etiketDegistir: (etiketler: string[]) => void
  git: (ogrenciId: string) => void; kapat: () => void
  /** Öğrenciyi ve bu sınıfın derslerindeki notlarını siler. */
  sil: () => void
}) {
  const sinif = veri.siniflar.find(s => s.ogrenciler.some(o => o.id === ogrenciId))
  const ogrenci = sinif?.ogrenciler.find(o => o.id === ogrenciId)
  const yarim = useRef(false)
  const [hata, setHata] = useState('')
  const [kirpilan, setKirpilan] = useState<Blob>()
  const [soru, setSoru] = useState<{ metin: string; evet: string; yanit: (evet: boolean) => void }>()
  const sor = (metin: string, evet: string) => new Promise<boolean>(yanit => setSoru({ metin, evet, yanit }))
  const yanitla = (evet: boolean) => { setSoru(undefined); soru?.yanit(evet) }
  // Fotoğraf hazırlanırken veri değişmiş olabilir: yazma en güncel işlevle yapılır
  const yaz = useRef(degistir)
  yaz.current = degistir

  /** Yazılmakta olan not varken çıkmadan ya da başka öğrenciye geçmeden önce sorulur. */
  const ayril = async (islem: () => void, evet: string) => { if (!yarim.current || await sor('Eklemediğiniz not silinsin mi?', evet)) islem() }
  const geri = () => void ayril(kapat, 'Sil ve çık')
  useGeri(true, geri)
  const [menu, setMenu] = useState(false)
  useGeri(menu, () => setMenu(false))
  useGeri(!!kirpilan, () => setKirpilan(undefined))
  const kamera = useRef<HTMLInputElement>(null)
  const dosya = useRef<HTMLInputElement>(null)
  // Kameranın bıraktığı şifresiz geçici dosyalar tutulmaz
  useEffect(() => () => void kasa.gecicileriSil(), [])

  if (!ogrenci || !sinif) return null
  const { donem, satirlar } = dersOrtalamalari(veri, sinif, ogrenciId)
  const sinifListesi = siniftakiler(sinif)
  const sira = sinifListesi.findIndex(o => o.id === ogrenciId)
  const onceki = sira > 0 ? sinifListesi[sira - 1] : undefined
  const sonraki = sira >= 0 ? sinifListesi[sira + 1] : undefined

  function fotoHatasi(e: unknown) {
    console.error(e)
    setKirpilan(undefined)
    setHata('Fotoğraf okunamadı. Başka bir dosya deneyin.')
  }
  async function fotoSec(secilen: File | undefined) {
    if (!secilen) return
    setHata('')
    try {
      // Belleğe alınır: kameranın şifresiz geçici dosyası kırpma beklemeden silinebilsin
      setKirpilan(new Blob([await secilen.arrayBuffer()], { type: secilen.type }))
    } catch (e) {
      fotoHatasi(e)
    }
    await kasa.gecicileriSil()
  }
  // Seçim alanları menü kapansa da yerinde kalır; yoksa seçilen dosya gelmez
  const secimAlani = (ref: typeof dosya, cek: boolean) => (
    <input ref={ref} type="file" accept="image/*" capture={cek ? 'environment' : undefined} hidden
      onChange={e => { void fotoSec(e.target.files?.[0]); e.target.value = '' }} />
  )
  const sec = (ref: typeof dosya) => { setMenu(false); ref.current?.click() }

  return (
    <div className="tam-ekran" role="dialog" aria-label="Öğrenci profili">
      <header className="ust">
        <button className="yuvarlak" aria-label="Profili kapat" onClick={geri}><Simge ad="kapat" /></button>
        <div><h1>Öğrenci profili</h1></div>
      </header>
      <div className="form profil">
        <div className="profil-karti kimlik-karti">
          <button className="ok" aria-label="Önceki öğrenci" disabled={!onceki} onClick={() => onceki && void ayril(() => git(onceki.id), 'Sil ve geç')}><Simge ad="sol" /></button>
          <button className="foto-dugmesi" aria-label="Fotoğraf seçenekleri" aria-haspopup="menu" onClick={() => setMenu(true)}>
            <Avatar ogrenci={ogrenci} />
            <span className="kamera-rozeti"><Simge ad="kamera" /></span>
          </button>
          <div className="kimlik-yazisi">
            <small>{sinif.ad} · {ogrenci.no}{sira >= 0 && ` · ${sira + 1}/${sinifListesi.length}`}</small>
            <strong>{ogrenci.ad}</strong>
          </div>
          <button className="ok" aria-label="Sonraki öğrenci" disabled={!sonraki} onClick={() => sonraki && void ayril(() => git(sonraki.id), 'Sil ve geç')}><Simge ad="sag" /></button>
          {secimAlani(kamera, true)}
          {secimAlani(dosya, false)}
        </div>
        {hata && <p className="hata" role="alert">{hata}</p>}
        {satirlar.length > 0 && <Ortalamalar donem={donem} satirlar={satirlar} />}
        <Gozlemler gozlemler={ogrenci.gozlemler ?? []} dersler={dersAdlari(veri, sinif)} ozel={veri.etiketler ?? []} yarim={yarim}
          degistir={degistir} ozelDegistir={etiketDegistir} sor={sor} />
        <Bilgiler key={ogrenci.id} veri={veri} ogrenci={ogrenci} degistir={degistir} sor={sor} sil={() => { kapat(); sil() }} />
      </div>
      {menu && (
        <div className="perde" onClick={() => setMenu(false)}>
          <div className="foto-menu" role="menu" onClick={e => e.stopPropagation()}>
            <button role="menuitem" onClick={() => sec(kamera)}>Kameradan çek</button>
            <button role="menuitem" onClick={() => sec(dosya)}>Dosyadan yükle</button>
            {ogrenci.foto && (
              <button role="menuitem" className="tehlike" onClick={() => {
                setMenu(false)
                void sor('Fotoğraf kaldırılsın mı?', 'Kaldır').then(evet => evet && degistir(o => void delete o.foto))
              }}>Fotoğrafı kaldır</button>
            )}
            <button role="menuitem" onClick={() => setMenu(false)}>Vazgeç</button>
          </div>
        </div>
      )}
      {kirpilan && (
        <Kirp dosya={kirpilan} ipucu="Resmi parmağınızla kaydırın, iki parmakla büyütün." hata={fotoHatasi} vazgec={() => setKirpilan(undefined)}
          tamam={foto => { setKirpilan(undefined); yaz.current(o => void (o.foto = foto)) }} />
      )}
      {soru && <Onay metin={soru.metin} evet={soru.evet} onEvet={() => yanitla(true)} onHayir={() => yanitla(false)} />}
    </div>
  )
}

/** Okul numarası, ad, BEP, ayrıldı işareti ve yanlış eklenen kaydı silme. */
function Bilgiler({ veri, ogrenci, degistir, sor, sil }: {
  veri: Veri; ogrenci: Ogrenci; degistir: (islem: (o: Ogrenci) => void) => void; sor: (metin: string, evet: string) => Promise<boolean>; sil: () => void
}) {
  const sinif = veri.siniflar.find(s => s.ogrenciler.some(o => o.id === ogrenci.id))!
  const [form, setForm] = useState<{ no: string; ad: string }>()
  // Salt okunur dersi olan sınıftan öğrenci silinemez: notları da silinirdi
  const kilitliSinif = veri.dersler.some(d => d.sinifId === sinif.id && kilitliMi(veri.dersler, d))
  const no = Number(form?.no)
  const cakisan = sinif.ogrenciler.some(o => o.id !== ogrenci.id && o.no === no)
  return (
    <details className="profil-karti bilgiler">
      <summary>
        <strong>Öğrenci kaydı</strong>
        <span>{ogrenci.bep && <span className="etiket">BEP</span>}{ogrenci.ayrildi && <span className="etiket">Ayrıldı</span>}</span>
      </summary>
      <div className="bilgi-govde">
      <label className="anahtar-satiri">
        <span><strong>BEP / Kaynaştırma öğrencisi</strong><small>Kazanım bazlı yazılılarda ayrı sorular cevaplar.</small></span>
        <input type="checkbox" role="switch" checked={!!ogrenci.bep} onChange={e => { const b = e.target.checked; degistir(o => void (o.bep = b || undefined)) }} />
      </label>
      {ogrenci.ayrildi ? (
        <div className="satir">
          <div><strong>Ayrıldı</strong><small>{tarihMetni(ogrenci.ayrildi)} · notları saklanır, yeni giriş kapalı</small></div>
          <button onClick={() => degistir(o => void delete o.ayrildi)}>Geri geldi</button>
        </div>
      ) : (
        <button className="genis" onClick={async () => {
          if (await sor(`${ogrenci.ad} okuldan ya da sınıftan ayrıldı olarak işaretlensin mi? Notları saklanır, yeni giriş kapanır.`, 'Ayrıldı')) degistir(o => void (o.ayrildi = bugun()))
        }}>Ayrıldı olarak işaretle</button>
      )}
      {ogrenci.ayrildi && (
        <label className="tarih-satiri">Ayrıldığı tarih
          <input type="date" value={ogrenci.ayrildi} onChange={e => { const t = e.target.value; if (t) degistir(o => void (o.ayrildi = t)) }} />
        </label>
      )}
      {!form ? <button className="genis" onClick={() => setForm({ no: String(ogrenci.no), ad: ogrenci.ad })}>Numara ya da adı düzelt</button> : (
        <form className="yedek-kutusu" onSubmit={e => {
          e.preventDefault()
          degistir(o => { o.no = no; o.ad = form.ad.trim() })
          setForm(undefined)
        }}>
          <label>Okul numarası<input inputMode="numeric" value={form.no} onChange={e => setForm({ ...form, no: e.target.value.replace(/\D/g, '') })} /></label>
          <label>Ad soyad<input value={form.ad} onChange={e => setForm({ ...form, ad: e.target.value })} /></label>
          {cakisan && <p className="hata">Bu numara sınıfta başka öğrencide kayıtlı.</p>}
          <button className="ana genis" disabled={!no || !form.ad.trim() || cakisan}>Kaydet</button>
          <button type="button" className="genis" onClick={() => setForm(undefined)}>Vazgeç</button>
        </form>
      )}
      <button className="genis tehlike" disabled={kilitliSinif} onClick={async () => {
        if (await sor(`${ogrenci.ad} kaydı silinsin mi? Bu sınıfın derslerindeki notları da silinir. Ayrılan öğrenci için "Ayrıldı" kullanın.`, 'Sil')) sil()
      }}>Kaydı sil</button>
      <small>{kilitliSinif ? 'Salt okunur dersi olan sınıftan öğrenci silinemez; "Ayrıldı" kullanın.' : 'Sil yalnız yanlış eklenen kayıt içindir.'}</small>
      </div>
    </details>
  )
}
