// Öğrenci profili: fotoğraf, derslerdeki ortalamalar ve tarihli notlar (genel, ders içi, disiplin).
// Yapılan değişiklikler taslakta beklemez, hemen kaydedilir.
import { useEffect, useRef, useState } from 'react'
import { Avatar } from './arayuz'
import { onayIste } from './ileti'
import { Kirp } from './Kirp'
import type { Ogrenci, Veri } from './model'
import { Pencere } from './Pencere'
import { dersAdlari, dersOrtalamalari } from './profil'
import { Gozlemler, Ortalamalar } from './ProfilBolumleri'
import { Simge } from './Simge'
import { siniftakiler } from './yil'

export function Profil({ veri, ogrenciId, degistir, etiketDegistir, git, kapat }: {
  veri: Veri; ogrenciId: string; degistir: (islem: (o: Ogrenci) => void) => void; etiketDegistir: (etiketler: string[]) => void
  git: (ogrenciId: string) => void; kapat: () => void
}) {
  const sinif = veri.siniflar.find(s => s.ogrenciler.some(o => o.id === ogrenciId))
  const ogrenci = sinif?.ogrenciler.find(o => o.id === ogrenciId)
  const yarim = useRef(false)
  const [hata, setHata] = useState('')
  const [menu, setMenu] = useState(false)
  const [kamera, setKamera] = useState(false)
  const [kirpilan, setKirpilan] = useState<Blob>()
  const dosya = useRef<HTMLInputElement>(null)
  if (!ogrenci || !sinif) return null

  const liste = siniftakiler(sinif)
  const sira = liste.findIndex(o => o.id === ogrenciId)
  const onceki = sira > 0 ? liste[sira - 1] : undefined
  const sonraki = sira >= 0 ? liste[sira + 1] : undefined
  const { donem, satirlar } = dersOrtalamalari(veri, sinif, ogrenciId)

  /** Yazılmakta olan not varken kapatmadan ya da başka öğrenciye geçmeden önce sorulur. */
  async function ayril(islem: () => void) {
    if (!yarim.current || await onayIste('Eklemediğiniz not silinsin mi?', { evet: 'Sil ve devam et', tehlike: true })) islem()
  }

  function fotoHatasi(e: unknown) {
    console.error(e)
    setKirpilan(undefined)
    setHata('Fotoğraf okunamadı. Başka bir dosya deneyin.')
  }
  function sec(secilen: Blob | undefined) {
    setHata('')
    setKamera(false)
    setKirpilan(secilen)
  }

  return (
    <>
      <Pencere genis alt={false} baslik="Öğrenci profili" altBaslik={sinif.ad}
        kapat={() => void ayril(kapat)} kacis={() => (menu ? setMenu(false) : void ayril(kapat))}>
        <div className="profil">
          <div>
            <div className="profil-karti kimlik-karti">
              <button className="ok" aria-label="Önceki öğrenci" title="Önceki öğrenci" disabled={!onceki} onClick={() => onceki && void ayril(() => git(onceki.id))}><Simge ad="geri" /></button>
              <div className="foto-alani">
                <button className="foto-dugmesi" aria-label="Fotoğraf seçenekleri" title="Fotoğraf seçenekleri" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
                  <Avatar o={ogrenci} />
                  <span className="kamera-rozeti"><Simge ad="kamera" /></span>
                </button>
                {menu && (
                  <div className="foto-menu" role="menu">
                    <button role="menuitem" onClick={() => { setMenu(false); setKamera(true) }}>Kameradan çek</button>
                    <button role="menuitem" onClick={() => { setMenu(false); dosya.current?.click() }}>Dosyadan yükle</button>
                    {ogrenci.foto && (
                      <button role="menuitem" className="tehlike" onClick={async () => {
                        setMenu(false)
                        if (await onayIste('Fotoğraf kaldırılsın mı?', { evet: 'Kaldır', tehlike: true })) degistir(o => void delete o.foto)
                      }}>Fotoğrafı kaldır</button>
                    )}
                  </div>
                )}
              </div>
              <div className="kimlik-yazisi">
                <small>{sinif.ad} · {ogrenci.no}{sira >= 0 && ` · ${sira + 1}/${liste.length}`}</small>
                <strong>{ogrenci.ad}</strong>
              </div>
              <button className="ok" aria-label="Sonraki öğrenci" title="Sonraki öğrenci" disabled={!sonraki} onClick={() => sonraki && void ayril(() => git(sonraki.id))}><Simge ad="ileri" /></button>
              <input ref={dosya} className="foto-dosyasi" name="ogrenci-fotografi" type="file" accept="image/*" hidden onChange={e => { sec(e.target.files?.[0]); e.target.value = '' }} />
            </div>
            <label className="profil-karti bep-secenegi">
              <input name="bep" type="checkbox" role="switch" checked={!!ogrenci.bep}
                onChange={e => degistir(o => { if (e.target.checked) o.bep = true; else delete o.bep })} />
              <span>
                <strong>BEP / Kaynaştırma öğrencisi</strong>
                <small>Kazanım bazlı yazılılarda sınıftan ayrı sorular cevaplar; puanları ayrı girilir.</small>
              </span>
            </label>
            {hata && <p className="uyari" role="alert">{hata}</p>}
            {satirlar.length > 0 && <Ortalamalar donem={donem} satirlar={satirlar} />}
          </div>
          <div>
            <Gozlemler gozlemler={ogrenci.gozlemler ?? []} dersler={dersAdlari(veri, sinif)} ozel={veri.etiketler ?? []} yarim={yarim}
              degistir={degistir} ozelDegistir={etiketDegistir} sor={(metin, evet) => onayIste(metin, { evet, tehlike: true })} />
          </div>
        </div>
      </Pencere>
      {/* Üst pencereler profilin içine konmaz: kapanışları profili de kapatmasın */}
      {kamera && <Kamera cek={sec} kapat={() => setKamera(false)} />}
      {kirpilan && (
        <Pencere alt={false} baslik="Fotoğrafı kırp" altBaslik={ogrenci.ad} kapat={() => setKirpilan(undefined)}>
          <Kirp dosya={kirpilan} ipucu="Resmi fareyle sürükleyin; tekerlekle veya sürgüyle büyütün. Klavyede ok tuşları kaydırır, Shift+ok tuşları daha hızlı kaydırır." hata={fotoHatasi} vazgec={() => setKirpilan(undefined)}
            tamam={foto => { setKirpilan(undefined); degistir(o => void (o.foto = foto)) }} />
        </Pencere>
      )}
    </>
  )
}

/** Bilgisayarın kamerasından tek kare alır. */
function Kamera({ cek, kapat }: { cek: (foto: Blob) => void; kapat: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [hazir, setHazir] = useState(false)
  const [hata, setHata] = useState('')

  useEffect(() => {
    let akis: MediaStream | undefined
    let kapandi = false
    const durdur = () => akis?.getTracks().forEach(t => t.stop())
    async function ac() {
      akis = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 960 } } })
      // İzin sorulurken pencere kapatılmış olabilir
      if (kapandi) return durdur()
      video.current!.srcObject = akis
    }
    ac().catch(e => {
      console.error(e)
      setHata('Kamera açılamadı. Bilgisayarda kamera olduğundan ve kamera iznini verdiğinizden emin olun ya da "Dosyadan yükle"yi kullanın.')
    })
    return () => {
      kapandi = true
      durdur()
    }
  }, [])

  function al() {
    const v = video.current!
    const tuval = document.createElement('canvas')
    tuval.width = v.videoWidth
    tuval.height = v.videoHeight
    tuval.getContext('2d')!.drawImage(v, 0, 0)
    tuval.toBlob(b => b && cek(b), 'image/jpeg', 0.95)
  }

  return (
    <Pencere baslik="Kameradan çek" altBaslik="Görüntü hazır olunca Çek'e basın" kapat={kapat}
      alt={<><button onClick={kapat}>Vazgeç</button><button className="koyu" disabled={!hazir} onClick={al}>Çek</button></>}>
      {hata ? <p className="uyari" role="alert">{hata}</p> : <video ref={video} className="kamera" autoPlay muted playsInline onLoadedMetadata={() => setHazir(true)} />}
    </Pencere>
  )
}
