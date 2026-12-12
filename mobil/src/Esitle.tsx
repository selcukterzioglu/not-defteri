// Bilgisayarla eşitleme: bilgisayarın QR kodu okutulur, telefon bekler; aktarım yönü bilgisayarda seçilir.
import { Capacitor, registerPlugin } from '@capacitor/core'
import jsQR from 'jsqr'
import { useEffect, useRef, useState } from 'react'
import { ozetle, sifreleyici, type Istek, type Yanit } from '@ortak/esitleme'
import { yedekCoz, yedekMetni } from '@ortak/yedek'
import { yedekYukle, type Oturum } from './depo'
import { useGeri } from './ortak'

interface Dinleyici {
  baslat(): Promise<void>
  bekle(): Promise<{ istek: string }>
  yanitla(s: { veri: string }): Promise<void>
  durdur(): Promise<void>
}
const dinleyici = registerPlugin<Dinleyici>('Esitle')

/** oturum yoksa (ilk açılış) yalnız bilgisayardan veri alınır. */
export function Esitle({ oturum, degis, kapat }: { oturum?: Oturum; degis: (o: Oturum) => void; kapat: () => void }) {
  const [qr, setQr] = useState('')
  const [durum, setDurum] = useState('')
  const [hata, setHata] = useState('')
  const son = useRef(oturum)
  son.current = oturum
  useGeri(true, kapat)

  useEffect(() => {
    if (!qr) return
    let bitti = false
    async function calis() {
      const sifre = (await sifreleyici(qr))!
      await dinleyici.baslat()
      setDurum('Bilgisayar bekleniyor…')
      while (!bitti) {
        const { istek } = await dinleyici.bekle()
        const gelen = await sifre.ac<Istek>(istek)
        // Başka sırla gelen bağlantıya yanıt verilmez
        if (!gelen) { await dinleyici.yanitla({ veri: '' }); continue }
        let yanit: Yanit
        let yeni: Oturum | undefined
        const mevcut = son.current
        const ozet = mevcut ? ozetle(mevcut.veri) : { ogretmen: '', sinif: 0, ders: 0 }
        if (gelen.is === 'ver') {
          const yedek = yedekCoz(gelen.yedek)
          if (yedek) {
            yeni = await yedekYukle({ ...yedek, parolali: false, kurtarma: gelen.anahtar || undefined }, mevcut)
            yanit = { ozet: ozetle(yeni.veri) }
          } else yanit = { hata: 'Telefon gelen veriyi okuyamadı.' }
        } else if (gelen.is === 'al') {
          yanit = mevcut ? { ozet, yedek: yedekMetni(mevcut.veri) } : { hata: 'Telefonda henüz veri yok.' }
        } else yanit = { ozet }
        // Yanıt, ekranı değiştirebilecek degis'ten önce gider
        await dinleyici.yanitla({ veri: await sifre.kapa(yanit) })
        setDurum(gelen.is === 'ver' && yeni ? '✓ Bilgisayardaki veriler telefona aktarıldı.'
          : gelen.is === 'al' ? '✓ Telefondaki veriler bilgisayara gönderildi.'
            : 'Bilgisayar bağlandı. Aktarım yönünü bilgisayarda seçin.')
        if (yeni) { son.current = yeni; degis(yeni) }
      }
    }
    calis().catch(e => {
      if (bitti) return
      console.error(e)
      setHata('Bağlantı kurulamadı. Wi-Fi açık olmalı; ekranı kapatıp yeniden deneyin.')
    })
    return () => {
      bitti = true
      void dinleyici.durdur()
    }
  }, [qr])

  return (
    <div className="esitle-ekrani">
      <h2>Bilgisayarla eşitle</h2>
      {!Capacitor.isNativePlatform() ? <p className="hata">Eşitleme yalnız telefon uygulamasında çalışır.</p>
        : !qr ? <Tarayici okundu={setQr} />
          : <p role="status">{durum}</p>}
      {hata && <p className="hata" role="alert">{hata}</p>}
      <button className="genis" onClick={kapat}>Kapat</button>
    </div>
  )
}

/**
 * Yalnız `facingMode: environment` istenince bazı telefonlarda yardımcı kamera seçiliyor ve açılamıyor
 * (POCO X3: camera 6). Arka kameralar küçük numaradan (ana kamera 0) başlanarak denenir.
 */
async function arkaKamera(): Promise<MediaStream> {
  const { mediaDevices } = navigator
  const kameralar = async () => (await mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput')
  let liste = await kameralar()
  // Adlar ancak kamera bir kez açılınca görünür; bunun için ön kamera yeterli
  let on: MediaStream | undefined
  if (!liste.some(d => d.label)) {
    on = await mediaDevices.getUserMedia({ video: { facingMode: 'user' } }).catch(() => undefined)
    liste = await kameralar()
    on?.getTracks().forEach(t => t.stop())
  }
  const no = (d: MediaDeviceInfo) => Number(/(\d+), facing back/.exec(d.label)?.[1] ?? NaN)
  for (const d of liste.filter(d => !Number.isNaN(no(d))).sort((a, b) => no(a) - no(b))) {
    try {
      return await mediaDevices.getUserMedia({ video: { deviceId: { exact: d.deviceId }, width: { ideal: 1280 } } })
    } catch (e) {
      console.warn(d.label, e)
    }
  }
  return mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } })
}

function Tarayici({ okundu }: { okundu: (qr: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [hata, setHata] = useState('')

  useEffect(() => {
    let akis: MediaStream | undefined
    let sayac: ReturnType<typeof setTimeout>
    let bitti = false
    const tuval = document.createElement('canvas')
    const cizim = tuval.getContext('2d', { willReadFrequently: true })!

    async function tara() {
      const v = video.current
      if (bitti || !v) return
      if (v.videoWidth) {
        tuval.width = v.videoWidth
        tuval.height = v.videoHeight
        cizim.drawImage(v, 0, 0)
        const kod = jsQR(cizim.getImageData(0, 0, tuval.width, tuval.height).data, tuval.width, tuval.height)
        if (kod && await sifreleyici(kod.data)) return okundu(kod.data)
        if (kod) setHata('Bu, Not Defteri\'nin eşitleme kodu değil.')
      }
      sayac = setTimeout(() => void tara(), 200)
    }
    async function ac() {
      akis = await arkaKamera()
      if (bitti) return akis.getTracks().forEach(t => t.stop())
      video.current!.srcObject = akis
      void tara()
    }
    ac().catch(e => {
      console.error(e)
      setHata('Kamera açılamadı. Uygulamaya kamera izni verin.')
    })
    return () => {
      bitti = true
      clearTimeout(sayac)
      akis?.getTracks().forEach(t => t.stop())
    }
  }, [])

  return (
    <>
      <p>Bilgisayarda <strong>Ayarlar → Telefonla eşitle</strong> ile çıkan kodu okutun.</p>
      <video ref={video} className="qr-kamera" autoPlay muted playsInline />
      {hata && <p className="hata" role="alert">{hata}</p>}
    </>
  )
}
