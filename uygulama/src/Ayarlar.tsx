import { useState } from 'react'
import { Araclar, SayfaBasligi, YerlerBaglami } from './arayuz'
import { denemeVerisi } from './deneme'
import { bosVeri, type Veri } from './model'
import type { Degistir } from './ortak'
import { ayrilabilir, useTaslak } from './taslak'

const ALANLAR = [['okul', 'Okul adı'], ['ogretmen', 'Öğretmen adı'], ['mudur', 'Müdür adı']] as const

export function Ayarlar({ veri, degistir, yukle }: { veri: Veri; degistir: Degistir; yukle: (v: Veri) => void }) {
  const t = useTaslak(veri.ayarlar, ayarlar => degistir(v => void (v.ayarlar = ayarlar)))
  const [durum, setDurum] = useState<HTMLElement | null>(null)
  const [araclar, setAraclar] = useState<HTMLElement | null>(null)
  return (
    <div className="dar">
      <SayfaBasligi baslik="Ayarlar" aciklama="Çıktılarda görünen bilgiler ve deneme verisi">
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
          <div><strong>Deneme verisi</strong><p className="ipucu">Mevcut verilerin yerine uydurma örnek veri yükler.</p></div>
          <button onClick={() => ayrilabilir() && confirm('Mevcut veriler silinip deneme verisi yüklensin mi?') && yukle(denemeVerisi())}>
            Deneme verisi yükle
          </button>
        </div>
        <div className="satir ara cizgili">
          <div><strong>Tarayıcı verilerini sil</strong><p className="ipucu">Tüm dersler, sınıflar ve notlar silinir.</p></div>
          <button className="tehlike" onClick={() => ayrilabilir() && confirm('Tüm veriler silinsin mi?') && yukle(bosVeri())}>Tümünü sil</button>
        </div>
      </section>
    </div>
  )
}
