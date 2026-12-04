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
import { yedekAdi, yedekCoz, yedekMetni } from './yedek'
import { tarihMetni } from './yil'

const ALANLAR = [['okul', 'Okul adı'], ['ogretmen', 'Öğretmen adı'], ['mudur', 'Müdür adı']] as const

export function Ayarlar({ veri, degistir, yukle }: { veri: Veri; degistir: Degistir; yukle: (v: Veri) => void }) {
  const t = useTaslak(veri.ayarlar, ayarlar => degistir(v => void (v.ayarlar = ayarlar)))
  const [durum, setDurum] = useState<HTMLElement | null>(null)
  const [araclar, setAraclar] = useState<HTMLElement | null>(null)
  const adiKoru = (yeni: Veri): Veri => ({
    ...yeni,
    ayarlar: { ...yeni.ayarlar, ogretmen: veri.ayarlar.ogretmen || yeni.ayarlar.ogretmen, okul: veri.ayarlar.okul || yeni.ayarlar.okul },
  })
  const [sonuc, setSonuc] = useState<{ tamam: boolean; metin: string }>()

  function yedekle() {
    if (t.degisti) return alert('Yedeklemeden önce ayarları kaydedin ya da değişiklikleri geri alın.')
    const adres = URL.createObjectURL(new Blob([yedekMetni(veri)], { type: 'application/json' }))
    const bag = document.createElement('a')
    bag.href = adres
    bag.download = yedekAdi(veri)
    bag.click()
    // İndirme başlamadan adres geri alınmasın
    setTimeout(() => URL.revokeObjectURL(adres), 1000)
    setSonuc({ tamam: true, metin: `✓ Yedek indirildi: ${bag.download}` })
  }

  async function geriYukle(dosya: File) {
    setSonuc(undefined)
    const yedek = yedekCoz(await dosya.text())
    if (!yedek) return setSonuc({ tamam: false, metin: 'Bu dosya geçerli bir Not Defteri yedeği değil. Veriler değiştirilmedi.' })
    const { ayarlar, siniflar, dersler } = yedek.veri
    if (!ayrilabilir() || !confirm(
      `Yedek: ${ayarlar.ogretmen || 'Adsız öğretmen'}${yedek.tarih && `, ${tarihMetni(yedek.tarih)}`}, ${siniflar.length} sınıf, ${dersler.length} ders.\n\n` +
      'Bu profildeki mevcut tüm veriler silinip yedek yüklensin mi?')) return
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
          <div><strong>Yedekle</strong><p className="ipucu">Tüm sınıflar, dersler ve notlar bir dosyaya indirilir.</p></div>
          <button className="kaydet" onClick={yedekle}><Simge ad="indir" /> Yedeği indir</button>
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
        {sonuc && <p role="status" className={sonuc.tamam ? 'tamam' : 'uyari'}>{sonuc.metin}</p>}
        <p className="ipucu">Yedek dosyası şifresizdir ve öğrenci bilgisi içerir; ortak bilgisayarda bırakmayın.</p>
      </section>
      <section className="kart dolgu">
        <div className="satir ara">
          <div><strong>Deneme verisi</strong><p className="ipucu">Mevcut verilerin yerine uydurma örnek veri yükler.</p></div>
          <button onClick={() => ayrilabilir() && confirm('Mevcut veriler silinip deneme verisi yüklensin mi?') && yukle(adiKoru(denemeVerisi()))}>
            Deneme verisi yükle
          </button>
        </div>
        <div className="satir ara cizgili">
          <div><strong>Tarayıcı verilerini sil</strong><p className="ipucu">Tüm dersler, sınıflar ve notlar silinir.</p></div>
          <button className="tehlike" onClick={() => ayrilabilir() && confirm('Tüm veriler silinsin mi?') && yukle({ ...bosVeri(), ayarlar: veri.ayarlar })}>Tümünü sil</button>
        </div>
      </section>
    </div>
  )
}
