// Proje görevleri: verme, takip, değerlendirme ve konu havuzu.
import { useState } from 'react'
import { SayfaBasligi } from './arayuz'
import { kilitliMi } from './hesap'
import { bilgiVer, onayIste } from './ileti'
import { yeniId, type Ders, type Proje, type ProjeKonusu, type ProjeKontrolu, type ProjeTuru, type Veri } from './model'
import type { Degistir } from './ortak'
import { Pencere } from './Pencere'
import { ayniOlcutler, durum, DURUMLAR, notDersi, olcutleri, projeDersi, projeDersleri, puanToplami, toplam, turListesi, turOlcutleri, turOnerisi, type ProjeDurumu } from './proje'
import { ProjeOlcutleri } from './ProjeOlcutleri'
import { ProjeCiktilari } from './ProjeCiktilari'
import { havuzOku, havuzXlsx, konuAnahtari } from './projeHavuzu'
import { Simge } from './Simge'
import { ayrilabilir, useTaslak } from './taslak'
import { gunEkle } from './takvim'
import { arsivde, bugun, guncelYil, siniftakiler, tarihMetni } from './yil'

const DURUM_RENGI: Record<ProjeDurumu, string> = { notlu: 'yesil', teslim: '', gecikti: 'kirmizi', kontrol: 'sari', suruyor: '' }

const sinifAdi = (veri: Veri, d?: Ders) => veri.siniflar.find(s => s.id === d?.sinifId)?.ad ?? ''
const ogrenci = (veri: Veri, p: Proje) => veri.siniflar.flatMap(s => s.ogrenciler).find(o => o.id === p.ogrenciId)

export function Projeler({ veri, degistir }: { veri: Veri; degistir: Degistir }) {
  const [gorunum, setGorunum] = useState<'takip' | 'havuz' | 'olcutler'>('takip')
  const [secili, setSecili] = useState<string>()
  const [verme, setVerme] = useState(false)
  const [cikti, setCikti] = useState<string[]>()
  const [suzgec, setSuzgec] = useState('')
  const gun = bugun()
  const yil = guncelYil(veri)

  const satirlar = (veri.projeler ?? []).flatMap(p => {
    const ders = projeDersi(veri.dersler, p)
    const o = ogrenci(veri, p)
    return ders && o && !arsivde(veri, ders) ? [{ p, ders, o, sinif: sinifAdi(veri, ders) }] : []
  }).sort((a, b) => a.sinif.localeCompare(b.sinif, 'tr') || a.ders.ad.localeCompare(b.ders.ad, 'tr') || a.o.no - b.o.no)

  if (cikti) return <ProjeCiktilari veri={veri} idler={cikti} kapat={() => setCikti(undefined)} />
  const acik = (veri.projeler ?? []).find(p => p.id === secili)
  if (acik) {
    return <ProjeSayfasi key={acik.id} veri={veri} proje={acik} degistir={degistir} belgeler={() => setCikti([acik.id])}
      kapat={() => setSecili(undefined)} />
  }

  const gorunumAc = async (hedef: typeof gorunum) => { if (hedef !== gorunum && await ayrilabilir()) setGorunum(hedef) }
  const dersSecenekleri = [...new Map(satirlar.map(s => [s.ders.id, `${s.sinif} · ${s.ders.ad}`]))]
  const gorunen = satirlar.filter(s => !suzgec || s.ders.id === suzgec)
  const say = (d: ProjeDurumu) => gorunen.filter(s => durum(s.p, gun) === d).length
  const dersler = projeDersleri(veri)
  const tarih = (t: string, gecti: boolean) => <span className={gecti ? 'proje-gecikti' : ''}>{t ? tarihMetni(t) : '—'}</span>
  const kontrol = (k: ProjeKontrolu, bitti: boolean) => k.yapildi
    ? <span title={k.not ?? 'Yapıldı'}>✓ {k.tarih ? tarihMetni(k.tarih) : ''}</span>
    : tarih(k.tarih, !bitti && !!k.tarih && k.tarih <= gun)

  return (
    <div>
      <SayfaBasligi baslik="Projeler" aciklama={`Öğrenci proje görevleri${yil ? ` · ${yil.ad}` : ''}`}>
        <div className="satir">
          <button className={gorunum === 'takip' ? 'ekle' : ''} aria-pressed={gorunum === 'takip'} onClick={() => void gorunumAc('takip')}><Simge ad="liste" /> Takip</button>
          <button className={gorunum === 'havuz' ? 'ekle' : ''} aria-pressed={gorunum === 'havuz'} onClick={() => void gorunumAc('havuz')}><Simge ad="tablo" /> Konu havuzu</button>
          <button className={gorunum === 'olcutler' ? 'ekle' : ''} aria-pressed={gorunum === 'olcutler'} onClick={() => void gorunumAc('olcutler')}><Simge ad="kontrol" /> Ölçütler</button>
          <button className="koyu" disabled={!dersler.length} title={dersler.length ? undefined : 'Önce Derslerim bölümünden ders ekleyin'} onClick={() => setVerme(true)}><Simge ad="arti" /> Proje ver</button>
        </div>
      </SayfaBasligi>

      {gorunum === 'havuz' ? <Havuz veri={veri} degistir={degistir} />
        : gorunum === 'olcutler' ? <ProjeOlcutleri veri={veri} degistir={degistir} /> : satirlar.length === 0 ? (
        <p className="kart dolgu">Henüz proje verilmedi. "Proje ver" ile ders, öğrenci ve konu seçin.</p>
      ) : (
        <>
          <div className="ozet-kartlari proje-ozet">
            <div className="ozet-kart"><small>Verilen</small><strong>{gorunen.length}</strong></div>
            <div className="ozet-kart"><small>Kontrol bekleyen</small><strong>{say('kontrol')}</strong></div>
            <div className="ozet-kart kalan"><small>Geciken</small><strong>{say('gecikti')}</strong></div>
            <div className="ozet-kart"><small>Not bekleyen</small><strong>{say('teslim')}</strong></div>
            <div className="ozet-kart gecen"><small>Notlanan</small><strong>{say('notlu')}</strong></div>
          </div>
          <div className="arac-cubugu">
            <select aria-label="Derse göre süz" value={suzgec} onChange={e => setSuzgec(e.target.value)}>
              <option value="">Bütün dersler</option>
              {dersSecenekleri.map(([id, ad]) => <option key={id} value={id}>{ad}</option>)}
            </select>
            <button disabled={!gorunen.length} onClick={() => setCikti(gorunen.map(s => s.p.id))}><Simge ad="yazdir" /> Listedekilerin belgeleri</button>
          </div>
          <div className="kaydir kart">
            <table className="tablo">
              <thead>
                <tr><th>No</th><th className="sol">Öğrenci</th><th className="sol">Sınıf · Ders</th><th className="sol">Konu</th><th>Veriliş</th><th>1. Kontrol</th><th>2. Kontrol</th><th>Son teslim</th><th>Durum</th><th>Not</th></tr>
              </thead>
              <tbody>
                {gorunen.map(({ p, ders, o, sinif }) => {
                  const d = durum(p, gun)
                  const bitti = !!p.teslim || d === 'notlu'
                  return (
                    <tr key={p.id} className="proje-satiri" onClick={() => setSecili(p.id)}>
                      <td className="soluk">{o.no}</td>
                      <td className="ad"><button className="ad-dugmesi">{o.ad}</button></td>
                      <td className="sol">{sinif} · {ders.ad}</td>
                      <td className="sol">{p.konu}</td>
                      <td>{tarih(p.verilis, false)}</td>
                      <td>{kontrol(p.kontrol1, bitti)}</td>
                      <td>{kontrol(p.kontrol2, bitti)}</td>
                      <td>{tarih(p.sonTeslim, d === 'gecikti')}</td>
                      <td><span className={`cip ${DURUM_RENGI[d]}`}>{DURUMLAR[d]}</span></td>
                      <td><strong>{toplam(p) ?? '—'}</strong></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {verme && <ProjeVer veri={veri} degistir={degistir} kapat={() => setVerme(false)} />}
    </div>
  )
}

/** Aynı gün verilen projelerin tarihleri yinelendiğinden son verilenin tarihleri önerilir. */
function varsayilanTarihler(veri: Veri) {
  const son = veri.projeler?.at(-1)
  const gun = bugun()
  if (son && son.sonTeslim > gun) return { verilis: son.verilis, kontrol1: son.kontrol1.tarih, kontrol2: son.kontrol2.tarih, sonTeslim: son.sonTeslim }
  return { verilis: gun, kontrol1: gunEkle(gun, 31), kontrol2: gunEkle(gun, 90), sonTeslim: gunEkle(gun, 121) }
}

const tarihSirasiBozuk = (liste: string[]) => liste.filter(Boolean).some((t, i, l) => i > 0 && t < l[i - 1])

const BOS_KONU = { birim: '', konu: '', calisma: '', urun: '' }

function ProjeVer({ veri, degistir, kapat }: { veri: Veri; degistir: Degistir; kapat: () => void }) {
  const dersler = projeDersleri(veri)
  const [dersId, setDersId] = useState(dersler[0]?.id ?? '')
  const [ogrenciId, setOgrenciId] = useState('')
  const havuz = veri.projeHavuzu ?? []
  const havuzDersleri = [...new Set(havuz.map(k => k.ders))].sort((a, b) => a.localeCompare(b, 'tr'))
  const ders = dersler.find(d => d.id === dersId)
  const dersinHavuzu = (d?: Ders) => havuzDersleri.find(a => d && a.toLocaleLowerCase('tr').startsWith(d.ad.trim().toLocaleLowerCase('tr'))) ?? havuzDersleri[0] ?? ''
  const [havuzDersi, setHavuzDersi] = useState(() => dersinHavuzu(ders))
  const [aranan, setAranan] = useState('')
  const [konuId, setKonuId] = useState('')
  const [konu, setKonu] = useState(BOS_KONU)
  const [tur, setTur] = useState<ProjeTuru>(() => turOnerisi('', turListesi(veri).map(x => x.ad)))
  const [tarihler, setTarihler] = useState(() => varsayilanTarihler(veri))
  const [verilen, setVerilen] = useState('')

  const sinif = veri.siniflar.find(s => s.id === ders?.sinifId)
  const projesiOlan = new Set((veri.projeler ?? []).filter(p => projeDersi(veri.dersler, p)?.id === dersId).map(p => p.ogrenciId))
  const ogrenciler = siniftakiler(sinif).filter(o => !projesiOlan.has(o.id))
  const sade = (s: string) => s.toLocaleLowerCase('tr')
  const konular = havuz.filter(k => k.ders === havuzDersi && sade(`${k.birim} ${k.konu}`).includes(sade(aranan.trim())))
  const kullanim = (k: ProjeKonusu) => (veri.projeler ?? []).filter(p => p.konu === k.konu).length

  function konuSec(id: string) {
    const k = havuz.find(x => x.id === id)
    setKonuId(id)
    if (!k) return
    setKonu({ birim: k.birim, konu: k.konu, calisma: k.calisma, urun: k.urun })
    setTur(turOnerisi(k.ders, turListesi(veri).map(x => x.ad)))
  }

  async function ver(yenisine: boolean) {
    const o = ogrenciler.find(x => x.id === ogrenciId)
    if (!ders || !o) return bilgiVer('Öğrenci seçin.')
    if (!konu.konu.trim()) return bilgiVer('Havuzdan bir konu seçin ya da konu adını yazın.')
    const { verilis, kontrol1, kontrol2, sonTeslim } = tarihler
    if (!verilis || !sonTeslim) return bilgiVer('Veriliş ve son teslim tarihlerini girin.')
    if (tarihSirasiBozuk([verilis, kontrol1, kontrol2, sonTeslim])) return bilgiVer('Tarihler sırayla olmalı: veriliş, 1. kontrol, 2. kontrol, son teslim.')
    const eskiNot = notDersi(veri.dersler, { dersId: ders.id })?.notlar[o.id]
    if (eskiNot?.projeGorevi && !await onayIste(`${o.ad} için Notlar ekranında "${eskiNot.projeGorevi}" proje görevi yazılı. Yeni proje onun yerine geçsin mi?`)) return
    degistir(v => void (v.projeler ??= []).push({
      id: yeniId(), dersId: ders.id, ogrenciId: o.id, tur, birim: konu.birim.trim(), konu: konu.konu.trim(), calisma: konu.calisma.trim(), urun: konu.urun.trim(),
      verilis, kontrol1: { tarih: kontrol1 }, kontrol2: { tarih: kontrol2 }, sonTeslim, olcutler: structuredClone(turOlcutleri(veri, tur)),
    }))
    if (!yenisine) return kapat()
    setVerilen(`✓ ${o.ad} · ${konu.konu}`)
    setOgrenciId('')
    setKonuId('')
    setKonu(BOS_KONU)
  }

  const tarihAlani = (alan: keyof typeof tarihler, ad: string) => (
    <label className="alan">{ad}<input type="date" value={tarihler[alan]} onChange={e => setTarihler({ ...tarihler, [alan]: e.target.value })} /></label>
  )
  const metinAlani = (alan: keyof typeof BOS_KONU, ad: string, satir = 0) => (
    <label className="alan">{ad}
      {satir ? <textarea rows={satir} value={konu[alan]} onChange={e => setKonu({ ...konu, [alan]: e.target.value })} />
        : <input value={konu[alan]} onChange={e => setKonu({ ...konu, [alan]: e.target.value })} />}
    </label>
  )

  return (
    <Pencere genis baslik="Proje ver" altBaslik="Ders, öğrenci ve konu seçin" kapat={kapat} alt={(
      <div className="satir">
        <span role="status" className="ipucu">{verilen}</span>
        <button onClick={kapat}>Kapat</button>
        <button onClick={() => void ver(true)}>Ver ve sıradaki öğrenci</button>
        <button className="koyu" onClick={() => void ver(false)}>Projeyi ver</button>
      </div>
    )}>
      <div className="proje-form proje-ver">
        <div className="konu-sutunu">
          <label className="alan">Ders
            <select value={dersId} onChange={e => {
              setDersId(e.target.value)
              setOgrenciId('')
              setHavuzDersi(dersinHavuzu(dersler.find(d => d.id === e.target.value)))
              setKonuId('')
            }}>
              {dersler.map(d => <option key={d.id} value={d.id}>{sinifAdi(veri, d)} · {d.ad}</option>)}
            </select>
          </label>
          <label className="alan">Öğrenci
            <select value={ogrenciId} onChange={e => setOgrenciId(e.target.value)}>
              <option value="">{ogrenciler.length ? 'Öğrenci seçin…' : 'Proje verilmemiş öğrenci kalmadı'}</option>
              {ogrenciler.map(o => <option key={o.id} value={o.id}>{o.no} · {o.ad}</option>)}
            </select>
          </label>
          {havuz.length ? (
            <>
              <label className="alan">Konu havuzundaki ders
                <select value={havuzDersi} onChange={e => { setHavuzDersi(e.target.value); setKonuId('') }}>
                  {havuzDersleri.map(a => <option key={a}>{a}</option>)}
                </select>
              </label>
              <label className="alan">Konu ara<input type="search" value={aranan} onChange={e => setAranan(e.target.value)} /></label>
              <p className="konu-basligi" id="konu-basligi">Listeden bir konu seçin <span>{konular.length} konu</span></p>
              <div className="konu-listesi" role="radiogroup" aria-labelledby="konu-basligi">
                {konular.map(k => (
                  <label key={k.id} className="konu-satiri">
                    <input type="radio" name="proje-konusu" checked={konuId === k.id} onChange={() => konuSec(k.id)} />
                    <span>{k.konu}
                      <small>{[k.birim, k.zorluk, kullanim(k) ? `${kullanim(k)} öğrencide` : ''].filter(Boolean).join(' · ')}</small>
                    </span>
                  </label>
                ))}
                {!konular.length && <p className="ipucu">Aramaya uyan konu yok.</p>}
              </div>
            </>
          ) : <p className="ipucu">Konu havuzu boş. Konuyu sağdaki alanlara yazabilir ya da "Konu havuzu" bölümünden konu yükleyebilirsiniz.</p>}
        </div>
        <div>
          {metinAlani('konu', 'Proje konusu')}
          {metinAlani('birim', 'Öğrenme birimi')}
          {metinAlani('calisma', 'Yapılacak çalışma', 3)}
          {metinAlani('urun', 'Teslim edilecek ürün', 2)}
          <label className="alan">Proje türü
            <select value={tur} onChange={e => setTur(e.target.value as ProjeTuru)}>{turListesi(veri).map(x => <option key={x.ad}>{x.ad}</option>)}</select>
          </label>
          <div className="alanlar">
            {tarihAlani('verilis', 'Veriliş')}
            {tarihAlani('kontrol1', '1. kontrol')}
            {tarihAlani('kontrol2', '2. kontrol')}
            {tarihAlani('sonTeslim', 'Son teslim')}
          </div>
        </div>
      </div>
    </Pencere>
  )
}

function ProjeSayfasi({ veri, proje, degistir, belgeler, kapat }: {
  veri: Veri; proje: Proje; degistir: Degistir; belgeler: () => void; kapat: () => void
}) {
  const t = useTaslak(proje, yeni => degistir(v => {
    const i = v.projeler!.findIndex(p => p.id === yeni.id)
    v.projeler![i] = yeni
  }))
  const p = t.taslak
  const ders = projeDersi(veri.dersler, proje)
  const o = ogrenci(veri, proje)
  const not = notDersi(veri.dersler, proje)
  const kilitli = !ders || kilitliMi(veri.dersler, ders) || arsivde(veri, ders)
  const puan = toplam(p)
  const olcutler = olcutleri(p)
  const turler = turListesi(veri).map(x => x.ad)
  // Türü listeden kaldırılmış projenin güncellenecek ölçütü yoktur
  const guncel = turler.includes(p.tur) ? turOlcutleri(veri, p.tur) : undefined
  const hatali = (x: number | null | undefined, azami: number) => typeof x === 'number' && (!Number.isInteger(x) || x < 0 || x > azami)

  function kaydet() {
    if (!p.konu.trim()) return bilgiVer('Proje konusu boş olamaz.')
    if (tarihSirasiBozuk([p.verilis, p.kontrol1.tarih, p.kontrol2.tarih, p.sonTeslim])) return bilgiVer('Tarihler sırayla olmalı: veriliş, 1. kontrol, 2. kontrol, son teslim.')
    t.kaydet()
  }

  async function sil() {
    if (!await onayIste(`${o?.ad} için verilen "${proje.konu}" projesi, kontrolleri ve puanları silinsin mi?`, { evet: 'Sil', tehlike: true })) return
    degistir(v => void (v.projeler = v.projeler!.filter(x => x.id !== proje.id)))
    kapat()
  }

  /** Puanlar başka ölçütlere aitse silinir; önce sorulur. */
  async function olcutDegistir(tur: ProjeTuru) {
    const yeni = turOlcutleri(veri, tur)
    const uyar = yeni.length !== olcutler.length || yeni.some((o, i) => o.puan !== olcutler[i].puan)
    if (uyar && p.puanlar && !await onayIste('Yeni ölçütlerin puan dağılımı farklı; girilen puanlar silinsin mi?', { evet: 'Sil ve değiştir', tehlike: true })) return
    t.degistir(x => {
      x.tur = tur
      x.olcutler = structuredClone(yeni)
      if (uyar) x.puanlar = undefined
    })
  }

  const metin = (alan: 'konu' | 'birim' | 'calisma' | 'urun', ad: string, satir = 0) => (
    <label className="alan">{ad}
      {satir ? <textarea rows={satir} disabled={kilitli} value={p[alan]} onChange={e => t.degistir(x => void (x[alan] = e.target.value))} />
        : <input disabled={kilitli} value={p[alan]} onChange={e => t.degistir(x => void (x[alan] = e.target.value))} />}
    </label>
  )
  const tarih = (ad: string, deger: string, yaz: (x: Proje, v: string) => void) => (
    <label className="alan">{ad}<input type="date" disabled={kilitli} value={deger} onChange={e => t.degistir(x => yaz(x, e.target.value))} /></label>
  )
  const kontrol = (alan: 'kontrol1' | 'kontrol2', ad: string) => (
    <div className="alanlar">
      {tarih(ad, p[alan].tarih, (x, v) => void (x[alan].tarih = v))}
      <label className="proje-onay"><input type="checkbox" disabled={kilitli} checked={!!p[alan].yapildi} onChange={e => t.degistir(x => void (x[alan].yapildi = e.target.checked || undefined))} /> Kontrol edildi</label>
      <label className="alan genis-alan">Gözlem<input disabled={kilitli} value={p[alan].not ?? ''} onChange={e => t.degistir(x => void (x[alan].not = e.target.value || undefined))} /></label>
    </div>
  )

  return (
    <div>
      <SayfaBasligi baslik={`${o?.no} · ${o?.ad}`} aciklama={`${sinifAdi(veri, ders)} · ${ders?.ad}`}>
        <div className="satir">
          <span role="status" className={t.degisti ? 'durum bekliyor' : t.kaydedildi ? 'durum tamamlandi' : ''}>{t.degisti ? 'Kaydedilmemiş değişiklikler' : t.kaydedildi ? '✓ Kaydedildi' : ''}</span>
          <button onClick={async () => { if (await ayrilabilir()) kapat() }}><Simge ad="geri" /> Listeye dön</button>
          <button onClick={() => (t.degisti ? void bilgiVer('Yazdırmadan önce kaydedin ya da değişiklikleri geri alın.') : belgeler())}><Simge ad="yazdir" /> Belgeler</button>
          {!kilitli && <button className="tehlike" onClick={() => void sil()}><Simge ad="sil" /> Sil</button>}
          {!kilitli && <button disabled={!t.degisti} onClick={t.vazgec}><Simge ad="gerial" /> Geri al</button>}
          {!kilitli && <button className="kaydet" onClick={kaydet}><Simge ad="kaydet" /> Kaydet</button>}
        </div>
      </SayfaBasligi>

      <div className="proje-form">
        <section className="kart dolgu">
          <h2 className="kart-basligi">Proje</h2>
          {metin('konu', 'Proje konusu')}
          {metin('birim', 'Öğrenme birimi')}
          {metin('calisma', 'Yapılacak çalışma', 3)}
          {metin('urun', 'Teslim edilecek ürün', 2)}
          <label className="alan">Proje türü
            <select disabled={kilitli} value={p.tur} onChange={e => void olcutDegistir(e.target.value as ProjeTuru)}>{(turler.includes(p.tur) ? turler : [...turler, p.tur]).map(x => <option key={x}>{x}</option>)}</select>
          </label>
        </section>
        <section className="kart dolgu">
          <h2 className="kart-basligi">Takip</h2>
          {tarih('Veriliş', p.verilis, (x, v) => void (x.verilis = v))}
          {kontrol('kontrol1', '1. kontrol')}
          {kontrol('kontrol2', '2. kontrol')}
          <div className="alanlar">
            {tarih('Son teslim', p.sonTeslim, (x, v) => void (x.sonTeslim = v))}
            {tarih('Teslim alındığı tarih', p.teslim ?? '', (x, v) => void (x.teslim = v || undefined))}
            {!kilitli && !p.teslim && <button onClick={() => t.degistir(x => void (x.teslim = bugun()))}>Bugün teslim aldım</button>}
          </div>
        </section>
      </div>

      <section className="kart dolgu">
        <h2 className="kart-basligi">Değerlendirme</h2>
        <p className="ipucu">
          {not ? 'Ölçütlerin hepsi girilince toplam, 2. dönem proje notuna yazılır.'
            : 'Toplam, 2. dönem açıldığında dersin proje notuna kendiliğinden geçer.'}
        </p>
        {!kilitli && guncel && !ayniOlcutler(olcutler, guncel) && (
          <p className="ipucu">Bu projede eski ölçütler kullanılıyor. <button onClick={() => void olcutDegistir(p.tur)}>Güncel ölçütleri uygula</button></p>
        )}
        <div className="kaydir">
          <table className="tablo proje-olcutleri">
            <thead><tr><th>Sıra</th><th className="sol">Ölçüt</th><th>Azami</th><th>Puan</th></tr></thead>
            <tbody>
              {olcutler.map(({ ad, puan: azami }, i) => {
                const x = p.puanlar?.[i]
                return (
                  <tr key={i}>
                    <td className="soluk">{i + 1}</td>
                    <td className="sol">{ad}</td>
                    <td>{azami}</td>
                    <td>
                      <input type="number" min={0} max={azami} disabled={kilitli} aria-label={`${ad} puanı`} className={hatali(x, azami) ? 'puan hatali' : 'puan'}
                        value={x ?? ''} onChange={e => {
                          const deger = e.target.value === '' ? null : Number(e.target.value)
                          t.degistir(y => {
                            const puanlar = olcutler.map((_, j) => (j === i ? deger : y.puanlar?.[j] ?? null))
                            y.puanlar = puanlar.some(n => n !== null) ? puanlar : undefined
                          })
                        }} />
                    </td>
                  </tr>
                )
              })}
              <tr><td /><th className="sol">Genel toplam</th><th>{puanToplami(olcutler)}</th><th>{puan ?? '—'}</th></tr>
            </tbody>
          </table>
        </div>
        {!kilitli && (
          <div className="satir">
            <button onClick={() => t.degistir(x => void (x.puanlar = olcutler.map(o => o.puan)))}>Hepsine tam puan yaz</button>
            <button disabled={!p.puanlar} onClick={() => t.degistir(x => void (x.puanlar = undefined))}>Puanları temizle</button>
          </div>
        )}
      </section>
    </div>
  )
}

const BOS_HAVUZ_KONUSU = { id: '', ders: '', birim: '', konu: '', calisma: '', urun: '', zorluk: '' }

function Havuz({ veri, degistir }: { veri: Veri; degistir: Degistir }) {
  const havuz = veri.projeHavuzu ?? []
  const dersler = [...new Set(havuz.map(k => k.ders))].sort((a, b) => a.localeCompare(b, 'tr'))
  const [ders, setDers] = useState('')
  const [aranan, setAranan] = useState('')
  const [duzenlenen, setDuzenlenen] = useState<ProjeKonusu>()
  const sade = (s: string) => s.toLocaleLowerCase('tr')
  const secili = dersler.includes(ders) ? ders : ''
  const gorunen = havuz.filter(k => (!secili || k.ders === secili) && sade(`${k.birim} ${k.konu} ${k.calisma}`).includes(sade(aranan.trim())))

  async function yukle(dosya: File) {
    const okunan = await dosya.arrayBuffer().then(b => havuzOku(new Uint8Array(b))).catch(() => [])
    if (!okunan.length) return bilgiVer(`"${dosya.name}" içinde konu bulunamadı. Excel dosyasında "Ders Adı", "Proje Konusu" ve "Yapılacak Çalışma" başlıklı sütunlar olmalı; şablonu indirip kullanabilirsiniz.`)
    const var_ = new Set(havuz.map(konuAnahtari))
    const yeni = okunan.filter(k => !var_.has(konuAnahtari(k)))
    if (!yeni.length) return bilgiVer('Dosyadaki konuların hepsi zaten havuzda.')
    if (!await onayIste(`${yeni.length} konu havuza eklensin mi?${okunan.length > yeni.length ? ` (${okunan.length - yeni.length} konu zaten var, atlanacak)` : ''}`)) return
    degistir(v => void (v.projeHavuzu = [...(v.projeHavuzu ?? []), ...yeni]))
  }

  /** Yalnız geliştirme: incelenen Excel'deki konuları açık kullanıcının havuzuna ekler. */
  async function testKonulariniEkle() {
    const { testKonulari } = await import('./projeDeneme')
    const var_ = new Set(havuz.map(konuAnahtari))
    const yeni = testKonulari().filter(k => !var_.has(konuAnahtari(k)))
    if (!yeni.length) return bilgiVer('Test konularının hepsi zaten havuzda.')
    degistir(v => void (v.projeHavuzu = [...(v.projeHavuzu ?? []), ...yeni.map(k => ({ ...k, id: yeniId() }))]))
  }

  function indir(konular: ProjeKonusu[], ad: string) {
    const adres = URL.createObjectURL(new Blob([havuzXlsx(konular)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    const a = document.createElement('a')
    a.href = adres
    a.download = ad
    a.click()
    URL.revokeObjectURL(adres)
  }

  function kaydet() {
    const k = duzenlenen!
    if (!k.ders.trim() || !k.konu.trim()) return bilgiVer('Ders adı ve proje konusu boş olamaz.')
    degistir(v => {
      const havuz = (v.projeHavuzu ??= [])
      const temiz = { ...k, id: k.id || yeniId(), ders: k.ders.trim(), konu: k.konu.trim(), zorluk: k.zorluk?.trim() || undefined }
      const i = havuz.findIndex(x => x.id === k.id)
      if (i < 0) havuz.push(temiz)
      else havuz[i] = temiz
    })
    setDers(k.ders.trim())
    setDuzenlenen(undefined)
  }

  async function sil(konular: ProjeKonusu[], soru: string) {
    if (!await onayIste(soru, { evet: 'Sil', tehlike: true })) return
    const idler = new Set(konular.map(k => k.id))
    degistir(v => void (v.projeHavuzu = v.projeHavuzu!.filter(k => !idler.has(k.id))))
  }

  const alan = (ad: keyof typeof BOS_HAVUZ_KONUSU, baslik: string, satir = 0, liste?: string) => (
    <label className="alan">{baslik}
      {satir ? <textarea rows={satir} value={duzenlenen![ad] ?? ''} onChange={e => setDuzenlenen({ ...duzenlenen!, [ad]: e.target.value })} />
        : <input list={liste} value={duzenlenen![ad] ?? ''} onChange={e => setDuzenlenen({ ...duzenlenen!, [ad]: e.target.value })} />}
    </label>
  )

  return (
    <>
      <div className="arac-cubugu">
        <div className="satir">
          <select aria-label="Derse göre süz" value={secili} onChange={e => setDers(e.target.value)}>
            <option value="">Bütün dersler ({havuz.length})</option>
            {dersler.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <label className="arama"><Simge ad="ara" /><input type="search" aria-label="Konu ara" placeholder="Konu ara..." value={aranan} onChange={e => setAranan(e.target.value)} /></label>
          <span className="ipucu">{gorunen.length} konu</span>
        </div>
        <div className="satir">
          {import.meta.env.DEV && <button className="ekle" onClick={() => void testKonulariniEkle()}>Test konularını ekle (yalnız geliştirme)</button>}
          <button onClick={() => setDuzenlenen({ ...BOS_HAVUZ_KONUSU, ders: secili })}><Simge ad="arti" /> Konu ekle</button>
          <button onClick={() => indir(gorunen.length ? gorunen : [], gorunen.length ? 'proje-konulari.xlsx' : 'proje-konusu-sablonu.xlsx')} title="Listedekileri Excel dosyası olarak indirir"><Simge ad="indir" /> Excel indir</button>
          <button onClick={() => indir([], 'proje-konusu-sablonu.xlsx')}><Simge ad="dosya" /> Boş şablon</button>
          <label className="dosya-dugmesi"><Simge ad="yukle" /> Excel'den yükle
            <input type="file" accept=".xlsx,.xlsm" hidden onChange={e => { const d = e.target.files?.[0]; e.target.value = ''; if (d) void yukle(d) }} />
          </label>
          {!!gorunen.length && <button className="tehlike" onClick={() => void sil(gorunen, `Listedeki ${gorunen.length} konu havuzdan silinsin mi? Verilmiş projeler etkilenmez.`)}><Simge ad="sil" /> Listedekileri sil</button>}
        </div>
      </div>
      {havuz.length === 0 ? <p className="kart dolgu">Havuz boş. Konu ekleyin ya da boş şablonu doldurup "Excel'den yükle" ile aktarın.</p> : (
        <div className="kaydir kart">
          <table className="tablo">
            <thead><tr><th className="sol">Ders</th><th className="sol">Öğrenme birimi</th><th className="sol">Proje konusu</th><th className="sol">Yapılacak çalışma</th><th className="sol">Ürün</th><th>Zorluk</th><th /></tr></thead>
            <tbody>
              {gorunen.map(k => (
                <tr key={k.id}>
                  <td className="sol">{k.ders}</td><td className="sol">{k.birim}</td><td className="sol"><strong>{k.konu}</strong></td>
                  <td className="sol">{k.calisma}</td><td className="sol">{k.urun}</td><td>{k.zorluk}</td>
                  <td className="proje-islem">
                    <button aria-label={`${k.konu} konusunu düzenle`} title="Düzenle" onClick={() => setDuzenlenen(k)}><Simge ad="kalem" /></button>
                    <button aria-label={`${k.konu} konusunu sil`} title="Sil" onClick={() => void sil([k], `"${k.konu}" havuzdan silinsin mi?`)}><Simge ad="sil" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {duzenlenen && (
        <Pencere baslik={duzenlenen.id ? 'Konuyu düzenle' : 'Yeni konu'} altBaslik="Konu havuzu" kapat={() => setDuzenlenen(undefined)}
          alt={<div className="satir"><button onClick={() => setDuzenlenen(undefined)}>Vazgeç</button><button className="koyu" onClick={kaydet}>Kaydet</button></div>}>
          <datalist id="havuz-dersleri">{dersler.map(d => <option key={d} value={d} />)}</datalist>
          {alan('ders', 'Ders adı', 0, 'havuz-dersleri')}
          {alan('birim', 'Öğrenme birimi')}
          {alan('konu', 'Proje konusu')}
          {alan('calisma', 'Yapılacak çalışma', 3)}
          {alan('urun', 'Teslim edilecek ürün', 2)}
          {alan('zorluk', 'Zorluk düzeyi')}
        </Pencere>
      )}
    </>
  )
}
