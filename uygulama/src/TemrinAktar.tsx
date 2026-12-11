import { bilgiVer } from './ileti'
import { useState } from 'react'
import sablonAdresi from './temrin-sablonu.docx?url'
import { yeniId, type Ders, type Grup, type Olcut, type Temrin } from './model'
import { OlcutDuzenle } from './OlcutDuzenle'
import { Pencere } from './Pencere'
import { Simge } from './Simge'
import { enYuksek, yeniPuan, yuzMu } from './performans'
import { pdfTemrinCoz, solSutunuAt, type PdfTemrin } from './pdfTemrin'

const ayniAd = (a: string, b: string) => a.trim().toLocaleUpperCase('tr') === b.trim().toLocaleUpperCase('tr')

/** Ölçütlü temrinin puan toplamı 100 değilse aktarılmaz. */
const aktarilabilir = (olcutler: Olcut[]) => !olcutler.length || yuzMu(olcutler)

interface Bulunan {
  ad: string
  olcutler: Olcut[]
  uyarilar: string[]
  secili: boolean
  varOlan: boolean
  /** PDF'ten toplamı 100 olmadan gelen temrinin ölçütleri burada düzeltilir. */
  duzeltmeli: boolean
}

function hazirla(t: PdfTemrin, varOlan: boolean): Bulunan {
  const olcutler = t.olcutler.map(o => ({ id: yeniId(), ...o }))
  const uygun = aktarilabilir(olcutler)
  return { ad: t.ad, olcutler, uyarilar: t.uyarilar, varOlan, secili: !varOlan && uygun, duzeltmeli: !uygun }
}

/** "PDF'ten temrin ekle" düğmesi; dosya seçimi, açıklama ve bulunan temrinler pencerede. */
export function TemrinAktar({ ders, ikili, ilkGrup, ekle }: { ders: Ders; ikili: boolean; ilkGrup: Grup; ekle: (temrinler: Temrin[]) => void }) {
  const [acik, setAcik] = useState(false)
  return (
    <>
      <button onClick={() => setAcik(true)} aria-haspopup="dialog"><Simge ad="dosya" /> PDF'ten temrin ekle</button>
      {acik && <AktarPenceresi ders={ders} ikili={ikili} ilkGrup={ilkGrup} kapat={() => setAcik(false)}
        ekle={yeni => { ekle(yeni); setAcik(false); bilgiVer(`${yeni.length} temrin eklendi.`) }} />}
    </>
  )
}

function AktarPenceresi({ ders, ikili, ilkGrup, ekle, kapat }: { ders: Ders; ikili: boolean; ilkGrup: Grup; ekle: (temrinler: Temrin[]) => void; kapat: () => void }) {
  const [bulunan, setBulunan] = useState<Bulunan[]>([])
  const [grup, setGrup] = useState<Grup>(ilkGrup)
  const [durum, setDurum] = useState('')

  async function oku(dosya: File) {
    setBulunan([])
    setDurum('Okunuyor…')
    try {
      const { pdfSatirlari } = await import('./pdfYukle')
      const temrinler = pdfTemrinCoz(await pdfSatirlari(new Uint8Array(await dosya.arrayBuffer()), solSutunuAt))
      setBulunan(temrinler.map(t => hazirla(t, ders.temrinler.some(x => ayniAd(x.ad, t.ad)))))
      setDurum(temrinler.length ? '' : 'Bu dosyada temrin bulunamadı. "Temrin adı" ve "Ölçütler" satırları olan bir PDF seçin.')
    } catch (e) {
      console.error(e)
      setDurum('PDF okunamadı.')
    }
  }

  const secilen = bulunan.filter(t => t.secili)

  /** Ölçütler değişince toplam 100 olduysa temrin kendiliğinden seçilir. */
  function olcutDegistir(i: number, islem: (olcutler: Olcut[]) => Olcut[]) {
    setBulunan(b => b.map((x, j) => {
      if (j !== i) return x
      const olcutler = islem(x.olcutler.map(o => ({ ...o })))
      const uygun = aktarilabilir(olcutler)
      return { ...x, olcutler, secili: uygun && (aktarilabilir(x.olcutler) ? x.secili : !x.varOlan) }
    }))
  }

  function kaydet() {
    if (secilen.some(t => t.olcutler.some(o => !o.ad.trim()))) return bilgiVer('Adı boş olan ölçüt var. Adını yazın ya da silin.')
    ekle(secilen.map(t => ({
      id: yeniId(), ad: t.ad, tarih: '', grup: ikili ? grup : 1,
      olcutler: t.olcutler,
    })))
  }

  return (
    <Pencere genis baslik="PDF'ten temrin ekle" altBaslik={ders.ad} kapat={kapat}
      alt={<>
        {ikili && bulunan.length > 0 && (
          <label>Eklenecek grup{' '}
            <select value={grup} onChange={e => setGrup(Number(e.target.value) as Grup)}>
              <option value={1}>Uygulama 1</option>
              <option value={2}>Uygulama 2</option>
            </select>
          </label>
        )}
        <button onClick={kapat}>Vazgeç</button>
        <button className="kaydet" disabled={!secilen.length} onClick={kaydet}>Kaydet ({secilen.length} temrin)</button>
      </>}>
    <div className="aktar">
      <div className="satir">
        <label className="dosya-dugmesi"><Simge ad="dosya" /> PDF dosyası seç
          <input type="file" accept=".pdf,application/pdf" data-odak onChange={e => {
            const dosya = e.target.files?.[0]
            e.target.value = ''
            if (dosya) void oku(dosya)
          }} />
        </label>
        {durum && <span role="status" className="uyari">{durum}</span>}
      </div>
      <details open={!bulunan.length}>
        <summary>PDF nasıl hazırlanır?</summary>
        <ol>
          <li><a href={sablonAdresi} download="temrin-sablonu.docx">Boş şablonu indirin</a> (Word ya da LibreOffice ile açılır).</li>
          <li>Her temrin için "Temrin adı" ve "Ölçütler" satırlarını doldurun. Daha çok temrin için bu iki satırı kopyalayıp alta yapıştırın.</li>
          <li>Ölçütleri her satıra bir tane, <code>AD:puan</code> biçiminde yazın (ör. <code>ÖNLÜK:5</code>). Puanların toplamı 100 olmalı.</li>
          <li>Ölçüt adında <code>:</code> ve <code>,</code> kullanmayın. Tablonun dışına yazı eklemeyin.</li>
          <li>Kullanmadığınız tablo satırlarını silin, belgeyi PDF olarak kaydedip yukarıdan seçin.</li>
          <li>Bulunan temrinler aşağıda listelenir; eklenecekleri işaretleyip Kaydet'e basın. Aynı adda temrin varsa işaretsiz gelir.</li>
        </ol>
      </details>
      {bulunan.length > 0 && (
        <fieldset>
          <legend>PDF'te bulunan temrinler</legend>
          {bulunan.map((t, i) => {
            const toplam = enYuksek(t.olcutler)
            const uygun = aktarilabilir(t.olcutler)
            return (
              <div key={i}>
                <label>
                  <input type="checkbox" checked={t.secili} disabled={!uygun}
                    onChange={e => setBulunan(b => b.map((x, j) => (j === i ? { ...x, secili: e.target.checked } : x)))} />{' '}
                  <strong>{t.ad}</strong> ({t.olcutler.length} ölçüt, {toplam} puan)
                </label>
                {t.varOlan && <span className="uyari"> Bu adda temrin zaten var.</span>}
                {!uygun && <div className="uyari">Toplam {toplam}; 100 olmalı. Aşağıdan düzeltin.</div>}
                {/* Toplamla ilgili uyarılar yukarıda güncel olarak gösterilir */}
                {t.uyarilar.filter(u => !uygun || !/toplam/i.test(u)).filter(u => !u.startsWith('Ölçüt puanlarının'))
                  .map(u => <div key={u} className="uyari">{u}</div>)}
                {t.duzeltmeli && uygun && <div className="tamam">✓ Toplam 100 oldu, aktarılabilir.</div>}
                <details open={t.duzeltmeli}>
                  <summary>{t.duzeltmeli ? 'Ölçütleri düzelt' : 'Ölçütleri düzenle'}</summary>
                  <OlcutDuzenle
                    olcutler={t.olcutler}
                    asan={() => false}
                    degistir={(id, islem) => olcutDegistir(i, l => { islem(l.find(o => o.id === id)!); return l })}
                    ekle={() => olcutDegistir(i, l => [...l, { id: yeniId(), ad: '', puan: yeniPuan(l) }])}
                    sil={id => olcutDegistir(i, l => l.filter(o => o.id !== id))} />
                </details>
              </div>
            )
          })}
        </fieldset>
      )}
    </div>
    </Pencere>
  )
}
