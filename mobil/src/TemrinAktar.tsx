// Temrinleri ölçütleriyle dosyadan alma: masaüstünün şablonu (Word ya da PDF) okunur, toplamı 100 olmayanlar burada düzeltilir.
import { useState } from 'react'
import { yeniId, type Grup, type Olcut, type Temrin } from '@ortak/model'
import { enYuksek, yeniPuan, yuzMu } from '@ortak/performans'
import { docxOku } from '@ortak/docxOku'
import { docxTemrinSatirlari, pdfTemrinCoz, solSutunuAt } from '@ortak/pdfTemrin'
import sablonAdresi from '@ortak/temrin-sablonu.docx?url'
import { OlcutListesi } from './Duzenle'
import { kasa } from './kasa'
import { TamEkran } from './ortak'

const ayniAd = (a: string, b: string) => a.trim().toLocaleUpperCase('tr') === b.trim().toLocaleUpperCase('tr')
const aktarilabilir = (olcutler: Olcut[]) => !olcutler.length || yuzMu(olcutler)

interface Bulunan { ad: string; olcutler: Olcut[]; uyarilar: string[]; secili: boolean; varOlan: boolean }

export function TemrinAktar({ temrinler, ikili, ekle, kapat }: { temrinler: Temrin[]; ikili: boolean; ekle: (t: Temrin[]) => void; kapat: () => void }) {
  const [bulunan, setBulunan] = useState<Bulunan[]>([])
  const [grup, setGrup] = useState<Grup>(1)
  const [durum, setDurum] = useState('')
  const [hata, setHata] = useState('')
  const secilen = bulunan.filter(t => t.secili)

  async function oku(dosya: File) {
    setBulunan([])
    setDurum('Okunuyor…')
    try {
      const veri = new Uint8Array(await dosya.arrayBuffer())
      // Sağlayıcı adı uzantısız verebilir; .docx bir zip'tir ve "PK" ile başlar
      const word = veri[0] === 0x50 && veri[1] === 0x4b
      const okunan = pdfTemrinCoz(word ? docxTemrinSatirlari(await docxOku(veri))
        : await (await import('@ortak/pdfYukle')).pdfSatirlari(veri, solSutunuAt))
      setBulunan(okunan.map(t => {
        const olcutler = t.olcutler.map(o => ({ id: yeniId(), ...o }))
        const varOlan = temrinler.some(x => ayniAd(x.ad, t.ad))
        return { ad: t.ad, olcutler, uyarilar: t.uyarilar, varOlan, secili: !varOlan && aktarilabilir(olcutler) }
      }))
      setDurum(okunan.length ? '' : 'Bu dosyada temrin bulunamadı. "Temrin adı" ve "Ölçütler" satırları olan şablon dosyasını seçin.')
    } catch (e) {
      console.error(e)
      setDurum('Dosya okunamadı. Word (.docx) ya da PDF seçin.')
    }
  }

  async function sablonKaydet() {
    try {
      const ikili = new Uint8Array(await (await fetch(sablonAdresi)).arrayBuffer())
      const { kaydedildi } = await kasa.dosyaKaydet({
        ad: 'temrin-sablonu.docx', icerik: btoa(Array.from(ikili, b => String.fromCharCode(b)).join('')),
        tur: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      })
      if (kaydedildi) setDurum('Şablon kaydedildi. Word uygulamasında doldurup buradan seçin.')
    } catch (e) {
      console.error(e)
      setDurum('Şablon kaydedilemedi.')
    }
  }

  const olcutDegistir = (i: number, islem: (l: Olcut[]) => Olcut[]) => setBulunan(b => b.map((x, j) => {
    if (j !== i) return x
    const olcutler = islem(x.olcutler.map(o => ({ ...o })))
    return { ...x, olcutler, secili: aktarilabilir(olcutler) && (aktarilabilir(x.olcutler) ? x.secili : !x.varOlan) }
  }))

  function kaydet() {
    if (secilen.some(t => t.olcutler.some(o => !o.ad.trim()))) return setHata('Adı boş olan ölçüt var. Adını yazın ya da silin.')
    ekle(secilen.map(t => ({ id: yeniId(), ad: t.ad, tarih: '', grup: ikili ? grup : 1, olcutler: t.olcutler })))
    kapat()
  }

  return (
    <TamEkran baslik="Dosyadan temrin yükle" kapat={kapat} eylem={<button className="ana" disabled={!secilen.length} onClick={kaydet}>Ekle ({secilen.length})</button>}>
      <label className="dosya-sec">
        Word ya da PDF dosyası seç
        <input type="file" accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e => {
          const dosya = e.target.files?.[0]
          e.target.value = ''
          if (dosya) void oku(dosya)
        }} />
      </label>
      {durum && <p className="ipucu" role="status">{durum}</p>}
      {!bulunan.length && (
        <>
          <p className="ipucu">Boş şablonu kaydedin, her temrinin adını ve ölçütlerini yazın (AD:puan biçiminde, toplam 100), sonra dosyayı
            buradan seçin. Word dosyasını ya da PDF hâlini yükleyebilirsiniz.</p>
          <button className="genis" onClick={() => void sablonKaydet()}>Boş şablonu kaydet (.docx)</button>
        </>
      )}
      {hata && <p className="hata" role="alert">{hata}</p>}
      {ikili && bulunan.length > 0 && (
        <div className="bolumlu">
          {([1, 2] as const).map(g => <button key={g} aria-pressed={grup === g} onClick={() => setGrup(g)}>Uygulama {g}</button>)}
        </div>
      )}
      {bulunan.map((t, i) => {
        const uygun = aktarilabilir(t.olcutler)
        return (
          <div key={i} className="yedek-kutusu">
            <label className="anahtar-satiri">
              <span><strong>{t.ad}</strong><small>{t.olcutler.length} ölçüt · {enYuksek(t.olcutler)} puan</small></span>
              <input type="checkbox" checked={t.secili} disabled={!uygun}
                onChange={e => { const v = e.target.checked; setBulunan(b => b.map((x, j) => (j === i ? { ...x, secili: v } : x))) }} />
            </label>
            {t.varOlan && <p className="ipucu">Bu adda temrin zaten var.</p>}
            {t.uyarilar.filter(u => !uygun || !/toplam/i.test(u)).filter(u => !u.startsWith('Ölçüt puanlarının')).map(u => <p key={u} className="ipucu">{u}</p>)}
            {uygun ? (
              <small>{t.olcutler.map(o => `${o.ad}: ${o.puan}`).join(' · ')}</small>
            ) : (
              <>
                <p className="hata">Toplam {enYuksek(t.olcutler)}; 100 olmalı. Aşağıdan düzeltin.</p>
                <OlcutListesi olcutler={t.olcutler}
                  degistir={(id, alan) => olcutDegistir(i, l => { Object.assign(l.find(o => o.id === id)!, alan); return l })}
                  ekle={() => olcutDegistir(i, l => [...l, { id: yeniId(), ad: '', puan: yeniPuan(l) }])}
                  sil={id => olcutDegistir(i, l => l.filter(o => o.id !== id))} />
              </>
            )}
          </div>
        )
      })}
    </TamEkran>
  )
}
