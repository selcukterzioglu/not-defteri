// Ders bilgi formundan yıllık plan hazırlamadan önceki kontrol ve düzeltme ekranı.
import { onayIste } from './ileti'
import { useState } from 'react'
import { DersSecimi, yilDersleri } from './DersSecimi'
import { kilitliMi } from './hesap'
import type { DersBilgi, Kazanim, OgrenmeBirimi, Veri, YillikPlan } from './model'
import { Pencere } from './Pencere'
import { belirliGunleri, planUret } from './planUret'
import { Simge } from './Simge'
import { guncelYil } from './yil'

export interface DbfBaslangici {
  bilgi: DersBilgi
  dosya: string
  /** Var olan plan yeniden hazırlanıyor. */
  eski?: YillikPlan
}

const satirlara = (m: string) => m.split('\n')
const temizle = (l: string[]) => l.map(x => x.trim()).filter(Boolean)
const kazanimMetni = (l: Kazanim[]) => l.flatMap(k => [k.ad, ...k.alt.map(a => `- ${a}`)]).join('\n')
function kazanimCoz(metin: string) {
  const sonuc: Kazanim[] = []
  for (const s of temizle(satirlara(metin))) {
    if (/^[-–•]/.test(s) && sonuc.length) sonuc.at(-1)!.alt.push(s.replace(/^[-–•]\s*/, ''))
    else sonuc.push({ ad: s, alt: [] })
  }
  return sonuc
}
const koduOner = (ad: string) => ad.split(/[\s-]+/).filter(Boolean).slice(0, 4).map(k => k[0]).join('').toLocaleUpperCase('tr')
const baslik = (s: string) => s.toLocaleLowerCase('tr').replace(/(^|[\s-])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('tr'))

function Alan({ ad, deger, degistir, satir = 3 }: { ad: string; deger: string; degistir: (m: string) => void; satir?: number }) {
  return <label className="alan">{ad} <textarea rows={satir} value={deger} onChange={e => degistir(e.target.value)} /></label>
}

export function DbfOnizleme({ veri, baslangic: { bilgi: okunan, dosya, eski }, kaydet, kapat }: {
  veri: Veri; baslangic: DbfBaslangici; kapat: () => void
  kaydet: (plan: Omit<YillikPlan, 'id' | 'ad' | 'dosya'>, ad: string, dersIds: string[]) => void
}) {
  const yillar = veri.yillar.filter(y => y.takvim).sort((a, b) => b.ad.localeCompare(a.ad))
  const [yilAdi, setYilAdi] = useState(() => (yillar.some(y => y.ad === eski?.yil) ? eski!.yil : yillar[0]?.ad ?? ''))
  const [bilgi, setBilgi] = useState(okunan)
  const [kazanimlar, setKazanimlar] = useState(() => okunan.birimler.map(b => kazanimMetni(b.kazanimlar)))
  const [alan, setAlan] = useState(() => eski?.kaynak?.alan ?? [...(veri.planlar ?? [])].reverse().find(p => p.kaynak)?.kaynak!.alan ?? '')
  const [dal, setDal] = useState(() => eski?.kaynak?.dal ?? [...(veri.planlar ?? [])].reverse().find(p => p.kaynak?.dal)?.kaynak!.dal ?? '')
  const [kod, setKod] = useState(() => eski?.kaynak?.kod ?? koduOner(okunan.ad))
  const [ad, setAd] = useState(() => eski?.ad ?? `${baslik(okunan.ad)} ${okunan.sinif}`.trim())
  const [dersIds, setDersIds] = useState<string[]>(() => veri.dersler.filter(d => eski && d.planId === eski.id).map(d => d.id))
  const takvimKaynaklari = (veri.planlar ?? []).filter(p => p.id !== eski?.id && p.yil === yilAdi && belirliGunleri(p))
  const [gunKaynagi, setGunKaynagi] = useState<string>()
  const kaynak = gunKaynagi === undefined ? takvimKaynaklari[0] : takvimKaynaklari.find(p => p.id === gunKaynagi)

  const yil = yillar.find(y => y.ad === yilAdi)
  const temiz: DersBilgi = {
    ...bilgi,
    egilimler: temizle(bilgi.egilimler), sdb: temizle(bilgi.sdb), degerler: temizle(bilgi.degerler),
    okuryazarlik: temizle(bilgi.okuryazarlik), beceriler: temizle(bilgi.beceriler),
    birimler: bilgi.birimler.map((b, i) => ({
      ...b, kazanimlar: kazanimCoz(kazanimlar[i]), icerik: temizle(b.icerik), temrinler: temizle(b.temrinler), bilesenler: temizle(b.bilesenler),
    })),
  }
  const eskiGunler = eski && belirliGunleri(eski)
  const sonuc = yil && planUret(temiz, yil, { alan: alan.trim(), dal: dal.trim(), kod: kod.trim(), belirliGunler: kaynak ? belirliGunleri(kaynak) : eskiGunler })
  const toplam = bilgi.birimler.reduce((n, b) => n + b.saat, 0)
  const { klasik } = bilgi
  const eksikler = temiz.birimler.flatMap(b => [
    ...(b.kazanimlar.length ? [] : [`${b.ad}: ${klasik ? 'kazanım' : 'süreç bileşeni'} okunamadı.`]),
    ...(b.icerik.length ? [] : [`${b.ad}: ${klasik ? 'konular' : 'içerik çerçevesi'} okunamadı.`]),
    ...(b.cikti || klasik ? [] : [`${b.ad}: öğrenme çıktısı okunamadı.`]),
    ...(b.kazanimSayisi && b.kazanimlar.length && b.kazanimSayisi !== b.kazanimlar.length
      ? [`${b.ad}: süre tablosunda ${b.kazanimSayisi} kazanım yazıyor, ${b.kazanimlar.length} kazanım okundu.`] : []),
  ])
  if (bilgi.formToplami && bilgi.formToplami !== toplam) eksikler.unshift(`Birimlerin ders saati toplamı ${toplam}, formun TOPLAM satırında ${bilgi.formToplami} yazıyor.`)
  const uyarilar = [...eksikler, ...(sonuc?.uyarilar ?? [])]
  const dersler = yilDersleri(veri, yilAdi).filter(d => !kilitliMi(veri.dersler, d))

  const bilgiDegistir = <K extends keyof DersBilgi>(k: K, v: DersBilgi[K]) => setBilgi(b => ({ ...b, [k]: v }))
  const birimDegistir = <K extends keyof OgrenmeBirimi>(i: number, k: K, v: OgrenmeBirimi[K]) =>
    setBilgi(b => ({ ...b, birimler: b.birimler.map((x, j) => (j === i ? { ...x, [k]: v } : x)) }))
  const listeAlani = (k: 'egilimler' | 'sdb' | 'degerler' | 'okuryazarlik' | 'beceriler', etiket: string) =>
    <Alan ad={etiket} deger={bilgi[k].join('\n')} degistir={m => bilgiDegistir(k, satirlara(m))} />
  const metinAlani = (k: 'olcme' | 'kabuller' | 'onDegerlendirme' | 'kopru' | 'disiplinler' | 'yontem' | 'arac', etiket: string) =>
    <Alan ad={etiket} deger={bilgi[k] ?? ''} degistir={m => bilgiDegistir(k, m)} />

  async function kaydetTikla() {
    if (!sonuc) return
    if (eski && !await onayIste('Plan yeniden hazırlanacak; haftalarda elle yaptığınız düzeltmeler silinecek. Devam edilsin mi?', { tehlike: true })) return
    kaydet(sonuc.plan, ad.trim() || bilgi.ad, dersIds)
  }

  return (
    <Pencere genis baslik="Ders bilgi formunu kontrol edin" altBaslik={dosya} kapat={kapat}
      alt={<><button onClick={kapat}>Vazgeç</button><button className="kaydet" disabled={!sonuc} onClick={kaydetTikla}><Simge ad="kaydet" /> Yıllık planı hazırla</button></>}>
      <div className="dbf-izgara">
        <label className="alan">Planın adı <input value={ad} onChange={e => setAd(e.target.value)} /></label>
        <label className="alan">Ders <input value={bilgi.ad} onChange={e => bilgiDegistir('ad', e.target.value)} /></label>
        <label className="alan">Sınıf <input value={bilgi.sinif} onChange={e => bilgiDegistir('sinif', e.target.value)} /></label>
        <label className="alan">Haftalık ders saati <input type="number" min={1} value={bilgi.haftalikSaat || ''} onChange={e => bilgiDegistir('haftalikSaat', Number(e.target.value))} /></label>
        <label className="alan">Alan adı <input value={alan} placeholder="ör. Elektrik-Elektronik Teknolojisi" onChange={e => setAlan(e.target.value)} /></label>
        {klasik
          ? <label className="alan">Dal adı <input value={dal} placeholder="ör. Elektronik ve Haberleşme" onChange={e => setDal(e.target.value)} /></label>
          : <label className="alan">Öğrenme çıktısı kodu <input value={kod} onChange={e => setKod(e.target.value)} /></label>}
        {yillar.length > 0 && (
          <label className="alan">Eğitim yılı
            <select value={yilAdi} onChange={e => { setYilAdi(e.target.value); setDersIds([]); setGunKaynagi(undefined) }}>
              {yillar.map(y => <option key={y.ad}>{y.ad}</option>)}
            </select>
          </label>
        )}
        {takvimKaynaklari.length > 0 && (
          <label className="alan">Belirli gün ve haftalar
            <select value={kaynak?.id ?? ''} onChange={e => setGunKaynagi(e.target.value)}>
              <option value="">Ekleme</option>
              {takvimKaynaklari.map(p => <option key={p.id} value={p.id}>{p.ad} planından al</option>)}
            </select>
          </label>
        )}
      </div>
      {!yil && <p role="alert" className="uyari">Planın tarihleri okul takviminden çıkar. Önce Derslerim sayfasında {guncelYil(veri) ? 'dönem tarihlerini girin' : 'eğitim öğretim yılı açıp dönem tarihlerini girin'}.</p>}
      {sonuc && <p className="ozet"><span><strong>{sonuc.plan.satirlar.filter(s => !s.tatil).length}</strong> ders haftası</span><span>Formdaki toplam: <strong>{toplam}</strong> ders saati</span></p>}
      {yil && !sonuc && <p role="alert" className="uyari">Plan hazırlanamıyor: haftalık ders saati ve birimlerin ders saatleri girilmiş olmalı.</p>}
      {uyarilar.length > 0 && <div className="plan-uyarilari"><strong>Kontrol edin</strong><ul>{uyarilar.map(u => <li key={u}>{u}</li>)}</ul></div>}

      <h3 className="dbf-baslik">Öğrenme birimleri</h3>
      {bilgi.birimler.map((b, i) => (
        <details key={i} className="kart dbf-birimi">
          <summary><strong>{i + 1}. {b.ad}</strong><small>{b.saat} ders saati{sonuc && ` ÷ ${bilgi.haftalikSaat} = ${(b.saat / bilgi.haftalikSaat).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} → ${sonuc.paylar[i]} hafta`}</small></summary>
          <div className="dbf-izgara">
            <label className="alan">Birim adı <input value={b.ad} onChange={e => birimDegistir(i, 'ad', e.target.value)} /></label>
            <label className="alan">Ders saati (yüz yüze) <input type="number" min={0} value={b.saat || ''} onChange={e => birimDegistir(i, 'saat', Number(e.target.value))} /></label>
          </div>
          <Alan ad={klasik ? 'Birimin genel kazanımı' : 'Öğrenme çıktısı'} satir={2} deger={b.cikti} degistir={m => birimDegistir(i, 'cikti', m)} />
          <Alan ad={`${klasik ? 'Kazanımlar' : 'Süreç bileşenleri'} (her satıra bir tane; açıklamalar “- ” ile)`} satir={8} deger={kazanimlar[i]} degistir={m => setKazanimlar(k => k.map((x, j) => (j === i ? m : x)))} />
          <Alan ad={`${klasik ? 'Konular' : 'İçerik çerçevesi'} (her satıra bir konu)`} satir={6} deger={b.icerik.join('\n')} degistir={m => birimDegistir(i, 'icerik', satirlara(m))} />
          <Alan ad="Temrinler" satir={6} deger={b.temrinler.join('\n')} degistir={m => birimDegistir(i, 'temrinler', satirlara(m))} />
          {!klasik && <>
            <Alan ad="İlişkili bileşenler" deger={b.bilesenler.join('\n')} degistir={m => birimDegistir(i, 'bilesenler', satirlara(m))} />
            <Alan ad="Öğrenme-öğretme uygulaması (günlük planda “Özet”)" satir={6} deger={b.uygulama} degistir={m => birimDegistir(i, 'uygulama', m)} />
          </>}
        </details>
      ))}
      <details className="kart dbf-birimi">
        <summary><strong>Dersin ortak bölümleri</strong></summary>
        {klasik ? <>
          {metinAlani('yontem', 'Öğrenme ve öğretme yöntem ve teknikleri (formda yoktur)')}
          {metinAlani('arac', 'Eğitim teknolojileri, araç ve gereçler')}
          {metinAlani('olcme', 'Ölçme değerlendirme')}
        </> : <>
          {listeAlani('egilimler', 'Eğilimler')}
          {listeAlani('sdb', 'Sosyal duygusal öğrenme becerileri')}
          {listeAlani('degerler', 'Değerler')}
          {listeAlani('okuryazarlik', 'Okuryazarlık becerileri')}
          {listeAlani('beceriler', 'Beceriler arası ilişki')}
          {metinAlani('disiplinler', 'Disiplinler arası ilişki')}
          {metinAlani('olcme', 'Ölçme değerlendirme')}
          {metinAlani('kabuller', 'Temel kabuller')}
          {metinAlani('onDegerlendirme', 'Ön değerlendirme süreci')}
          {metinAlani('kopru', 'Köprü kurma')}
        </>}
      </details>
      {yil && <DersSecimi veri={veri} yil={yilAdi} dersler={dersler} secili={id => dersIds.includes(id)}
        degistir={(id, secildi) => setDersIds(x => (secildi ? [...x, id] : x.filter(y => y !== id)))} />}
    </Pencere>
  )
}
