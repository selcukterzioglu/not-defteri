import { bilgiVer } from './ileti'
import { useEffect, useState } from 'react'
import { App } from './App'
import { cikisYap, oturumuSurdur, type Oturum } from './depo'
import { Giris } from './Giris'
import { kasa, programiKapat } from './kasa'

export function Kok() {
  // null: sürdürülecek oturum aranıyor
  const [oturum, setOturum] = useState<Oturum | null | undefined>(null)
  const [kapandi, setKapandi] = useState(false)
  // Okuma hatasını giriş ekranı gösterir
  useEffect(() => void oturumuSurdur().then(setOturum, () => setOturum(undefined)), [])

  async function programdanCik() {
    try {
      await programiKapat()
      cikisYap()
      setKapandi(true)
      // Uygulama penceresi kendini kapatabilir; tarayıcı sekmesinde ileti kalır
      window.close()
    } catch {
      bilgiVer('Program zaten kapanmış olabilir.')
    }
  }
  const kapat = kasa.dosyada ? programdanCik : undefined

  if (kapandi) {
    return (
      <main className="baska-sekme">
        <section className="kart dolgu"><h1>Not Defteri kapandı</h1><p>Bu pencereyi kapatabilir, USB belleği "güvenle kaldır" ile çıkarabilirsiniz.</p></section>
      </main>
    )
  }
  if (oturum === null) return null
  if (!oturum) return <Giris gir={setOturum} kapat={kapat} />
  return <App key={oturum.id} oturum={oturum}
    cikis={() => { cikisYap(); setOturum(undefined) }}
    kapat={kapat} />
}
