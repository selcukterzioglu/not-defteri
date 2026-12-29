import { onayIste } from './ileti'
import { useState } from 'react'
import type { Veri, Yil } from './model'
import type { Degistir } from './ortak'
import { Simge } from './Simge'
import { GUNLER, haftaninGunu, resmiTatil } from './takvim'
import { guncelYil, tarihMetni } from './yil'

/** O güne devamsızlık ya da temizlik girilmiş ders sayısı. */
const kayitliDers = (veri: Veri, yil: string, tarih: string) =>
  veri.dersler.filter(d => d.yil === yil && [d.devam?.[tarih], d.temizlik?.[tarih]].some(g => g && Object.keys(g).length)).length

/** Yerel yönetimin ilan ettiği tatiller: güncel yılın tüm derslerinde o günün girişi kapanır. */
export function IdariTatiller({ veri, degistir }: { veri: Veri; degistir: Degistir }) {
  const yil = guncelYil(veri)
  return (
    <section className="kart dolgu">
      <strong>İdari tatil günleri{yil && ` · ${yil.ad}`}</strong>
      <p className="ipucu">Eklenen gün tüm derslerinizde devamsızlık ve temizlik girişine kapanır.</p>
      {yil ? <Liste key={yil.ad} veri={veri} yil={yil} degistir={degistir} /> : <p className="ipucu">Önce "Derslerim" bölümünden eğitim öğretim yılını açın.</p>}
    </section>
  )
}

function Liste({ veri, yil, degistir }: { veri: Veri; yil: Yil; degistir: Degistir }) {
  const [tarih, setTarih] = useState('')
  const [aciklama, setAciklama] = useState('')
  const tatiller = yil.idari ?? []
  const ilk = Number(yil.ad.slice(0, 4))
  const hata = !tarih ? ''
    : tarih < `${ilk}-08-01` || tarih > `${ilk + 1}-08-31` ? `Tarih ${yil.ad} eğitim yılı içinde olmalı.`
      : tatiller.some(t => t.tarih === tarih) ? 'Bu gün zaten ekli.'
        : resmiTatil(tarih) ? `Bu gün zaten resmi tatil: ${resmiTatil(tarih)}.` : ''
  const yilDegistir = (islem: (y: Yil) => void) => degistir(v => islem(v.yillar.find(y => y.ad === yil.ad)!))

  return (
    <>
      <form className="alanlar" autoComplete="off" onSubmit={async e => {
        e.preventDefault()
        if (!tarih || hata) return
        const sayi = kayitliDers(veri, yil.ad, tarih)
        if (sayi && !await onayIste(`${tarihMetni(tarih)} gününe ${sayi} derste işaret girilmiş. İşaretler saklanır ama sayılmaz. Gün idari tatil yapılsın mı?`)) return
        yilDegistir(y => void (y.idari = [...(y.idari ?? []), { tarih, aciklama: aciklama.trim() || undefined }].sort((a, b) => a.tarih.localeCompare(b.tarih))))
        setTarih('')
        setAciklama('')
      }}>
        <label className="alan">Tatil günü <input name="tatil-gunu" type="date" value={tarih} onChange={e => setTarih(e.target.value)} /></label>
        <label className="alan genis-alan">Açıklama (isteğe bağlı) <input name="tatil-aciklamasi" value={aciklama} placeholder="Örn. Kar tatili" onChange={e => setAciklama(e.target.value)} /></label>
        <button className="ekle" disabled={!tarih || !!hata}><Simge ad="arti" /> Tatil ekle</button>
        {hata && <span className="uyari form-notu">{hata}</span>}
      </form>
      {tatiller.length === 0 ? <p className="ipucu">Eklenmiş idari tatil yok.</p> : (
        <ul className="tatil-listesi">
          {tatiller.map(t => (
            <li key={t.tarih}>
              <span><strong>{tarihMetni(t.tarih)}</strong> <small>{GUNLER[haftaninGunu(t.tarih) - 1]}</small></span>
              <span className="tatil-aciklama">{t.aciklama}</span>
              <button className="tehlike" aria-label={`${tarihMetni(t.tarih)} idari tatilini sil`}
                onClick={() => void onayIste(`${tarihMetni(t.tarih)} idari tatili silinsin mi? Gün yeniden girişe açılır.`, { evet: 'Sil', tehlike: true }).then(e => e && yilDegistir(y => void (y.idari = y.idari!.filter(x => x.tarih !== t.tarih))))}><Simge ad="sil" /></button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
