import { bilgiVer, onayIste } from './ileti'
import { SabitTablo } from './SabitTablo'
import { useState } from 'react'
import { Araclar, OgrenciAdi, OgrenciSatirlari, useArama } from './arayuz'
import { degerMetni, degerYaz, doluSayisi, KONTROL_TURLERI } from './kontrol'
import { yeniId, type Ders, type KontrolCizelgesi, type Sinif, type Veri } from './model'
import type { Degistir } from './ortak'
import { Simge } from './Simge'
import { ayrilabilir, useTaslak } from './taslak'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri } from './Yazdirma'
import { siniftakiler } from './yil'

interface Ozellik { kilitli: boolean; veri: Veri; ders: Ders; sinif: Sinif; degistir: Degistir }

const turAdi = (c: KontrolCizelgesi) => KONTROL_TURLERI.find(([t]) => t === c.tur)![1]

export function Kontrol({ kilitli, veri, ders, sinif, degistir }: Ozellik) {
  /** Açık çizelge; yeni çizelge kaydedilene kadar derste yoktur. */
  const [acik, setAcik] = useState<KontrolCizelgesi>()
  const dersiDegistir = (islem: (d: Ders) => void) => degistir(v => islem(v.dersler.find(x => x.id === ders.id)!))
  const cizelgeler = ders.kontroller ?? []

  if (acik) {
    return <CizelgeDuzenle key={acik.id} ilk={acik} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif}
      dersiDegistir={dersiDegistir} kapat={() => setAcik(undefined)} />
  }

  const ekle = !kilitli && (
    <button className="kaydet" onClick={() => setAcik({ id: yeniId(), ad: '', tur: 'onay', degerler: {} })}><Simge ad="arti" /> Çizelge ekle</button>
  )

  if (cizelgeler.length === 0) {
    return (
      <section className="kart dolgu bos-durum">
        <Simge ad="kontrol" />
        <h3>Çizelge yok</h3>
        <p className="ipucu">Defter, ödev, malzeme gibi takip etmek istediğiniz her şey için bir kontrol çizelgesi ekleyebilirsiniz.</p>
        {ekle}
      </section>
    )
  }

  const ogrenciler = siniftakiler(sinif)
  return (
    <>
      <div className="satir ara"><strong>{cizelgeler.length} çizelge</strong>{ekle}</div>
      <ul className="ders-kartlari cizelge-kartlari">
        {cizelgeler.map(c => (
          <li key={c.id} className="kart dolgu">
            <div className="satir ara"><span className="cip">{turAdi(c)}</span><small>{doluSayisi(c, ogrenciler)} / {ogrenciler.length} öğrenci</small></div>
            <h3>{c.ad}</h3>
            <div className="alt"><button className="koyu" onClick={() => setAcik(c)}>{kilitli ? 'Görüntüle' : 'Çizelgeyi aç'}</button></div>
          </li>
        ))}
      </ul>
    </>
  )
}

function CizelgeDuzenle({ ilk, kilitli, veri, ders, sinif, dersiDegistir, kapat }: {
  ilk: KontrolCizelgesi; kilitli: boolean; veri: Veri; ders: Ders; sinif: Sinif; dersiDegistir: (islem: (d: Ders) => void) => void; kapat: () => void
}) {
  const kayitli = ders.kontroller?.find(c => c.id === ilk.id)
  const t = useTaslak(kayitli ?? ilk, yeni => dersiDegistir(d => {
    const liste = (d.kontroller ??= [])
    const i = liste.findIndex(c => c.id === yeni.id)
    const kayit = { ...yeni, ad: yeni.ad.trim() }
    if (i < 0) liste.push(kayit)
    else liste[i] = kayit
  }))
  const c = t.taslak
  const arama = useArama()
  const [yazdir, setYazdir] = useState(false)

  function kaydet() {
    if (!c.ad.trim()) return bilgiVer('Çizelge adını yazın.')
    t.kaydet()
  }

  async function turSec(tur: KontrolCizelgesi['tur']) {
    if (Object.keys(c.degerler).length && !await onayIste('Onay tipi değişince bu çizelgedeki girişler silinir. Devam edilsin mi?', { tehlike: true })) return
    t.degistir(x => {
      x.tur = tur
      x.degerler = {}
    })
  }

  if (yazdir && kayitli) {
    return (
      <CizelgeOnizleme ayarlar={veri.ayarlar} ders={ders} sinif={sinif} baslik={kayitli.ad} kapat={() => setYazdir(false)}
        sutunlar={[...OGRENCI_SUTUNLARI, { ad: kayitli.tur === 'onay' ? 'Onay' : 'Açıklama', sol: kayitli.tur === 'metin' }]}
        satirlar={ogrenciHucreleri(sinif).map(({ o, hucreler }) => [...hucreler, degerMetni(kayitli, o.id)])} />
    )
  }

  return (
    <div key={t.surum}>
      <Araclar taslak={t} kaydet={kaydet} kilitli={kilitli} arama={arama.kutu} yazdir={kayitli ? () => setYazdir(true) : undefined} />
      <section className="kart dolgu">
        <div className="satir ara">
          <div className="satir">
            <button className="geri-dugmesi" onClick={async () => { if (await ayrilabilir()) kapat() }}><Simge ad="geri" /> Çizelge listesi</button>
            <span className="cip">{kayitli ? turAdi(c) : 'Yeni çizelge (henüz kaydedilmedi)'}</span>
          </div>
          {kayitli && !kilitli && (
            <button className="tehlike" onClick={async () => {
              if (!await onayIste(`"${kayitli.ad}" çizelgesi ve girişleri silinsin mi?`, { evet: 'Sil', tehlike: true })) return
              dersiDegistir(d => void (d.kontroller = d.kontroller!.filter(x => x.id !== ilk.id)))
              kapat()
            }}><Simge ad="sil" /> Çizelgeyi sil</button>
          )}
        </div>
        <fieldset className="kilit alanlar" disabled={kilitli}>
          <label className="alan genis-alan">Çizelge adı
            <input value={c.ad} placeholder="Örn. Defter kontrolü" autoFocus={!kayitli} onChange={e => t.degistir(x => void (x.ad = e.target.value))} />
          </label>
          <label className="alan">Onay tipi
            <select value={c.tur} onChange={e => turSec(e.target.value as KontrolCizelgesi['tur'])}>
              {KONTROL_TURLERI.map(([tur, ad]) => <option key={tur} value={tur}>{ad}</option>)}
            </select>
          </label>
        </fieldset>
      </section>
      <SabitTablo>
        <table className="tablo kontrol-tablo">
          <thead>
            <tr>
              <th className="sabit-no">No</th><th className="ad ayrac">Ad Soyad</th>
              <th className={c.tur === 'metin' ? 'sol deger' : 'deger'}>{c.tur === 'onay' ? 'Onay' : 'Açıklama'}</th>
            </tr>
          </thead>
          <tbody>
            <OgrenciSatirlari sinif={sinif} sutun={3} satir={o => {
              const kapali = kilitli || !!o.ayrildi
              return (
                <tr className={o.ayrildi ? 'ayrilan' : ''} hidden={arama.gizli(o)}>
                  <td className="soluk sabit-no">{o.no}</td><OgrenciAdi o={o} />
                  <td className="deger">
                    {c.tur === 'onay' ? (
                      <input type="checkbox" className="onay" aria-label={`${o.ad} onay`} disabled={kapali} checked={c.degerler[o.id] === true}
                        onChange={e => t.degistir(x => degerYaz(x, o.id, e.target.checked))} />
                    ) : (
                      <input className="metin" aria-label={`${o.ad} açıklama`} data-sutun="kontrol" disabled={kapali}
                        value={String(c.degerler[o.id] ?? '')} onChange={e => t.degistir(x => degerYaz(x, o.id, e.target.value))}
                        onKeyDown={e => {
                          if (e.key !== 'Enter') return
                          // Enter: alttaki öğrenciye geç
                          const hepsi = [...document.querySelectorAll<HTMLInputElement>('input[data-sutun="kontrol"]:not(:disabled)')]
                            .filter(x => !x.closest('tr[hidden]'))
                          hepsi[hepsi.indexOf(e.currentTarget) + 1]?.focus()
                        }} />
                    )}
                  </td>
                </tr>
              )
            }} />
          </tbody>
        </table>
      </SabitTablo>
    </div>
  )
}
