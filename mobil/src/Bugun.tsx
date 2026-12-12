// Ana Sayfa ve Takvim: ders günlerinden bugünün ve haftanın programı.
import { bicimle, donemNotu, sinifOzeti } from '@ortak/hesap'
import type { Ders, Veri } from '@ortak/model'
import { dersGunuNe, GUNLER, kapanma } from '@ortak/takvim'
import { bugun, guncelYil, siniftakiler, tarihMetni } from '@ortak/yil'
import { useState } from 'react'
import { BosDurum, Cip, Simge } from './ortak'

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const KISA = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
const iki = (n: number) => String(n).padStart(2, '0')
const tarihOlarak = (g: Date) => `${g.getFullYear()}-${iki(g.getMonth() + 1)}-${iki(g.getDate())}`

/** O güne düşen, güncel dönemdeki dersler. */
export function gununDersleri(veri: Veri, t: string): Ders[] {
  const yil = guncelYil(veri)
  if (!yil || kapanma(yil, t)) return []
  const [y, a, g] = t.split('-').map(Number)
  const gun = new Date(y, a - 1, g).getDay() || 7
  return veri.dersler.filter(d => d.yil === yil.ad && d.donem === yil.donem && dersGunuNe(d, t) === gun)
}

type Ac = (dersId: string, sekme?: 'devam') => void

function DersSatiri({ veri, ders, ac }: { veri: Veri; ders: Ders; ac: Ac }) {
  const sinif = veri.siniflar.find(s => s.id === ders.sinifId)
  return (
    <div className="gun-dersi">
      <div>
        <strong>{ders.ad}</strong>
        <span><Cip>{sinif?.ad}</Cip>{ders.mesem && <Cip>MESEM</Cip>}</span>
      </div>
      <button onClick={() => ac(ders.id, 'devam')}><Simge ad="onayCizgi" />Yoklama Al</button>
    </div>
  )
}

export type Kisayol = 'notlar' | 'devam' | 'ders' | 'siniflar'
const KISAYOLLAR: [Kisayol, string, 'kalem' | 'onayCizgi' | 'arti' | 'sinif'][] = [
  ['notlar', 'Not Gir', 'kalem'], ['devam', 'Yoklama', 'onayCizgi'], ['ders', 'Ders Ekle', 'arti'], ['siniflar', 'Sınıflar', 'sinif'],
]

export function AnaSayfa({ veri, ac, derslereGit, kisayol }: { veri: Veri; ac: Ac; derslereGit: () => void; kisayol: (k: Kisayol) => void }) {
  const simdi = new Date()
  const t = bugun(simdi)
  const yil = guncelYil(veri)
  const dersler = gununDersleri(veri, t)
  const donemDersleri = yil ? veri.dersler.filter(d => d.yil === yil.ad && d.donem === yil.donem) : []
  const notlar = donemDersleri.flatMap(d => siniftakiler(veri.siniflar.find(s => s.id === d.sinifId)).map(o => donemNotu(d, o.id)))
  const ozet = sinifOzeti(notlar)
  const eksik = notlar.length - ozet.sayi
  const ad = veri.ayarlar.ogretmen.split(' ')[0]
  const kapali = yil && kapanma(yil, t)

  return (
    <>
      <section className="selam">
        <small>{simdi.getDate()} {AYLAR[simdi.getMonth()]} {GUNLER[(simdi.getDay() + 6) % 7]}</small>
        <h2>Merhaba{ad ? ` ${ad}` : ''}</h2>
      </section>
      {!donemDersleri.length && (
        <section className="kart-alani">
          <BosDurum baslik="Başlayalım" oneri={yil ? 'Sınıflarınızı ekleyin, ardından Derslerim ekranından dönemi açıp ders ekleyin.' : 'Önce Derslerim ekranından eğitim öğretim yılını açın.'}>
            <button className="ana" onClick={derslereGit}>Derslerime git</button>
          </BosDurum>
        </section>
      )}
      <section className="kart-alani">
        <h3>Bugünün dersleri</h3>
        {dersler.length
          ? dersler.map(d => <DersSatiri key={d.id} veri={veri} ders={d} ac={ac} />)
          : <BosDurum baslik={kapali ? kapali.ad : 'Bugün dersiniz yok'} oneri="Haftalık programı Takvim sekmesinde görebilirsiniz." />}
      </section>
      <h2>Genel bakış</h2>
      <dl className="ozet">
        <div><dt>Sınıf ortalaması</dt><dd>{bicimle(ozet.ortalama) || '—'}</dd></div>
        <div><dt>Girilecek not</dt><dd>{eksik}</dd></div>
        <div><dt>Baraj altı</dt><dd className={ozet.kalan ? 'dusuk' : undefined}>{ozet.kalan}</dd></div>
      </dl>
      <h2>Hızlı işlemler</h2>
      <div className="kisayollar">
        {KISAYOLLAR.map(([k, ad, simge]) => (
          <button key={k} onClick={() => kisayol(k)}><span><Simge ad={simge} /></span>{ad}</button>
        ))}
      </div>
      {donemDersleri.length > 0 && <button className="genis" onClick={derslereGit}>Derslerime git</button>}
    </>
  )
}

export function Takvim({ veri, ac }: { veri: Veri; ac: Ac }) {
  const yil = guncelYil(veri)
  const bu = bugun()
  const [secili, setSecili] = useState(bu)
  const [y, a, g] = secili.split('-').map(Number)
  const gun = new Date(y, a - 1, g)
  const pazartesi = new Date(y, a - 1, g - ((gun.getDay() + 6) % 7))
  const hafta = Array.from({ length: 7 }, (_, i) => tarihOlarak(new Date(pazartesi.getFullYear(), pazartesi.getMonth(), pazartesi.getDate() + i)))
  const kay = (n: number) => setSecili(tarihOlarak(new Date(y, a - 1, g + n)))
  const dersler = gununDersleri(veri, secili)
  const kapali = kapanma(yil, secili)
  // Önümüzdeki 30 günün tatilleri
  const yaklasan: { t: string; ad: string }[] = []
  for (let i = 1; i <= 30; i++) {
    const t = tarihOlarak(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + i))
    const k = kapanma(yil, t)
    if (k && !(yaklasan.at(-1)?.ad === k.ad)) yaklasan.push({ t, ad: k.ad })
  }

  return (
    <>
      <div className="ay-satiri">
        <button className="yuvarlak" aria-label="Önceki hafta" onClick={() => kay(-7)}><Simge ad="sol" /></button>
        <strong>{AYLAR[pazartesi.getMonth()]} {pazartesi.getFullYear()}</strong>
        <button className="yuvarlak" aria-label="Sonraki hafta" onClick={() => kay(7)}><Simge ad="sag" /></button>
      </div>
      <div className="hafta-seridi">
        {hafta.map((t, i) => (
          <button key={t} aria-pressed={t === secili} className={t === bu ? 'bugun' : undefined} onClick={() => setSecili(t)}>
            <small>{KISA[i]}</small>{Number(t.slice(8))}
          </button>
        ))}
      </div>
      <section className="kart-alani">
        <h3>{tarihMetni(secili)} · {GUNLER[(gun.getDay() + 6) % 7]}</h3>
        {kapali && <Cip renk="sari">{kapali.ad}</Cip>}
        {dersler.length
          ? dersler.map(d => <DersSatiri key={d.id} veri={veri} ders={d} ac={ac} />)
          : !kapali && <BosDurum baslik="Ders yok" oneri="Bu güne düşen ders bulunmuyor." />}
      </section>
      {yaklasan.length > 0 && (
        <>
          <h2>Yaklaşan</h2>
          <div className="kart-alani">
            {yaklasan.map(y => <div key={y.t} className="yaklasan"><span>{y.ad}</span><small>{tarihMetni(y.t)}</small></div>)}
          </div>
        </>
      )}
    </>
  )
}
