import { useState } from 'react'
import { girisYap, oku, profilEkle, profiller, profilSil } from './depo'
import { Simge } from './Simge'

const sade = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleUpperCase('tr')
const basHarfler = (ad: string) => ad.trim().split(/\s+/).slice(0, 2).map(k => k[0]).join('').toLocaleUpperCase('tr')
const zaman = (t: number) =>
  t ? `Son giriş: ${new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Bu tarayıcıdaki mevcut veriler'

const listeOku = () => profiller().map(p => {
  const { ogretmen, okul } = oku(p.id).ayarlar
  return { ...p, ad: ogretmen || 'Adsız öğretmen', okul }
})

export function Giris({ gir }: { gir: (profilId: string) => void }) {
  const [liste, setListe] = useState(listeOku)
  const [ad, setAd] = useState('')
  const [okul, setOkul] = useState('')
  const ayni = liste.some(p => sade(p.ad) === sade(ad) && sade(p.okul) === sade(okul))

  return (
    <div className="giris">
      <section className="giris-liste" aria-labelledby="onceki">
        <strong className="marka"><span><Simge ad="defter" /></span>Not Defteri</strong>
        <h2 id="onceki">Daha önce giriş yapanlar</h2>
        {liste.length === 0 && <p>Bu bilgisayarda henüz giriş yapan yok.</p>}
        <ul>
          {liste.map(p => (
            <li key={p.id}>
              <button className="kisi" onClick={() => { girisYap(p.id); gir(p.id) }}>
                <span className="avatar" aria-hidden="true">{basHarfler(p.ad)}</span>
                <span><strong>{p.ad}</strong>{p.okul && <small>{p.okul}</small>}<small>{zaman(p.sonGiris)}</small></span>
              </button>
              <button className="kaldir" aria-label={`${p.ad} profilini sil`} title="Profili sil" onClick={() => {
                if (!confirm(`${p.ad} profili ile bu tarayıcıdaki tüm dersleri, sınıfları ve notları silinsin mi? Bu işlem geri alınamaz.`)) return
                profilSil(p.id)
                setListe(listeOku())
              }}><Simge ad="sil" /></button>
            </li>
          ))}
        </ul>
      </section>

      <main className="giris-form">
        <form className="kart dolgu" onSubmit={e => {
          e.preventDefault()
          if (ad.trim() && !ayni) gir(profilEkle(ad.trim(), okul.trim()))
        }}>
          <h1>Hoş geldiniz</h1>
          <p className="ipucu">
            {liste.length ? 'Adınız listede varsa üzerine tıklayın. İlk kez giriyorsanız aşağıyı doldurun.' : 'Başlamak için adınızı yazın.'}
          </p>
          <label className="alan">Ad Soyad <input value={ad} onChange={e => setAd(e.target.value)} required autoFocus autoComplete="off" /></label>
          <label className="alan">Okul adı (isteğe bağlı) <input value={okul} onChange={e => setOkul(e.target.value)} autoComplete="off" /></label>
          {ayni && <p className="uyari">Bu adla bir profil var; listeden seçin.</p>}
          <button className="kaydet" disabled={!ad.trim() || ayni}>Giriş yap</button>
          <p className="deneme-notu">
            <Simge ad="uyari" /> Deneme sürümü: şifre yoktur, bu bilgisayarı kullanan herkes listedeki profilleri açabilir.
            Veriler yalnız bu tarayıcıda saklanır; gerçek öğrenci bilgisi girmeyin.
          </p>
        </form>
      </main>
    </div>
  )
}
