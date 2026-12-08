// Plan ekranından açılanlar: yıllık ve günlük planın yazdırma önizlemesi, hafta düzeltme, temrin aktarma.
import { bilgiVer } from './ileti'
import { useState } from 'react'
import { kilitliMi } from './hesap'
import { yeniId, type Veri, type YillikPlan } from './model'
import type { Degistir } from './ortak'
import { Pencere } from './Pencere'
import { gunlukPlan, planBasligi, planTablosu } from './planCikti'
import { satirDuzelt } from './planUret'
import { Simge } from './Simge'
import { tarihMetni } from './yil'

function Cikti({ yon, kapat, ipucu, children }: { yon: 'portrait' | 'landscape'; kapat: () => void; ipucu: string; children: React.ReactNode }) {
  return (
    <div className={`rapor plan-ciktisi ${yon === 'landscape' ? 'yatay' : ''}`}>
      <style>{`@media print { @page { size: A4 ${yon}; margin: 10mm; } }`}</style>
      <div className="satir yazdirma-disi">
        <button className="geri-dugmesi" onClick={kapat}>← Geri</button>
        <button className="kaydet" onClick={() => window.print()}><Simge ad="yazdir" /> Yazdır / PDF olarak kaydet</button>
        <span className="ipucu">{ipucu}</span>
      </div>
      {children}
    </div>
  )
}

export function YillikCikti({ veri, plan, kapat }: { veri: Veri; plan: YillikPlan; kapat: () => void }) {
  const tablo = planTablosu(plan)
  const boylar = (obekler: [number, number][]) => new Map(obekler.map(([a, b]) => [a, b - a + 1]))
  const ayBasi = boylar(tablo.aylar)
  const hucreBasi = tablo.birlesikler.map(boylar)
  const toplam = tablo.genislikler.reduce((a, b) => a + b, 0)
  return (
    <Cikti yon="landscape" kapat={kapat} ipucu="PDF için yazıcı olarak “PDF olarak kaydet” seçin.">
      <div className="rapor-baslik"><strong>{veri.ayarlar.okul}</strong><h3>{planBasligi(plan)}</h3></div>
      <div className="kaydir">
        <table className="genis plan-tablosu">
          <colgroup>{tablo.genislikler.map((g, i) => <col key={i} style={{ width: `${(100 * g) / toplam}%` }} />)}</colgroup>
          <thead><tr><th>AY</th><th>HAFTA</th><th>SAAT</th>{tablo.sutunlar.map(s => <th key={s}>{s}</th>)}</tr></thead>
          <tbody>
            {tablo.satirlar.map((s, i) => (s.tatil ? (
              <tr key={i} className="tatil"><td colSpan={3 + tablo.sutunlar.length}>{s.tatil.toLocaleUpperCase('tr')} {s.hafta && `(${s.hafta.replace(/\n/g, ' ')})`}</td></tr>
            ) : (
              <tr key={i}>
                {ayBasi.has(i) && <th className="ay" rowSpan={ayBasi.get(i)}><span className="dik">{s.ay}</span></th>}
                <td className="orta-hucre">{s.hafta}</td><td className="orta-hucre">{s.saat}</td>
                {s.hucreler.map((h, k) => hucreBasi[k].has(i) && <td key={k} className="metin" rowSpan={hucreBasi[k].get(i)}>{h}</td>)}
              </tr>
            )))}
          </tbody>
        </table>
      </div>
      <div className="imzalar"><div>{veri.ayarlar.ogretmen}<br />Ders Öğretmeni</div><div>UYGUNDUR<br />{veri.ayarlar.mudur}<br />Okul Müdürü</div></div>
    </Cikti>
  )
}

export function GunlukCikti({ veri, plan, sira, kapat }: { veri: Veri; plan: YillikPlan; sira: number; kapat: () => void }) {
  const gunluk = gunlukPlan(veri, plan, sira)!
  /** Yazdırmadan önce her yazı yerinde değiştirilebilir; kaydedilmez. */
  const yazi = (m: string) => <div className="duzenlenir" contentEditable suppressContentEditableWarning spellCheck={false}>{m}</div>
  const ipucu = 'Yazdırmadan önce metinlere tıklayıp değiştirebilirsiniz; bu değişiklik saklanmaz.'
  if (gunluk.klasik) {
    return (
      <Cikti yon="portrait" kapat={kapat} ipucu={ipucu}>
        {!veri.ayarlar.okul && <p className="uyari yazdirma-disi">Başlığa okul adının yazılması için Ayarlar'da okul adını kaydedin.</p>}
        <div className="klasik-gunluk">
          <header>{gunluk.basliklar.map(b => <strong key={b}>{b}</strong>)}</header>
          {gunluk.kimlik.map(([ad, deger]) => <div key={ad} className="kunye"><strong>{ad}</strong>{yazi(deger)}</div>)}
          {gunluk.bolumler.map((b, i) => (
            <section key={b.baslik} className={['kazanim', 'islenis', 'asama', 'asama', 'asama', 'arac', 'olcme'][i]}>
              <h4>{b.baslik}:</h4>
              {b.alanlar.map(([ad, deger]) => (
                <ul key={ad} contentEditable suppressContentEditableWarning spellCheck={false}>{deger.split('\n').map((s, j) => <li key={j}>{s}</li>)}</ul>
              ))}
            </section>
          ))}
        </div>
        <div className="imzalar">
          <div>{veri.ayarlar.ogretmen}<br />Ders Öğretmeni</div>
          <div>UYGUNDUR<br />{veri.ayarlar.mudur}<br />Okul Müdürü</div>
        </div>
      </Cikti>
    )
  }
  return (
    <Cikti yon="portrait" kapat={kapat} ipucu={ipucu}>
      <div className="rapor-baslik">{gunluk.basliklar.map(b => <strong key={b}>{b}</strong>)}</div>
      <table className="genis gunluk-tablosu">
        <tbody>{gunluk.kimlik.map(([ad, deger]) => <tr key={ad}><th className="metin">{ad}</th><td className="metin">{yazi(deger)}</td></tr>)}</tbody>
      </table>
      {gunluk.bolumler.map(b => (
        <section key={b.baslik} className="gunluk-bolum">
          <h4>{b.baslik}</h4>
          {b.alanlar.map(([ad, deger]) => <div key={ad}>{ad && <strong>{ad}:</strong>}{yazi(deger)}</div>)}
        </section>
      ))}
      <div className="imzalar">
        <div>{tarihMetni(gunluk.tarih)}<br />{veri.ayarlar.ogretmen}<br />Ders Öğretmeni</div>
        <div>UYGUNDUR<br />{tarihMetni(gunluk.tarih)}<br />{veri.ayarlar.mudur}<br />Okul Müdürü</div>
      </div>
    </Cikti>
  )
}

export function HaftaDuzenle({ plan, sira, degistir, kapat }: { plan: YillikPlan; sira: number; degistir: Degistir; kapat: () => void }) {
  const [hucreler, setHucreler] = useState(() => plan.sutunlar.map((_, i) => plan.metinler[plan.satirlar[sira].h[i]] ?? ''))
  return (
    <Pencere baslik="Haftayı düzelt" altBaslik={plan.ad} kapat={kapat}
      alt={<><button onClick={kapat}>Vazgeç</button><button className="kaydet" onClick={() => {
        degistir(v => satirDuzelt(v.planlar!.find(p => p.id === plan.id)!, sira, hucreler))
        kapat()
      }}><Simge ad="kaydet" /> Kaydet</button></>}>
      {plan.sutunlar.map((s, i) => (
        <label key={i} className="alan">{s}
          <textarea rows={Math.min(8, hucreler[i].split('\n').length + 1)} value={hucreler[i]} onChange={e => setHucreler(h => h.map((x, j) => (j === i ? e.target.value : x)))} />
        </label>
      ))}
    </Pencere>
  )
}

const ayniAd = (a: string, b: string) => a.trim().toLocaleUpperCase('tr') === b.trim().toLocaleUpperCase('tr')

/** Ders bilgi formundaki temrinleri, planı izleyen bir dersin Temrinler sekmesine ekler (ölçütsüz). */
export function FormTemrinleri({ veri, plan, degistir, kapat }: { veri: Veri; plan: YillikPlan; degistir: Degistir; kapat: () => void }) {
  const dersler = veri.dersler.filter(d => d.planId === plan.id && !d.kultur && !d.mesem && !kilitliMi(veri.dersler, d))
  const [dersId, setDersId] = useState(dersler[0]?.id ?? '')
  const ders = dersler.find(d => d.id === dersId)
  const [secili, setSecili] = useState<Set<string>>(() => new Set())
  const [grup, setGrup] = useState<1 | 2>(1)
  const birimler = plan.kaynak!.bilgi.birimler
  const varMi = (ad: string) => !!ders?.temrinler.some(t => ayniAd(t.ad, ad))
  const secilen = birimler.flatMap((b, i) => b.temrinler.filter((t, j) => secili.has(`${i}-${j}`) && !varMi(t)))
  const isaretle = (anahtarlar: string[], acik: boolean) => setSecili(s => {
    const y = new Set(s)
    for (const a of anahtarlar) if (acik) y.add(a); else y.delete(a)
    return y
  })
  return (
    <Pencere baslik="Temrinleri derse aktar" altBaslik={plan.ad} kapat={kapat}
      alt={<><button onClick={kapat}>Vazgeç</button><button className="kaydet" disabled={!ders || !secilen.length} onClick={() => {
        degistir(v => {
          const d = v.dersler.find(x => x.id === dersId)!
          d.temrinler.push(...secilen.map(ad => ({ id: yeniId(), ad, tarih: '', grup: d.ikiUygulama ? grup : 1, olcutler: [] })))
        })
        void bilgiVer(`${secilen.length} temrin eklendi.`)
        kapat()
      }}><Simge ad="kaydet" /> {secilen.length} temrin ekle</button></>}>
      {!ders ? <p>Önce bu planı temrin kullanan bir derse bağlayın (“Planı izleyen dersler”).</p> : (
        <>
          <label className="alan">Ders
            <select value={dersId} onChange={e => setDersId(e.target.value)}>
              {dersler.map(d => <option key={d.id} value={d.id}>{veri.siniflar.find(s => s.id === d.sinifId)?.ad} · {d.ad} · {d.donem}. dönem</option>)}
            </select>
          </label>
          {ders.ikiUygulama && (
            <label className="alan">Eklenecek uygulama
              <select value={grup} onChange={e => setGrup(Number(e.target.value) as 1 | 2)}><option value={1}>Uygulama 1</option><option value={2}>Uygulama 2</option></select>
            </label>
          )}
          <p className="ipucu">Yalnız bu dönem yaptıracaklarınızı seçin: dersteki her temrin uygulama ortalamasına girer. Temrinler ölçütsüz (100 üzerinden puan) eklenir.</p>
          {birimler.map((b, i) => {
            const anahtarlar = b.temrinler.map((_, j) => `${i}-${j}`)
            return b.temrinler.length > 0 && (
              <fieldset key={i} className="plan-dersleri">
                <legend>{b.ad}</legend>
                <label className="secim-satiri"><input type="checkbox" checked={anahtarlar.every(a => secili.has(a))} onChange={e => isaretle(anahtarlar, e.target.checked)} /><span><strong>Tümü</strong></span></label>
                {b.temrinler.map((t, j) => (
                  <label key={j} className="secim-satiri">
                    <input type="checkbox" checked={!varMi(t) && secili.has(anahtarlar[j])} disabled={varMi(t)} onChange={e => isaretle([anahtarlar[j]], e.target.checked)} />
                    <span>{t}{varMi(t) && <small> derste var</small>}</span>
                  </label>
                ))}
              </fieldset>
            )
          })}
        </>
      )}
    </Pencere>
  )
}
