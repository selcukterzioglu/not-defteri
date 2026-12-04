import { useCallback, useEffect, useState } from 'react'
import { Ayarlar } from './Ayarlar'
import { Arsiv, Dersler } from './Dersler'
import { HaftalikCizelge } from './HaftalikCizelge'
import { Kontrol } from './Kontrol'
import { Koordinatorluk } from './Koordinatorluk'
import { KenarMenu, type AnaSayfa } from './KenarMenu'
import { oku, yaz } from './depo'
import { birinciDonemDersi, donemKilidi, kilitleriKoru, kilitliMi, sekmeAcik } from './hesap'
import { DersAyarlari } from './DersAyarlari'
import { arsivde, numarayaGore } from './yil'
import type { Veri } from './model'
import { Notlar } from './Notlar'
import { OzetKartlari } from './arayuz'
import { YerlerBaglami } from './yerler'
import { Performans } from './Performans'
import type { Degistir } from './ortak'
import { Siniflar } from './Siniflar'
import { Simge } from './Simge'
import { ayrilabilir } from './taslak'
import { Temrinler } from './Temrinler'

type Sekme = (typeof SEKMELER)[number][0]
type Sayfa = AnaSayfa | { dersId: string }
const SEKMELER = [['devam', 'Devamsızlık', 'liste'], ['notlar', 'Notlar', 'tablo'], ['temrinler', 'Temrinler', 'temrin'], ['performans', 'Performans', 'performans'], ['temizlik', 'Temizlik', 'temizlik'], ['kontrol', 'Kontrol Çizelgesi', 'kontrol']] as const

export function App({ profil, cikis }: { profil: string; cikis: () => void }) {
  const [veri, setVeri] = useState<Veri>(() => oku(profil))
  const [sayfa, setSayfa] = useState<Sayfa>('dersler')
  const [secilenSekme, setSekme] = useState<Sekme>('notlar')
  const [uyari, setUyari] = useState(true)
  const [durumYeri, setDurumYeri] = useState<HTMLElement | null>(null)
  const [ozetYeri, setOzetYeri] = useState<HTMLElement | null>(null)
  const [aracYeri, setAracYeri] = useState<HTMLElement | null>(null)
  const degistir: Degistir = useCallback(islem => {
    setVeri(eski => {
      const yeni = structuredClone(eski)
      islem(yeni)
      return numarayaGore(kilitleriKoru(eski, yeni))
    })
  }, [])
  useEffect(() => yaz(profil, veri), [profil, veri])
  const git = (hedef: Sayfa) => ayrilabilir() && setSayfa(hedef)

  const ders = typeof sayfa === 'object' ? veri.dersler.find(d => d.id === sayfa.dersId) : undefined
  const sinif = ders && veri.siniflar.find(s => s.id === ders.sinifId)
  const kilitli = !!ders && kilitliMi(veri.dersler, ders)
  const gorunur = (s: Sekme) => !ders || s === 'notlar' || s === 'performans' || sekmeAcik(ders, s)
  // Seçili sekme bu derste kapalıysa Notlar gösterilir; diğer derse geçince seçim geri gelir
  const sekme = gorunur(secilenSekme) ? secilenSekme : 'notlar'
  const sekmeAc = (hedef: Sekme) => hedef !== sekme && ayrilabilir() && setSekme(hedef)
  const arsivDersi = !!ders && arsivde(veri, ders)
  function bendeDegilIsaretle(isaretli: boolean) {
    if (ders && ayrilabilir()) degistir(v => void (v.dersler.find(x => x.id === ders.id)!.bendeDegil = isaretli || undefined))
  }
  const dersiAc = (id: string) => { setSekme('notlar'); setSayfa({ dersId: id }) }
  // Menüden ders değiştirirken açık sekme korunur
  const dersAc = (id: string) => id !== ders?.id && ayrilabilir() && setSayfa({ dersId: id })

  return (
    <div className="kabuk">
      <KenarMenu veri={veri} sayfa={typeof sayfa === 'string' ? sayfa : arsivDersi ? 'arsiv' : undefined} dersId={ders?.id} git={git} dersAc={dersAc} cikis={cikis} />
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
                  <button onClick={() => git(arsivDersi ? 'arsiv' : 'dersler')}>← {arsivDersi ? 'Arşiv' : 'Derslerim'}</button> / <span className="sinif">{sinif.ad}</span> · {ders.yil}, {ders.donem}. dönem
                </p>
                <div className="baslik"><h1>{ders.ad}</h1><div ref={setDurumYeri} /></div>
              </div>
              <DersAyarlari key={ders.id} ders={ders} kilitli={kilitli} degistir={islem => {
                // Kapatılan sekme sonradan açılınca ekran kendiliğinden oraya atlamasın
                setSekme(sekme)
                degistir(v => islem(v.dersler.find(x => x.id === ders.id)!))
              }} />
              {!donemKilidi(veri.dersler, ders) && (
                <label className="bende-degil">
                  <input type="checkbox" role="switch" checked={!!ders.bendeDegil} onChange={e => bendeDegilIsaretle(e.target.checked)} /> Bu ders bende değil
                </label>
              )}
              {/* Not ekranında özet, kaydedilmemiş notlarla birlikte hesaplanır */}
              {sekme === 'notlar' ? <div ref={setOzetYeri} /> : <OzetKartlari ders={ders} sinif={sinif} />}
            </div>
            <div className="arac-cubugu yazdirma-disi">
              <div className="sekmeler">
                {SEKMELER.filter(([hedef]) => gorunur(hedef)).map(([hedef, ad, simge]) => (
                  <button key={hedef} className={sekme === hedef ? 'secili' : ''} onClick={() => sekmeAc(hedef)}><Simge ad={simge} /> {ad}</button>
                ))}
              </div>
              <div className="araclar" ref={setAracYeri} />
            </div>
            {kilitli && (
              <p className="kilit-uyarisi yazdirma-disi">
                🔒 {ders.bendeDegil ? 'Bu ders sizde değil olarak işaretli: tüm girişler kilitli. Dersi geri alırsanız işareti kaldırın.' : 'Bu dersin 2. dönemi açıldığı için 1. dönem kayıtları salt okunur.'} Görüntüleyebilir ve yazdırabilirsiniz.
              </p>
            )}
            <YerlerBaglami.Provider value={{ durum: durumYeri, araclar: aracYeri }}>
            {sekme === 'devam' || sekme === 'temizlik'
              ? <HaftalikCizelge key={`${sekme}${ders.id}${kilitli}`} tur={sekme} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />
              : sekme === 'kontrol'
              ? <Kontrol key={`${ders.id}${kilitli}`} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />
              : sekme === 'notlar'
              ? <Notlar key={`${ders.id}${kilitli}${ders.mesem}${ders.kultur}${ders.kapali}`} ozetYeri={ozetYeri} kilitli={kilitli} ayarlar={veri.ayarlar} birinciDers={birinciDonemDersi(veri.dersler, ders)} ders={ders} sinif={sinif} degistir={degistir} />
              : sekme === 'temrinler'
                ? <Temrinler key={`${ders.id}${kilitli}`} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />
                : <Performans key={`${ders.id}${kilitli}`} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />}
            </YerlerBaglami.Provider>
          </>
        ) : sayfa === 'siniflar' ? (
          <Siniflar veri={veri} degistir={degistir} />
        ) : sayfa === 'koordinatorluk' ? (
          <Koordinatorluk veri={veri} degistir={degistir} />
        ) : sayfa === 'ayarlar' ? (
          <Ayarlar veri={veri} degistir={degistir} yukle={setVeri} />
        ) : sayfa === 'arsiv' ? (
          <Arsiv veri={veri} degistir={degistir} ac={dersiAc} />
        ) : (
          <Dersler veri={veri} degistir={degistir} ac={dersiAc} siniflaraGit={() => git('siniflar')} />
        )}
      </main>
      </div>
    </div>
  )
}
