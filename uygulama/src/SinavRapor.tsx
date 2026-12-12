import { useRef, useState } from 'react'
import { ciktiAnalizi, duzey, gucluk, istatistik, katildi, kodAyir, maddeGucluk, ONERI, SINIRLAR } from './analiz'
import type { Ayarlar, Cizelge, Ders, Ogrenci, Sinif, Yazili } from './model'
import { perfToplami } from './performans'
import { SutunGrafigi } from './SutunGrafigi'
import { raporIndir } from './raporXlsx'
import { Simge } from './Simge'
import { RaporBaslik, useImzalar } from './Yazdirma'

const sayi = (n: number | null, basamak = 1) => (n === null ? '–' : n.toLocaleString('tr-TR', { maximumFractionDigits: basamak }))
const DUZEY_SINIFI = { Yüksek: 'yuksek', Orta: 'orta', Düşük: 'dusuk-duzey' }
const DUZEY_SIMGESI = { Yüksek: '●', Orta: '◐', Düşük: '○' }

interface Ozellik { ayarlar: Ayarlar; ders: Ders; sinif: Sinif; yazili: Yazili; kapat: () => void }

export function SinavRapor({ ayarlar, ders, sinif, yazili, kapat }: Ozellik) {
  /** '' sınıf analizi, 'hepsi' tüm öğrenci raporları, diğerleri tek öğrenci */
  const [secim, setSecim] = useState('')
  const { secenekler, imzalar } = useImzalar(ayarlar, ders)
  const rapor = useRef<HTMLDivElement>(null)
  const sinav = ders.sinavlar![yazili]!
  // BEP öğrencileri ayrı sorular cevaplar: sınıf analizine girmez, raporları kendi sorularından çıkar
  const bepSinavi: Cizelge = { ...sinav, olcutler: sinav.bepOlcutler ?? [] }
  const sinavi = (o: Ogrenci) => (o.bep ? bepSinavi : sinav)
  const katilanlar = sinif.ogrenciler.filter(o => !o.bep && katildi(sinav, o.id))
  const bepKatilanlar = sinif.ogrenciler.filter(o => o.bep && katildi(bepSinavi, o.id))
  const sinavAdi = `${ders.donem}. Dönem ${yazili === 'y1' ? '1' : '2'}. Yazılı Sınavı`
  const raporlu = [...katilanlar, ...bepKatilanlar]
  const secilenler = secim === 'hepsi' ? raporlu : raporlu.filter(o => o.id === secim)

  const baslik = (rapor: string) => <RaporBaslik ayarlar={ayarlar} ders={ders} sinif={sinif} ustBilgi={sinavAdi} baslik={rapor} />
  return (
    <>
      <div className="cikti-araclari kart yazdirma-disi">
      <div className="satir">
        <button className="geri-dugmesi" onClick={kapat}>← Not listesi</button>
        <label>Rapor{' '}
          <select value={secim} onChange={e => setSecim(e.target.value)}>
            <option value="">Sınıf analizi</option>
            <option value="hepsi">Tüm öğrenci raporları</option>
            {raporlu.map(o => <option key={o.id} value={o.id}>{o.no} {o.ad}{o.bep ? ' (BEP)' : ''}</option>)}
          </select>
        </label>
        <button className="kaydet" onClick={() => window.print()}>Yazdır / PDF kaydet</button>
        <button disabled={!raporlu.length} onClick={() => raporIndir(rapor.current!,
          `${sinif.ad} ${ders.ad} ${sinavAdi} ${secim === '' ? 'Analizi' : 'Öğrenci Raporu'}`)}>
          <Simge ad="indir" /> Excel indir
        </button>
      </div>
      {/* İmza alanları yalnız sınıf analizi raporunda bulunur */}
      {secim === '' && secenekler}
      </div>
      <div className="rapor" ref={rapor}>

      {raporlu.length === 0 ? <p>Henüz soru puanı girilmiş öğrenci yok.</p>
        : secim === ''
          ? katilanlar.length === 0 ? <p>Sınıf sorularına puan girilmiş öğrenci yok. BEP öğrencilerinin raporları "Rapor" listesinden seçilir.</p>
            : <>{baslik('Sınav Analiz Raporu')}<SinifAnalizi sinav={sinav} sinif={sinif} katilanlar={katilanlar} />{imzalar}</>
          : secilenler.map(o => (
            <section className="ogrenci-raporu" key={o.id}>
              {baslik('Öğrenci Sınav Raporu')}
              <OgrenciRaporu sinav={sinavi(o)} ogrenci={o} />
            </section>
          ))}
      </div>
    </>
  )
}

export function SinifAnalizi({ sinav, sinif, katilanlar }: { sinav: Cizelge; sinif: Sinif; katilanlar: Ogrenci[] }) {
  const idler = katilanlar.map(o => o.id)
  const ist = istatistik(sinav, idler)!
  const ciktilar = ciktiAnalizi(sinav, idler)
  const sorular = sinav.olcutler.map((s, i) => ({ ...s, no: i + 1, ...kodAyir(s.ad), p: maddeGucluk(sinav, idler, s.id)! }))
  const kodlu = sorular.some(s => s.kod)
  const genel = ist.ortalama / sorular.reduce((a, s) => a + s.puan, 0)
  // Ayrılan öğrenci yalnız sınava girmişse mevcuda sayılır
  const mevcut = sinif.ogrenciler.filter(o => !o.ayrildi || idler.includes(o.id))
  const bepler = mevcut.filter(o => o.bep)
  const girmeyen = mevcut.filter(o => !o.bep && !idler.includes(o.id))
  const destek = ciktilar.filter(c => duzey(c.yuzde!) === 'Düşük')

  return (
    <>
      <p className="ozet">
        <span>Sınıf mevcudu: <strong>{mevcut.length}</strong></span>
        <span>Sınava katılan: <strong>{katilanlar.length}</strong></span>
        <span>Soru sayısı: <strong>{sorular.length}</strong></span>
        <span>Ölçülen öğrenme çıktısı: <strong>{ciktilar.length}</strong></span>
      </p>
      {girmeyen.length > 0 && (
        <p className="ipucu">Analize alınmayan: {girmeyen.map(o => `${o.no} ${o.ad}${sinav.kodlar?.[o.id] ? ` (${sinav.kodlar[o.id]})` : ''}`).join(', ')}</p>
      )}
      {bepler.length > 0 && (
        <p className="ipucu">Ayrı sorular cevapladığı için analize alınmayan BEP öğrencileri: {bepler.map(o => `${o.no} ${o.ad}`).join(', ')}</p>
      )}

      <section>
        <h4>Sınav içeriği ve madde bilgileri</h4>
        <table className="genis">
          <thead>
            <tr><th>Soru No</th>{kodlu && <th>Kod</th>}<th className="metin">Öğrenme çıktısı</th><th>Maksimum puan</th><th>Madde güçlüğü</th><th>Güçlük</th></tr>
          </thead>
          <tbody>
            {sorular.map(s => (
              <tr key={s.id}>
                <td>{s.no}</td>{kodlu && <td>{s.kod}</td>}<td className="metin">{s.metin}</td>
                <td>{sayi(s.puan)}</td><td>{sayi(s.p, 2)}</td><td>{gucluk(s.p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h4>Öğrenme çıktılarına erişim yüzdesi (soru bazında)</h4>
        <SutunGrafigi baslik="Soru bazında erişim yüzdesi" enFazla={100} bicim={n => sayi(n)}
          veriler={sorular.map(s => ({ etiket: `S${s.no}`, deger: 100 * s.p, aciklama: `S${s.no}: %${sayi(100 * s.p)} · ${s.ad}` }))} />
      </section>

      <section>
        <h4>Öğrenme çıktısı bazlı sınıf başarısı</h4>
        <table className="genis">
          <thead>
            <tr><th className="metin">Öğrenme çıktısı</th><th>Soru sayısı</th><th>Maksimum puan</th><th>Sınıf ortalaması</th><th>Başarı (%)</th><th>Düzey</th></tr>
          </thead>
          <tbody>
            {ciktilar.map(c => (
              <tr key={c.ad}>
                <td className="metin">{c.ad}</td><td>{c.soruSayisi}</td><td>{sayi(c.enFazla)}</td><td>{sayi(c.alinan, 2)}</td>
                <td>{sayi(c.yuzde)}</td><td><DuzeyEtiketi yuzde={c.yuzde!} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          {destek.length
            ? <>Destek gerektiren öğrenme çıktıları: <strong>{destek.map(c => c.ad).join('; ')}</strong></>
            : 'Sınıf genelinde "Düşük" düzeyde kalan öğrenme çıktısı yok.'}
        </p>
      </section>

      <section>
        <h4>Sınav istatistikleri</h4>
        <div className="istatistik">
          <p>Ortalama <strong>{sayi(ist.ortalama, 2)}</strong></p>
          <p className="yesil">En yüksek <strong>{sayi(ist.enYuksek)}</strong></p>
          <p className="kirmizi">En düşük <strong>{sayi(ist.enDusuk)}</strong></p>
          <p className="mavi">50 ve üstü <strong>%{sayi(ist.basariYuzdesi)}</strong></p>
        </div>
        <h4>Puan dağılımı (öğrenci sayısı)</h4>
        <SutunGrafigi baslik="Puan dağılımı" enFazla={Math.max(...ist.dagilim)}
          veriler={ist.dagilim.map((n, i) => ({ etiket: `${i * 10}-${i * 10 + 10}`, deger: n, aciklama: `${i * 10}-${i * 10 + 10}: ${n} öğrenci` }))} />
      </section>

      <section>
        <h4>Öğrenci - soru puan tablosu</h4>
        <div className="kaydir">
          <table className="genis">
            <thead>
              <tr><th>No</th><th className="metin">Ad Soyad</th>{sorular.map(s => <th key={s.id}>S{s.no}</th>)}<th>Toplam</th></tr>
            </thead>
            <tbody>
              <tr><td /><td className="metin">Maksimum puan</td>{sorular.map(s => <td key={s.id}>{sayi(s.puan)}</td>)}<td>100</td></tr>
              {katilanlar.map(o => (
                <tr key={o.id}>
                  <td>{o.no}</td><td className="metin">{o.ad}</td>
                  {sorular.map(s => <td key={s.id}>{sayi(sinav.puanlar[o.id]?.[s.id] ?? 0)}</td>)}
                  <td><strong>{sayi(perfToplami(sinav.olcutler, sinav.puanlar[o.id]))}</strong></td>
                </tr>
              ))}
              <tr><td /><td className="metin"><strong>Madde güçlüğü</strong></td>{sorular.map(s => <td key={s.id}>{sayi(s.p, 2)}</td>)}<td>{sayi(genel, 2)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <p className="ipucu">
        Madde güçlüğü = sorunun sınıf ortalaması / maksimum puanı. Güçlük: {sayi(SINIRLAR.kolay, 2)} ve üstü kolay,
        {' '}{sayi(SINIRLAR.ortaGucluk, 2)} ve üstü orta, altı zor. Başarı düzeyi: %{SINIRLAR.yuksek} ve üstü Yüksek,
        %{SINIRLAR.orta} ve üstü Orta, altı Düşük.
      </p>
    </>
  )
}

export function OgrenciRaporu({ sinav, ogrenci }: { sinav: Cizelge; ogrenci: Ogrenci }) {
  const toplam = perfToplami(sinav.olcutler, sinav.puanlar[ogrenci.id])
  return (
    <>
      <p className="ozet">
        <span>Ad Soyad: <strong>{ogrenci.ad}</strong></span><span>No: <strong>{ogrenci.no}</strong></span>
        <span>Puan: <strong>{sayi(toplam)} / 100</strong></span>
      </p>
      <table className="genis">
        <thead><tr><th>Soru No</th><th className="metin">Öğrenme çıktısı</th><th>Maksimum puan</th><th>Öğrencinin puanı</th></tr></thead>
        <tbody>
          {sinav.olcutler.map((s, i) => (
            <tr key={s.id}><td>{i + 1}</td><td className="metin">{s.ad}</td><td>{sayi(s.puan)}</td><td>{sayi(sinav.puanlar[ogrenci.id]?.[s.id] ?? 0)}</td></tr>
          ))}
          <tr><td /><td className="metin"><strong>Toplam</strong></td><td>100</td><td><strong>{sayi(toplam)}</strong></td></tr>
        </tbody>
      </table>
      <h4>Öğrenme çıktısı bazlı performans</h4>
      <table className="genis">
        <thead>
          <tr><th className="metin">Öğrenme çıktısı</th><th>Soru sayısı</th><th>Maksimum puan</th><th>Öğrencinin puanı</th><th>Başarı (%)</th><th className="metin">Öğrencinin durumu ve öneri</th></tr>
        </thead>
        <tbody>
          {ciktiAnalizi(sinav, [ogrenci.id]).map(c => (
            <tr key={c.ad}>
              <td className="metin">{c.ad}</td><td>{c.soruSayisi}</td><td>{sayi(c.enFazla)}</td><td>{sayi(c.alinan)}</td><td>%{sayi(c.yuzde)}</td>
              <td className="metin"><DuzeyEtiketi yuzde={c.yuzde!} />: {ONERI[duzey(c.yuzde!)]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function DuzeyEtiketi({ yuzde }: { yuzde: number }) {
  const d = duzey(yuzde)
  return <strong><span aria-hidden className={DUZEY_SINIFI[d]}>{DUZEY_SIMGESI[d]}</span> {d}</strong>
}
