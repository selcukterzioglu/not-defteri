// Öğrenci profilinin masaüstü ve Android'de ortak kartları: ders ortalamaları, etiketli notlar.
// Görünümü her uygulamanın kendi stil dosyası verir.
import { useRef, useState } from 'react'
import { bicimle } from './hesap'
import { yeniId, type Gozlem, type Ogrenci } from './model'
import { ayniEtiket, etiketleri, etiketTuru, genelOrtalama, tekil, VARSAYILAN_ETIKETLER, type DersOrtalamasi } from './profil'
import { bugun, tarihMetni } from './yil'

const yazi = (n: number | null) => (n === null ? '—' : bicimle(Math.round(n * 100) / 100))

export function Ortalamalar({ donem, satirlar }: { donem: 1 | 2; satirlar: DersOrtalamasi[] }) {
  const genel = genelOrtalama(satirlar.map(s => (donem === 2 ? s.yilSonu : s.birinci)))
  return (
    <details className="profil-karti ortalamalar" open>
      <summary><b>Derslerimdeki Not Ortalaması</b><span>{donem === 2 ? 'Yıl sonu' : '1. dönem'}: <b>{yazi(genel)}</b></span></summary>
      <table>
        <thead><tr><th>Ders</th><th>1. D</th>{donem === 2 && <><th>2. D</th><th>Yıl</th></>}</tr></thead>
        <tbody>
          {satirlar.map(s => (
            <tr key={s.id}>
              <th scope="row">{s.ad}</th><td>{yazi(s.birinci)}</td>
              {donem === 2 && <><td>{yazi(s.ikinci)}</td><td><b>{yazi(s.yilSonu)}</b></td></>}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

const Cizim = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
const KALEM = 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3'
const COP = 'M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5'

interface Form { id: string; tarih: string; metin: string; etiketler: string[] }
const bosForm = (): Form => ({ id: '', tarih: bugun(), metin: '', etiketler: [] })

export function Gozlemler({ gozlemler, dersler, ozel, degistir, ozelDegistir, sor, yarim }: {
  gozlemler: Gozlem[]
  /** Öğretmenin bu sınıfta girdiği derslerin adları. */
  dersler: string[]
  /** Öğretmenin tanımladığı etiketler. */
  ozel: string[]
  degistir: (islem: (o: Ogrenci) => void) => void
  ozelDegistir: (etiketler: string[]) => void
  sor: (metin: string, evet: string) => Promise<boolean>
  /** Kaydedilmemiş not olup olmadığı buraya yazılır. */
  yarim: { current: boolean }
}) {
  const [form, setForm] = useState(bosForm)
  const [yeni, setYeni] = useState<string>()
  const [silme, setSilme] = useState(false)
  const [suzgec, setSuzgec] = useState<string>()
  const kart = useRef<HTMLDivElement>(null)

  const asil = gozlemler.find(g => g.id === form.id)
  yarim.current = asil
    ? form.metin !== asil.metin || form.tarih !== asil.tarih || form.etiketler.join('\n') !== etiketleri(asil).join('\n')
    : !!form.metin.trim()

  const secilebilir = tekil([...VARSAYILAN_ETIKETLER, ...dersler, ...ozel, ...form.etiketler])
  const silinebilir = ozel.filter(e => ![...VARSAYILAN_ETIKETLER, ...dersler].some(v => ayniEtiket(v, e)))
  const sirali = [...gozlemler].sort((a, b) => b.tarih.localeCompare(a.tarih))
  const kullanilan = tekil(sirali.flatMap(etiketleri))
  const suzulen = suzgec && kullanilan.includes(suzgec) ? suzgec : undefined

  const sec = (ad: string) => setForm(f => ({ ...f, etiketler: f.etiketler.includes(ad) ? f.etiketler.filter(e => e !== ad) : [...f.etiketler, ad] }))

  function etiketEkle() {
    const ad = yeni?.trim()
    setYeni(undefined)
    if (!ad) return
    const varolan = secilebilir.find(e => ayniEtiket(e, ad))
    if (!varolan) ozelDegistir([...ozel, ad])
    const secilecek = varolan ?? ad
    setForm(f => (f.etiketler.includes(secilecek) ? f : { ...f, etiketler: [...f.etiketler, secilecek] }))
  }

  async function etiketSil(ad: string) {
    if (!await sor(`“${ad}” etiketi silinsin mi? Eski notlarda yazısı kalır.`, 'Sil')) return
    ozelDegistir(ozel.filter(e => e !== ad))
    setForm(f => ({ ...f, etiketler: f.etiketler.filter(e => e !== ad) }))
    if (silinebilir.length === 1) setSilme(false)
  }

  function kaydet() {
    const kayit = { id: form.id || yeniId(), tarih: form.tarih, metin: form.metin.trim(), etiketler: form.etiketler }
    degistir(o => void (o.gozlemler = [...(o.gozlemler ?? []).filter(g => g.id !== kayit.id), kayit]))
    setForm(bosForm())
  }

  async function notSil(g: Gozlem) {
    if (!await sor('Bu not silinsin mi?', 'Sil')) return
    degistir(o => void (o.gozlemler = o.gozlemler?.filter(x => x.id !== g.id)))
    if (form.id === g.id) setForm(bosForm())
  }

  async function duzenle(g: Gozlem) {
    if (yarim.current && g.id !== form.id && !await sor('Yazdığınız kaydedilmemiş not silinsin mi?', 'Sil')) return
    setForm({ id: g.id, tarih: g.tarih, metin: g.metin, etiketler: etiketleri(g) })
    kart.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' })
  }

  return (
    <>
      <div className="profil-karti yeni-not" ref={kart}>
        <div className="not-basligi">
          <b>{form.id ? 'Notu Düzenle' : 'Yeni Gözlem / Not'}</b>
          <input type="date" name="gozlem-tarihi" autoComplete="off" aria-label="Notun tarihi" value={form.tarih} onChange={e => e.target.value && setForm({ ...form, tarih: e.target.value })} />
        </div>
        <textarea rows={2} name="gozlem-metni" autoComplete="off" aria-label="Not" placeholder="Gözleminizi yazın… (ör. Önlüksüz geldi, derste çok aktifti)" value={form.metin} onChange={e => setForm({ ...form, metin: e.target.value })} />
        <div className="etiket-basligi">
          <small>ETİKETLER (İSTEĞE BAĞLI · ÇOKLU)</small>
          {silinebilir.length > 0 && <button className="baglanti" onClick={() => { setSilme(!silme); setYeni(undefined) }}>{silme ? 'Bitti' : 'Etiket sil'}</button>}
          <button className="baglanti" onClick={() => { setYeni(yeni === undefined ? '' : undefined); setSilme(false) }}>+ Özel etiket</button>
        </div>
        {yeni !== undefined && (
          <form className="etiket-ekle" autoComplete="off" onSubmit={e => { e.preventDefault(); etiketEkle() }}>
            <input maxLength={30} name="yeni-etiket" autoComplete="off" aria-label="Yeni etiket adı" placeholder="Etiket adı" value={yeni} onChange={e => setYeni(e.target.value)} />
            <button type="submit" disabled={!yeni.trim()}>Ekle</button>
          </form>
        )}
        <div className="etiketler">
          {secilebilir.map(e => {
            const silinecek = silme && silinebilir.includes(e)
            return (
              <button key={e} className={`etiket ${etiketTuru(e, dersler)}${silinecek ? ' silinecek' : ''}`} aria-pressed={silme ? undefined : form.etiketler.includes(e)}
                aria-label={silinecek ? `${e} etiketini sil` : undefined} disabled={silme && !silinecek} onClick={() => (silme ? void etiketSil(e) : sec(e))}>
                {!silme && form.etiketler.includes(e) && '✓ '}{e}{silinecek && ' ✕'}
              </button>
            )
          })}
        </div>
        <button className="not-ekle" disabled={!form.metin.trim()} onClick={kaydet}>{form.id ? 'Notu güncelle' : '+ Notu Ekle'}</button>
        {form.id && <button className="baglanti" onClick={() => setForm(bosForm())}>Düzenlemekten vazgeç</button>}
      </div>

      <div className="kayit-basligi">
        <b>Kayıtlar ({gozlemler.length})</b>
        {kullanilan.length > 0 && (
          <div className="suzgecler" aria-label="Kayıtları süz">
            <button aria-pressed={!suzulen} onClick={() => setSuzgec(undefined)}>Tümü</button>
            {kullanilan.map(e => <button key={e} aria-pressed={suzulen === e} onClick={() => setSuzgec(e)}>{e}</button>)}
          </div>
        )}
      </div>
      <div className="kayitlar">
        {!gozlemler.length && <p className="not-yok">Bu öğrenci için henüz not yok.</p>}
        {sirali.filter(g => !suzulen || etiketleri(g).includes(suzulen)).map(g => (
          <article key={g.id} className="profil-karti gozlem">
            <div className="gozlem-basligi">
              <div>{etiketleri(g).map(e => <span key={e} className={`etiket ${etiketTuru(e, dersler)}`}>{e}</span>)}</div>
              <small>{tarihMetni(g.tarih)}</small>
            </div>
            <div className="gozlem-govdesi">
              <p>{g.metin}</p>
              <button aria-label="Notu düzenle" title="Düzenle" onClick={() => void duzenle(g)}><Cizim d={KALEM} /></button>
              <button aria-label="Notu sil" title="Sil" onClick={() => void notSil(g)}><Cizim d={COP} /></button>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
