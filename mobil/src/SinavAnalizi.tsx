// Kazanım bazlı yazılının analizi: masaüstündeki raporun hesapları (`analiz.ts`), telefona uygun kartlarla.
// BEP öğrencileri ayrı soruları cevapladığı için sınıf analizine girmez; raporları kendi sorularından çıkar.
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ciktiAnalizi, duzey, gucluk, istatistik, katildi, maddeGucluk, ONERI, SINIRLAR } from '@ortak/analiz'
import type { Ayarlar, Cizelge, Ders, Ogrenci, Sinif, Yazili } from '@ortak/model'
import { perfToplami } from '@ortak/performans'
import { OgrenciRaporu as CiktiOgrenci, SinifAnalizi as CiktiSinif } from '@ortak/SinavRapor'
import { RaporBaslik } from '@ortak/Yazdirma'
import { kasa } from './kasa'
import { TamEkran } from './ortak'

const sayi = (n: number | null, basamak = 1) => (n === null ? '–' : n.toLocaleString('tr-TR', { maximumFractionDigits: basamak }))
const DUZEY_RENGI = { Yüksek: 'yesil', Orta: 'sari', Düşük: 'kirmizi' } as const

const Cubuk = ({ yuzde, renk }: { yuzde: number; renk?: string }) => (
  <span className="analiz-cubugu"><span className={renk} style={{ width: `${Math.max(0, Math.min(100, yuzde))}%` }} /></span>
)

export function SinavAnalizi({ ayarlar, ders, sinif, yazili, kapat }: { ayarlar: Ayarlar; ders: Ders; sinif: Sinif; yazili: Yazili; kapat: () => void }) {
  const [secim, setSecim] = useState('')
  const sinav = ders.sinavlar![yazili]!
  const bepSinavi: Cizelge = { ...sinav, olcutler: sinav.bepOlcutler ?? [] }
  const katilanlar = sinif.ogrenciler.filter(o => !o.bep && katildi(sinav, o.id))
  const bepKatilanlar = sinif.ogrenciler.filter(o => o.bep && katildi(bepSinavi, o.id))
  const raporlu = [...katilanlar, ...bepKatilanlar]
  const secilen = raporlu.find(o => o.id === secim)
  const [imza, setImza] = useState(false)
  const [hata, setHata] = useState('')
  const sinavi = (o: Ogrenci) => (o.bep ? bepSinavi : sinav)
  const sinavAdi = `${ders.donem}. Dönem ${yazili === 'y1' ? '1' : '2'}. Yazılı Sınavı`
  const ciktiOgrencileri = secim === 'hepsi' ? raporlu : secilen ? [secilen] : []
  const cikabilir = secim ? ciktiOgrencileri.length > 0 : katilanlar.length > 0
  const baslik = (rapor: string) => <RaporBaslik ayarlar={ayarlar} ders={ders} sinif={sinif} ustBilgi={sinavAdi} baslik={rapor} />

  async function indir() {
    setHata('')
    try {
      await kasa.yazdir({ ad: `${sinif.ad} ${ders.ad} ${sinavAdi} ${secim ? 'Öğrenci Raporu' : 'Analizi'}` })
    } catch (e) {
      console.error(e)
      setHata('Yazdırma penceresi açılamadı.')
    }
  }
  return (
    <TamEkran baslik={`${yazili === 'y1' ? '1' : '2'}. Yazılı analizi`} kapat={kapat}>
      <select aria-label="Rapor" value={secim} onChange={e => setSecim(e.target.value)}>
        <option value="">Sınıf analizi</option>
        {raporlu.length > 0 && <option value="hepsi">Tüm öğrenci raporları</option>}
        {raporlu.map(o => <option key={o.id} value={o.id}>{o.no} {o.ad}{o.bep ? ' (BEP)' : ''}</option>)}
      </select>
      {raporlu.length === 0 ? <p className="bos">Henüz soru puanı girilmiş öğrenci yok.</p>
        : secim === 'hepsi' ? <p className="ipucu">{raporlu.length} öğrencinin raporu, her biri ayrı sayfada indirilir.</p>
        : secilen ? <OgrenciRaporu sinav={secilen.bep ? bepSinavi : sinav} ogrenci={secilen} />
          : katilanlar.length === 0 ? <p className="bos">Sınıf sorularına puan girilmiş öğrenci yok. BEP öğrencilerinin raporlarını yukarıdan seçin.</p>
            : <SinifAnalizi sinav={sinav} sinif={sinif} katilanlar={katilanlar} />}
      {cikabilir && (
        <>
          {!secim && (
            <label className="anahtar-satiri">
              <span><strong>İmza alanları</strong><small>Ders öğretmeni{ayarlar.mudur ? ' ve okul müdürü' : ''}</small></span>
              <input type="checkbox" checked={imza} onChange={e => setImza(e.target.checked)} />
            </label>
          )}
          <button className="genis ana" onClick={() => void indir()}>PDF olarak indir</button>
          <p className="ipucu">Açılan pencerede yazıcı olarak "PDF olarak kaydet" seçin.</p>
        </>
      )}
      {hata && <p className="hata" role="alert">{hata}</p>}
      {/* Yalnız çıktıda görünen rapor: bilgisayardaki programla aynı tablolar */}
      {cikabilir && createPortal(
        <div className="cikti rapor">
          {secim ? ciktiOgrencileri.map(o => (
            <section className="ogrenci-raporu" key={o.id}>
              {baslik('Öğrenci Sınav Raporu')}
              <CiktiOgrenci sinav={sinavi(o)} ogrenci={o} />
            </section>
          )) : (
            <>
              {baslik('Sınav Analiz Raporu')}
              <CiktiSinif sinav={sinav} sinif={sinif} katilanlar={katilanlar} />
              {imza && (
                <div className="imzalar">
                  <div>{ayarlar.ogretmen}<br />Ders Öğretmeni<br /><br />İmza</div>
                  {ayarlar.mudur && <div>{ayarlar.mudur}<br />Okul Müdürü<br /><br />İmza</div>}
                </div>
              )}
            </>
          )}
        </div>, document.body)}
    </TamEkran>
  )
}

function SinifAnalizi({ sinav, sinif, katilanlar }: { sinav: Cizelge; sinif: Sinif; katilanlar: Ogrenci[] }) {
  const idler = katilanlar.map(o => o.id)
  const ist = istatistik(sinav, idler)!
  const ciktilar = ciktiAnalizi(sinav, idler)
  const sorular = sinav.olcutler.map((s, i) => ({ ...s, no: i + 1, p: maddeGucluk(sinav, idler, s.id)! }))
  const mevcut = sinif.ogrenciler.filter(o => !o.ayrildi || idler.includes(o.id))
  const bepler = mevcut.filter(o => o.bep)
  const girmeyen = mevcut.filter(o => !o.bep && !idler.includes(o.id))
  const destek = ciktilar.filter(c => duzey(c.yuzde!) === 'Düşük')
  const enCok = Math.max(1, ...ist.dagilim)
  return (
    <>
      <dl className="ozet">
        <div><dt>Ortalama</dt><dd>{sayi(ist.ortalama, 2)}</dd></div>
        <div><dt>En yüksek / düşük</dt><dd>{sayi(ist.enYuksek)} / {sayi(ist.enDusuk)}</dd></div>
        <div><dt>50 ve üstü</dt><dd>%{sayi(ist.basariYuzdesi, 0)}</dd></div>
      </dl>
      <p className="ipucu">Mevcut {mevcut.length} · katılan {katilanlar.length} · {sorular.length} soru · {ciktilar.length} öğrenme çıktısı</p>
      {girmeyen.length > 0 && <p className="ipucu">Analize alınmayan: {girmeyen.map(o => `${o.no} ${o.ad}${sinav.kodlar?.[o.id] ? ` (${sinav.kodlar[o.id]})` : ''}`).join(', ')}</p>}
      {bepler.length > 0 && <p className="ipucu">Ayrı sorular cevapladığı için analize alınmayan BEP öğrencileri: {bepler.map(o => `${o.no} ${o.ad}`).join(', ')}</p>}

      <section className="yedek-kutusu">
        <strong>Sorular ve madde güçlüğü</strong>
        {sorular.map(s => (
          <div key={s.id} className="analiz-satiri">
            <span><b>S{s.no}</b> {s.ad} <small>{sayi(s.puan)} puan · güçlük {sayi(s.p, 2)} · {gucluk(s.p)}</small></span>
            <Cubuk yuzde={100 * s.p} />
          </div>
        ))}
      </section>

      <section className="yedek-kutusu">
        <strong>Öğrenme çıktısı bazlı başarı</strong>
        {ciktilar.map(c => (
          <div key={c.ad} className="analiz-satiri">
            <span>{c.ad} <small>{c.soruSayisi} soru · ort. {sayi(c.alinan, 2)} / {sayi(c.enFazla)} · %{sayi(c.yuzde)} · <b className={DUZEY_RENGI[duzey(c.yuzde!)]}>{duzey(c.yuzde!)}</b></small></span>
            <Cubuk yuzde={c.yuzde!} renk={DUZEY_RENGI[duzey(c.yuzde!)]} />
          </div>
        ))}
        <small>{destek.length ? `Destek gerektiren: ${destek.map(c => c.ad).join('; ')}` : 'Sınıf genelinde "Düşük" düzeyde kalan öğrenme çıktısı yok.'}</small>
      </section>

      <section className="yedek-kutusu">
        <strong>Puan dağılımı (öğrenci sayısı)</strong>
        <div className="dagilim">
          {ist.dagilim.map((n, i) => (
            <div key={i} title={`${i * 10}-${i * 10 + 10}: ${n} öğrenci`}>
              <small>{n || ''}</small><span style={{ height: `${(n / enCok) * 100}%` }} /><small>{i * 10}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="yedek-kutusu">
        <strong>Öğrenci puanları</strong>
        {katilanlar.map(o => (
          <div key={o.id} className="analiz-satiri">
            <span><i>{o.no}</i>{o.ad} <small>{sorular.map(s => `S${s.no}: ${sayi(sinav.puanlar[o.id]?.[s.id] ?? 0)}`).join(' · ')}</small></span>
            <b>{sayi(perfToplami(sinav.olcutler, sinav.puanlar[o.id]))}</b>
          </div>
        ))}
      </section>
      <p className="ipucu">
        Madde güçlüğü = sorunun sınıf ortalaması / maksimum puanı. {sayi(SINIRLAR.kolay, 2)} ve üstü kolay, {sayi(SINIRLAR.ortaGucluk, 2)} ve üstü orta,
        altı zor. Başarı: %{SINIRLAR.yuksek} ve üstü Yüksek, %{SINIRLAR.orta} ve üstü Orta, altı Düşük.
      </p>
    </>
  )
}

function OgrenciRaporu({ sinav, ogrenci }: { sinav: Cizelge; ogrenci: Ogrenci }) {
  const toplam = perfToplami(sinav.olcutler, sinav.puanlar[ogrenci.id])
  return (
    <>
      <dl className="ozet">
        <div><dt>No</dt><dd>{ogrenci.no}</dd></div>
        <div><dt>Puan</dt><dd>{sayi(toplam)}</dd></div>
        <div><dt>Soru</dt><dd>{sinav.olcutler.length}</dd></div>
      </dl>
      <section className="yedek-kutusu">
        <strong>{ogrenci.ad}{ogrenci.bep ? ' (BEP soruları)' : ''}</strong>
        {sinav.olcutler.map((s, i) => (
          <div key={s.id} className="analiz-satiri">
            <span><b>S{i + 1}</b> {s.ad}</span><b>{sayi(sinav.puanlar[ogrenci.id]?.[s.id] ?? 0)} / {sayi(s.puan)}</b>
          </div>
        ))}
      </section>
      <section className="yedek-kutusu">
        <strong>Öğrenme çıktısı bazlı performans</strong>
        {ciktiAnalizi(sinav, [ogrenci.id]).map(c => (
          <div key={c.ad} className="analiz-satiri">
            <span>{c.ad} <small>{sayi(c.alinan)} / {sayi(c.enFazla)} · %{sayi(c.yuzde)} · <b className={DUZEY_RENGI[duzey(c.yuzde!)]}>{duzey(c.yuzde!)}</b>: {ONERI[duzey(c.yuzde!)]}</small></span>
            <Cubuk yuzde={c.yuzde!} renk={DUZEY_RENGI[duzey(c.yuzde!)]} />
          </div>
        ))}
      </section>
    </>
  )
}
