// Öğrenci profili: fotoğraf, derslerdeki durumu ve tarihli notlar (genel, ders içi, disiplin).
import { createContext, useEffect, useRef, useState } from 'react'
import { bicimle, birinciDonemDersi, donemNotu, seneSonu } from '@ortak/hesap'
import { yeniId, type Gozlem, type GozlemTuru, type Ogrenci, type Veri } from '@ortak/model'
import { bugun, guncelYil, siniftakiler, tarihMetni } from '@ortak/yil'
import { kasa } from './kasa'
import { Kirp } from './Kirp'
import { Onay, Simge, useGeri } from './ortak'

/** Herhangi bir ekrandan öğrencinin profilini açar. */
export const ProfilAc = createContext<(ogrenciId: string) => void>(() => {})

export const TURLER: Record<GozlemTuru, string> = { not: 'Genel not', ders: 'Ders içi', disiplin: 'Disiplin' }

export function Avatar({ ogrenci }: { ogrenci: Ogrenci }) {
  const harfler = ogrenci.ad.split(' ').map(s => s[0]).filter(Boolean)
  return ogrenci.foto
    ? <img className="avatar" src={ogrenci.foto} alt="" />
    : <span className="avatar" aria-hidden="true">{harfler[0]}{harfler.length > 1 ? harfler.at(-1) : ''}</span>
}

const yazi = (n: number | null) => (n === null ? '—' : bicimle(n))
const bosGozlem = (): Gozlem => ({ id: '', tarih: bugun(), tur: 'ders', metin: '' })

export function Profil({ veri, ogrenciId, degistir, git, kapat }: {
  veri: Veri; ogrenciId: string; degistir: (islem: (o: Ogrenci) => void) => void; git: (ogrenciId: string) => void; kapat: () => void
}) {
  const sinif = veri.siniflar.find(s => s.ogrenciler.some(o => o.id === ogrenciId))
  const ogrenci = sinif?.ogrenciler.find(o => o.id === ogrenciId)
  const [form, setForm] = useState(bosGozlem)
  const [hata, setHata] = useState('')
  const [kirpilan, setKirpilan] = useState<Blob>()
  const [sor, setSor] = useState<{ metin: string; evet: string; islem: () => void }>()
  // Fotoğraf hazırlanırken veri değişmiş olabilir: yazma en güncel işlevle yapılır
  const yaz = useRef(degistir)
  yaz.current = degistir

  const yarim = !!form.metin.trim() && form.metin !== ogrenci?.gozlemler?.find(g => g.id === form.id)?.metin
  /** Yazılmakta olan not varken çıkmadan ya da başka öğrenciye geçmeden önce sorulur. */
  const ayril = (islem: () => void, evet: string) => (yarim ? setSor({ metin: 'Eklemediğiniz not silinsin mi?', evet, islem }) : islem())
  const geri = () => ayril(kapat, 'Sil ve çık')
  useGeri(true, geri)
  const [menu, setMenu] = useState(false)
  useGeri(menu, () => setMenu(false))
  const kamera = useRef<HTMLInputElement>(null)
  const dosya = useRef<HTMLInputElement>(null)
  // Kameranın bıraktığı şifresiz geçici dosyalar tutulmaz
  useEffect(() => () => void kasa.gecicileriSil(), [])

  if (!ogrenci || !sinif) return null
  const yil = guncelYil(veri)
  const dersler = veri.dersler.filter(d => d.sinifId === sinif.id && d.yil === yil?.ad && d.donem === yil.donem)
  const sinifListesi = siniftakiler(sinif)
  const sira = sinifListesi.findIndex(o => o.id === ogrenciId)
  const onceki = sira > 0 ? sinifListesi[sira - 1] : undefined
  const sonraki = sira >= 0 ? sinifListesi[sira + 1] : undefined
  const notlar = [...(ogrenci.gozlemler ?? [])].sort((a, b) => b.tarih.localeCompare(a.tarih))

  function fotoHatasi(e: unknown) {
    console.error(e)
    setKirpilan(undefined)
    setHata('Fotoğraf okunamadı. Başka bir dosya deneyin.')
  }
  async function fotoSec(secilen: File | undefined) {
    if (!secilen) return
    setHata('')
    try {
      // Belleğe alınır: kameranın şifresiz geçici dosyası kırpma beklemeden silinebilsin
      setKirpilan(new Blob([await secilen.arrayBuffer()], { type: secilen.type }))
    } catch (e) {
      fotoHatasi(e)
    }
    await kasa.gecicileriSil()
  }
  // Seçim alanları menü kapansa da yerinde kalır; yoksa seçilen dosya gelmez
  const secimAlani = (ref: typeof dosya, cek: boolean) => (
    <input ref={ref} type="file" accept="image/*" capture={cek ? 'environment' : undefined} hidden
      onChange={e => { void fotoSec(e.target.files?.[0]); e.target.value = '' }} />
  )
  const sec = (ref: typeof dosya) => { setMenu(false); ref.current?.click() }

  function kaydet() {
    const kayit = { ...form, id: form.id || yeniId(), metin: form.metin.trim() }
    degistir(o => void (o.gozlemler = [...(o.gozlemler ?? []).filter(g => g.id !== kayit.id), kayit]))
    setForm({ ...bosGozlem(), tur: form.tur })
  }

  return (
    <div className="tam-ekran" role="dialog" aria-label="Öğrenci profili">
      <header className="ust">
        <button className="yuvarlak" aria-label="Profili kapat" onClick={geri}><Simge ad="kapat" /></button>
        <div>
          <small>{sinif.ad} · {ogrenci.no}{sira >= 0 && ` · ${sira + 1}/${sinifListesi.length}`}</small>
          <h1>{ogrenci.ad}</h1>
        </div>
      </header>
      <div className="form">
        <div className="profil-foto">
          <button className="yuvarlak" aria-label="Önceki öğrenci" disabled={!onceki} onClick={() => onceki && ayril(() => git(onceki.id), 'Sil ve geç')}><Simge ad="sol" /></button>
          <button className="foto-dugmesi" aria-label="Fotoğraf seçenekleri" aria-haspopup="menu" onClick={() => setMenu(true)}>
            <Avatar ogrenci={ogrenci} />
            <small>{ogrenci.foto ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}</small>
          </button>
          <button className="yuvarlak" aria-label="Sonraki öğrenci" disabled={!sonraki} onClick={() => sonraki && ayril(() => git(sonraki.id), 'Sil ve geç')}><Simge ad="sag" /></button>
          {secimAlani(kamera, true)}
          {secimAlani(dosya, false)}
        </div>
        {hata && <p className="hata" role="alert">{hata}</p>}

        {dersler.length > 0 && <h2>Derslerimdeki not ortalaması{yil?.donem === 1 && ' · 1. dönem'}</h2>}
        {dersler.length > 0 && yil?.donem === 1 && (
          <dl className="ozet">
            {dersler.map(d => <div key={d.id}><dt>{d.ad}</dt><dd>{yazi(donemNotu(d, ogrenci.id))}</dd></div>)}
          </dl>
        )}
        {dersler.length > 0 && yil?.donem === 2 && (
          <table className="donemler">
            <thead><tr><th>Ders</th><th>1. dönem</th><th>2. dönem</th><th>Yıl sonu</th></tr></thead>
            <tbody>
              {dersler.map(d => {
                // Masaüstündeki hesap: 1. dönem kaydı varsa ondan, yoksa elle girilen 1. dönem notundan
                const ilkDers = birinciDonemDersi(veri.dersler, d)
                const birinci = (ilkDers ? donemNotu(ilkDers, ogrenci.id) : null) ?? d.notlar[ogrenci.id]?.birinciDonem
                const ikinci = donemNotu(d, ogrenci.id)
                return <tr key={d.id}><th scope="row">{d.ad}</th><td>{yazi(birinci ?? null)}</td><td>{yazi(ikinci)}</td><td><b>{yazi(seneSonu(birinci, ikinci))}</b></td></tr>
              })}
            </tbody>
          </table>
        )}

        <h2>{form.id ? 'Notu düzenle' : 'Yeni not'}</h2>
        <div className="bolumlu">
          {(Object.keys(TURLER) as GozlemTuru[]).map(t => <button key={t} aria-pressed={form.tur === t} onClick={() => setForm({ ...form, tur: t })}>{TURLER[t]}</button>)}
        </div>
        <textarea className="gozlem-metni" rows={3} aria-label="Not" placeholder="Gözleminizi yazın…" value={form.metin} onChange={e => setForm({ ...form, metin: e.target.value })} />
        <input type="date" aria-label="Notun tarihi" value={form.tarih} onChange={e => e.target.value && setForm({ ...form, tarih: e.target.value })} />
        <button className="ana genis" disabled={!form.metin.trim()} onClick={kaydet}>{form.id ? 'Notu güncelle' : 'Notu ekle'}</button>
        {form.id && <button className="genis" onClick={() => setForm(bosGozlem())}>Düzenlemekten vazgeç</button>}

        <h2>Kayıtlar ({notlar.length})</h2>
        {!notlar.length && <p className="bos">Bu öğrenci için henüz not yok.</p>}
        {notlar.map(g => (
          <article key={g.id} className="gozlem">
            <div onClick={() => setForm(g)}>
              <small><b className={g.tur}>{TURLER[g.tur]}</b> {tarihMetni(g.tarih)}</small>
              <p>{g.metin}</p>
            </div>
            <button className="yuvarlak" aria-label="Notu sil" onClick={() => setSor({
              metin: 'Bu not silinsin mi?', evet: 'Sil', islem: () => {
                degistir(o => void (o.gozlemler = o.gozlemler?.filter(x => x.id !== g.id)))
                if (form.id === g.id) setForm(bosGozlem())
              },
            })}><Simge ad="cop" /></button>
          </article>
        ))}
      </div>
      {menu && (
        <div className="perde" onClick={() => setMenu(false)}>
          <div className="foto-menu" role="menu" onClick={e => e.stopPropagation()}>
            <button role="menuitem" onClick={() => sec(kamera)}>Kameradan çek</button>
            <button role="menuitem" onClick={() => sec(dosya)}>Dosyadan yükle</button>
            {ogrenci.foto && (
              <button role="menuitem" className="tehlike" onClick={() => {
                setMenu(false)
                setSor({ metin: 'Fotoğraf kaldırılsın mı?', evet: 'Kaldır', islem: () => degistir(o => void delete o.foto) })
              }}>Fotoğrafı kaldır</button>
            )}
            <button role="menuitem" onClick={() => setMenu(false)}>Vazgeç</button>
          </div>
        </div>
      )}
      {kirpilan && (
        <Kirp dosya={kirpilan} hata={fotoHatasi} vazgec={() => setKirpilan(undefined)}
          tamam={foto => { setKirpilan(undefined); yaz.current(o => void (o.foto = foto)) }} />
      )}
      {sor && <Onay metin={sor.metin} evet={sor.evet} onEvet={() => { setSor(undefined); sor.islem() }} onHayir={() => setSor(undefined)} />}
    </div>
  )
}
