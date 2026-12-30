import { onayIste } from './ileti'
import { useState, type ReactNode } from 'react'
import { Pencere } from './Pencere'
import { ikiUygulamaVar, sekmeAcik, sekmeIsaretle } from './hesap'
import { SekmeSecimi, type DersTuru } from './SekmeSecimi'
import { PlanSecimi } from './DersSecimi'
import type { Ders, SecmeliSekme, Veri } from './model'
import { Simge } from './Simge'
import { dersGunuNe, GUNLER, gunDegistir, sonDersGunu } from './takvim'
import { bugun, tarihMetni } from './yil'
import { ayrilabilir } from './taslak'

export function DersAyarlari({ veri, ders, kilitli, degistir, children }: { veri: Veri; ders: Ders; kilitli: boolean; degistir: (islem: (d: Ders) => void) => void; children?: ReactNode }) {
  const temrinVerisi = ders.temrinler.length > 0
  const projeVerisi = Object.values(ders.notlar).some(n => n.projeAldi)

  async function sekmeSec(sekme: SecmeliSekme, acik: boolean) {
    if (!await ayrilabilir()) return
    if (!acik && sekme === 'temrinler' && temrinVerisi &&
      !await onayIste('Temrinler sekmesi kapatılsın mı? Girilmiş temrinler saklanır ama uygulama notu ortalamaya katılmaz.')) return
    degistir(d => sekmeIsaretle(d, sekme, acik))
  }

  async function turSec(tur: DersTuru, acik: boolean) {
    if (!await ayrilabilir()) return
    if (acik && tur === 'mesem' && (temrinVerisi || projeVerisi) &&
      !await onayIste('Ders MESEM olarak işaretlensin mi? Girilmiş temrin ve proje notları saklanır ama ortalamaya katılmaz.')) return
    if (acik && tur === 'kultur' && (temrinVerisi || Object.keys(ders.temizlik ?? {}).length > 0) &&
      !await onayIste('Ders kültür dersi olarak işaretlensin mi? Temrinler ve Temizlik kapanır; girilenler saklanır, temrin notu ortalamaya katılmaz.')) return
    degistir(d => void (d[tur] = acik || undefined))
  }

  const [acik, setAcik] = useState(false)

  return (
    <>
      <button className="ayar-dugmesi yazdirma-disi" aria-haspopup="dialog" onClick={() => setAcik(true)}><Simge ad="ayar" /> Ders ayarları</button>
      {acik && (
        <Pencere baslik="Ders ayarları" altBaslik={ders.ad} kapat={() => setAcik(false)}>
          {kilitli && <p className="uyari">Bu ders salt okunur; ayarları değiştirilemez.</p>}
          <fieldset className="kilit" disabled={kilitli}>
            <SekmeSecimi ders={ders} turSec={turSec} sekmeSec={sekmeSec} />
            {sekmeAcik(ders, 'temrinler') && (
              <div className="secim-listesi">
                <label className="secim-satiri">
                  <input type="checkbox" role="switch" aria-label="Bu derste 2. uygulama notu var" checked={ikiUygulamaVar(ders)} disabled={ders.temrinler.some(t => t.grup === 2)}
                    onChange={e => degistir(x => void (x.ikiUygulama = e.target.checked))} />
                  <span><strong>Bu derste 2. uygulama notu var</strong>{ders.temrinler.some(t => t.grup === 2) && <small>2. uygulamayı kapatmak için önce Uygulama 2 temrinlerini silin ya da Uygulama 1'e taşıyın.</small>}</span>
                </label>
              </div>
            )}
            <DersGunu ders={ders} degistir={degistir} />
            <div className="ders-gunu"><PlanSecimi veri={veri} yil={ders.yil} deger={ders.planId} degistir={id => degistir(d => void (d.planId = id))} /></div>
          </fieldset>
          {children}
          <p className="ipucu">Seçimler hemen uygulanır.</p>
        </Pencere>
      )}
    </>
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
