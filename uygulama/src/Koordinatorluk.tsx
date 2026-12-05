import { bilgiVer, onayIste } from './ileti'
import { useEffect, useRef, useState } from 'react'
import { AylikGorevFormu } from './AylikGorevFormu'
import { Araclar, SayfaBasligi } from './arayuz'
import { AYLAR, ayAdi, bosZiyaret, planYazisi, yilAylari, ziyaretHatasi, ziyaretSirasi } from './koordinator'
import { planOku } from './planAktar'
import { yeniId, type Veri, type Yil, type Ziyaret } from './model'
import type { Degistir } from './ortak'
import { Simge } from './Simge'
import { useTaslak } from './taslak'
import { GUNLER } from './takvim'
import { bugun, guncelYil } from './yil'
import { YerlerBaglami } from './yerler'

export function Koordinatorluk({ veri, degistir }: { veri: Veri; degistir: Degistir }) {
  const yil = guncelYil(veri)
  if (!yil) {
    return (
      <div className="dar">
        <SayfaBasligi baslik="Koordinatörlük" aciklama="İşletme ziyaretleri ve aylık görev formu" />
        <p className="kart dolgu">Önce "Derslerim" bölümünden eğitim öğretim yılını açın.</p>
      </div>
    )
  }
  return <YilSayfasi key={yil.ad} veri={veri} yil={yil} degistir={degistir} />
}

const yeniZiyaret = (onceki?: Ziyaret): Ziyaret => ({ id: yeniId(), isletme: '', gun: onceki?.gun ?? 1, bas: '', bit: '' })

function YilSayfasi({ veri, yil, degistir }: { veri: Veri; yil: Yil; degistir: Degistir }) {
  const t = useTaslak(
    { ziyaretler: yil.ziyaretler ?? [], mudurYrd: veri.koordinatorluk?.mudurYrd ?? '', plan: veri.koordinatorluk?.plan ?? null },
    yeni => degistir(v => {
      v.yillar.find(y => y.ad === yil.ad)!.ziyaretler = ziyaretSirasi(yeni.ziyaretler.filter(z => !bosZiyaret(z)).map(z => ({ ...z, isletme: z.isletme.trim() })))
      v.koordinatorluk = { ...v.koordinatorluk, mudurYrd: yeni.mudurYrd.trim() || undefined, plan: yeni.plan ?? undefined }
    }))
  const { ziyaretler, mudurYrd, plan } = t.taslak
  const [durum, setDurum] = useState<HTMLElement | null>(null)
  const [araclar, setAraclar] = useState<HTMLElement | null>(null)
  const [aySecimi, setAySecimi] = useState(false)
  const [ay, setAy] = useState<string>()
  const [aktarma, setAktarma] = useState<{ tamam: boolean; metin: string }>()

  async function planYenile(dosya: File) {
    setAktarma(undefined)
    const yeni = await dosya.arrayBuffer().then(b => planOku(new Uint8Array(b))).catch(() => undefined)
    const sayi = Object.keys(yeni ?? {}).length
    if (!yeni || !sayi) {
      return setAktarma({ tamam: false, metin: `"${dosya.name}" içinde yıllık plan okunamadı. Dosyada AY, HAFTA ve Planlanan Faaliyetler sütunlu bir tablo olmalı; PDF'te tablo çizgileri bulunmalı (taranmış belge okunamaz). Plan değiştirilmedi.` })
    }
    if (!await onayIste(`"${dosya.name}" dosyasından ${sayi} haftalık plan okundu. ${plan ? 'Mevcut planın yerine geçsin mi?' : 'Plan yüklensin mi?'}`)) return
    t.degistir(x => void (x.plan = yeni))
    setAktarma({ tamam: true, metin: `✓ ${sayi} hafta okundu. Aşağıdan kontrol edip Kaydet'e basın.` })
  }

  function kaydet() {
    const hata = ziyaretHatasi(ziyaretler)
    if (hata) return bilgiVer(hata)
    t.kaydet()
    // Boş satırlar atılır, kalanlar güne ve saate göre dizilir
    t.degistir(x => void (x.ziyaretler = ziyaretSirasi(x.ziyaretler.filter(z => !bosZiyaret(z)).map(z => ({ ...z, isletme: z.isletme.trim() })))))
  }

  function raporIste() {
    if (t.degisti) return bilgiVer('Rapor hazırlamadan önce kaydedin ya da değişiklikleri geri alın.')
    if (!yil.ziyaretler?.length) return bilgiVer('Önce gittiğiniz işletmeleri ekleyip kaydedin.')
    setAySecimi(true)
  }

  if (ay) return <AylikGorevFormu veri={veri} yil={yil} ay={ay} degistir={degistir} kapat={() => setAy(undefined)} />

  const alanDegistir = (id: string, parca: Partial<Ziyaret>) => t.degistir(x => void Object.assign(x.ziyaretler.find(z => z.id === id)!, parca))

  return (
    <div key={t.surum}>
      <SayfaBasligi baslik="Koordinatörlük" aciklama={`İşletme ziyaretleri ve aylık görev formu · ${yil.ad}`}>
        <div className="satir">
          <div ref={setDurum} />
          <div className="satir" ref={setAraclar} />
          <button className="koyu" onClick={raporIste}><Simge ad="dosya" /> Aylık rapor hazırla</button>
        </div>
      </SayfaBasligi>
      <YerlerBaglami.Provider value={{ durum, araclar }}><Araclar taslak={{ ...t, vazgec: () => { setAktarma(undefined); t.vazgec() } }} kaydet={kaydet} /></YerlerBaglami.Provider>
      {aySecimi && <AySecimi planVar={!!veri.koordinatorluk?.plan} yil={yil} sec={a => { setAySecimi(false); setAy(a) }} kapat={() => setAySecimi(false)} />}

      <section className="kart dolgu">
        <strong>Haftalık işletme ziyaretleri</strong>
        <p className="ipucu">Her işletme için gittiğiniz günü ve saatleri girin. Aynı işletmeye birden çok gün gidiyorsanız her gün için ayrı satır ekleyin.</p>
        {ziyaretler.length > 0 && (
          <div className="kaydir">
            <table className="tablo ziyaret-tablo">
              <thead><tr><th className="sol">İşletmenin adı</th><th>Gün</th><th>Gidiş saati</th><th>Dönüş saati</th><th /></tr></thead>
              <tbody>
                {ziyaretler.map((z, i) => {
                  const ad = z.isletme || `${i + 1}. satır`
                  return (
                    <tr key={z.id}>
                      <td className="sol isletme"><input aria-label={`${i + 1}. satır işletme adı`} value={z.isletme} autoFocus={!z.isletme} onChange={e => alanDegistir(z.id, { isletme: e.target.value })} /></td>
                      <td>
                        <select aria-label={`${ad} günü`} value={z.gun} onChange={e => alanDegistir(z.id, { gun: Number(e.target.value) })}>
                          {GUNLER.map((g, n) => <option key={g} value={n + 1}>{g}</option>)}
                        </select>
                      </td>
                      <td><input type="time" aria-label={`${ad} gidiş saati`} value={z.bas} onChange={e => alanDegistir(z.id, { bas: e.target.value })} /></td>
                      <td><input type="time" aria-label={`${ad} dönüş saati`} value={z.bit} onChange={e => alanDegistir(z.id, { bit: e.target.value })} /></td>
                      <td><button className="tehlike" aria-label={`${ad} satırını sil`} onClick={() => t.degistir(x => void (x.ziyaretler = x.ziyaretler.filter(y => y.id !== z.id)))}><Simge ad="sil" /></button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="satir"><button className="ekle" onClick={() => t.degistir(x => void x.ziyaretler.push(yeniZiyaret(x.ziyaretler.at(-1))))}><Simge ad="arti" /> İşletme ekle</button></div>
      </section>

      <section className="kart dolgu">
        <strong>Form imzaları</strong>
        <p className="ipucu">Okul, öğretmen ve müdür adı Ayarlar'dan alınır.</p>
        <label className="alan">Koordinatör müdür yardımcısı <input value={mudurYrd} onChange={e => t.degistir(x => void (x.mudurYrd = e.target.value))} /></label>
      </section>

      <section className="kart dolgu">
        <div className="satir ara">
          <div><strong>{plan ? 'Yıllık planı yenile' : 'Yıllık planı yükle'}</strong><p className="ipucu">Okulunuzun koordinatörlük yıllık planını Excel (.xlsx, .xlsm) ya da PDF olarak seçin.</p></div>
          <label className="dosya-dugmesi">
            <Simge ad="yukle" /> Plan dosyası seç
            <input type="file" accept=".xlsx,.xlsm,.pdf,application/pdf" onChange={e => {
              const dosya = e.target.files?.[0]
              e.target.value = ''
              if (dosya) void planYenile(dosya)
            }} />
          </label>
        </div>
        {!plan && <p className="uyari">Henüz plan yok: aylık formda "Yaptığı İş" sütununa yalnız tatiller yazılır.</p>}
        {aktarma && (t.degisti || !aktarma.tamam) && <p role="status" className={aktarma.tamam ? 'tamam' : 'uyari'}>{aktarma.metin}</p>}
      </section>

      <details className="kart katlanir">
        <summary>Yıllık çalışma planı {!plan && <span className="cip sari">yüklenmedi</span>}</summary>
        <div className="govde">
          <p className="ipucu">Formdaki "Yaptığı İş" sütunu bu plandan doldurulur. Ayın faaliyetleri sırayla o ayın ders haftalarına dağıtılır; Derslerim'deki dönem tarihleri değişince formlar da buna göre kayar.</p>
          {plan && <div className="satir"><button className="tehlike" onClick={() => void onayIste('Yıllık plan silinsin mi?', { evet: 'Sil', tehlike: true }).then(e => e && t.degistir(x => void (x.plan = null)))}><Simge ad="sil" /> Planı sil</button></div>}
          {[9, 10, 11, 12, 1, 2, 3, 4, 5, 6].map(a => (
            <fieldset key={a} className="plan-ayi">
              <legend>{AYLAR[a - 1]}</legend>
              {[1, 2, 3, 4, 5].map(hafta => {
                const anahtar = `${a}-${hafta}`
                return (
                  <label key={hafta} className="alan">{hafta}. hafta
                    <textarea rows={2} value={planYazisi({ plan: plan ?? undefined }, anahtar)}
                      onChange={e => t.degistir(x => void (x.plan = { ...x.plan, [anahtar]: e.target.value }))} />
                  </label>
                )
              })}
            </fieldset>
          ))}
        </div>
      </details>
    </div>
  )
}

function AySecimi({ planVar, yil, sec, kapat }: { planVar: boolean; yil: Yil; sec: (ay: string) => void; kapat: () => void }) {
  const pencere = useRef<HTMLDialogElement>(null)
  const aylar = yilAylari(yil.ad)
  const simdi = bugun().slice(0, 7)
  const [ay, setAy] = useState(aylar.includes(simdi) ? simdi : aylar[0])
  useEffect(() => pencere.current?.showModal(), [])
  return (
    <dialog ref={pencere} className="pencere" onClose={kapat} aria-labelledby="ay-secimi">
      <form className="pencere-ic" onSubmit={e => { e.preventDefault(); sec(ay) }}>
        <header><h2 id="ay-secimi">Aylık rapor</h2><button type="button" aria-label="Kapat" onClick={kapat}>✕</button></header>
        <div className="pencere-govde">
          <label className="alan">Hangi ayın raporu hazırlansın?
            <select value={ay} onChange={e => setAy(e.target.value)}>
              {aylar.map(a => <option key={a} value={a}>{ayAdi(a)}</option>)}
            </select>
          </label>
          {!planVar && <p className="uyari">Yıllık plan yüklenmedi; "Yaptığı İş" sütunu boş kalır.</p>}
          {!yil.takvim && <p className="uyari">Dönem tarihleri girilmediği için tatiller ve ders yılı sınırları dikkate alınmaz.</p>}
        </div>
        <footer><button className="kaydet">Raporu hazırla</button></footer>
      </form>
    </dialog>
  )
}
