// Android uygulamasının Google Play adresi: telefonla QR okutulur.
import qrUret from 'qrcode-generator'
import { PLAY_ADRESI } from './baglantilar'
import { Pencere } from './Pencere'

export function MobilUygulama({ kapat }: { kapat: () => void }) {
  const qr = qrUret(0, 'M')
  qr.addData(PLAY_ADRESI)
  qr.make()
  return (
    <Pencere alt={false} baslik="Mobil uygulama" altBaslik="Not Defteri Android uygulaması (Google Play)" kapat={kapat}>
      <div className="esitle">
        <div className="qr" role="img" aria-label="Google Play adresi QR kodu" dangerouslySetInnerHTML={{ __html: qr.createSvgTag({ scalable: true, margin: 2 }) }} />
        <p>Telefonunuzun kamerasıyla kodu okutun; Google Play'de <strong>Öğretmen Not Defteri</strong> sayfası açılır.</p>
        <p><a href={PLAY_ADRESI} target="_blank" rel="noopener noreferrer">{PLAY_ADRESI}</a></p>
        <p className="ipucu">Telefondaki program bilgisayardakinden bağımsız çalışır. Verileri aktarmak için bilgisayarda Ayarlar bölümündeki <strong>Telefonla eşitle</strong>'yi kullanın.</p>
      </div>
    </Pencere>
  )
}
