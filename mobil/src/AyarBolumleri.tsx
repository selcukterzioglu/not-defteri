// Ayarlar: okul bilgileri, kendi işaretleri, idari tatiller, tüm verileri silme. Kurallar masaüstüyle aynıdır.
import { useState } from 'react'
import { harfDuzelt, KOD_ALANI, kodHatasi, kodKullaniliyor, VARSAYILAN_GOREVLER, type Tur } from '@ortak/devam'
import { bosVeri, type Veri, type Yil } from '@ortak/model'
import { sirDogruMu } from '@ortak/sifre'
import { GUNLER, haftaninGunu, resmiTatil } from '@ortak/takvim'
import { guncelYil, tarihMetni } from '@ortak/yil'
import { kullaniciSil, type Oturum } from './depo'
import { Simge, TamEkran, useSor } from './ortak'

type DegistirV = (islem: (v: Veri) => void) => void
const ALANLAR = [['okul', 'Okul adı'], ['ogretmen', 'Öğretmen adı'], ['mudur', 'Müdür adı']] as const

export function OkulBilgileri({ veri, degistir }: { veri: Veri; degistir: DegistirV }) {
  const [a, setA] = useState(veri.ayarlar)
  const [kaydedildi, setKaydedildi] = useState(false)
  const degisti = ALANLAR.some(([k]) => a[k] !== veri.ayarlar[k])
  return (
    <div className="yedek-kutusu">
      {ALANLAR.map(([alan, etiket]) => (
        <label key={alan}>{etiket}<input type="text" value={a[alan]} onChange={e => { setKaydedildi(false); setA({ ...a, [alan]: e.target.value }) }} /></label>
      ))}
      <button className="ana genis" disabled={!degisti} onClick={() => { degistir(v => void Object.assign(v.ayarlar, Object.fromEntries(ALANLAR.map(([k]) => [k, a[k]])))); setKaydedildi(true) }}>Kaydet</button>
      {kaydedildi && !degisti && <p className="ipucu" role="status">✓ Kaydedildi</p>}
    </div>
  )
}

const METIN = {
  devam: { baslik: 'Devamsızlık işaretlerim', ornek: 'Örneğin Ö: Önlük getirmedi, M: Malzeme getirmedi.' },
  temizlik: { baslik: 'Temizlik görevleri', ornek: 'Örneğin M: Masa, S: Süpürge, K: Koridor.' },
}

export function Isaretler({ veri, degistir, tur }: { veri: Veri; degistir: DegistirV; tur: Tur }) {
  const { sor, soru } = useSor()
  const alan = KOD_ALANI[tur]
  const kendi = veri[alan] ?? []
  const [acik, setAcik] = useState(false)
  const [harf, setHarf] = useState('')
  const [ad, setAd] = useState('')
  const hata = kodHatasi(veri, harf, ad, tur)
  const [uyari, setUyari] = useState('')
  return (
    <>
      <button className="genis" onClick={() => setAcik(true)}>{METIN[tur].baslik}: {kendi.length ? kendi.map(k => k.harf).join(' · ') : 'yok'}</button>
      {acik && (
        <TamEkran baslik={METIN[tur].baslik} kapat={() => setAcik(false)}>
          <p className="ipucu">{METIN[tur].ornek} Tanımlar tüm derslerinizde geçerlidir.</p>
          {tur === 'temizlik' && !kendi.length && (
            <button className="genis" onClick={() => degistir(v => void (v[alan] = structuredClone(VARSAYILAN_GOREVLER)))}>
              Varsayılanları yükle ({VARSAYILAN_GOREVLER.map(k => `${k.harf}: ${k.ad}`).join(', ')})
            </button>
          )}
          {kendi.map(k => (
            <div className="olcut-satiri" key={k.harf}>
              <b className="kod mor">{k.harf}</b>
              <input type="text" aria-label={`${k.harf} açıklaması`} defaultValue={k.ad}
                onBlur={e => {
                  const yeni = e.target.value.trim()
                  if (!yeni) e.target.value = k.ad
                  else if (yeni !== k.ad) degistir(v => void (v[alan]!.find(x => x.harf === k.harf)!.ad = yeni))
                }} />
              <button className="yuvarlak" aria-label={`${k.harf} işaretini sil`} onClick={async () => {
                if (kodKullaniliyor(veri, k.harf, tur)) return setUyari(`${k.harf} işareti girilmiş kayıtlarda kullanılıyor; silinemez.`)
                if (await sor(`${k.harf} işareti silinsin mi?`, 'Sil')) degistir(v => void (v[alan] = v[alan]!.filter(x => x.harf !== k.harf)))
              }}><Simge ad="cop" /></button>
            </div>
          ))}
          {uyari && <p className="hata" role="alert">{uyari}</p>}
          <div className="yedek-kutusu">
            <label>İşaret<input type="text" maxLength={2} value={harf} onChange={e => setHarf(e.target.value)} /></label>
            <label>Açıklama<input type="text" value={ad} onChange={e => setAd(e.target.value)} /></label>
            {(harf || ad) && hata && <p className="ipucu">{hata}</p>}
            <button className="ana genis" disabled={!!hata} onClick={() => {
              degistir(v => void (v[alan] = [...(v[alan] ?? []), { harf: harfDuzelt(harf), ad: ad.trim() }]))
              setHarf(''); setAd(''); setUyari('')
            }}>İşaret ekle</button>
          </div>
          {soru}
        </TamEkran>
      )}
    </>
  )
}

/** O güne devamsızlık ya da temizlik girilmiş ders sayısı. */
const kayitliDers = (veri: Veri, yil: string, tarih: string) =>
  veri.dersler.filter(d => d.yil === yil && [d.devam?.[tarih], d.temizlik?.[tarih]].some(g => g && Object.keys(g).length)).length

export function IdariTatiller({ veri, degistir }: { veri: Veri; degistir: DegistirV }) {
  const yil = guncelYil(veri)
  const [acik, setAcik] = useState(false)
  if (!yil) return null
  return (
    <>
      <button className="genis" onClick={() => setAcik(true)}>İdari tatil günleri: {yil.idari?.length ?? 0}</button>
      {acik && <TatilListesi veri={veri} yil={yil} degistir={degistir} kapat={() => setAcik(false)} />}
    </>
  )
}

function TatilListesi({ veri, yil, degistir, kapat }: { veri: Veri; yil: Yil; degistir: DegistirV; kapat: () => void }) {
  const { sor, soru } = useSor()
  const [tarih, setTarih] = useState('')
  const [aciklama, setAciklama] = useState('')
  const tatiller = yil.idari ?? []
  const ilk = Number(yil.ad.slice(0, 4))
  const hata = !tarih ? ''
    : tarih < `${ilk}-08-01` || tarih > `${ilk + 1}-08-31` ? `Tarih ${yil.ad} eğitim yılı içinde olmalı.`
      : tatiller.some(t => t.tarih === tarih) ? 'Bu gün zaten ekli.'
        : resmiTatil(tarih) ? `Bu gün zaten resmi tatil: ${resmiTatil(tarih)}.` : ''
  const yilDegistir = (islem: (y: Yil) => void) => degistir(v => islem(v.yillar.find(y => y.ad === yil.ad)!))

  async function ekle() {
    if (!tarih || hata) return
    const sayi = kayitliDers(veri, yil.ad, tarih)
    if (sayi && !await sor(`${tarihMetni(tarih)} gününe ${sayi} derste işaret girilmiş. İşaretler saklanır ama sayılmaz. Gün idari tatil yapılsın mı?`, 'Tatil yap')) return
    yilDegistir(y => void (y.idari = [...(y.idari ?? []), { tarih, aciklama: aciklama.trim() || undefined }].sort((a, b) => a.tarih.localeCompare(b.tarih))))
    setTarih('')
    setAciklama('')
  }

  return (
    <TamEkran baslik={`İdari tatiller · ${yil.ad}`} kapat={kapat}>
      <p className="ipucu">Eklenen gün tüm derslerinizde devamsızlık ve temizlik girişine kapanır.</p>
      <div className="yedek-kutusu">
        <label>Tatil günü<input type="date" value={tarih} onChange={e => setTarih(e.target.value)} /></label>
        <label>Açıklama (isteğe bağlı)<input type="text" value={aciklama} placeholder="Örn. Kar tatili" onChange={e => setAciklama(e.target.value)} /></label>
        {hata && <p className="ipucu">{hata}</p>}
        <button className="ana genis" disabled={!tarih || !!hata} onClick={() => void ekle()}>Tatil ekle</button>
      </div>
      {tatiller.length === 0 ? <p className="ipucu">Eklenmiş idari tatil yok.</p> : tatiller.map(t => (
        <div key={t.tarih} className="satir">
          <div><strong>{tarihMetni(t.tarih)} · {GUNLER[haftaninGunu(t.tarih) - 1]}</strong>{t.aciklama && <small>{t.aciklama}</small>}</div>
          <button className="yuvarlak" aria-label={`${tarihMetni(t.tarih)} idari tatilini sil`} onClick={async () => {
            if (await sor(`${tarihMetni(t.tarih)} idari tatili silinsin mi? Gün yeniden girişe açılır.`, 'Sil')) yilDegistir(y => void (y.idari = y.idari!.filter(x => x.tarih !== t.tarih)))
          }}><Simge ad="cop" /></button>
        </div>
      ))}
      {soru}
    </TamEkran>
  )
}

/** Silmeden önce parola ya da dosya anahtarı doğrulanır. */
export function TumunuSil({ oturum, veriDegis }: { oturum: Oturum; veriDegis: (v: Veri) => void }) {
  const [acik, setAcik] = useState(false)
  const [sir, setSir] = useState('')
  const [hata, setHata] = useState('')
  const [bitti, setBitti] = useState(false)
  const parolasiz = oturum.kilit.baslik.parolasiz
  if (!acik) return <>
    <button className="genis tehlike" onClick={() => { setAcik(true); setBitti(false) }}>Tüm verileri sil</button>
    {bitti && <p className="ipucu" role="status">Tüm veriler silindi.</p>}
  </>
  return (
    <form className="yedek-kutusu" onSubmit={async e => {
      e.preventDefault()
      setHata('')
      if (!await sirDogruMu(oturum.kilit, sir)) return setHata(`${parolasiz ? 'Dosya anahtarı' : 'Parola ya da anahtar'} yanlış. Veriler silinmedi.`)
      veriDegis({ ...bosVeri(), ayarlar: oturum.veri.ayarlar })
      setAcik(false); setSir(''); setBitti(true)
    }}>
      <p className="hata">Tüm dersler, sınıflar, notlar ve planlar silinir. Bu işlem geri alınamaz.</p>
      <label>{parolasiz ? 'Dosya anahtarı' : 'Parola ya da dosya anahtarı'}
        <input type={parolasiz ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={sir} onChange={e => setSir(e.target.value)} />
      </label>
      {hata && <p className="hata" role="alert">{hata}</p>}
      <button className="genis tehlike" disabled={!sir}>Tüm verileri sil</button>
      <button type="button" className="genis" onClick={() => { setAcik(false); setSir(''); setHata('') }}>Vazgeç</button>
    </form>
  )
}

/** Masaüstündeki gibi: parolalı kullanıcı parola ya da anahtar yazar, parolasızda onay yeter. */
export function KullaniciSil({ oturum, silindi }: { oturum: Oturum; silindi: () => void }) {
  const [acik, setAcik] = useState(false)
  const [sir, setSir] = useState('')
  const [hata, setHata] = useState('')
  const [suruyor, setSuruyor] = useState(false)
  const parolali = !oturum.kilit.baslik.parolasiz
  const kapat = () => { setAcik(false); setSir(''); setHata('') }
  if (!acik) return <button className="genis tehlike" onClick={() => setAcik(true)}>Kullanıcıyı sil</button>
  return (
    <form className="yedek-kutusu" onSubmit={async e => {
      e.preventDefault()
      setHata('')
      setSuruyor(true)
      try {
        if (parolali && !await sirDogruMu(oturum.kilit, sir)) setHata('Parola ya da anahtar yanlış. Kullanıcı silinmedi.')
        else {
          await kullaniciSil()
          return silindi()
        }
      } catch (x) {
        console.error(x)
        setHata('Kullanıcı silinemedi. Yeniden deneyin.')
      }
      setSuruyor(false)
    }}>
      <p className="hata">Kullanıcının tüm dersleri, sınıfları, notları ve dosya anahtarı bu telefondan silinir. Bu işlem geri alınamaz; gerekiyorsa önce yedek alın.</p>
      {parolali && (
        <label>Parola ya da dosya anahtarı
          <input type="password" autoComplete="off" value={sir} onChange={e => setSir(e.target.value)} />
        </label>
      )}
      {hata && <p className="hata" role="alert">{hata}</p>}
      <button className="genis tehlike" disabled={suruyor || (parolali && !sir)}>{suruyor ? 'Siliniyor…' : 'Kullanıcıyı sil'}</button>
      <button type="button" className="genis" onClick={kapat}>Vazgeç</button>
    </form>
  )
}
