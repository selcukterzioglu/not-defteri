import { useEffect, useRef, useState } from 'react'
import { ikiUygulamaVar, temrinAsimi, temrinSonucu } from '@ortak/hesap'
import { yeniId, type Grup, type Temrin } from '@ortak/model'
import { tarihMetni } from '@ortak/yil'
import type { SekmeOzelligi } from './Ders'
import { TemrinDuzenle } from './Duzenle'
import { Olcutlu } from './Olcutlu'
import { AltSayfa, Simge } from './ortak'
import { TemrinAktar } from './TemrinAktar'

export function Temrinler({ veri, ders, ogrenciler, tumu, degistir, kilitli, tanimAc, kalici }: SekmeOzelligi) {
  const [id, setId] = useState(ders.temrinler.at(-1)?.id)
  const [duzenle, setDuzenle] = useState<{ temrin: Temrin; yeni: boolean }>()
  const [aktar, setAktar] = useState(false)
  const [siralama, setSiralama] = useState(false)
  const ikili = ikiUygulamaVar(ders)
  const secilenTemrin = ders.temrinler.find(t => t.id === id)
  // İki uygulama notu olan derste Uygulama 1 ve 2 temrinleri ayrı sekmelerdedir
  const [secilenGrup, setGrup] = useState<Grup>(secilenTemrin?.grup ?? 1)
  // Grubu değiştirilen ya da yeni eklenen temrin kaydedilince onun sekmesine geçilir
  const [grupTakip, setGrupTakip] = useState(false)
  if (grupTakip && secilenTemrin) {
    setGrupTakip(false)
    if (secilenTemrin.grup !== secilenGrup) setGrup(secilenTemrin.grup)
  }
  const grup: Grup = ikili ? secilenGrup : 1
  const liste = ikili ? ders.temrinler.filter(t => t.grup === grup) : ders.temrinler
  const temrin = (secilenTemrin?.grup === grup || !ikili ? secilenTemrin : undefined) ?? liste.at(-1)
  const sira = temrin ? liste.indexOf(temrin) : -1
  // Puan girerken başka temrine geçilince aynı öğrencide kalınır
  const secim = useState<string>()
  const grupSec = (g: Grup) => { setGrup(g); setId(ders.temrinler.filter(t => t.grup === g).at(-1)?.id) }
  const serit = useRef<HTMLDivElement>(null)
  // Seçili temrin şeritte görünür olsun
  useEffect(() => void serit.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }), [temrin?.id])

  const ekle = () => tanimAc(() => setDuzenle({
    yeni: true,
    temrin: { id: yeniId(), ad: `Temrin ${liste.length + 1}`, tarih: '', grup, olcutler: [] },
  }))
  const pencere = duzenle && (
    <TemrinDuzenle veri={veri} ders={ders} temrin={duzenle.temrin} yeni={duzenle.yeni} kalici={kalici}
      kapat={secilecek => {
        if (secilecek) { setId(secilecek); setGrupTakip(true) }
        setDuzenle(undefined)
      }} />
  ) || aktar && (
    <TemrinAktar temrinler={ders.temrinler} ikili={ikili} kapat={() => setAktar(false)}
      ekle={yeni => { kalici(d => void d.temrinler.push(...yeni)); setId(yeni.at(-1)?.id) }} />
  )
  const pdfDugmesi = !kilitli && <button className={temrin ? '' : 'genis'} onClick={() => tanimAc(() => setAktar(true))}>Dosyadan yükle</button>

  const grupSekmeleri = ikili && (
    <div className="bolumlu" role="tablist" aria-label="Uygulama notu">
      {([1, 2] as const).map(g => (
        <button key={g} role="tab" aria-pressed={g === grup} aria-selected={g === grup} onClick={() => grupSec(g)}>
          Uygulama {g} ({ders.temrinler.filter(t => t.grup === g).length})
        </button>
      ))}
    </div>
  )

  if (!temrin) {
    return (
      <div className="liste tek">
        {grupSekmeleri}
        <p className="bos">{ikili ? `Uygulama ${grup} için henüz temrin yok.` : 'Bu derste henüz temrin yok.'}</p>
        {!kilitli && <button className="genis ana" onClick={ekle}>+ Temrin ekle</button>}
        {pdfDugmesi}
        {pencere}
      </div>
    )
  }

  /** Aynı uygulama grubundaki komşusuyla yer değiştirir; sıra liste ve şeritte hemen görünür. */
  const tasi = (t: Temrin, yon: -1 | 1) => kalici(d => {
    const grupta = d.temrinler.filter(x => x.grup === t.grup)
    const komsu = grupta[grupta.findIndex(x => x.id === t.id) + yon]
    if (!komsu) return
    const i = d.temrinler.findIndex(x => x.id === t.id)
    const j = d.temrinler.findIndex(x => x.id === komsu.id)
    ;[d.temrinler[i], d.temrinler[j]] = [d.temrinler[j], d.temrinler[i]]
  })
  const asimSayisi = tumu.filter(o => temrinAsimi(temrin, ders.kayitlar[temrin.id]?.[o.id])).length
  const girilen = tumu.filter(o => temrinSonucu(temrin, ders.kayitlar[temrin.id]?.[o.id]) !== null).length
  return (
    <>
      <Olcutlu key={temrin.id} secim={secim} ogrenciler={ogrenciler} olcutler={temrin.olcutler} dagitilir={temrin.olcutler.length > 0 && !!temrin.toplamdanDagit} temrin baslik={temrin.ad}
        kayit={o => ders.kayitlar[temrin.id]?.[o] ?? {}}
        sonuc={o => temrinSonucu(temrin, ders.kayitlar[temrin.id]?.[o])}
        yaz={(o, degisiklik) => degistir(d => degisiklik(((d.kayitlar[temrin.id] ??= {})[o] ??= {})))}
        panelUst={liste.length > 1 && (
          <div className="temrin-gecis">
            <button aria-label="Önceki temrin" disabled={sira <= 0} onClick={() => setId(liste[sira - 1].id)}><Simge ad="sol" /></button>
            <select aria-label="Temrine geç" value={temrin.id} onChange={e => setId(e.target.value)}>
              {liste.map(t => <option key={t.id} value={t.id}>{t.ad}</option>)}
            </select>
            <button aria-label="Sonraki temrin" disabled={sira >= liste.length - 1} onClick={() => setId(liste[sira + 1].id)}><Simge ad="sag" /></button>
          </div>
        )}
        ust={
          <>
            {grupSekmeleri}
            <div className="seritli" ref={serit}>
              {!kilitli && <button onClick={ekle}>+ Yeni</button>}
              {pdfDugmesi}
              {liste.map(t => <button key={t.id} aria-pressed={t.id === temrin.id} onClick={() => setId(t.id)}>{t.ad}</button>)}
            </div>
            <div className="tamami">
              <span className="ipucu">
                {temrin.tarih && `${tarihMetni(temrin.tarih)} · `}{ikili && `Uygulama ${temrin.grup} · `}
                {temrin.olcutler.length ? `${temrin.olcutler.length} ölçüt` : 'doğrudan puan'} · {girilen}/{tumu.length} girildi
                {asimSayisi > 0 && <b className="uyari"> · {asimSayisi} öğrencide sınır aşımı</b>}
              </span>
              {!kilitli && liste.length > 1 && <button onClick={() => tanimAc(() => setSiralama(true))}>Sırala</button>}
              {!kilitli && <button onClick={() => tanimAc(() => setDuzenle({ temrin, yeni: false }))}>Düzenle</button>}
            </div>
          </>
        } />
      {pencere}
      {siralama && (
        <AltSayfa baslik={ikili ? `Temrinleri sırala · Uygulama ${grup}` : 'Temrinleri sırala'} kapat={() => setSiralama(false)}>
          <p className="ipucu">Okları kullanarak temrinleri yukarı ya da aşağı taşıyın. Sıra hemen kaydedilir.</p>
          <ol className="siralama-listesi">
            {liste.map((t, i) => (
              <li key={t.id}>
                <span>{i + 1}. {t.ad}</span>
                <button aria-label={`${t.ad} yukarı taşı`} disabled={i === 0} onClick={() => tasi(t, -1)}>↑</button>
                <button aria-label={`${t.ad} aşağı taşı`} disabled={i === liste.length - 1} onClick={() => tasi(t, 1)}>↓</button>
              </li>
            ))}
          </ol>
        </AltSayfa>
      )}
    </>
  )
}
