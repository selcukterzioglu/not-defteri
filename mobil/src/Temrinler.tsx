import { useEffect, useRef, useState } from 'react'
import { ikiUygulamaVar, temrinSonucu } from '@ortak/hesap'
import { yeniId, type Temrin } from '@ortak/model'
import { tarihMetni } from '@ortak/yil'
import type { SekmeOzelligi } from './Ders'
import { TemrinDuzenle } from './Duzenle'
import { Olcutlu } from './Olcutlu'
import { TemrinAktar } from './TemrinAktar'

export function Temrinler({ veri, ders, ogrenciler, tumu, degistir, kilitli, tanimAc, kalici }: SekmeOzelligi) {
  const [id, setId] = useState(ders.temrinler.at(-1)?.id)
  const [duzenle, setDuzenle] = useState<{ temrin: Temrin; yeni: boolean }>()
  const [aktar, setAktar] = useState(false)
  const temrin = ders.temrinler.find(t => t.id === id) ?? ders.temrinler.at(-1)
  const serit = useRef<HTMLDivElement>(null)
  // Seçili temrin şeritte görünür olsun
  useEffect(() => void serit.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }), [temrin?.id])

  const ekle = () => tanimAc(() => setDuzenle({
    yeni: true,
    temrin: { id: yeniId(), ad: `Temrin ${ders.temrinler.length + 1}`, tarih: '', grup: 1, olcutler: [] },
  }))
  const pencere = duzenle && (
    <TemrinDuzenle veri={veri} ders={ders} temrin={duzenle.temrin} yeni={duzenle.yeni} kalici={kalici}
      kapat={secilecek => { if (secilecek) setId(secilecek); setDuzenle(undefined) }} />
  ) || aktar && (
    <TemrinAktar temrinler={ders.temrinler} ikili={ikiUygulamaVar(ders)} kapat={() => setAktar(false)}
      ekle={yeni => { kalici(d => void d.temrinler.push(...yeni)); setId(yeni.at(-1)?.id) }} />
  )
  const pdfDugmesi = !kilitli && <button className={temrin ? '' : 'genis'} onClick={() => tanimAc(() => setAktar(true))}>PDF'ten aktar</button>

  if (!temrin) {
    return (
      <div className="liste tek">
        <p className="bos">Bu derste henüz temrin yok.</p>
        {!kilitli && <button className="genis ana" onClick={ekle}>+ Temrin ekle</button>}
        {pdfDugmesi}
        {pencere}
      </div>
    )
  }

  const girilen = tumu.filter(o => temrinSonucu(temrin, ders.kayitlar[temrin.id]?.[o.id]) !== null).length
  return (
    <>
      <Olcutlu key={temrin.id} ogrenciler={ogrenciler} olcutler={temrin.olcutler} dagitilir={false} temrin baslik={temrin.ad}
        kayit={o => ders.kayitlar[temrin.id]?.[o] ?? {}}
        sonuc={o => temrinSonucu(temrin, ders.kayitlar[temrin.id]?.[o])}
        yaz={(o, degisiklik) => degistir(d => degisiklik(((d.kayitlar[temrin.id] ??= {})[o] ??= {})))}
        ust={
          <>
            <div className="seritli" ref={serit}>
              {!kilitli && <button onClick={ekle}>+ Yeni</button>}
              {pdfDugmesi}
              {ders.temrinler.map(t => <button key={t.id} aria-pressed={t.id === temrin.id} onClick={() => setId(t.id)}>{t.ad}</button>)}
            </div>
            <div className="tamami">
              <span className="ipucu">
                {temrin.tarih && `${tarihMetni(temrin.tarih)} · `}{ikiUygulamaVar(ders) && `Uygulama ${temrin.grup} · `}
                {temrin.olcutler.length ? `${temrin.olcutler.length} ölçüt` : 'doğrudan puan'} · {girilen}/{tumu.length} girildi
              </span>
              {!kilitli && <button onClick={() => tanimAc(() => setDuzenle({ temrin, yeni: false }))}>Düzenle</button>}
            </div>
          </>
        } />
      {pencere}
    </>
  )
}
