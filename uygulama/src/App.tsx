import { onayIste } from './ileti'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Ayarlar } from './Ayarlar'
import { Arsiv, Dersler } from './Dersler'
import { HaftalikCizelge } from './HaftalikCizelge'
import { Kontrol } from './Kontrol'
import { Koordinatorluk } from './Koordinatorluk'
import { KenarMenu, type AnaSayfa } from './KenarMenu'
import { Karsilama } from './Karsilama'
import { adGuncelle, veriYaz, type Oturum } from './depo'
import { kasa } from './kasa'
import { yazmayiBekleyen } from './guncelle'
import { kaydedici } from './kayit'
import { birinciDonemDersi, donemKilidi, kilitleriKoru, kilitliMi, sekmeAcik } from './hesap'
import { temrinDevamsizlari } from './devam'
import { DersAyarlari } from './DersAyarlari'
import { NotPaylasim } from './NotPaylasim'
import { arsivde, guncelYil, numarayaGore } from './yil'
import type { Veri } from './model'
import { Notlar } from './Notlar'
import { GenelBakis } from './GenelBakis'
import { OzetKartlari, ProfilAc } from './arayuz'
import { Profil } from './Profil'
import { OgretmenBaglami, TamEkranBaglami, YerlerBaglami } from './yerler'
import { Performans } from './Performans'
import type { Degistir } from './ortak'
import { Siniflar } from './Siniflar'
import { Simge } from './Simge'
import { ayrilabilir } from './taslak'
import { Temrinler } from './Temrinler'
import { PlanDugmesi, YillikPlan } from './YillikPlan'
import { projeliOgrenciler, projeleriNotlara } from './proje'
import { Projeler } from './Projeler'
import { yedekIndir } from './yedekIndir'
import { yolOku, yolMetni, yolYaz, type Yol } from './yol'

type Sekme = (typeof SEKMELER)[number][0]
type Sayfa = AnaSayfa | { dersId: string }
const SEKMELER = [['devam', 'Devamsızlık', 'liste'], ['notlar', 'Notlar', 'tablo'], ['temrinler', 'Temrinler', 'temrin'], ['performans', 'Performans', 'performans'], ['temizlik', 'Temizlik', 'temizlik'], ['kontrol', 'Kontrol Çizelgesi', 'kontrol']] as const

export function App({ oturum, cikis, kapat }: { oturum: Oturum; cikis: () => void; kapat?: () => void }) {
  const [veri, setVeri] = useState<Veri>(oturum.veri)
  const [sayfa, setSayfa] = useState<Sayfa>(() => {
    const yol = yolOku(location.hash, veri.dersler)
    return 'sayfa' in yol ? yol.sayfa : { dersId: yol.dersId }
  })
  const [yeniDersIstegi, setYeniDersIstegi] = useState(0)
  const [secilenSekme, setSekme] = useState<Sekme>(() => {
    const yol = yolOku(location.hash, veri.dersler)
    return 'sayfa' in yol ? 'notlar' : yol.sekme
  })
  const ilkYol = useRef(true)
  const [tamEkranYeri, setTamEkranYeri] = useState<string>()
  const [planId, setPlanId] = useState<string>()
  const [profilId, setProfilId] = useState<string>()
  const [durumYeri, setDurumYeri] = useState<HTMLElement | null>(null)
  const [ozetYeri, setOzetYeri] = useState<HTMLElement | null>(null)
  const [aracYeri, setAracYeri] = useState<HTMLElement | null>(null)
  const [tamBaslikYeri, setTamBaslikYeri] = useState<HTMLElement | null>(null)
  const [tamSonYeri, setTamSonYeri] = useState<HTMLElement | null>(null)
  const degistir: Degistir = useCallback(islem => {
    setVeri(eski => {
      const yeni = structuredClone(eski)
      islem(yeni)
      // Devamsızlıkta gelmeyenler aynı günün temrinine Devamsız yazılır
      for (const d of yeni.dersler) temrinDevamsizlari(d, eski.dersler.find(x => x.id === d.id))
      // Proje puanları 2. dönemin proje notuna geçer; kilitli ders yine korunur
      projeleriNotlara(eski, yeni)
      return numarayaGore(kilitleriKoru(eski, yeni))
    })
  }, [])
  const yil = guncelYil(veri)
  const [kayit, setKayit] = useState({ bekliyor: false, hata: false })
  const [yazici] = useState(() => kaydedici<Veri>(async v => {
    await veriYaz(oturum.id, v, oturum.kilit)
    await adGuncelle({ ...oturum, veri: v })
  }, setKayit))
  // İlk çizimde veri zaten kayıtlıdır; yalnız değişiklikler yazılır
  useEffect(() => { if (veri !== oturum.veri) yazici.ekle(veri) }, [veri, oturum, yazici])
  // Güncelleme programı yeniden başlatmadan önce yazmanın bitmesini bekler
  useEffect(() => yazmayiBekleyen(() => yazici.bitir()), [yazici])
  const yazilmamis = kayit.bekliyor || kayit.hata
  // Yazılmamış değişiklikler yalnız açık sayfadadır
  useEffect(() => {
    if (!yazilmamis) return
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', uyar)
    return () => window.removeEventListener('beforeunload', uyar)
  }, [yazilmamis])
  async function yeniDersAc() {
    if (!await ayrilabilir()) return
    if (yil && yil.donem > 0) setYeniDersIstegi(x => x + 1)
    setSayfa('dersler')
  }
  async function ayril(sonra: () => void) {
    if (!await ayrilabilir()) return
    if (await yazici.bitir() || await onayIste('Son değişiklikler kaydedilemedi; çıkarsanız kaybolur. Yine de çıkılsın mı?', { evet: 'Yine de çık', tehlike: true })) sonra()
  }
  const git = async (hedef: Sayfa) => { if (await ayrilabilir()) setSayfa(hedef) }

  const ders = typeof sayfa === 'object' ? veri.dersler.find(d => d.id === sayfa.dersId) : undefined
  const sinif = ders && veri.siniflar.find(s => s.id === ders.sinifId)
  const kilitli = !!ders && kilitliMi(veri.dersler, ders)
  const gorunur = (s: Sekme) => !ders || s === 'notlar' || s === 'performans' || sekmeAcik(ders, s)
  // Seçili sekme bu derste kapalıysa Notlar gösterilir; diğer derse geçince seçim geri gelir
  const sekme = gorunur(secilenSekme) ? secilenSekme : 'notlar'

  // Sayfa, ders ve sekme durumunu adres çubuğuna yansıt.
  useEffect(() => {
    const yol: Yol = ders ? { dersId: ders.id, sekme } : { sayfa: typeof sayfa === 'string' ? sayfa : 'dersler' }
    if (location.hash !== yolMetni(yol)) yolYaz(yol, ilkYol.current ? 'replace' : 'push')
    ilkYol.current = false
  }, [ders?.id, sayfa, sekme])

  // Tarayıcının geri/ileri düğmeleri URL'deki duruma döner.
  useEffect(() => {
    const dinle = () => {
      const hedef = yolOku(location.hash, veri.dersler)
      const mevcut: Yol = ders ? { dersId: ders.id, sekme } : { sayfa: typeof sayfa === 'string' ? sayfa : 'dersler' }
      if (yolMetni(hedef) === yolMetni(mevcut)) return
      void (async () => {
        if (!await ayrilabilir()) { yolYaz(mevcut, 'push'); return }
        if ('sayfa' in hedef) setSayfa(hedef.sayfa)
        else { setSekme(hedef.sekme); setSayfa({ dersId: hedef.dersId }) }
      })()
    }
    window.addEventListener('popstate', dinle)
    return () => window.removeEventListener('popstate', dinle)
  }, [ders?.id, secilenSekme, sayfa, sekme, veri.dersler])
  const sekmeAc = async (hedef: Sekme) => { if (hedef !== sekme && await ayrilabilir()) setSekme(hedef) }
  // Tam ekran yalnız açıldığı dersin açıldığı sekmesinde geçerlidir
  const ekranYeri = `${ders?.id} ${sekme}`
  const setTamEkran = useCallback((tam: boolean) => setTamEkranYeri(tam ? ekranYeri : undefined), [ekranYeri])
  const dersPlani = ders && veri.planlar?.find(p => p.id === ders.planId)
  const planAc = async () => { if (await ayrilabilir()) { setPlanId(dersPlani!.id); setSayfa('plan') } }
  const arsivDersi = !!ders && arsivde(veri, ders)
  async function bendeDegilIsaretle(isaretli: boolean) {
    if (ders && await ayrilabilir()) degistir(v => void (v.dersler.find(x => x.id === ders.id)!.bendeDegil = isaretli || undefined))
  }
  const digerDersler = ders ? veri.dersler.filter(d => d.id !== ders.id && d.yil === ders.yil && d.donem === ders.donem) : []
  const dersiAc = (id: string) => { setSekme('notlar'); setSayfa({ dersId: id }) }
  // Menüden ders değiştirirken açık sekme korunur
  const dersAc = async (id: string) => { if (id !== ders?.id && await ayrilabilir()) setSayfa({ dersId: id }) }

  return (
    <div className="kabuk">
      <a className="atla-baglantisi yazdirma-disi" href="#ana-icerik" onClick={e => { e.preventDefault(); document.getElementById('ana-icerik')?.focus() }}>İçeriğe geç</a>
      <Karsilama />
      <KenarMenu veri={veri} sayfa={typeof sayfa === 'string' ? sayfa : arsivDersi ? 'arsiv' : 'dersler'} dersId={ders?.id} git={git} dersAc={dersAc} cikis={() => void ayril(cikis)} kapat={kapat && (() => void ayril(kapat))} yeniDers={() => void yeniDersAc()} />
      <ProfilAc.Provider value={setProfilId}>
      <div className="icerik">
      {kayit.hata && (
        <div className="kayit-hatasi yazdirma-disi" role="alert">
          <Simge ad="uyari" />
          <p><strong>Kaydedilemedi!</strong> {kasa.dosyada ? 'USB bellek çıkarılmış, dolu ya da program kapanmış olabilir.' : 'Tarayıcı depolaması dolu ya da kapalı.'} Son değişiklikler sayfayı kapatırsanız kaybolur; önce yedek indirin.</p>
          <button className="kaydet" onClick={() => void yedekIndir(veri, oturum.kilit)}><Simge ad="indir" /> Yedeği indir</button>
        </div>
      )}
      <main id="ana-icerik" tabIndex={-1}>
        {ders && sinif ? (
          <>
            <div className="ders-ust yazdirma-disi">
            <div className="ders-basligi">
              <div>
                {/* Uzun ders adı düğmeleri kaydırmasın diye ad, sınıfla aynı biçimde yol satırındadır */}
                <div className="yol ders-yolu">
                  <span className="yol-geri">
                    <button onClick={() => git(arsivDersi ? 'arsiv' : 'dersler')}>← {arsivDersi ? 'Arşiv' : 'Derslerim'}</button> /
                    {digerDersler.length > 0 && (
                      <span className="yol-menu" role="menu" aria-label="Diğer dersler">
                        <span>{digerDersler.map(d => (
                          <button key={d.id} role="menuitem" onClick={() => void dersAc(d.id)}>
                            <b>{veri.siniflar.find(s => s.id === d.sinifId)?.ad}</b> {d.ad}
                          </button>
                        ))}</span>
                      </span>
                    )}
                  </span>
                  <span className="sinif">{sinif.ad}</span>
                  <h1 className="sinif ders-adi">{ders.ad}</h1>
                  <span>{ders.yil}, {ders.donem}. dönem</span>
                  <span className="durum-yeri" ref={setDurumYeri} />
                </div>
              </div>
              <DersAyarlari key={ders.id} veri={veri} ders={ders} kilitli={kilitli} degistir={islem => {
                // Kapatılan sekme sonradan açılınca ekran kendiliğinden oraya atlamasın
                setSekme(sekme)
                degistir(v => islem(v.dersler.find(x => x.id === ders.id)!))
              }}>
                <div className="ayar-ekstra">
                <NotPaylasim key={`p${ders.id}`} veri={veri} ders={ders} sinif={sinif} kilitli={kilitli}
                  degistir={islem => degistir(v => {
                    const d = v.dersler.find(x => x.id === ders.id)!
                    islem(d, v.siniflar.find(s => s.id === d.sinifId)!)
                  })} />
                {!donemKilidi(veri.dersler, ders) && (
                  <label className="bende-degil">
                    <input type="checkbox" role="switch" checked={!!ders.bendeDegil} onChange={e => bendeDegilIsaretle(e.target.checked)} /> Bu ders bende değil
                  </label>
                )}
                </div>
              </DersAyarlari>
              {/* Not ekranında özet, kaydedilmemiş notlarla birlikte hesaplanır */}
              {sekme === 'notlar' ? <div ref={setOzetYeri} /> : <OzetKartlari ders={ders} sinif={sinif} />}
            </div>
            <div className="arac-cubugu">
              <div className="sekmeler" role="group" aria-label="Ders bölümleri">
                {SEKMELER.filter(([hedef]) => gorunur(hedef)).map(([hedef, ad, simge]) => (
                  <button key={hedef} className={sekme === hedef ? 'secili' : ''} aria-pressed={sekme === hedef} onClick={() => sekmeAc(hedef)}><Simge ad={simge} /> {ad}</button>
                ))}
              </div>
              <div className="tam-yeri" ref={setTamBaslikYeri} />
              {/* Plan düğmesi aramanın solunda, araçlarla birlikte satır değiştirir */}
              <div className="arac-sag">
                {dersPlani && <PlanDugmesi key={dersPlani.id} plan={dersPlani} ac={planAc} />}
                <div className="araclar" ref={setAracYeri} />
              </div>
              <div className="tam-son" ref={setTamSonYeri} />
            </div>
            </div>
            {kilitli && (
              <p className="kilit-uyarisi yazdirma-disi">
                🔒 {ders.bendeDegil ? 'Bu ders sizde değil olarak işaretli: tüm girişler kilitli. Dersi geri alırsanız işareti kaldırın.' : 'Bu dersin 2. dönemi açıldığı için 1. dönem kayıtları salt okunur.'} Görüntüleyebilir ve yazdırabilirsiniz.
              </p>
            )}
            <OgretmenBaglami.Provider value={(id, adlar) => degistir(v => {
              const d = v.dersler.find(x => x.id === id)!
              d.digerOgretmenler = adlar.some(a => a.trim()) ? adlar : undefined
            })}>
            <TamEkranBaglami.Provider value={{ tam: tamEkranYeri === ekranYeri, ayarla: setTamEkran }}>
            <YerlerBaglami.Provider value={{ durum: durumYeri, araclar: aracYeri, tamBaslik: tamBaslikYeri, tamSon: tamSonYeri }}>
            {sekme === 'devam' || sekme === 'temizlik'
              ? <HaftalikCizelge key={`${sekme}${ders.id}${kilitli}`} tur={sekme} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />
              : sekme === 'kontrol'
              ? <Kontrol key={`${ders.id}${kilitli}`} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />
              : sekme === 'notlar'
              ? <Notlar key={`${ders.id}${kilitli}${ders.mesem}${ders.kultur}${ders.kapali}`} ozetYeri={ozetYeri} kilitli={kilitli} ayarlar={veri.ayarlar} birinciDers={birinciDonemDersi(veri.dersler, ders)} sayfadanProje={projeliOgrenciler(veri, ders)} ders={ders} sinif={sinif} degistir={degistir} />
              : sekme === 'temrinler'
                ? <Temrinler key={`${ders.id}${kilitli}`} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />
                : <Performans key={`${ders.id}${kilitli}`} kilitli={kilitli} veri={veri} ders={ders} sinif={sinif} degistir={degistir} />}
            </YerlerBaglami.Provider>
            </TamEkranBaglami.Provider>
            </OgretmenBaglami.Provider>
          </>
        ) : sayfa === 'genel' ? (
          <GenelBakis veri={veri} git={git} dersAc={dersiAc} />
        ) : sayfa === 'siniflar' ? (
          <Siniflar veri={veri} degistir={degistir} />
        ) : sayfa === 'plan' ? (
          <YillikPlan veri={veri} degistir={degistir} secili={planId} sec={setPlanId} derslereGit={() => git('dersler')} />
        ) : sayfa === 'projeler' ? (
          <Projeler veri={veri} degistir={degistir} />
        ) : sayfa === 'koordinatorluk' ? (
          <Koordinatorluk veri={veri} degistir={degistir} />
        ) : sayfa === 'ayarlar' ? (
          <Ayarlar veri={veri} degistir={degistir} yukle={setVeri} kilit={oturum.kilit} oturum={oturum} />
        ) : sayfa === 'arsiv' ? (
          <Arsiv veri={veri} degistir={degistir} ac={dersiAc} />
        ) : (
          <Dersler veri={veri} degistir={degistir} ac={dersiAc} siniflaraGit={() => git('siniflar')} planaGit={() => git('plan')} yeniDers={yeniDersIstegi} yeniDersKullanildi={() => setYeniDersIstegi(0)} />
        )}
      </main>
      </div>
      </ProfilAc.Provider>
      {profilId && (
        <Profil key={profilId} veri={veri} ogrenciId={profilId} git={setProfilId} kapat={() => setProfilId(undefined)}
          etiketDegistir={etiketler => degistir(v => void (v.etiketler = etiketler))}
          degistir={islem => degistir(v => {
            const o = v.siniflar.flatMap(s => s.ogrenciler).find(x => x.id === profilId)
            if (o) islem(o)
          })} />
      )}
    </div>
  )
}
