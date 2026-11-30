import { useCallback, useEffect, useState } from 'react'
import { Ayarlar } from './Ayarlar'
import { Dersler } from './Dersler'
import { oku, yaz } from './depo'
import { birinciDonemDersi, kilitleriKoru, kilitliMi } from './hesap'
import type { Veri } from './model'
import { Notlar } from './Notlar'
import { Performans } from './Performans'
import type { Degistir } from './ortak'
import { Siniflar } from './Siniflar'
import { ayrilabilir } from './taslak'
import { Temrinler } from './Temrinler'

type Sayfa = 'dersler' | 'siniflar' | 'ayarlar' | { dersId: string }

export function App() {
  const [veri, setVeri] = useState<Veri>(oku)
  const [sayfa, setSayfa] = useState<Sayfa>('dersler')
  const [sekme, setSekme] = useState<'notlar' | 'temrinler' | 'performans'>('notlar')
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

  return (
    <>
      <header>
        <strong>Not Defteri</strong>
        <nav>
          <button onClick={() => git('dersler')}>Derslerim</button>
          <button onClick={() => git('siniflar')}>Sınıflar</button>
          <button onClick={() => git('ayarlar')}>Ayarlar</button>
        </nav>
      </header>
      <p className="deneme">Deneme sürümü: veriler yalnız bu tarayıcıda durur. Gerçek öğrenci bilgisi girmeyin.</p>
      <main>
        {ders && sinif ? (
          <>
            <h2 className="yazdirma-disi">{sinif.ad} · {ders.ad} <small>{ders.yil}, {ders.donem}. dönem</small></h2>
            <div className="satir yazdirma-disi">
              <button className={sekme === 'notlar' ? 'secili' : ''} onClick={() => sekmeAc('notlar')}>Notlar</button>
              <button className={sekme === 'temrinler' ? 'secili' : ''} onClick={() => sekmeAc('temrinler')}>Temrinler</button>
              <button className={sekme === 'performans' ? 'secili' : ''} onClick={() => sekmeAc('performans')}>Performans</button>
            </div>
            {kilitli && (
              <p className="kilit-uyarisi yazdirma-disi">
                🔒 Bu dersin 2. dönemi açıldığı için 1. dönem kayıtları salt okunur. Görüntüleyebilir ve yazdırabilirsiniz.
              </p>
            )}
            {sekme === 'notlar'
              ? <Notlar key={ders.id} kilitli={kilitli} ayarlar={veri.ayarlar} birinciDers={birinciDonemDersi(veri.dersler, ders)} ders={ders} sinif={sinif} degistir={degistir} />
              : sekme === 'temrinler'
                ? <Temrinler key={ders.id} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />
                : <Performans key={ders.id} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />}
          </>
        ) : sayfa === 'siniflar' ? (
          <Siniflar veri={veri} degistir={degistir} />
        ) : sayfa === 'ayarlar' ? (
          <Ayarlar veri={veri} degistir={degistir} yukle={setVeri} />
        ) : (
          <Dersler veri={veri} degistir={degistir} ac={id => { setSekme('notlar'); setSayfa({ dersId: id }) }} />
        )}
      </main>
    </>
  )
}
