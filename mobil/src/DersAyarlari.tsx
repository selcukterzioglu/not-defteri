// Ders türü, sekmeler, ders günü, "bu ders bende değil" ve dersi silme. Kurallar masaüstüyle aynıdır.
import { useState } from 'react'
import { donemKilidi, sekmeAcik, sekmeIsaretle, turEngeli, type SekmeSecenekleri } from '@ortak/hesap'
import type { Ders, SecmeliSekme, Sinif, Veri } from '@ortak/model'
import { dersGunuNe, GUNLER, gunDegistir, sonDersGunu } from '@ortak/takvim'
import { bugun, tarihMetni } from '@ortak/yil'
import { NotPaylasim } from './NotPaylasim'
import { TamEkran, useSor } from './ortak'

const SECMELI: [SecmeliSekme, string][] = [['devam', 'Devamsızlık'], ['temrinler', 'Temrinler'], ['temizlik', 'Temizlik'], ['kontrol', 'Kontrol Çizelgesi']]
const TURLER = [
  ['mesem', 'MESEM dersi', 'İki yazılı ve 1. performans zorunlu, 2. performans isteğe bağlı. Temrin ve proje yoktur.'],
  ['kultur', 'Kültür dersi', 'Temrinler ve Temizlik kapalıdır.'],
] as const
type DersTuru = (typeof TURLER)[number][0]

export function SekmeSecimi({ ders, turSec, sekmeSec, kapali }: {
  ders: SekmeSecenekleri; turSec: (tur: DersTuru, acik: boolean) => void; sekmeSec: (sekme: SecmeliSekme, acik: boolean) => void; kapali?: boolean
}) {
  return (
    <section>
      <strong className="alt-baslik">Ders türü</strong>
      {TURLER.map(([tur, ad, aciklama]) => (
        <label key={tur} className="anahtar-satiri">
          <span><strong>{ad}</strong><small>{aciklama}</small></span>
          <input type="checkbox" role="switch" checked={!!ders[tur]} disabled={kapali} onChange={e => turSec(tur, e.target.checked)} />
        </label>
      ))}
      <strong className="alt-baslik">Sekmeler (Notlar ve Performans her derste vardır)</strong>
      {SECMELI.map(([sekme, ad]) => (
        <label key={sekme} className="anahtar-satiri">
          <span><strong>{ad}</strong>{turEngeli(ders, sekme) && <small>{turEngeli(ders, sekme)}</small>}</span>
          <input type="checkbox" role="switch" checked={sekmeAcik(ders, sekme)} disabled={kapali || !!turEngeli(ders, sekme)}
            onChange={e => sekmeSec(sekme, e.target.checked)} />
        </label>
      ))}
    </section>
  )
}

export function DersAyarlari({ veri, ders, kilitli, degistir, sil, kapat }: {
  veri: Veri; ders: Ders; kilitli: boolean
  /** Kilide bakmadan kayda yazar; kilit burada denetlenir. */
  degistir: (islem: (d: Ders, s: Sinif) => void) => void
  sil: () => void; kapat: () => void
}) {
  const { sor, soru } = useSor()
  const temrinVerisi = ders.temrinler.length > 0
  const projeVerisi = Object.values(ders.notlar).some(n => n.projeAldi)
  const sinif = veri.siniflar.find(s => s.id === ders.sinifId)
  const sinifAdi = sinif?.ad
  const [paylasim, setPaylasim] = useState(false)

  async function sekmeSec(sekme: SecmeliSekme, acik: boolean) {
    if (!acik && sekme === 'temrinler' && temrinVerisi &&
      !await sor('Temrinler sekmesi kapatılsın mı? Girilmiş temrinler saklanır ama uygulama notu ortalamaya katılmaz.', 'Kapat')) return
    degistir(d => sekmeIsaretle(d, sekme, acik))
  }
  async function turSec(tur: DersTuru, acik: boolean) {
    if (acik && tur === 'mesem' && (temrinVerisi || projeVerisi) &&
      !await sor('Ders MESEM olarak işaretlensin mi? Girilmiş temrin ve proje notları saklanır ama ortalamaya katılmaz.', 'İşaretle')) return
    if (acik && tur === 'kultur' && (temrinVerisi || Object.keys(ders.temizlik ?? {}).length > 0) &&
      !await sor('Ders kültür dersi olarak işaretlensin mi? Temrinler ve Temizlik kapanır; girilenler saklanır, temrin notu ortalamaya katılmaz.', 'İşaretle')) return
    degistir(d => void (d[tur] = acik || undefined))
  }

  return (
    <TamEkran baslik="Ders ayarları" kapat={kapat}>
      <p className="ipucu">{sinifAdi} · {ders.ad} · {ders.yil}, {ders.donem}. dönem. Seçimler hemen uygulanır.</p>
      {!donemKilidi(veri.dersler, ders) && (
        <label className="anahtar-satiri">
          <span><strong>Bu ders bende değil</strong><small>Tüm girişler kilitlenir; ders geri gelirse işareti kaldırın.</small></span>
          <input type="checkbox" role="switch" checked={!!ders.bendeDegil} onChange={e => { const v = e.target.checked; degistir(d => void (d.bendeDegil = v || undefined)) }} />
        </label>
      )}
      {kilitli && <p className="uyari-seridi">Bu ders salt okunur; ayarları değiştirilemez.</p>}
      <SekmeSecimi ders={ders} turSec={turSec} sekmeSec={sekmeSec} kapali={kilitli} />
      <DersGunu ders={ders} degistir={degistir} kapali={kilitli} />
      {sinif && (
        <section className="yedek-kutusu">
          <strong>Öğretmenler arası not paylaşımı</strong>
          <p className="ipucu">Derse birlikte giren öğretmenle seçtiğiniz notları dosyayla paylaşın ya da onun gönderdiği notları alın.</p>
          <button className="genis" onClick={() => setPaylasim(true)}>Not paylaşımı</button>
        </section>
      )}
      <button className="genis tehlike" disabled={kilitli} onClick={async () => {
        if (await sor(`${sinifAdi} ${ders.ad} dersi tüm notlarıyla silinsin mi?`, 'Sil')) sil()
      }}>Dersi sil</button>
      {soru}
      {paylasim && sinif && <NotPaylasim veri={veri} ders={ders} sinif={sinif} kilitli={kilitli} degistir={degistir} kapat={() => setPaylasim(false)} />}
    </TamEkran>
  )
}

const GunSecenekleri = () => <>{GUNLER.map((g, i) => <option key={g} value={i + 1}>{g}</option>)}</>

/** Ders programı değişirse istenen tarihten itibaren yeni gün geçerli olur. */
function DersGunu({ ders, degistir, kapali }: { ders: Ders; degistir: (islem: (d: Ders) => void) => void; kapali: boolean }) {
  const [tarih, setTarih] = useState(bugun)
  const [gun, setGun] = useState(0)
  const degisimler = ders.gunDegisimleri ?? []

  if (!ders.gun) {
    return (
      <label>Ders günü
        <select value="" disabled={kapali} onChange={e => { const g = Number(e.target.value); degistir(d => void (d.gun = g)) }}>
          <option value="" disabled>Seçin</option>
          <GunSecenekleri />
        </select>
      </label>
    )
  }

  const ayni = !!gun && dersGunuNe(ders, tarih) === gun
  return (
    <section className="yedek-kutusu">
      <strong>Ders günü: {GUNLER[sonDersGunu(ders)! - 1]}</strong>
      <p className="ipucu">Başlangıçtaki gün: {GUNLER[ders.gun - 1]}{degisimler.map(d => ` → ${tarihMetni(d.tarih)} tarihinden itibaren ${GUNLER[d.gun - 1]}`)}</p>
      <p className="ipucu">Gün değişirse seçtiğiniz tarihten önceki haftalar ve girilmiş kayıtlar değişmez.</p>
      <label>Bu tarihten itibaren<input type="date" disabled={kapali} value={tarih} onChange={e => setTarih(e.target.value)} /></label>
      <label>Yeni ders günü
        <select value={gun} disabled={kapali} onChange={e => setGun(Number(e.target.value))}>
          <option value={0} disabled>Seçin</option>
          <GunSecenekleri />
        </select>
      </label>
      {ayni && <p className="ipucu">Ders o tarihte zaten bu günde.</p>}
      <button className="ana genis" disabled={kapali || !tarih || !gun || ayni} onClick={() => { degistir(d => gunDegistir(d, tarih, gun)); setGun(0) }}>Günü değiştir</button>
      {degisimler.length > 0 && <button className="genis tehlike" disabled={kapali} onClick={() => degistir(d => void d.gunDegisimleri!.pop())}>Son değişikliği geri al</button>}
    </section>
  )
}
