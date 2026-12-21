// Temrin ve performans ölçütlerinin tanımlandığı tam ekran pencereler. Kurallar masaüstüyle aynıdır:
// ölçüt toplamı 100 olmalı, verilmiş puanın altına inilemez, silinen ölçütün puanları da silinir.
import { useState, type ReactNode } from 'react'
import { ikiUygulamaVar } from '@ortak/hesap'
import { yeniId, type Cizelge, type Ders, type Olcut, type PerfCizelge, type PerfTuru, type Temrin, type Veri, type Yazili } from '@ortak/model'
import { digerHedef, enYuksek, varsayilanCizelge, yeniPuan, yuzMu } from '@ortak/performans'
import { Onay, Simge, useGeri } from './ortak'

type Sor = { metin: string; evet: string; islem: () => void }
type Kalici = (islem: (d: Ders) => void) => void

/** Henüz kaydedilmemiş çizelge, diğerinin kullanmadığı performans notunu alır. */
export function ilkCizelge(ders: Ders, tur: PerfTuru): PerfCizelge {
  const kayitli = ders.performans?.[tur]
  if (kayitli) return kayitli
  const diger = ders.performans?.[tur === 'dersIci' ? 'uygulama' : 'dersIci']
  // MESEM'de zorunlu olan 1. performanstır: "Ders içi" ona yazar
  const hedef = diger ? digerHedef(diger.hedef) : ders.mesem ? (tur === 'dersIci' ? 'p1' : 'p2') : varsayilanCizelge[tur].hedef
  return { ...structuredClone(varsayilanCizelge[tur]), hedef }
}

function Pencere({ baslik, degisti, kaydet, kapat, children }: {
  baslik: string; degisti: boolean; kaydet: () => void; kapat: () => void; children: ReactNode
}) {
  const [sor, setSor] = useState(false)
  const geri = () => (degisti ? setSor(true) : kapat())
  useGeri(true, geri)
  return (
    <div className="tam-ekran" role="dialog" aria-label={baslik}>
      <header className="ust">
        <button className="yuvarlak" aria-label="Kapat" onClick={geri}><Simge ad="kapat" /></button>
        <div><h1>{baslik}</h1></div>
        <button className="ana" onClick={kaydet}>Kaydet</button>
      </header>
      <div className="form">{children}</div>
      {sor && <Onay metin="Yaptığınız değişiklikler silinsin mi?" evet="Sil ve çık" onEvet={kapat} onHayir={() => setSor(false)} />}
    </div>
  )
}

const OLCUT = { baslik: 'Ölçütler', ad: 'ölçüt', silinen: 'ölçütü', bos: 'Yok: doğrudan puan girilir' }
const SORU = { baslik: 'Sorular ve öğrenme çıktıları', ad: 'soru', silinen: 'soruyu', bos: 'Henüz soru yok' }
const BEP_SORU = { baslik: 'BEP öğrencilerinin soruları', ad: 'soru', silinen: 'soruyu', bos: 'Henüz BEP sorusu yok' }

export function OlcutListesi({ olcutler, ekle, degistir, sil, soz = OLCUT }: {
  olcutler: Olcut[]; ekle: () => void; degistir: (id: string, alan: Partial<Olcut>) => void; sil: (id: string) => void; soz?: typeof OLCUT
}) {
  const toplam = enYuksek(olcutler)
  return (
    <section>
      <div className="tamami">
        <span>{soz.baslik}</span>
        <b className={olcutler.length === 0 ? '' : toplam === 100 ? 'yesil' : 'sari'}>
          {olcutler.length ? `${olcutler.length} ${soz.ad} · ${toplam} / 100 puan` : soz.bos}
        </b>
      </div>
      {olcutler.map((o, i) => (
        <div className="olcut-satiri" key={o.id}>
          <textarea rows={1} placeholder={soz !== OLCUT ? `${i + 1}. sorunun öğrenme çıktısı` : `${i + 1}. ölçüt`} aria-label={`${i + 1}. ${soz.ad} adı`} value={o.ad}
            onChange={e => degistir(o.id, { ad: e.target.value.replace(/\n/g, ' ') })} />
          <PuanAlani etiket={`${i + 1}. ${soz.ad} puanı`} puan={o.puan} yaz={puan => degistir(o.id, { puan })} />
          <button className="yuvarlak" aria-label={`${i + 1}. ${soz.silinen} sil`} onClick={() => sil(o.id)}><Simge ad="cop" /></button>
        </div>
      ))}
      <button className="genis" disabled={toplam >= 100} onClick={ekle}>+ {soz === BEP_SORU ? 'BEP sorusu' : soz === SORU ? 'Soru' : 'Ölçüt'} ekle</button>
      {toplam >= 100 && <p className="ipucu">Toplam 100 puana ulaştı; yeni {soz.ad} için önce puanları azaltın.</p>}
    </section>
  )
}

/** Yazarken boş ya da "7," gibi ara hâllere izin verir. */
function PuanAlani({ etiket, puan, yaz }: { etiket: string; puan: number; yaz: (p: number) => void }) {
  const [metin, setMetin] = useState(String(puan).replace('.', ','))
  return (
    <input type="text" inputMode="decimal" className="puan-alani" aria-label={etiket} value={metin} onFocus={e => e.target.select()}
      onChange={e => {
        const yeni = e.target.value.replace('.', ',')
        if (!/^\d{0,3}(,\d{0,2})?$/.test(yeni) || Number(yeni.replace(',', '.')) > 100) return
        setMetin(yeni)
        yaz(Number(yeni.replace(',', '.')))
      }} />
  )
}

/** Puanı yeni sınırı aşan öğrencinin olduğu ilk ölçüt. */
const asilan = (olcutler: Olcut[], puanlar: (Record<string, number> | undefined)[]) =>
  olcutler.find(o => puanlar.some(p => (p?.[o.id] ?? 0) > o.puan))

function olcutHatasi(olcutler: Olcut[], puanlar: (Record<string, number> | undefined)[]) {
  if (olcutler.length && !yuzMu(olcutler)) return `Ölçüt puanlarının toplamı ${enYuksek(olcutler)}. Kaydetmek için tam 100 olmalı.`
  const o = asilan(olcutler, puanlar)
  return o ? `"${o.ad || 'Adsız ölçüt'}" için ${o.puan} puandan yüksek not almış öğrenci var. Önce o notları düzeltin.` : ''
}

const dersEtiketi = (veri: Veri, d: Ders) => `${veri.siniflar.find(s => s.id === d.sinifId)?.ad} ${d.ad}`

export function TemrinDuzenle({ veri, ders, temrin, yeni, kalici, kapat }: {
  veri: Veri; ders: Ders; temrin: Temrin; yeni: boolean; kalici: Kalici; kapat: (secilecek?: string) => void
}) {
  const [ilk] = useState(() => ({ temrin, ikili: ikiUygulamaVar(ders), kayitlar: ders.kayitlar[temrin.id] ?? {} }))
  const [t, setT] = useState(ilk)
  // Kopyalama puan alanlarını yeniden kurar
  const [surum, setSurum] = useState(0)
  const [hata, setHata] = useState('')
  const [sor, setSor] = useState<Sor>()
  const degistir = (islem: (x: typeof t) => void) => {
    setHata('')
    setT(onceki => { const y = structuredClone(onceki); islem(y); return y })
  }
  const kayitlar = Object.values(t.kayitlar)
  const ikinciDolu = ders.temrinler.some(x => x.grup === 2 && x.id !== temrin.id) || t.temrin.grup === 2
  const digerleri = veri.dersler.filter(d => d.id !== ders.id)
    .flatMap(d => d.temrinler.map(x => ({ t: x, etiket: `${dersEtiketi(veri, d)}: ${x.ad}` })))

  function olcutEkle() {
    const ekle = () => degistir(x => void x.temrin.olcutler.push({ id: yeniId(), ad: '', puan: yeniPuan(x.temrin.olcutler) }))
    if (!t.temrin.olcutler.length && kayitlar.some(k => k.puan !== undefined)) {
      return setSor({ metin: 'Bu temrine doğrudan puan girilmiş. Ölçüt eklenirse o puanlar hesaba katılmaz. Devam edilsin mi?', evet: 'Devam', islem: ekle })
    }
    ekle()
  }

  function olcutSil(id: string) {
    const sil = () => degistir(x => {
      x.temrin.olcutler = x.temrin.olcutler.filter(o => o.id !== id)
      for (const k of Object.values(x.kayitlar)) delete k.olcut?.[id]
    })
    if (kayitlar.some(k => k.olcut?.[id] !== undefined)) return setSor({ metin: 'Bu ölçüte girilen puanlar da silinecek. Devam edilsin mi?', evet: 'Sil', islem: sil })
    sil()
  }

  function kaydet() {
    const sorun = !t.temrin.ad.trim() ? 'Temrin adı boş olamaz.' : olcutHatasi(t.temrin.olcutler, kayitlar.map(k => k.olcut))
    if (sorun) return setHata(sorun)
    kalici(d => {
      const i = d.temrinler.findIndex(x => x.id === temrin.id)
      if (i < 0) d.temrinler.push(t.temrin)
      else d.temrinler[i] = t.temrin
      d.kayitlar[temrin.id] = t.kayitlar
      d.ikiUygulama = t.ikili
    })
    kapat(temrin.id)
  }

  return (
    <Pencere baslik={yeni ? 'Yeni temrin' : 'Temrini düzenle'} degisti={JSON.stringify(t) !== JSON.stringify(ilk)} kaydet={kaydet} kapat={() => kapat()}>
      {hata && <p className="hata" role="alert">{hata}</p>}
      {yeni && digerleri.length > 0 && (
        <select value="" aria-label="Başka dersten temrin kopyala" onChange={e => {
          const kaynak = digerleri.find(x => x.t.id === e.target.value)!.t
          degistir(x => void (x.temrin = {
            ...x.temrin, ad: kaynak.ad, olcutler: kaynak.olcutler.map(o => ({ ...o, id: yeniId() })),
          }))
          setSurum(s => s + 1)
        }}>
          <option value="" disabled>Başka dersten kopyala…</option>
          {digerleri.map(x => <option key={x.t.id} value={x.t.id}>{x.etiket}</option>)}
        </select>
      )}
      <label>Temrin adı<input type="text" value={t.temrin.ad} onChange={e => degistir(x => void (x.temrin.ad = e.target.value))} /></label>
      <label>Tarih (isteğe bağlı)<input type="date" value={t.temrin.tarih} onChange={e => degistir(x => void (x.temrin.tarih = e.target.value))} /></label>
      <label className="anahtar-satiri">
        <span><strong>2. uygulama notu</strong><small>Temrinler iki ayrı uygulama notuna ayrılır</small></span>
        <input type="checkbox" checked={t.ikili} disabled={ikinciDolu} onChange={e => degistir(x => void (x.ikili = e.target.checked))} />
      </label>
      {t.ikili && (
        <div className="bolumlu">
          {([1, 2] as const).map(g => <button key={g} aria-pressed={t.temrin.grup === g} onClick={() => degistir(x => void (x.temrin.grup = g))}>Uygulama {g}</button>)}
        </div>
      )}
      <OlcutListesi key={surum} olcutler={t.temrin.olcutler} ekle={olcutEkle} sil={olcutSil}
        degistir={(id, alan) => degistir(x => void Object.assign(x.temrin.olcutler.find(o => o.id === id)!, alan))} />
      {t.temrin.olcutler.length > 0 && (
        <label className="anahtar-satiri">
          <span><strong>Toplam notu ölçütlere dağıt</strong><small>Açıkken girilen toplam puan ölçütlere ağırlıklarıyla dağıtılır; ölçüt puanını yine değiştirebilirsiniz</small></span>
          <input type="checkbox" role="switch" checked={!!t.temrin.toplamdanDagit}
            onChange={e => degistir(x => { if (e.target.checked) x.temrin.toplamdanDagit = true; else delete x.temrin.toplamdanDagit })} />
        </label>
      )}
      {!yeni && (
        <button className="genis tehlike" onClick={() => setSor({
          metin: `"${temrin.ad}" ve girilen notları silinsin mi?`, evet: 'Sil', islem: () => {
            kalici(d => {
              d.temrinler = d.temrinler.filter(x => x.id !== temrin.id)
              delete d.kayitlar[temrin.id]
            })
            kapat()
          },
        })}>Temrini sil</button>
      )}
      {sor && <Onay metin={sor.metin} evet={sor.evet} onEvet={() => { setSor(undefined); sor.islem() }} onHayir={() => setSor(undefined)} />}
    </Pencere>
  )
}

export function PerformansDuzenle({ veri, ders, tur, kalici, kapat }: {
  veri: Veri; ders: Ders; tur: PerfTuru; kalici: Kalici; kapat: () => void
}) {
  const [ilk] = useState(() => structuredClone(ilkCizelge(ders, tur)))
  const [c, setC] = useState(ilk)
  const [surum, setSurum] = useState(0)
  const [hata, setHata] = useState('')
  const [sor, setSor] = useState<Sor>()
  const degistir = (islem: (x: PerfCizelge) => void) => {
    setHata('')
    setC(onceki => { const y = structuredClone(onceki); islem(y); return y })
  }
  const puanlar = Object.values(c.puanlar)
  const digerleri = veri.dersler.filter(d => d.id !== ders.id && d.performans?.[tur])

  function olcutSil(id: string) {
    const sil = () => degistir(x => {
      x.olcutler = x.olcutler.filter(o => o.id !== id)
      for (const [ogrenci, p] of Object.entries(x.puanlar)) {
        delete p[id]
        if (!Object.keys(p).length) delete x.puanlar[ogrenci]
      }
    })
    if (puanlar.some(p => p[id] !== undefined)) return setSor({ metin: 'Bu ölçüte girilen puanlar da silinecek. Devam edilsin mi?', evet: 'Sil', islem: sil })
    sil()
  }

  function kopyala(kaynak: Ders) {
    const uygula = () => {
      degistir(x => {
        x.olcutler = kaynak.performans![tur]!.olcutler.map(o => ({ ...o, id: yeniId() }))
        x.puanlar = {}
      })
      setSurum(s => s + 1)
    }
    if (puanlar.length) return setSor({ metin: 'Ölçütler değişince bu çizelgedeki puanlar silinecek. Devam edilsin mi?', evet: 'Devam', islem: uygula })
    uygula()
  }

  function kaydet() {
    const sorun = !c.olcutler.length ? 'En az bir ölçüt ekleyin.' : olcutHatasi(c.olcutler, puanlar)
    if (sorun) return setHata(sorun)
    kalici(d => {
      d.performans = { ...d.performans, [tur]: c }
      // İki çizelge iki ayrı performans notuna yazar
      for (const [ad, diger] of Object.entries(d.performans)) if (ad !== tur) diger.hedef = digerHedef(c.hedef)
    })
    kapat()
  }

  return (
    <Pencere baslik={tur === 'uygulama' ? 'Uygulama ölçütleri' : 'Ders içi ölçütleri'} degisti={JSON.stringify(c) !== JSON.stringify(ilk)} kaydet={kaydet} kapat={kapat}>
      {hata && <p className="hata" role="alert">{hata}</p>}
      {digerleri.length > 0 && (
        <select value="" aria-label="Başka dersten ölçüt kopyala" onChange={e => kopyala(digerleri.find(d => d.id === e.target.value)!)}>
          <option value="" disabled>Başka dersten kopyala…</option>
          {digerleri.map(d => <option key={d.id} value={d.id}>{dersEtiketi(veri, d)}</option>)}
        </select>
      )}
      <p className="ipucu">Bu çizelgenin sonucu hangi nota yazılsın? Diğer çizelge öteki nota yazılır.</p>
      <div className="bolumlu">
        {(['p1', 'p2'] as const).map(h => <button key={h} aria-pressed={c.hedef === h} onClick={() => degistir(x => void (x.hedef = h))}>{h === 'p1' ? '1.' : '2.'} Performans</button>)}
      </div>
      <OlcutListesi key={surum} olcutler={c.olcutler} sil={olcutSil}
        ekle={() => degistir(x => void x.olcutler.push({ id: yeniId(), ad: '', puan: yeniPuan(x.olcutler) }))}
        degistir={(id, alan) => degistir(x => void Object.assign(x.olcutler.find(o => o.id === id)!, alan))} />
      {sor && <Onay metin={sor.metin} evet={sor.evet} onEvet={() => { setSor(undefined); sor.islem() }} onHayir={() => setSor(undefined)} />}
    </Pencere>
  )
}

/** Yazılıyı kazanım bazlı girmek için soru tanımı. Kayıtlı sınav varsa bu yazılının notu sorulardan hesaplanır. */
export function SinavDuzenle({ ders, yazili, kalici, kapat, bepVar }: {
  ders: Ders; yazili: Yazili; kalici: Kalici; kapat: () => void
  /** Sınıfta BEP öğrencisi var: onların ayrı soruları da tanımlanır. */
  bepVar: boolean
}) {
  const baslik = yazili === 'y1' ? '1. Yazılı' : '2. Yazılı'
  const kayitli = ders.sinavlar?.[yazili]
  const [ilk] = useState<Cizelge>(() => structuredClone(kayitli ?? { olcutler: [], puanlar: {} }))
  const [c, setC] = useState(ilk)
  const [hata, setHata] = useState('')
  const [sor, setSor] = useState<Sor>()
  const degistir = (islem: (x: Cizelge) => void) => {
    setHata('')
    setC(onceki => { const y = structuredClone(onceki); islem(y); return y })
  }
  const puanlar = Object.values(c.puanlar)

  const bep = c.bepOlcutler ?? []
  function soruSil(id: string) {
    const sil = () => degistir(x => {
      x.olcutler = x.olcutler.filter(o => o.id !== id)
      if (x.bepOlcutler) x.bepOlcutler = x.bepOlcutler.filter(o => o.id !== id)
      if (!x.bepOlcutler?.length) delete x.bepOlcutler
      for (const [ogrenci, p] of Object.entries(x.puanlar)) {
        delete p[id]
        if (!Object.keys(p).length) delete x.puanlar[ogrenci]
      }
    })
    if (puanlar.some(p => p[id] !== undefined)) return setSor({ metin: 'Bu soruya girilen puanlar da silinecek. Devam edilsin mi?', evet: 'Sil', islem: sil })
    sil()
  }

  function kaydet() {
    const asan = asilan([...c.olcutler, ...bep], puanlar)
    const sorun = !c.olcutler.length ? 'En az bir soru ekleyin.'
      : !yuzMu(c.olcutler) ? `Soru puanlarının toplamı ${enYuksek(c.olcutler)}. Kaydetmek için tam 100 olmalı.`
        : bep.length && !yuzMu(bep) ? `BEP sorularının toplamı ${enYuksek(bep)}. Kaydetmek için tam 100 olmalı.`
        : [...c.olcutler, ...bep].some(s => !s.ad.trim()) ? 'Her sorunun öğrenme çıktısını (kazanımını) yazın.'
          : asan ? `"${asan.ad}" sorusunda ${asan.puan} puandan yüksek almış öğrenci var. Önce o puanları düzeltin.` : ''
    if (sorun) return setHata(sorun)
    const yaz = () => {
      kalici(d => void (d.sinavlar = { ...d.sinavlar, [yazili]: c }))
      kapat()
    }
    const elle = Object.values(ders.notlar).filter(n => n[yazili] !== undefined).length
    if (!kayitli && elle) return setSor({ metin: `${elle} öğrencide elle girilmiş ${baslik} notu var. Bundan sonra not sorulardan hesaplanacak. Devam edilsin mi?`, evet: 'Devam', islem: yaz })
    yaz()
  }

  return (
    <Pencere baslik={`${baslik} kazanımları`} degisti={JSON.stringify(c) !== JSON.stringify(ilk)} kaydet={kaydet} kapat={kapat}>
      {hata && <p className="hata" role="alert">{hata}</p>}
      <OlcutListesi soz={SORU} olcutler={c.olcutler} sil={soruSil}
        ekle={() => degistir(x => void x.olcutler.push({ id: yeniId(), ad: '', puan: yeniPuan(x.olcutler) }))}
        degistir={(id, alan) => degistir(x => void Object.assign(x.olcutler.find(o => o.id === id)!, alan))} />
      {(bepVar || bep.length > 0) && (
        <>
          <p className="ipucu">BEP / kaynaştırma öğrencileri aşağıdaki ayrı soruları cevaplar. Toplam 100 olmalı; tanımlanmadan BEP öğrencilerine puan girilemez.</p>
          <OlcutListesi soz={BEP_SORU} olcutler={bep} sil={soruSil}
            ekle={() => degistir(x => void (x.bepOlcutler ??= []).push({ id: yeniId(), ad: '', puan: yeniPuan(x.bepOlcutler ?? []) }))}
            degistir={(id, alan) => degistir(x => void Object.assign(x.bepOlcutler!.find(o => o.id === id)!, alan))} />
        </>
      )}
      {kayitli && (
        <button className="genis tehlike" onClick={() => setSor({
          metin: `${baslik} kazanımları ve soru puanları silinsin mi? Elle not girişine dönülür.`, evet: 'Sil', islem: () => {
            kalici(d => void delete d.sinavlar?.[yazili])
            kapat()
          },
        })}>Kazanım bazlı girişi kaldır</button>
      )}
      {sor && <Onay metin={sor.metin} evet={sor.evet} onEvet={() => { setSor(undefined); sor.islem() }} onHayir={() => setSor(undefined)} />}
    </Pencere>
  )
}
