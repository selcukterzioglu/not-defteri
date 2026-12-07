// Yeni sürüm penceresi (ilerleme çubuklarıyla) ve Ayarlar'daki "Güncelleme" bölümü.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { aralikSec, bilgiAl, denetle, ilerlemeAl, kur, yazmaBitsin, yenidenBaslat, type Aralik, type Bilgi, type Ilerleme, type Yayin } from './guncelle'
import { baslaticiIstegi } from './kasa'
import { bilgiVer } from './ileti'
import { kaydedilmemisVar } from './taslak'
import { Simge } from './Simge'

// Pencerede gösterilen sürüm; hem açılış denetimi hem Ayarlar açar
let onerilen: Yayin | null = null
const dinleyenler = new Set<() => void>()
function oner(yayin: Yayin | null) {
  onerilen = yayin
  dinleyenler.forEach(d => d())
}
const dinle = (d: () => void) => {
  dinleyenler.add(d)
  return () => void dinleyenler.delete(d)
}

export function GuncellemePenceresi() {
  const yayin = useSyncExternalStore(dinle, () => onerilen)
  // İnternet yoksa ya da denetlenemezse program sessizce açılır
  useEffect(() => {
    if (baslaticiIstegi()) void denetle().then(b => { if (b.yeni) oner(b.yeni) }, () => {})
  }, [])
  return yayin ? <Kurulum yayin={yayin} /> : null
}

const megabayt = (n: number) => `${(n / 1024 / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`

function Cubuk({ ad, oran, ayrinti }: { ad: string; oran: number; ayrinti?: string }) {
  return (
    <label className="guncelleme-adimi">
      <span className="satir ara"><span>{ad}</span><small>{ayrinti ?? `%${Math.round(oran * 100)}`}</small></span>
      <progress max={1} value={oran} />
    </label>
  )
}

function Kurulum({ yayin }: { yayin: Yayin }) {
  const pencere = useRef<HTMLDialogElement>(null)
  const [durum, setDurum] = useState<Ilerleme>()
  const suruyor = !!durum && durum.asama !== 'hata'
  useEffect(() => { if (!pencere.current!.open) pencere.current!.showModal() }, [])

  async function baslat() {
    if (kaydedilmemisVar()) return bilgiVer('Kaydedilmemiş değişiklikler var. Önce kaydedin, sonra güncelleyin.')
    if (!await yazmaBitsin()) return bilgiVer('Son değişiklikler kaydedilemedi. Güncellemeden önce yedek indirin.')
    setDurum({ asama: 'indiriliyor', yapilan: 0, toplam: yayin.boyut })
    try {
      await kur()
      for (;;) {
        const i = await ilerlemeAl()
        setDurum(i)
        if (i.asama === 'hata') return
        if (i.asama === 'bitti') break
        await new Promise(c => setTimeout(c, 200))
      }
      // Çubukların dolduğu görülsün
      await new Promise(c => setTimeout(c, 1200))
      await yenidenBaslat()
      window.close()
    } catch {
      setDurum({ asama: 'hata', yapilan: 0, toplam: 0, hata: 'programa erişilemedi. Programı kapatıp yeniden açın' })
    }
  }

  const asama = durum?.asama
  const oran = durum && durum.toplam ? Math.min(1, durum.yapilan / durum.toplam) : 0
  const indirme = asama === 'indiriliyor' ? oran : 1
  const kopyalama = asama === 'bitti' ? 1 : asama === 'kopyalaniyor' ? oran : 0
  return (
    <dialog ref={pencere} className="pencere" aria-labelledby="guncelleme-basligi"
      onCancel={e => { if (suruyor) e.preventDefault() }}
      // Esc'ye art arda basmak süren güncellemenin penceresini kapatmasın
      onClose={() => { if (suruyor) pencere.current!.showModal(); else oner(null) }}>
      <div className="pencere-ic">
        <header><div><h2 id="guncelleme-basligi">Yeni sürüm: {yayin.surum}</h2><small>Kullandığınız sürüm {__SURUM__}</small></div></header>
        <div className="pencere-govde">
          {!suruyor && <p>İndirme boyutu {megabayt(yayin.boyut)}. Güncelleme bitince program yeniden açılır; verileriniz olduğu gibi kalır.</p>}
          {suruyor && (
            <>
              <Cubuk ad="İndiriliyor" oran={indirme} ayrinti={asama === 'indiriliyor' ? `${megabayt(durum.yapilan)} / ${megabayt(durum.toplam)}` : '✓'} />
              <Cubuk ad="Dosyalar kopyalanıyor" oran={kopyalama} />
              <p role="status" className="ipucu">
                {asama === 'bitti' ? 'Güncellendi. Program yeniden açılıyor; bu pencere kendiliğinden kapanmazsa kapatın.'
                  : `${asama === 'dogrulaniyor' ? 'İndirilen dosya doğrulanıyor. ' : ''}Belleği çıkarmayın, pencereyi kapatmayın.`}
              </p>
            </>
          )}
          {asama === 'hata' && <p className="uyari" role="alert">Güncellenemedi: {durum!.hata}. Programınız eskisi gibi duruyor.</p>}
        </div>
        {!suruyor && (
          <footer>
            <button onClick={() => oner(null)}>Sonra</button>
            <button className="koyu" onClick={() => void baslat()}>{asama === 'hata' ? 'Yeniden dene' : 'Güncelle'}</button>
          </footer>
        )}
      </div>
    </dialog>
  )
}

const ARALIKLAR: [Aralik, string][] = [['acilis', 'Her açılışta'], ['gunluk', 'Günde bir'], ['haftalik', 'Haftada bir'], ['kapali', 'Kapalı']]

export function GuncellemeAyari() {
  const [bilgi, setBilgi] = useState<Bilgi>()
  const [sonuc, setSonuc] = useState<{ tamam: boolean; metin: string }>()
  const [suruyor, setSuruyor] = useState(false)
  // Geliştirme sunucusunda ve sürümsüz derlemede bölüm görünmez
  useEffect(() => { if (baslaticiIstegi()) void bilgiAl().then(setBilgi, () => {}) }, [])
  if (!bilgi) return null

  async function simdi() {
    setSuruyor(true)
    setSonuc(undefined)
    try {
      const b = await denetle(true)
      setBilgi(b)
      if (b.hata) setSonuc({ tamam: false, metin: `Denetlenemedi: ${b.hata}.` })
      else if (b.yeni) oner(b.yeni)
      else setSonuc({ tamam: true, metin: '✓ En yeni sürümü kullanıyorsunuz.' })
    } catch {
      setSonuc({ tamam: false, metin: 'Denetlenemedi: programa erişilemedi.' })
    }
    setSuruyor(false)
  }

  const son = new Date(bilgi.sonDenetim)
  return (
    <section className="kart dolgu">
      <div className="satir ara">
        <div><strong>Güncelleme</strong><p className="ipucu">İnternet varsa yeni sürüm denetlenir; kurmadan önce sorulur.{son.getFullYear() > 2000 && ` Son denetim: ${son.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}.`}</p></div>
        <label className="alan">Denetim sıklığı
          <select value={bilgi.aralik} onChange={e => {
            const aralik = e.target.value as Aralik
            setBilgi({ ...bilgi, aralik })
            void aralikSec(aralik).catch(() => setSonuc({ tamam: false, metin: 'Ayar kaydedilemedi.' }))
          }}>
            {ARALIKLAR.map(([deger, ad]) => <option key={deger} value={deger}>{ad}</option>)}
          </select>
        </label>
      </div>
      <div className="satir cizgili">
        <button disabled={suruyor} onClick={() => void simdi()}><Simge ad="indir" /> {suruyor ? 'Denetleniyor…' : 'Şimdi denetle'}</button>
        {sonuc && <span role="status" className={sonuc.tamam ? 'tamam' : 'uyari'}>{sonuc.metin}</span>}
      </div>
    </section>
  )
}
