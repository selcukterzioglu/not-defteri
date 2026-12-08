import { bilgiVer, onayIste } from './ileti'
import { SabitTablo } from './SabitTablo'
import { useState } from 'react'
import { CizelgeOnizleme, OGRENCI_SUTUNLARI, ogrenciHucreleri } from './Yazdirma'
import { yeniId, type Ayarlar, type Cizelge, type Ders, type Sinif, type Yazili } from './model'
import { KodKarti, SinavAciklamasi } from './KodAciklamasi'
import { Araclar, OgrenciAdi, OgrenciSatirlari, Rozet, useArama } from './arayuz'
import { Simge } from './Simge'
import { Hucre, type Degistir } from './ortak'
import { enYuksek, perfSonucu, yeniPuan, yuzMu } from './performans'
import { ayrilabilir, useTaslak } from './taslak'

const BOS: Cizelge = { olcutler: [], puanlar: {} }

export function SinavGiris({ kilitli, ayarlar, yazili, ders, sinif, degistir, kapat, analiz }: {
  kilitli: boolean; ayarlar: Ayarlar; yazili: Yazili; ders: Ders; sinif: Sinif; degistir: Degistir; kapat: () => void; analiz: () => void
}) {
  const baslik = yazili === 'y1' ? '1. Yazılı' : '2. Yazılı'
  const kayitli = ders.sinavlar?.[yazili]
  const dersiDegistir = (islem: (d: Ders) => void) => degistir(v => islem(v.dersler.find(x => x.id === ders.id)!))
  const t = useTaslak<Cizelge>(kayitli ?? BOS, yeni => dersiDegistir(d => void (d.sinavlar = { ...d.sinavlar, [yazili]: yeni })))
  const { olcutler: sorular, puanlar, kodlar } = t.taslak
  const toplam = enYuksek(sorular)
  /** Soru listesi yalnız henüz kaydedilmemiş sınavda açık gelir. */
  const [acikBaslar] = useState(!kayitli)

  async function kaydet() {
    if (!yuzMu(sorular)) return bilgiVer(`Soru puanlarının toplamı ${toplam}. Kaydetmek için tam 100 olmalı.`)
    if (sorular.some(s => !s.ad.trim())) return bilgiVer('Her sorunun öğrenme çıktısını (kazanımını) yazın.')
    const elle = sinif.ogrenciler.filter(o => ders.notlar[o.id]?.[yazili] !== undefined).length
    if (!kayitli && elle && !await onayIste(`${elle} öğrencide elle girilmiş ${baslik} notu var. Bundan sonra not sorulardan hesaplanacak. Devam edilsin mi?`)) return
    t.kaydet()
  }

  /** G tek bir soruya yazılsa da öğrencinin tüm soruları G olur. */
  async function girmediIsaretle(ogrenciId: string, ad: string) {
    if (puanlar[ogrenciId] && !await onayIste(`${ad} için girilen soru puanları silinip sınava girmedi (G) yazılsın mı?`, { tehlike: true })) return false
    t.degistir(c => {
      delete c.puanlar[ogrenciId]
      ;(c.kodlar ??= {})[ogrenciId] = 'G'
    })
  }

  const [yazdir, setYazdir] = useState(false)
  const arama = useArama()
  if (yazdir) {
    const sayi = (n: number | null | undefined) => n?.toLocaleString('tr-TR') ?? ''
    return (
      <CizelgeOnizleme ayarlar={ayarlar} ders={ders} sinif={sinif} baslik={`${baslik} Soru Puan Çizelgesi`} kapat={() => setYazdir(false)}
        sutunlar={[...OGRENCI_SUTUNLARI, ...sorular.map((s, i) => ({ ad: `S${i + 1}`, alt: s.puan })), { ad: 'Toplam', alt: toplam }]}
        satirlar={ogrenciHucreleri(sinif).map(({ o, hucreler }) => [
          ...hucreler, ...sorular.map(s => (kodlar?.[o.id] === 'G' ? 'G' : sayi(puanlar[o.id]?.[s.id]))), sayi(perfSonucu(t.taslak, o.id)),
        ])}
        ek={
          <>
            <h4>Sorular ve öğrenme çıktıları</h4>
            <table className="genis">
              <thead><tr><th>Soru</th><th className="metin">Öğrenme çıktısı</th><th>Puan</th></tr></thead>
              <tbody>{sorular.map((s, i) => <tr key={s.id}><td>S{i + 1}</td><td className="metin">{s.ad}</td><td>{s.puan}</td></tr>)}</tbody>
            </table>
            <SinavAciklamasi />
          </>
        } />
    )
  }

  return (
    <div key={t.surum}>
      <Araclar taslak={t} kaydet={kaydet} kilitli={kilitli} arama={arama.kutu} yazdir={kayitli ? () => setYazdir(true) : undefined} />
      <section className="kart dolgu">
        <div className="satir ara">
          <div className="satir">
            <button className="geri-dugmesi" onClick={async () => { if (await ayrilabilir()) kapat() }}><Simge ad="geri" /> Not listesi</button>
            <span className="cip">{baslik}: kazanım bazlı giriş</span>
          </div>
          <div className="satir">
            {kayitli && <button onClick={async () => { if (await ayrilabilir()) analiz() }}><Simge ad="grafik" /> Sınav analizi</button>}
            {kayitli && !kilitli && (
              <button className="tehlike" onClick={async () => {
                if (!await onayIste(`${baslik} kazanımları ve soru puanları silinsin mi? Elle not girişine dönülür.`, { evet: 'Sil', tehlike: true })) return
                dersiDegistir(d => void delete d.sinavlar?.[yazili])
                kapat()
              }}><Simge ad="sil" /> Kazanım bazlı girişi kaldır</button>
            )}
          </div>
        </div>
      </section>

      <fieldset className="kilit" disabled={kilitli}>
      <details className="kart katlanir" open={acikBaslar}>
        <summary>
          Sorular ve öğrenme çıktıları <span className={`cip ${toplam === 100 ? 'yesil' : 'sari'}`}>{sorular.length} soru · {toplam} puan</span>
        </summary>
        <div className="govde">
      <div className="kaydir">
        <table className="tablo soru-tablo">
          <thead><tr><th>Soru No</th><th className="ad">Öğrenme çıktısı</th><th>Maksimum puan</th><th /></tr></thead>
          <tbody>
            {sorular.map((s, i) => (
              <tr key={s.id}>
                <td>{i + 1}</td>
                <td className="ad">
                  <textarea className="kazanim" rows={2} aria-label={`${i + 1}. soru öğrenme çıktısı`} value={s.ad}
                    onChange={e => t.degistir(c => void (c.olcutler[i].ad = e.target.value))} />
                </td>
                <td>
                  <input type="number" min={0} max={100} className="puan" aria-label={`${i + 1}. soru maksimum puan`}
                    key={s.puan} defaultValue={s.puan}
                    onBlur={e => {
                      const puan = Math.min(100, Math.max(0, Number(e.target.value)))
                      const asan = Object.values(puanlar).some(k => (k[s.id] ?? 0) > puan)
                      if (asan) bilgiVer('Bu soruda daha yüksek puan almış öğrenci var. Önce o puanları düzeltin.')
                      else t.degistir(c => void (c.olcutler[i].puan = puan))
                      e.target.value = String(asan ? s.puan : puan)
                    }} />
                </td>
                <td>
                  <button className="tehlike" aria-label={`${i + 1}. soruyu sil`} onClick={async () => {
                    if (Object.values(puanlar).some(k => k[s.id] !== undefined) && !await onayIste('Bu soruya girilen puanlar da silinecek. Devam edilsin mi?', { tehlike: true })) return
                    t.degistir(c => {
                      c.olcutler = c.olcutler.filter(x => x.id !== s.id)
                      for (const [ogrenci, k] of Object.entries(c.puanlar)) {
                        delete k[s.id]
                        if (!Object.keys(k).length) delete c.puanlar[ogrenci]
                      }
                    })
                  }}>Sil</button>
                </td>
              </tr>
            ))}
            <tr className="toplam-satiri">
              <td><strong>Toplam</strong></td><td />
              <td className={toplam === 100 ? 'tamam' : 'uyari'}><strong>{toplam}</strong></td><td />
            </tr>
          </tbody>
        </table>
      </div>
      <div className="satir">
        <button disabled={toplam >= 100}
          onClick={() => t.degistir(c => void c.olcutler.push({ id: yeniId(), ad: '', puan: yeniPuan(c.olcutler) }))}>
          + Soru ekle
        </button>
        {toplam === 100 && <small className="ipucu">Toplam 100 puana ulaştı; soru eklemek için önce puanları azaltın.</small>}
        {toplam !== 100 && <span className="uyari">Toplam 100 olmalı ({toplam < 100 ? `${enYuksek([{ id: '', ad: '', puan: 100 - toplam }])} eksik` : `${enYuksek([{ id: '', ad: '', puan: toplam - 100 }])} fazla`}).</span>}
      </div>
        </div>
      </details>

      <h3>Öğrenci puanları</h3>
      {sorular.length === 0 ? <p className="ipucu">Önce soruları ekleyin.</p> : (
        <SabitTablo>
          <table className="tablo sik">
            <thead>
              <tr>
                <th className="sabit-no">No</th><th className="ad ayrac">Ad Soyad</th>
                {sorular.map((s, i) => <th key={s.id} className="olcut ayrac" title={s.ad}><span>{i + 1}. soru</span><small>{s.puan}</small></th>)}
                <th className="sonuc">Toplam</th>
              </tr>
            </thead>
            <tbody>
              <OgrenciSatirlari sinif={sinif} sutun={3 + sorular.length} satir={o => {
                const girmedi = kodlar?.[o.id] === 'G'
                return (
                  <tr className={o.ayrildi ? 'ayrilan' : ''} hidden={arama.gizli(o)}>
                    <td className="soluk sabit-no">{o.no}</td><OgrenciAdi o={o} />
                    {sorular.map((s, i) => (
                      <td key={s.id} className="ayrac">
                        <Hucre kapali={!!o.ayrildi} sutun={s.id} etiket={`${o.ad} ${i + 1}. soru`} enFazla={s.puan} kodlar={false}
                          deger={puanlar[o.id]?.[s.id]}
                          girmedi={{ isaretli: girmedi, isaretle: () => girmediIsaretle(o.id, o.ad) }}
                          kaydet={d => t.degistir(c => {
                            delete c.kodlar?.[o.id]
                            const k = (c.puanlar[o.id] ??= {})
                            if (d === undefined) delete k[s.id]
                            else k[s.id] = d as number
                            if (!Object.keys(k).length) delete c.puanlar[o.id]
                          })} />
                      </td>
                    ))}
                    <td className="sonuc"><Rozet not={perfSonucu(t.taslak, o.id)} /></td>
                  </tr>
                )
              }} />
            </tbody>
          </table>
        </SabitTablo>
      )}
      </fieldset>
      <KodKarti girmedi />
    </div>
  )
}
