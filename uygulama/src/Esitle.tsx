// Telefonla eşitleme penceresi: QR gösterilir, telefon bulununca öğretmen aktarım yönünü seçer.
import qrUret from 'qrcode-generator'
import { useEffect, useRef, useState } from 'react'
import { ozetle, sifreleyici, yeniSir, type Istek, type Ozet, type Yanit } from './esitleme'
import { onayIste } from './ileti'
import { baslaticiIstegi } from './kasa'
import type { Veri } from './model'
import { Pencere } from './Pencere'
import { yedekCoz, yedekMetni } from './yedek'

const ozetMetni = (o: Ozet) => `${o.ogretmen || 'Adsız öğretmen'} · ${o.sinif} sınıf · ${o.ders} ders`

export function Esitle({ veri, anahtar, yukle, kapat }: { veri: Veri; anahtar: string; yukle: (v: Veri) => void; kapat: () => void }) {
  const [sir] = useState(yeniSir)
  const [telefon, setTelefon] = useState<{ ip: string; ozet: Ozet }>()
  const [suruyor, setSuruyor] = useState(false)
  const [sonuc, setSonuc] = useState<{ tamam: boolean; metin: string }>()
  const acik = useRef(true)

  /** Telefon yanıt vermezse undefined. */
  async function sor(istek: Istek, ip = '') {
    const sifre = (await sifreleyici(sir))!
    const yanit = await baslaticiIstegi()!(`telefon?ip=${ip}`, { method: 'POST', body: await sifre.kapa(istek) })
    if (yanit.status === 204) return undefined
    const acilan = await sifre.ac<Yanit>(await yanit.text())
    return acilan && { ip: yanit.headers.get('X-Telefon')!, yanit: acilan }
  }

  useEffect(() => {
    acik.current = true
    async function ara() {
      while (acik.current) {
        const bulunan = await sor({ is: 'selam' })
        if (!acik.current) return
        if (bulunan && 'ozet' in bulunan.yanit) return setTelefon({ ip: bulunan.ip, ozet: bulunan.yanit.ozet })
        await new Promise(c => setTimeout(c, 1000))
      }
    }
    ara().catch(e => {
      console.error(e)
      setSonuc({ tamam: false, metin: 'Telefon aranamadı. Programı kapatıp yeniden açın.' })
    })
    return () => { acik.current = false }
  }, [])

  async function aktar(istek: Istek) {
    setSuruyor(true)
    setSonuc(undefined)
    try {
      const gelen = await sor(istek, telefon!.ip)
      if (!gelen) throw new Error('Telefon yanıt vermedi. Telefonda eşitleme ekranı açık kalmalı.')
      if ('hata' in gelen.yanit) throw new Error(gelen.yanit.hata)
      if (istek.is === 'al') {
        const yedek = yedekCoz(gelen.yanit.yedek ?? '')
        if (!yedek) throw new Error('Telefondan gelen veri okunamadı.')
        yukle(yedek.veri)
        setSonuc({ tamam: true, metin: '✓ Telefondaki veriler bilgisayara aktarıldı.' })
      } else {
        setTelefon({ ip: telefon!.ip, ozet: gelen.yanit.ozet })
        setSonuc({ tamam: true, metin: '✓ Bilgisayardaki veriler telefona aktarıldı.' })
      }
    } catch (e) {
      console.error(e)
      setSonuc({ tamam: false, metin: `Aktarılamadı. ${e instanceof Error ? e.message : ''}` })
    }
    setSuruyor(false)
  }

  const sorVeAktar = async (istek: Istek, metin: string) => { if (await onayIste(metin, { evet: 'Aktar', tehlike: true })) await aktar(istek) }

  const qr = qrUret(0, 'M')
  qr.addData(sir)
  qr.make()

  return (
    <Pencere alt={false} baslik="Telefonla eşitle" altBaslik="Aynı ağda olun ya da bilgisayarı telefonun bağlantı noktasına (kablosuz veya USB) bağlayın" kapat={kapat}>
      <div className="esitle">
        {!telefon ? (
          <>
            <div className="qr" role="img" aria-label="Eşitleme QR kodu" dangerouslySetInnerHTML={{ __html: qr.createSvgTag({ scalable: true, margin: 2 }) }} />
            <p>Telefondaki Not Defteri'nde <strong>Ayarlar → Bilgisayarla eşitle</strong>'ye basıp bu kodu okutun.</p>
            <p className="ipucu" role="status">Telefon bekleniyor… Bulunamazsa telefonun ve bilgisayarın aynı Wi-Fi ağında olduğunu kontrol edin; telefonun erişim noktasına bağlanmayı da deneyebilirsiniz.</p>
          </>
        ) : (
          <>
            <dl>
              <dt>Bu bilgisayar</dt><dd>{ozetMetni(ozetle(veri))}</dd>
              <dt>Telefon</dt><dd>{ozetMetni(telefon.ozet)}</dd>
            </dl>
            <button className="kaydet" disabled={suruyor} onClick={() => void sorVeAktar({ is: 'ver', yedek: yedekMetni(veri), anahtar },
              `Telefondaki tüm veriler silinip bu bilgisayardakiler yazılacak.\n\nTelefon: ${ozetMetni(telefon.ozet)}`)}>
              Uygulamadan Aktar <small>bilgisayar → telefon</small>
            </button>
            <button className="kaydet" disabled={suruyor || !telefon.ozet.sinif && !telefon.ozet.ders} onClick={() => void sorVeAktar({ is: 'al' },
              `Bu bilgisayardaki tüm veriler silinip telefondakiler yazılacak.\n\nTelefon: ${ozetMetni(telefon.ozet)}`)}>
              Telefondan Aktar <small>telefon → bilgisayar</small>
            </button>
            {suruyor && <p className="ipucu" role="status">Aktarılıyor…</p>}
          </>
        )}
        {sonuc && <p className={sonuc.tamam ? 'tamam' : 'uyari'} role="status">{sonuc.metin}</p>}
      </div>
    </Pencere>
  )
}
