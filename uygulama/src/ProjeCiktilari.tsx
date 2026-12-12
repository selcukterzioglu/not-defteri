// Öğrenci başına üç belge: hazırlama kılavuzu, değerlendirme formu ve tebliğ formu.
import { useState } from 'react'
import type { Ders, Ogrenci, Proje, Veri } from './model'
import { olcutleri, projeDersi, puanToplami, toplam, yonerge } from './proje'
import { tarihMetni } from './yil'

const BELGELER = [['kilavuz', 'Hazırlama kılavuzu'], ['degerlendirme', 'Değerlendirme formu'], ['teblig', 'Tebliğ formu']] as const
type Belge = (typeof BELGELER)[number][0]

interface Bilgi { p: Proje; o: Ogrenci; ders: Ders; sinif: string; okul: string; ogretmen: string }

const tarih = (t?: string) => (t ? tarihMetni(t) : '')

export function ProjeCiktilari({ veri, idler, kapat }: { veri: Veri; idler: string[]; kapat: () => void }) {
  const [secili, setSecili] = useState<Belge[]>(BELGELER.map(([b]) => b))
  const bilgiler = idler.flatMap(id => {
    const p = veri.projeler?.find(x => x.id === id)
    const ders = p && projeDersi(veri.dersler, p)
    const sinif = veri.siniflar.find(s => s.id === ders?.sinifId)
    const o = sinif?.ogrenciler.find(x => x.id === p?.ogrenciId)
    return p && ders && sinif && o ? [{ p, o, ders, sinif: sinif.ad, okul: veri.ayarlar.okul, ogretmen: veri.ayarlar.ogretmen }] : []
  })
  return (
    <>
      <style>{'@media print { @page { size: A4 portrait; margin: 10mm; } }'}</style>
      <div className="cikti-araclari kart yazdirma-disi">
        <div className="satir">
          <button className="geri-dugmesi" onClick={kapat}>← Geri</button>
          {BELGELER.map(([b, ad]) => (
            <label key={b}>
              <input type="checkbox" checked={secili.includes(b)} onChange={e => setSecili(s => BELGELER.map(x => x[0]).filter(x => (x === b ? e.target.checked : s.includes(x))))} /> {ad}
            </label>
          ))}
          <button className="kaydet" disabled={!secili.length} onClick={() => window.print()}>Yazdır / PDF kaydet</button>
          <span className="ipucu">{bilgiler.length} öğrenci · {bilgiler.length * secili.length} belge</span>
        </div>
      </div>
      <div className="rapor">
        {bilgiler.flatMap(b => secili.map(belge => (
          <section key={`${b.p.id}${belge}`} className="proje-belgesi">
            {belge === 'kilavuz' ? <Kilavuz {...b} /> : belge === 'degerlendirme' ? <Degerlendirme {...b} /> : <Teblig {...b} />}
          </section>
        )))}
      </div>
    </>
  )
}

function Baslik({ okul, ders, baslik }: { okul: string; ders: Ders; baslik: string }) {
  return (
    <div className="rapor-baslik">
      <strong>{okul}</strong>
      <div>{ders.yil} Eğitim Öğretim Yılı</div>
      <h3>{baslik}</h3>
    </div>
  )
}

/** Öğrenci ve proje bilgileri; kılavuz ile değerlendirme formunda aynıdır. */
function Kunye({ p, o, ders, sinif, ogretmen }: Bilgi) {
  const satirlar: [string, string][] = [
    ['Adı soyadı', o.ad], ['Sınıfı ve numarası', `${sinif} · ${o.no}`], ['Ders', ders.ad], ['Öğrenme birimi', p.birim],
    ['Proje konusu', p.konu], ['Yapılacak çalışma', p.calisma], ['Teslim edilecek ürün', p.urun],
    ['Veriliş tarihi', tarih(p.verilis)], ['Kontrol tarihleri', [p.kontrol1.tarih, p.kontrol2.tarih].filter(Boolean).map(tarih).join(' · ')],
    ['Son teslim tarihi', tarih(p.sonTeslim)], ['Danışman öğretmen', ogretmen],
  ]
  return (
    <table className="genis proje-kunye">
      <tbody>{satirlar.map(([ad, deger]) => <tr key={ad}><th className="metin">{ad}</th><td className="metin">{deger}</td></tr>)}</tbody>
    </table>
  )
}

const Imza = ({ ogretmen }: { ogretmen: string }) => (
  <div className="imzalar"><div /><div>{ogretmen}<br />Ders / Proje Danışman Öğretmeni<br /><br />İmza</div></div>
)

function Kilavuz(b: Bilgi) {
  const olcutler = olcutleri(b.p)
  const tavsiyeli = olcutler.some(o => o.tavsiye)
  return (
    <>
      <Baslik okul={b.okul} ders={b.ders} baslik={`ÖĞRENCİ PROJE HAZIRLAMA KILAVUZU (${b.p.tur.toLocaleUpperCase('tr')} PROJE)`} />
      <Kunye {...b} />
      <h4>Adım adım proje hazırlama yönergesi</h4>
      <ol className="proje-adimlari">{yonerge(b.p).map(([ad, metin]) => <li key={ad}><strong>{ad}:</strong> {metin}</li>)}</ol>
      <h4>Puan dağılımı ve hedefler</h4>
      <table className="genis">
        <thead><tr><th>Sıra</th><th className="metin">Ölçüt</th><th>Puan</th>{tavsiyeli && <th className="metin">Öğrenciye tavsiye</th>}</tr></thead>
        <tbody>
          {olcutler.map((o, i) => <tr key={i}><td>{i + 1}</td><td className="metin">{o.ad}</td><td>{o.puan}</td>{tavsiyeli && <td className="metin">{o.tavsiye}</td>}</tr>)}
        </tbody>
      </table>
    </>
  )
}

function Degerlendirme(b: Bilgi) {
  return (
    <>
      <Baslik okul={b.okul} ders={b.ders} baslik={`ÖĞRENCİ PROJE DOSYASI VE DEĞERLENDİRME RUBRİĞİ (${b.p.tur.toLocaleUpperCase('tr')} PROJE)`} />
      <Kunye {...b} />
      <table className="genis proje-puanlar">
        <thead><tr><th>Sıra</th><th className="metin">Değerlendirilecek hususlar</th><th>Azami puan</th><th>Takdir edilen</th></tr></thead>
        <tbody>
          {olcutleri(b.p).map((o, i) => <tr key={i}><td>{i + 1}</td><td className="metin">{o.ad}</td><td>{o.puan}</td><td>{b.p.puanlar?.[i] ?? ''}</td></tr>)}
          <tr><td /><th className="metin">GENEL TOPLAM</th><th>{puanToplami(olcutleri(b.p))}</th><th>{toplam(b.p) ?? ''}</th></tr>
        </tbody>
      </table>
      <Imza ogretmen={b.ogretmen} />
    </>
  )
}

function Teblig({ p, o, ders, sinif, okul, ogretmen }: Bilgi) {
  return (
    <>
      <div className="rapor-baslik">
        <strong>{okul} MÜDÜRLÜĞÜ</strong>
        <h3>PROJE ÖDEVİ ({p.tur.toLocaleUpperCase('tr')}) TEBLİĞ, TESLİM VE DEĞERLENDİRME FORMU</h3>
        <div>Ders yılı: {ders.yil} · {ders.ad}{p.birim && ` · ${p.birim}`}</div>
      </div>
      <table className="genis">
        <thead><tr><th>Öğrenci adı soyadı</th><th>Sınıfı ve numarası</th><th>Proje konusu</th><th>Yapılacak çalışma ve teslim ürünü</th></tr></thead>
        <tbody>
          <tr>
            <td>{o.ad}</td><td>{sinif} · {o.no}</td><td>{p.konu}</td>
            <td className="metin">Görev: {p.calisma}<br />Çıktı: {p.urun}</td>
          </tr>
        </tbody>
      </table>
      <table className="genis proje-imza-tablosu">
        <thead><tr><th>Tebliğ tarihi</th><th>1. kontrol</th><th>Son teslim</th></tr></thead>
        <tbody>
          <tr><td>{tarih(p.verilis)}</td><td>{tarih(p.kontrol1.tarih)}</td><td>{tarih(p.sonTeslim)}</td></tr>
          <tr><th>Tebliğ aldım (imza)</th><th>1. kontrol (imza)</th><th>Teslim ettim (imza)</th></tr>
          <tr className="proje-imza-bos"><td /><td /><td /></tr>
        </tbody>
      </table>
      <h4>Değerlendirme ölçütleri</h4>
      <table className="genis">
        <tbody>
          {olcutleri(p).map((o, i) => <tr key={i}><td className="metin">{i + 1}. {o.ad}</td><td>{o.puan}</td></tr>)}
          <tr><th className="metin">TOPLAM</th><th>{puanToplami(olcutleri(p))}</th></tr>
        </tbody>
      </table>
      <Imza ogretmen={ogretmen} />
    </>
  )
}
