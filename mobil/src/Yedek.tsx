// Yedek dosyasını seçme, açma ve onaylama; ilk açılışta ve Ayarlar'da aynıdır.
import { useState, type FormEvent } from 'react'
import { yedekAc, type AcilanYedek } from '@ortak/yedek'
import { tarihMetni } from '@ortak/yil'

export function YedekYukle({ uyari, yukle }: { uyari?: string; yukle: (y: AcilanYedek) => Promise<void> }) {
  const [dosya, setDosya] = useState<Uint8Array<ArrayBuffer>>()
  const [yedek, setYedek] = useState<AcilanYedek>()
  const [sir, setSir] = useState('')
  const [hata, setHata] = useState('')
  const [bekle, setBekle] = useState(false)

  const temizle = () => { setDosya(undefined); setYedek(undefined); setSir(''); setHata('') }

  async function calis(is: () => Promise<void>) {
    setBekle(true)
    setHata('')
    try {
      await is()
    } catch (e) {
      console.error(e)
      setHata('İşlem tamamlanamadı. Telefonda boş yer olduğundan emin olup yeniden deneyin.')
    }
    setBekle(false)
  }

  const dene = (veri: Uint8Array<ArrayBuffer>, sirlar: string[]) => calis(async () => {
    const sonuc = await yedekAc(veri, sirlar)
    if (sonuc === 'gecersiz') { temizle(); setHata('Bu dosya bir Not Defteri yedeği değil.') }
    else if (sonuc === 'sir') { setDosya(veri); if (sirlar.length) setHata('Parola ya da dosya anahtarı yanlış.') }
    else { setDosya(undefined); setYedek(sonuc) }
  })

  if (yedek) {
    const v = yedek.veri
    return (
      <div className="yedek-kutusu">
        <strong>{v.ayarlar.ogretmen || 'Adsız öğretmen'}</strong>
        <small>{v.ayarlar.okul}</small>
        <small>Yedek tarihi {tarihMetni(yedek.tarih) || '?'} · {v.siniflar.length} sınıf · {v.dersler.length} ders</small>
        {yedek.parola && <p className="ipucu">Uygulama açılırken bu yedeğin parolası sorulacak.</p>}
        {yedek.parolali && !yedek.parola && <p className="ipucu">Bu yedek bilgisayarda parolalı. Telefonda da parola sorulsun isterseniz Ayarlar'dan belirleyin.</p>}
        {uyari && <p className="hata">{uyari}</p>}
        {hata && <p className="hata" role="alert">{hata}</p>}
        <button className="ana genis" disabled={bekle} onClick={() => calis(async () => { await yukle(yedek); temizle() })}>Yedeği yükle</button>
        <button className="genis" disabled={bekle} onClick={temizle}>Vazgeç</button>
      </div>
    )
  }

  if (dosya) {
    return (
      <form className="yedek-kutusu" onSubmit={(e: FormEvent) => { e.preventDefault(); void dene(dosya, [sir]) }}>
        <label>Yedeğin parolası ya da dosya anahtarı
          <input type="password" autoComplete="off" autoCapitalize="off" value={sir} onChange={e => setSir(e.target.value)} />
        </label>
        {hata && <p className="hata" role="alert">{hata}</p>}
        <button className="ana genis" disabled={bekle || !sir}>{bekle ? 'Açılıyor…' : 'Aç'}</button>
        <button type="button" className="genis" onClick={temizle}>Vazgeç</button>
      </form>
    )
  }

  return (
    <>
      <label className="dosya-sec">
        {bekle ? 'Okunuyor…' : 'Yedek dosyası seç (.zip)'}
        <input type="file" accept=".zip,.json,application/zip,application/json" onChange={async e => {
          const secilen = e.target.files?.[0]
          e.target.value = ''
          if (secilen) void dene(new Uint8Array(await secilen.arrayBuffer()), [])
        }} />
      </label>
      {hata && <p className="hata" role="alert">{hata}</p>}
    </>
  )
}
