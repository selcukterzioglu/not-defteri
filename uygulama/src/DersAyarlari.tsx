import { useEffect, useRef, useState } from 'react'
import { sekmeAcik } from './hesap'
import type { Ders, SecmeliSekme } from './model'
import { Simge } from './Simge'
import { dersGunuNe, GUNLER, gunDegistir, sonDersGunu } from './takvim'
import { bugun, tarihMetni } from './yil'
import { ayrilabilir } from './taslak'

const SECMELI: [SecmeliSekme, string][] = [['devam', 'Devamsızlık'], ['temrinler', 'Temrinler'], ['temizlik', 'Temizlik'], ['kontrol', 'Kontrol Çizelgesi']]

export function DersAyarlari({ ders, kilitli, degistir }: { ders: Ders; kilitli: boolean; degistir: (islem: (d: Ders) => void) => void }) {
  const temrinVerisi = ders.temrinler.length > 0
  const projeVerisi = Object.values(ders.notlar).some(n => n.projeAldi)

  function sekmeSec(sekme: SecmeliSekme, acik: boolean) {
    if (!ayrilabilir()) return
    if (!acik && sekme === 'temrinler' && temrinVerisi &&
      !confirm('Temrinler sekmesi kapatılsın mı? Girilmiş temrinler saklanır ama uygulama notu ortalamaya katılmaz.')) return
    degistir(d => {
      const digerleri = (d.kapali ?? []).filter(s => s !== sekme)
      d.kapali = acik ? digerleri : [...digerleri, sekme]
    })
  }

  function mesemSec(mesem: boolean) {
    if (!ayrilabilir()) return
    if (mesem && (temrinVerisi || projeVerisi) &&
      !confirm('Ders MESEM olarak işaretlensin mi? Girilmiş temrin ve proje notları saklanır ama ortalamaya katılmaz.')) return
    degistir(d => void (d.mesem = mesem || undefined))
  }

  const [acik, setAcik] = useState(false)

  return (
    <>
      <button className="ayar-dugmesi yazdirma-disi" aria-haspopup="dialog" onClick={() => setAcik(true)}><Simge ad="ayar" /> Ders ayarları</button>
      {acik && (
        <Pencere baslik="Ders ayarları" altBaslik={ders.ad} kapat={() => setAcik(false)}>
          {kilitli && <p className="uyari">Bu ders salt okunur; ayarları değiştirilemez.</p>}
          <fieldset className="kilit" disabled={kilitli}>
            <label className="secim-satiri">
              <input type="checkbox" role="switch" checked={!!ders.mesem} onChange={e => mesemSec(e.target.checked)} />
              <span><strong>MESEM (Mesleki Eğitim Merkezi) dersi</strong>
                <small>İki yazılı ve 1. performans zorunlu, 2. performans isteğe bağlı. Temrin ve proje yoktur.</small></span>
            </label>
            <p className="ipucu">Kullanılacak sekmeler (Notlar ve Performans her derste vardır):</p>
            <div className="secim-listesi">
              {SECMELI.map(([sekme, ad]) => (
                <label key={sekme} className="secim-satiri">
                  <input type="checkbox" role="switch" checked={sekmeAcik(ders, sekme)} disabled={sekme === 'temrinler' && ders.mesem}
                    onChange={e => sekmeSec(sekme, e.target.checked)} />
                  <span>{ad}{sekme === 'temrinler' && ders.mesem && <small>MESEM derslerinde yok</small>}</span>
                </label>
              ))}
            </div>
            <DersGunu ders={ders} degistir={degistir} />
          </fieldset>
          <p className="ipucu">Seçimler hemen uygulanır.</p>
        </Pencere>
      )}
    </>
  )
}

function Pencere({ baslik, altBaslik, kapat, children }: { baslik: string; altBaslik: string; kapat: () => void; children: React.ReactNode }) {
  const pencere = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!pencere.current!.open) pencere.current!.showModal()
  }, [])
  return (
    // Pencerenin dışına (arka plana) tıklamak da kapatır
    <dialog ref={pencere} className="pencere" aria-labelledby="pencere-basligi" onClose={kapat}
      onClick={e => e.target === e.currentTarget && kapat()}>
      <div className="pencere-ic">
        <header>
          <div><h2 id="pencere-basligi">{baslik}</h2><small>{altBaslik}</small></div>
          <button aria-label="Pencereyi kapat" onClick={kapat}>✕</button>
        </header>
        <div className="pencere-govde">{children}</div>
        <footer><button className="koyu" onClick={kapat}>Tamam</button></footer>
      </div>
    </dialog>
  )
}

const GunSecenekleri = () => <>{GUNLER.map((g, i) => <option key={g} value={i + 1}>{g}</option>)}</>

/** Ders programı değişirse istenen tarihten itibaren yeni gün geçerli olur. */
function DersGunu({ ders, degistir }: { ders: Ders; degistir: (islem: (d: Ders) => void) => void }) {
  const [tarih, setTarih] = useState(bugun)
  const [gun, setGun] = useState(0)
  const degisimler = ders.gunDegisimleri ?? []

  if (!ders.gun) {
    return (
      <section className="ders-gunu">
        <label className="alan">Ders günü
          <select value="" onChange={e => degistir(d => void (d.gun = Number(e.target.value)))}>
            <option value="" disabled>Seçin</option>
            <GunSecenekleri />
          </select>
        </label>
      </section>
    )
  }

  const ayni = !!gun && dersGunuNe(ders, tarih) === gun
  return (
    <section className="ders-gunu">
      <h3>Ders gününü değiştir <span className="cip">{GUNLER[sonDersGunu(ders)! - 1]}</span></h3>
      <p className="ipucu">Seçtiğiniz tarihten önceki haftalar ve girilmiş kayıtlar değişmez.</p>
      <p className="ipucu">Başlangıçtaki gün: {GUNLER[ders.gun - 1]}{degisimler.map(d => ` → ${tarihMetni(d.tarih)} tarihinden itibaren ${GUNLER[d.gun - 1]}`)}</p>
      <div className="alanlar">
        <label className="alan">Bu tarihten itibaren <input type="date" value={tarih} onChange={e => setTarih(e.target.value)} /></label>
        <label className="alan">Yeni ders günü
          <select value={gun} onChange={e => setGun(Number(e.target.value))}>
            <option value={0} disabled>Seçin</option>
            <GunSecenekleri />
          </select>
        </label>
        <button className="kaydet" disabled={!tarih || !gun || ayni} onClick={() => {
          degistir(d => gunDegistir(d, tarih, gun))
          setGun(0)
        }}>Günü değiştir</button>
        {degisimler.length > 0 && <button className="tehlike" onClick={() => degistir(d => void d.gunDegisimleri!.pop())}>Son değişikliği geri al</button>}
        {ayni && <span className="ipucu form-notu">Ders o tarihte zaten bu günde.</span>}
      </div>
    </section>
  )
}
