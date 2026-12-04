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
import { sifreCoz, sifreliMi, type Kilit } from './sifre'
import { yedekCoz } from './yedek'
import { yedekIndir } from './yedekIndir'
import { tarihMetni } from './yil'

const ALANLAR = [['okul', 'Okul adı'], ['ogretmen', 'Öğretmen adı'], ['mudur', 'Müdür adı']] as const

export function Ayarlar({ veri, degistir, yukle, kilit }: { veri: Veri; degistir: Degistir; yukle: (v: Veri) => void; kilit?: Kilit }) {
  const t = useTaslak(veri.ayarlar, ayarlar => degistir(v => void (v.ayarlar = ayarlar)))
  const [durum, setDurum] = useState<HTMLElement | null>(null)
  const [araclar, setAraclar] = useState<HTMLElement | null>(null)
  const adiKoru = (yeni: Veri): Veri => ({
    ...yeni,
    ayarlar: { ...yeni.ayarlar, ogretmen: veri.ayarlar.ogretmen || yeni.ayarlar.ogretmen, okul: veri.ayarlar.okul || yeni.ayarlar.okul },
  })
  const [sonuc, setSonuc] = useState<{ tamam: boolean; metin: string }>()

  const [sifreli, setSifreli] = useState<string>()
  const [parola, setParola] = useState('')

  async function yedekle() {
    if (t.degisti) return alert('Yedeklemeden önce ayarları kaydedin ya da değişiklikleri geri alın.')
    setSonuc({ tamam: true, metin: `✓ Yedek indirildi: ${await yedekIndir(veri, kilit)}` })
  }

  async function geriYukle(dosya: File) {
    setSonuc(undefined)
    setSifreli(undefined)
    const metin = await dosya.text()
    if (!sifreliMi(metin)) return uygula(metin)
    setParola('')
    setSifreli(metin)
  }

  /** Şifreli yedek, alındığı sıradaki parola ya da kurtarma anahtarıyla açılır. */
  async function sifreliYukle() {
    const acilan = await sifreCoz(sifreli!, 'parola', parola) ?? await sifreCoz(sifreli!, 'kurtarma', parola)
    if (!acilan) return setSonuc({ tamam: false, metin: 'Parola ya da kurtarma anahtarı yanlış. Veriler değiştirilmedi.' })
    setSonuc(undefined)
    setSifreli(undefined)
    uygula(acilan.metin)
  }

  function uygula(metin: string) {
    const yedek = yedekCoz(metin)
    if (!yedek) return setSonuc({ tamam: false, metin: 'Bu dosya geçerli bir Not Defteri yedeği değil. Veriler değiştirilmedi.' })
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
          <div><strong>Yedekle</strong><p className="ipucu">Tüm sınıflar, dersler ve notlar bir dosyaya indirilir. İsterseniz bu dosyayı kendi bulut alanınıza yükleyin.</p></div>
          <button className="kaydet" onClick={() => void yedekle()}><Simge ad="indir" /> Yedeği indir</button>
        </div>
        <div className="satir ara cizgili">
          <div><strong>Geri yükle</strong><p className="ipucu">Yedek dosyasındaki veriler bu profildekilerin yerine geçer.</p></div>
          <label className="dosya-dugmesi">
            <Simge ad="yukle" /> Yedek dosyası seç
            <input type="file" accept=".json,application/json" onChange={e => {
              const dosya = e.target.files?.[0]
              e.target.value = ''
              if (dosya) void geriYukle(dosya)
            }} />
          </label>
        </div>
        {sifreli && (
          <form className="satir" onSubmit={e => { e.preventDefault(); void sifreliYukle() }}>
            <label className="alan">Yedek şifreli: parolası ya da kurtarma anahtarı <input type="password" value={parola} onChange={e => setParola(e.target.value)} required autoFocus autoComplete="off" /></label>
            <button className="kaydet">Yedeği aç</button>
            <button type="button" onClick={() => setSifreli(undefined)}>Vazgeç</button>
          </form>
        )}
        {sonuc && <p role="status" className={sonuc.tamam ? 'tamam' : 'uyari'}>{sonuc.metin}</p>}
        <p className="ipucu">{kilit ? 'Yedek dosyası parolanızla şifrelidir; o yedeği açarken alındığı sıradaki parola istenir.' : 'Yedek dosyası şifresizdir ve öğrenci bilgisi içerir; ortak bilgisayarda ve korumasız bulut alanında bırakmayın.'}</p>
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
