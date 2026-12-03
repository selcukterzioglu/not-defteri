import { useCallback, useEffect, useState } from 'react'
import { Ayarlar } from './Ayarlar'
import { Dersler } from './Dersler'
import { KenarMenu } from './KenarMenu'
import { oku, yaz } from './depo'
import { birinciDonemDersi, kilitleriKoru, kilitliMi } from './hesap'
import type { Veri } from './model'
import { Notlar } from './Notlar'
import { OzetKartlari, YerlerBaglami } from './arayuz'
import { Performans } from './Performans'
import type { Degistir } from './ortak'
import { Siniflar } from './Siniflar'
import { Simge } from './Simge'
import { ayrilabilir } from './taslak'
import { Temrinler } from './Temrinler'

type Sayfa = 'dersler' | 'siniflar' | 'ayarlar' | { dersId: string }
const SEKMELER = [['notlar', 'Notlar', 'tablo'], ['temrinler', 'Temrinler', 'temrin'], ['performans', 'Performans', 'performans']] as const

export function App() {
  const [veri, setVeri] = useState<Veri>(oku)
  const [sayfa, setSayfa] = useState<Sayfa>('dersler')
  const [sekme, setSekme] = useState<'notlar' | 'temrinler' | 'performans'>('notlar')
  const [uyari, setUyari] = useState(true)
  const [durumYeri, setDurumYeri] = useState<HTMLElement | null>(null)
  const [ozetYeri, setOzetYeri] = useState<HTMLElement | null>(null)
  const [aracYeri, setAracYeri] = useState<HTMLElement | null>(null)
  const degistir: Degistir = useCallback(islem => {
    setVeri(eski => {
      const yeni = structuredClone(eski)
      islem(yeni)
      return kilitleriKoru(eski, yeni)
    })
  }, [])
  useEffect(() => yaz(veri), [veri])
  const git = (hedef: Sayfa) => ayrilabilir() && setSayfa(hedef)
  const sekmeAc = (hedef: 'notlar' | 'temrinler' | 'performans') => hedef !== sekme && ayrilabilir() && setSekme(hedef)

  const ders = typeof sayfa === 'object' ? veri.dersler.find(d => d.id === sayfa.dersId) : undefined
  const sinif = ders && veri.siniflar.find(s => s.id === ders.sinifId)
  const kilitli = !!ders && kilitliMi(veri.dersler, ders)
  // Menüden ders değiştirirken açık sekme korunur
  const dersAc = (id: string) => id !== ders?.id && ayrilabilir() && setSayfa({ dersId: id })

  return (
    <div className="kabuk">
      <KenarMenu veri={veri} sayfa={typeof sayfa === 'string' ? sayfa : undefined} dersId={ders?.id} git={git} dersAc={dersAc} />
      <div className="icerik">
      {uyari && (
        <div className="deneme">
          <Simge ad="uyari" />
          <p><strong>Deneme sürümü:</strong> Veriler yalnız bu tarayıcıda saklanır. Gerçek öğrenci bilgisi girmeyin.</p>
          <button aria-label="Uyarıyı kapat" onClick={() => setUyari(false)}>✕</button>
        </div>
      )}
      <main>
        {ders && sinif ? (
          <>
            <div className="ders-basligi yazdirma-disi">
              <div>
                <p className="yol">
                  <button onClick={() => git('dersler')}>← Derslerim</button> / <span className="sinif">{sinif.ad}</span> · {ders.yil}, {ders.donem}. dönem
                </p>
                <div className="baslik"><h1>{ders.ad}</h1><div ref={setDurumYeri} /></div>
              </div>
              {/* Not ekranında özet, kaydedilmemiş notlarla birlikte hesaplanır */}
              {sekme === 'notlar' ? <div ref={setOzetYeri} /> : <OzetKartlari ders={ders} sinif={sinif} />}
            </div>
            <div className="arac-cubugu yazdirma-disi">
              <div className="sekmeler">
                {SEKMELER.map(([hedef, ad, simge]) => (
                  <button key={hedef} className={sekme === hedef ? 'secili' : ''} onClick={() => sekmeAc(hedef)}><Simge ad={simge} /> {ad}</button>
                ))}
              </div>
              <div className="araclar" ref={setAracYeri} />
            </div>
            {kilitli && (
              <p className="kilit-uyarisi yazdirma-disi">
                🔒 Bu dersin 2. dönemi açıldığı için 1. dönem kayıtları salt okunur. Görüntüleyebilir ve yazdırabilirsiniz.
              </p>
            )}
            <YerlerBaglami.Provider value={{ durum: durumYeri, araclar: aracYeri }}>
            {sekme === 'notlar'
              ? <Notlar key={ders.id} ozetYeri={ozetYeri} kilitli={kilitli} ayarlar={veri.ayarlar} birinciDers={birinciDonemDersi(veri.dersler, ders)} ders={ders} sinif={sinif} degistir={degistir} />
              : sekme === 'temrinler'
                ? <Temrinler key={ders.id} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />
                : <Performans key={ders.id} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />}
            </YerlerBaglami.Provider>
          </>
        ) : sayfa === 'siniflar' ? (
          <Siniflar veri={veri} degistir={degistir} />
        ) : sayfa === 'ayarlar' ? (
          <Ayarlar veri={veri} degistir={degistir} yukle={setVeri} />
        ) : (
          <Dersler veri={veri} degistir={degistir} ac={id => { setSekme('notlar'); setSayfa({ dersId: id }) }} />
        )}
      </main>
      </div>
    </div>
  )
}
