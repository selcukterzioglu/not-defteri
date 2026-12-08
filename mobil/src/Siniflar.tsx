// Sınıf listeleri: PDF'ten aktarma (fotoğraflı ya da düz liste), elle ekleme ve öğrenci profilleri.
import { useContext, useState } from 'react'
import { yeniId, type Sinif, type Veri } from '@ortak/model'
import type { FotoOgrenci } from '@ortak/pdfFoto'
import { guncelYil, siniftakiler } from '@ortak/yil'
import { Avatar, ProfilAc } from './Profil'

interface Bulunan { ad: string; beklenen?: number; ogrenciler: (Pick<FotoOgrenci, 'no' | 'ad'> & { foto?: string })[] }

/** PDF kitaplığı yalnız gerektiğinde yüklenir. */
async function pdfOku(dosya: File): Promise<Bulunan[]> {
  const { pdfSatirlari } = await import('@ortak/pdfYukle')
  const { fotoListeCoz, pdfFotolari, pdfFotoSayfalari } = await import('@ortak/pdfFoto')
  // pdf.js verilen diziyi tüketir: her okumaya kopyası verilir
  const veri = new Uint8Array(await dosya.arrayBuffer())
  const fotolu = fotoListeCoz(await pdfFotoSayfalari(veri.slice()))
  if (fotolu.some(s => s.ogrenciler.some(o => o.kutu))) {
    const fotolar = await pdfFotolari(veri.slice(), fotolu.flatMap(s => s.ogrenciler))
    let i = 0
    return fotolu.map(s => ({ ad: s.ad, ogrenciler: s.ogrenciler.map(o => ({ no: o.no, ad: o.ad, foto: fotolar[i++] })) }))
  }
  const { pdfListeCoz } = await import('@ortak/pdfListe')
  return pdfListeCoz(await pdfSatirlari(veri.slice())).filter(s => s.ogrenciler.length)
}

const sade = (ad: string) => ad.replace(/[^\p{L}\p{N}]/gu, '').toLocaleUpperCase('tr')

export function Siniflar({ veri, veriDegis }: { veri: Veri; veriDegis: (v: Veri) => void }) {
  const profilAc = useContext(ProfilAc)
  const yil = guncelYil(veri)?.ad
  const [bulunan, setBulunan] = useState<Bulunan[]>([])
  const [durum, setDurum] = useState('')
  const [yeniAd, setYeniAd] = useState<string>()

  const degistir = (islem: (v: Veri) => void) => {
    const kopya = { ...veri, siniflar: structuredClone(veri.siniflar) }
    islem(kopya)
    veriDegis(kopya)
  }

  async function oku(dosya: File) {
    setBulunan([])
    setDurum('Okunuyor…')
    try {
      const siniflar = await pdfOku(dosya)
      setBulunan(siniflar)
      setDurum(siniflar.length ? '' : 'Bu dosyada sınıf listesi bulunamadı.')
    } catch (e) {
      console.error(e)
      setDurum('PDF okunamadı.')
    }
  }

  if (!yil) return <p className="bos">Eğitim yılı açılmamış. Bilgisayarda yıl açıp yedek yükleyin.</p>

  return (
    <>
      <label className="dosya-sec">
        PDF'den sınıf listesi aktar
        <input type="file" accept=".pdf,application/pdf" onChange={e => {
          const dosya = e.target.files?.[0]
          e.target.value = ''
          if (dosya) void oku(dosya)
        }} />
      </label>
      {durum && <p className="ipucu" role="status">{durum}</p>}
      {bulunan.map((b, i) => (
        <Aktar key={`${b.ad}-${i}`} bulunan={b} veri={veri} yil={yil} degistir={degistir} bitir={() => setBulunan(l => l.filter((_, j) => j !== i))} />
      ))}

      {veri.siniflar.filter(s => s.yil === yil).map(s => <SinifKarti key={s.id} sinif={s} degistir={degistir} profilAc={profilAc} />)}

      {yeniAd === undefined ? <button className="genis" onClick={() => setYeniAd('')}>+ Yeni sınıf</button> : (
        <form className="yedek-kutusu" onSubmit={e => {
          e.preventDefault()
          degistir(v => void v.siniflar.push({ id: yeniId(), yil, ad: yeniAd.trim(), ogrenciler: [] }))
          setYeniAd(undefined)
        }}>
          <label>Sınıf adı<input autoFocus value={yeniAd} onChange={e => setYeniAd(e.target.value)} /></label>
          <button className="ana genis" disabled={!yeniAd.trim() || veri.siniflar.some(s => s.yil === yil && sade(s.ad) === sade(yeniAd))}>Sınıfı oluştur</button>
          <button type="button" className="genis" onClick={() => setYeniAd(undefined)}>Vazgeç</button>
        </form>
      )}
    </>
  )
}

function SinifKarti({ sinif, degistir, profilAc }: { sinif: Sinif; degistir: (islem: (v: Veri) => void) => void; profilAc: (id: string) => void }) {
  const [form, setForm] = useState<{ no: string; ad: string }>()
  const mevcut = siniftakiler(sinif)
  const no = Number(form?.no)
  const cakisan = sinif.ogrenciler.some(o => o.no === no)
  return (
    <details className="sinif">
      <summary><strong>{sinif.ad}</strong><small>{mevcut.length} öğrenci</small></summary>
      <ul>
        {mevcut.map(o => (
          <li key={o.id}>
            <button onClick={() => profilAc(o.id)}>
              <Avatar ogrenci={o} /><i>{o.no}</i><span>{o.ad}</span>
              {!!o.gozlemler?.length && <b className="sayac" aria-label={`${o.gozlemler.length} not`}>{o.gozlemler.length}</b>}
            </button>
          </li>
        ))}
      </ul>
      {!form ? <button className="genis" onClick={() => setForm({ no: '', ad: '' })}>+ Öğrenci ekle</button> : (
        <form className="yedek-kutusu" onSubmit={e => {
          e.preventDefault()
          degistir(v => {
            const s = v.siniflar.find(x => x.id === sinif.id)!
            s.ogrenciler.push({ id: yeniId(), no, ad: form.ad.trim() })
            s.ogrenciler.sort((a, b) => a.no - b.no)
          })
          setForm(undefined)
        }}>
          <label>Okul numarası<input inputMode="numeric" value={form.no} onChange={e => setForm({ ...form, no: e.target.value.replace(/\D/g, '') })} /></label>
          <label>Ad soyad<input value={form.ad} onChange={e => setForm({ ...form, ad: e.target.value })} /></label>
          {cakisan && <p className="hata">Bu numara sınıfta var.</p>}
          <button className="ana genis" disabled={!no || !form.ad.trim() || cakisan}>Ekle</button>
          <button type="button" className="genis" onClick={() => setForm(undefined)}>Vazgeç</button>
        </form>
      )}
    </details>
  )
}

function Aktar({ bulunan, veri, yil, degistir, bitir }: {
  bulunan: Bulunan; veri: Veri; yil: string; degistir: (islem: (v: Veri) => void) => void; bitir: () => void
}) {
  const [ad, setAd] = useState(bulunan.ad)
  const [degistirilsin, setDegistirilsin] = useState(false)
  const mevcut = veri.siniflar.find(s => s.yil === yil && sade(s.ad) === sade(ad))
  const eslesen = (no: number) => mevcut?.ogrenciler.find(o => o.no === no)
  const yeni = bulunan.ogrenciler.filter(p => !eslesen(p.no)).length
  const fotolu = bulunan.ogrenciler.filter(p => p.foto).length
  const fotosuVar = bulunan.ogrenciler.filter(p => p.foto && eslesen(p.no)?.foto).length
  const listedeYok = mevcut?.ogrenciler.filter(o => !o.ayrildi && !bulunan.ogrenciler.some(p => p.no === o.no)) ?? []

  function aktar() {
    degistir(v => {
      let sinif = v.siniflar.find(s => s.id === mevcut?.id)
      if (!sinif) v.siniflar.push((sinif = { id: yeniId(), yil, ad: ad.trim(), ogrenciler: [] }))
      for (const p of bulunan.ogrenciler) {
        let o = sinif.ogrenciler.find(x => x.no === p.no)
        if (o) o.ad = p.ad
        else sinif.ogrenciler.push((o = { id: yeniId(), no: p.no, ad: p.ad }))
        if (p.foto && (!o.foto || degistirilsin)) o.foto = p.foto
      }
      sinif.ogrenciler.sort((a, b) => a.no - b.no)
    })
    bitir()
  }

  return (
    <div className="yedek-kutusu">
      <label>Sınıf adı<input value={ad} onChange={e => setAd(e.target.value)} /></label>
      <p className="ipucu">
        {bulunan.ogrenciler.length} öğrenci, {fotolu} fotoğraf. {mevcut ? `Var olan ${mevcut.ad} sınıfı güncellenecek: ${yeni} yeni öğrenci.` : 'Yeni sınıf açılacak.'}
      </p>
      {bulunan.beklenen !== undefined && bulunan.beklenen !== bulunan.ogrenciler.length && (
        <p className="hata">Listede toplam {bulunan.beklenen} öğrenci yazıyor ama {bulunan.ogrenciler.length} okunabildi. Kontrol edin.</p>
      )}
      {listedeYok.length > 0 && <p className="ipucu">PDF'te olmayan {listedeYok.length} öğrenci silinmez: {listedeYok.map(o => `${o.no} ${o.ad}`).join(', ')}</p>}
      <ul className="onizleme">
        {bulunan.ogrenciler.map(o => <li key={o.no}><Avatar ogrenci={{ id: '', ...o }} /><i>{o.no}</i><span>{o.ad}</span></li>)}
      </ul>
      {fotosuVar > 0 && (
        <label className="secim-satiri">
          <input type="checkbox" checked={degistirilsin} onChange={e => setDegistirilsin(e.target.checked)} />
          {fotosuVar} öğrencinin mevcut fotoğrafı da değiştirilsin
        </label>
      )}
      <button className="ana genis" disabled={!ad.trim()} onClick={aktar}>{mevcut ? 'Sınıfı güncelle' : 'Sınıfı oluştur'}</button>
      <button className="genis" onClick={bitir}>Vazgeç</button>
    </div>
  )
}
