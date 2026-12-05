import { useState } from 'react'
import { yeniId, type Veri } from './model'
import type { Degistir } from './ortak'
import { pdfListeCoz, type PdfSinif } from './pdfListe'
import { ayrilabilir } from './taslak'

const sade = (ad: string) => ad.replace(/[^\p{L}\p{N}]/gu, '').toLocaleUpperCase('tr')

export function PdfAktar({ yil, veri, degistir, sec }: { yil: string; veri: Veri; degistir: Degistir; sec: (sinifId: string) => void }) {
  const [bulunan, setBulunan] = useState<PdfSinif[]>([])
  const [durum, setDurum] = useState('')

  async function oku(dosya: File) {
    setBulunan([])
    setDurum('Okunuyor…')
    try {
      // PDF kitaplığı yalnız gerektiğinde yüklenir
      const { pdfSatirlari } = await import('./pdfYukle')
      const siniflar = pdfListeCoz(await pdfSatirlari(new Uint8Array(await dosya.arrayBuffer()))).filter(s => s.ogrenciler.length)
      setBulunan(siniflar)
      setDurum(siniflar.length ? '' : 'Bu dosyada sınıf listesi bulunamadı. e-Okul\'dan alınan "Sınıf Listesi" PDF\'i seçin.')
    } catch (e) {
      console.error(e)
      setDurum('PDF okunamadı.')
    }
  }

  function bitir(i: number) {
    setBulunan(b => b.filter((_, j) => j !== i))
  }

  return (
    <div>
      <p>
        <label>e-Okul sınıf listesi PDF'inden aktar:{' '}
          <input type="file" accept=".pdf,application/pdf" onChange={e => {
            const dosya = e.target.files?.[0]
            e.target.value = ''
            if (dosya) void oku(dosya)
          }} />
        </label>
      </p>
      {durum && <p role="status" className="uyari">{durum}</p>}
      {bulunan.map((pdf, i) => (
        <Onizleme key={`${pdf.ad}-${i}`} yil={yil} pdf={pdf} veri={veri} degistir={degistir} vazgec={() => bitir(i)}
          tamam={id => { sec(id); bitir(i) }} />
      ))}
    </div>
  )
}

function Onizleme({ yil, pdf, veri, degistir, vazgec, tamam }: {
  yil: string; pdf: PdfSinif; veri: Veri; degistir: Degistir; vazgec: () => void; tamam: (sinifId: string) => void
}) {
  const [ad, setAd] = useState(pdf.ad)
  const mevcut = veri.siniflar.find(s => s.yil === yil && sade(s.ad) === sade(ad))
  const yeni = pdf.ogrenciler.filter(p => !mevcut?.ogrenciler.some(o => o.no === p.no))
  const adiDegisen = pdf.ogrenciler.filter(p => mevcut?.ogrenciler.some(o => o.no === p.no && o.ad !== p.ad))
  const pdfteYok = mevcut?.ogrenciler.filter(o => !o.ayrildi && !pdf.ogrenciler.some(p => p.no === o.no)) ?? []

  async function aktar() {
    if (!await ayrilabilir()) return
    const id = mevcut?.id ?? yeniId()
    degistir(v => {
      let sinif = v.siniflar.find(s => s.id === id)
      if (!sinif) v.siniflar.push((sinif = { id, yil, ad: ad.trim(), ogrenciler: [] }))
      for (const p of pdf.ogrenciler) {
        const o = sinif.ogrenciler.find(x => x.no === p.no)
        if (o) o.ad = p.ad
        else sinif.ogrenciler.push({ id: yeniId(), no: p.no, ad: p.ad })
      }
    })
    tamam(id)
  }

  return (
    <fieldset>
      <legend>PDF'te bulunan liste: {pdf.ogrenciler.length} öğrenci</legend>
      <label>Sınıf adı <input value={ad} onChange={e => setAd(e.target.value)} /></label>
      {pdf.beklenen !== undefined && pdf.beklenen !== pdf.ogrenciler.length && (
        <p className="uyari">PDF'te toplam {pdf.beklenen} öğrenci yazıyor ama {pdf.ogrenciler.length} okunabildi. Listeyi kontrol edin.</p>
      )}
      {mevcut && (
        <div>
          <p>Bu sınıf zaten var, güncellenecek: {yeni.length} yeni öğrenci, {adiDegisen.length} ad güncellemesi.</p>
          {pdfteYok.length > 0 && (
            <p className="uyari">
              PDF'te olmayan öğrenciler (silinmez; ayrıldılarsa listede "Ayrıldı" olarak işaretleyin): {pdfteYok.map(o => `${o.no} ${o.ad}`).join(', ')}
            </p>
          )}
        </div>
      )}
      <details>
        <summary>Öğrencileri göster</summary>
        <ol>{pdf.ogrenciler.map(o => <li key={o.no}>{o.no} · {o.ad}</li>)}</ol>
      </details>
      <div className="satir">
        <button onClick={aktar} disabled={!ad.trim()}>{mevcut ? 'Sınıfı güncelle' : 'Sınıfı oluştur'}</button>
        <button onClick={vazgec}>Vazgeç</button>
      </div>
    </fieldset>
  )
}
