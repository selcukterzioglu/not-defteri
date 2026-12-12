// Proje türleri ve değerlendirme ölçütleri: öğretmenin kendi listesi; dosyadan da gelebilir.
import { useState } from 'react'
import { bilgiVer, onayIste } from './ileti'
import type { ProjeOlcutu, ProjeTurTanimi, Veri } from './model'
import type { Degistir } from './ortak'
import { ayniOlcutler, olcutHatasi, olcutleri, puanToplami, turHatasi, turListesi, turOlcutleri, ORNEK_TURLER } from './proje'
import { olcutOku, olcutXlsx } from './projeHavuzu'
import { Simge } from './Simge'
import { useTaslak } from './taslak'

const saklanacak = (turler: ProjeTurTanimi[]) => (turler.length ? turler : undefined)

const temizle = (turler: ProjeTurTanimi[]) => turler.map(t => ({
  ad: t.ad.trim(),
  olcutler: t.olcutler.map(o => ({ ad: o.ad.trim(), puan: o.puan, tavsiye: o.tavsiye?.trim() || undefined })),
}))

function indir(turler: ProjeTurTanimi[], ad: string) {
  const adres = URL.createObjectURL(new Blob([olcutXlsx(turler)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a')
  a.href = adres
  a.download = ad
  a.click()
  URL.revokeObjectURL(adres)
}

export function ProjeOlcutleri({ veri, degistir }: { veri: Veri; degistir: Degistir }) {
  const t = useTaslak(turListesi(veri), yeni => degistir(v => void (v.projeTurleri = saklanacak(yeni))))
  const [secilen, setSecilen] = useState(0)
  const i = Math.min(secilen, t.taslak.length - 1)
  const tur = t.taslak[i]
  const toplami = puanToplami(tur?.olcutler ?? [])

  /** Verilmiş projeler kendi ölçütlerini korur; puanı girilmemiş olanlar istenirse güncellenir. */
  async function yaz(yeni: ProjeTurTanimi[]) {
    const eskiler = (veri.projeler ?? []).filter(p => !p.puanlar && yeni.some(x => x.ad === p.tur)
      && !ayniOlcutler(olcutleri(p), turOlcutleri({ projeTurleri: yeni }, p.tur)))
    t.degistir(x => void x.splice(0, x.length, ...structuredClone(yeni)))
    degistir(v => void (v.projeTurleri = saklanacak(yeni)))
    if (!eskiler.length || !await onayIste(`Puanı girilmemiş ${eskiler.length} projede de yeni ölçütler kullanılsın mı? Hayır derseniz o projeler eski ölçütlerle kalır.`, { evet: 'Kullanılsın' })) return
    const idler = new Set(eskiler.map(p => p.id))
    degistir(v => void v.projeler?.forEach(p => { if (idler.has(p.id)) p.olcutler = structuredClone(turOlcutleri({ projeTurleri: yeni }, p.tur)) }))
  }

  async function kaydet() {
    const yeni = temizle(t.taslak)
    // Bütün türler kaldırıldıysa boş liste de kaydedilebilir
    if (yeni.length && turHatasi(yeni)) {
      const hatali = yeni.findIndex(x => !x.ad || olcutHatasi(x.olcutler))
      if (hatali >= 0) setSecilen(hatali)
      return bilgiVer(`Kaydedilmedi. ${turHatasi(yeni)}.`)
    }
    await yaz(yeni)
  }

  async function yukle(dosya: File) {
    const okunan = temizle(await dosya.arrayBuffer().then(b => olcutOku(new Uint8Array(b))).catch(() => []))
    if (!okunan.length) return bilgiVer(`"${dosya.name}" içinde ölçüt bulunamadı. "Proje Türü", "Ölçüt" ve "Azami Puan" başlıklı sütunlar olmalı; "Örnek şablon" dosyasını doldurup kullanabilirsiniz.`)
    if (turHatasi(okunan)) return bilgiVer(`Dosya yüklenmedi. ${turHatasi(okunan)}.`)
    const kalkan = t.taslak.map(x => x.ad).filter(ad => !okunan.some(x => x.ad === ad))
    if (!await onayIste(`Proje türleri dosyadakilerle değiştirilsin mi? Yeni liste: ${okunan.map(x => x.ad).join(', ')}.${kalkan.length ? ` Listeden kalkacaklar: ${kalkan.join(', ')}.` : ''}`)) return
    setSecilen(0)
    await yaz(okunan)
  }

  const olcutYaz = (j: number, parca: Partial<ProjeOlcutu>) => t.degistir(x => void Object.assign(x[i].olcutler[j], parca))

  function olcutEkle() {
    if (toplami >= 100) return bilgiVer(`Puanların toplamı ${toplami}. Yeni ölçüt eklemek için önce diğer ölçütlerin puanını azaltın.`)
    t.degistir(x => void x[i].olcutler.push({ ad: '', puan: 0 }))
  }

  async function turSil() {
    if (!await onayIste(`"${tur.ad || 'Adsız tür'}" türü ve ölçütleri listeden kaldırılsın mı? Verilmiş projeler etkilenmez.`, { evet: 'Kaldır', tehlike: true })) return
    t.degistir(x => void x.splice(i, 1))
    setSecilen(0)
  }

  return (
    <>
      <div className="arac-cubugu">
        <div className="satir olcut-turu">
          {tur && <label className="alan">Proje türü
            <select value={i} onChange={e => setSecilen(Number(e.target.value))}>
              {t.taslak.map((x, j) => <option key={j} value={j}>{x.ad || 'Adsız tür'}</option>)}
            </select>
          </label>}
          <button onClick={() => { setSecilen(t.taslak.length); t.degistir(x => void x.push({ ad: '', olcutler: [{ ad: '', puan: 0 }] })) }}><Simge ad="arti" /> Yeni tür</button>
          {tur && <button className="tehlike" onClick={() => void turSil()}><Simge ad="sil" /> Türü kaldır</button>}
        </div>
        <div className="satir olcut-dosya">
          <button onClick={() => indir(ORNEK_TURLER, 'proje-olcutleri-ornek-sablon.xlsx')}><Simge ad="dosya" /> Örnek şablon</button>
          <button disabled={!t.taslak.length} onClick={() => indir(t.taslak, 'proje-olcutlerim.xlsx')} title="Listenizdeki bütün türleri Excel dosyası olarak indirir"><Simge ad="indir" /> Excel indir</button>
          <label className="dosya-dugmesi"><Simge ad="yukle" /> Excel'den yükle
            <input type="file" accept=".xlsx,.xlsm" hidden onChange={e => { const d = e.target.files?.[0]; e.target.value = ''; if (d) void yukle(d) }} />
          </label>
        </div>
      </div>
      {!tur ? (
        <section className="kart dolgu">
          <p>Henüz proje türü ve ölçüt girilmedi. Üç yoldan biriyle başlayın:</p>
          <ul>
            <li><strong>Yeni tür</strong> ile türün adını ve ölçütlerini programda yazın.</li>
            <li><strong>Örnek şablon</strong> dosyasını indirin, kendinize göre düzenleyin ve <strong>Excel'den yükle</strong> ile aktarın.</li>
            <li>Kendi kriter dosyanız varsa doğrudan <strong>Excel'den yükle</strong> ile aktarın.</li>
          </ul>
          {t.degisti && (
            <div className="satir">
              <span role="status" className="durum bekliyor">Kaydedilmemiş değişiklikler</span>
              <button onClick={t.vazgec}><Simge ad="gerial" /> Geri al</button>
              <button className="kaydet" onClick={() => void kaydet()}><Simge ad="kaydet" /> Kaydet</button>
            </div>
          )}
        </section>
      ) : <section className="kart dolgu" key={`${i}${t.surum}`}>
        <label className="alan olcut-adi">Tür adı<input value={tur.ad} maxLength={60} placeholder="Ör. Saha çalışması" onChange={e => t.degistir(x => void (x[i].ad = e.target.value))} /></label>
        <div className="kaydir">
          <table className="tablo olcut-duzeni">
            <thead><tr><th>Sıra</th><th className="sol">Ölçüt</th><th>Azami puan</th><th className="sol">Öğrenciye tavsiye (kılavuzda yazar)</th><th /></tr></thead>
            <tbody>
              {tur.olcutler.map((o, j) => (
                <tr key={j}>
                  <td className="soluk">{j + 1}</td>
                  <td><textarea rows={3} aria-label={`${j + 1}. ölçüt`} value={o.ad} onChange={e => olcutYaz(j, { ad: e.target.value })} /></td>
                  <td><input type="number" className="puan" min={1} max={100} aria-label={`${j + 1}. ölçütün puanı`} value={o.puan || ''} onChange={e => olcutYaz(j, { puan: Number(e.target.value) })} /></td>
                  <td><textarea rows={3} aria-label={`${j + 1}. ölçütün tavsiyesi`} value={o.tavsiye ?? ''} onChange={e => olcutYaz(j, { tavsiye: e.target.value })} /></td>
                  <td><button aria-label={`${j + 1}. ölçütü sil`} title="Sil" onClick={() => t.degistir(x => void x[i].olcutler.splice(j, 1))}><Simge ad="sil" /></button></td>
                </tr>
              ))}
              <tr><td /><th className="sol">Toplam</th><th className={toplami !== 100 ? 'proje-gecikti' : ''}>{toplami}</th><th /><th /></tr>
            </tbody>
          </table>
        </div>
        {toplami !== 100 && (
          <p className="olcut-uyarisi" role="alert">
            <Simge ad="uyari" /> Puanların toplamı {toplami}; {toplami < 100 ? `${100 - toplami} puan daha gerekli.` : `${toplami - 100} puan fazla.`} Toplam 100 olmadan kaydedilmez.
          </p>
        )}
        <div className="satir">
          <button onClick={olcutEkle}><Simge ad="arti" /> Ölçüt ekle</button>
          <span className="olcut-bosluk" />
          <span role="status" className={t.degisti ? 'durum bekliyor' : ''}>{t.degisti ? 'Kaydedilmemiş değişiklikler' : ''}</span>
          <button disabled={!t.degisti} onClick={t.vazgec}><Simge ad="gerial" /> Geri al</button>
          <button className="kaydet" disabled={!t.degisti} onClick={() => void kaydet()}><Simge ad="kaydet" /> Kaydet</button>
        </div>
      </section>}
    </>
  )
}
