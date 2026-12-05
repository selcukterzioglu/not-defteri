import { useCallback, useEffect, useState } from 'react'
import { Ayarlar } from './Ayarlar'
import { Arsiv, Dersler } from './Dersler'
import { HaftalikCizelge } from './HaftalikCizelge'
import { Kontrol } from './Kontrol'
import { Koordinatorluk } from './Koordinatorluk'
import { KenarMenu, type AnaSayfa } from './KenarMenu'
import { adGuncelle, veriYaz, type Oturum } from './depo'
import { kasa } from './kasa'
import { kaydedici } from './kayit'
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
import { PlanSeridi, YillikPlan } from './YillikPlan'
import { yedekIndir } from './yedekIndir'

type Sekme = (typeof SEKMELER)[number][0]
type Sayfa = AnaSayfa | { dersId: string }
const SEKMELER = [['devam', 'Devamsızlık', 'liste'], ['notlar', 'Notlar', 'tablo'], ['temrinler', 'Temrinler', 'temrin'], ['performans', 'Performans', 'performans'], ['temizlik', 'Temizlik', 'temizlik'], ['kontrol', 'Kontrol Çizelgesi', 'kontrol']] as const

export function App({ oturum, cikis, kapat }: { oturum: Oturum; cikis: () => void; kapat?: () => void }) {
  const [veri, setVeri] = useState<Veri>(oturum.veri)
  const [sayfa, setSayfa] = useState<Sayfa>('dersler')
  const [secilenSekme, setSekme] = useState<Sekme>('notlar')
  const [planId, setPlanId] = useState<string>()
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
  const [kayit, setKayit] = useState({ bekliyor: false, hata: false })
  const [yazici] = useState(() => kaydedici<Veri>(async v => {
    await veriYaz(oturum.id, v, oturum.kilit)
    await adGuncelle({ ...oturum, veri: v })
  }, setKayit))
  // İlk çizimde veri zaten kayıtlıdır; yalnız değişiklikler yazılır
  useEffect(() => { if (veri !== oturum.veri) yazici.ekle(veri) }, [veri, oturum, yazici])
  const yazilmamis = kayit.bekliyor || kayit.hata
  // Yazılmamış değişiklikler yalnız açık sayfadadır
  useEffect(() => {
    if (!yazilmamis) return
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', uyar)
    return () => window.removeEventListener('beforeunload', uyar)
  }, [yazilmamis])
  async function ayril(sonra: () => void) {
    if (!ayrilabilir()) return
    if (await yazici.bitir() || confirm('Son değişiklikler kaydedilemedi; çıkarsanız kaybolur. Yine de çıkılsın mı?')) sonra()
  }
  const git = (hedef: Sayfa) => ayrilabilir() && setSayfa(hedef)

  const ders = typeof sayfa === 'object' ? veri.dersler.find(d => d.id === sayfa.dersId) : undefined
  const sinif = ders && veri.siniflar.find(s => s.id === ders.sinifId)
  const kilitli = !!ders && kilitliMi(veri.dersler, ders)
  const gorunur = (s: Sekme) => !ders || s === 'notlar' || s === 'performans' || sekmeAcik(ders, s)
  // Seçili sekme bu derste kapalıysa Notlar gösterilir; diğer derse geçince seçim geri gelir
  const sekme = gorunur(secilenSekme) ? secilenSekme : 'notlar'
  const sekmeAc = (hedef: Sekme) => hedef !== sekme && ayrilabilir() && setSekme(hedef)
  const dersPlani = ders && veri.planlar?.find(p => p.id === ders.planId)
  const planAc = () => { if (ayrilabilir()) { setPlanId(dersPlani!.id); setSayfa('plan') } }
  const arsivDersi = !!ders && arsivde(veri, ders)
  function bendeDegilIsaretle(isaretli: boolean) {
    if (ders && ayrilabilir()) degistir(v => void (v.dersler.find(x => x.id === ders.id)!.bendeDegil = isaretli || undefined))
  }
  const dersiAc = (id: string) => { setSekme('notlar'); setSayfa({ dersId: id }) }
  // Menüden ders değiştirirken açık sekme korunur
  const dersAc = (id: string) => id !== ders?.id && ayrilabilir() && setSayfa({ dersId: id })

  return (
    <div className="kabuk">
      <KenarMenu veri={veri} sayfa={typeof sayfa === 'string' ? sayfa : arsivDersi ? 'arsiv' : undefined} dersId={ders?.id} git={git} dersAc={dersAc} cikis={() => void ayril(cikis)} kapat={kapat && (() => void ayril(kapat))} />
      <div className="icerik">
      {kayit.hata && (
        <div className="kayit-hatasi yazdirma-disi" role="alert">
          <Simge ad="uyari" />
          <p><strong>Kaydedilemedi!</strong> {kasa.dosyada ? 'USB bellek çıkarılmış, dolu ya da program kapanmış olabilir.' : 'Tarayıcı depolaması dolu ya da kapalı.'} Son değişiklikler sayfayı kapatırsanız kaybolur; önce yedek indirin.</p>
          <button className="kaydet" onClick={() => void yedekIndir(veri, oturum.kilit)}><Simge ad="indir" /> Yedeği indir</button>
        </div>
      )}
      {uyari && (
        <div className="deneme">
          <Simge ad="uyari" />
          <p><strong>Deneme sürümü:</strong> {kasa.dosyada ? 'Veriler programın yanındaki "veri" klasöründe saklanır.' : 'Veriler yalnız bu tarayıcıda saklanır. Gerçek öğrenci bilgisi girmeyin.'}</p>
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
              <DersAyarlari key={ders.id} veri={veri} ders={ders} kilitli={kilitli} degistir={islem => {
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
            {dersPlani && <PlanSeridi plan={dersPlani} ac={planAc} />}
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
        ) : sayfa === 'plan' ? (
          <YillikPlan veri={veri} degistir={degistir} secili={planId} sec={setPlanId} derslereGit={() => git('dersler')} />
        ) : sayfa === 'koordinatorluk' ? (
          <Koordinatorluk veri={veri} degistir={degistir} />
        ) : sayfa === 'ayarlar' ? (
          <Ayarlar veri={veri} degistir={degistir} yukle={setVeri} kilit={oturum.kilit} />
        ) : sayfa === 'arsiv' ? (
          <Arsiv veri={veri} degistir={degistir} ac={dersiAc} />
        ) : (
          <Dersler veri={veri} degistir={degistir} ac={dersiAc} siniflaraGit={() => git('siniflar')} planaGit={() => git('plan')} />
        )}
      </main>
      </div>
    </div>
  )
}
