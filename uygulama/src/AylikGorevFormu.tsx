// Koordinatör öğretmenin aylık görev formu: A4 dikey çıktı.
import { onayIste } from './ileti'
import { gorevFormuAdi, gorevFormuXlsx } from './gorevFormuXlsx'
import { ACIKLAMA, AYLAR, aylikForm, FORM_ADI } from './koordinator'
import type { Veri, Yil } from './model'
import type { Degistir } from './ortak'
import { Simge } from './Simge'
import { tarihMetni } from './yil'

export function AylikGorevFormu({ veri, yil, ay, degistir, kapat }: { veri: Veri; yil: Yil; ay: string; degistir: Degistir; kapat: () => void }) {
  const { okul, ogretmen, mudur } = veri.ayarlar
  const bloklar = aylikForm(yil, veri.koordinatorluk, ay)
  const satirSayisi = bloklar.reduce((n, b) => n + b.satirlar.length, 0)
  const duzeltilen = bloklar.filter(b => b.yazi !== b.hazir)
  const eksik = [!okul && 'okul adı', !ogretmen && 'öğretmen adı', !mudur && 'müdür adı'].filter(Boolean)

  function excelIndir() {
    const adres = URL.createObjectURL(new Blob([gorevFormuXlsx(veri, yil, ay)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    const bag = document.createElement('a')
    bag.href = adres
    bag.download = gorevFormuAdi(ay)
    bag.click()
    // İndirme başlamadan adres geri alınmasın
    setTimeout(() => URL.revokeObjectURL(adres), 1000)
  }

  function yaziDegistir(anahtar: string, yazi: string | undefined) {
    degistir(v => {
      const k = (v.koordinatorluk ??= {})
      const d = (k.duzeltmeler ??= {})
      if (yazi === undefined) delete d[anahtar]
      else d[anahtar] = yazi
    })
  }

  return (
    <div className="rapor gorev-formu">
      <style>{'@media print { @page { size: A4 portrait; margin: 12mm; } }'}</style>
      <div className="satir yazdirma-disi">
        <button className="geri-dugmesi" onClick={kapat}>← Geri</button>
        {duzeltilen.length > 0 && (
          <button onClick={() => void onayIste('Bu aydaki yazı düzeltmeleri silinip yıllık plana dönülsün mü?', { tehlike: true }).then(e => e && duzeltilen.forEach(b => yaziDegistir(b.anahtar, undefined)))}>
            <Simge ad="gerial" /> Plandaki yazılara dön
          </button>
        )}
        <button className="kaydet" disabled={!satirSayisi} onClick={() => window.print()}><Simge ad="yazdir" /> Yazdır / PDF kaydet</button>
        <button disabled={!satirSayisi} onClick={excelIndir}><Simge ad="indir" /> Excel olarak indir</button>
      </div>
      <p className="ipucu yazdirma-disi">"Yaptığı İş" yazılarını burada değiştirebilirsiniz; değişiklik kendiliğinden saklanır.</p>
      {eksik.length > 0 && <p className="uyari yazdirma-disi">Ayarlar'da boş: {eksik.join(', ')}.</p>}

      <div className="form-baslik">
        <div>{okul.toLocaleUpperCase('tr')}</div>
        <div>{FORM_ADI}</div>
      </div>
      <div className="form-kimlik">
        <span>Öğretmenin Adı ve Soyadı : {ogretmen}</span>
        <span>AY: {AYLAR[Number(ay.slice(5)) - 1].toLocaleUpperCase('tr')}</span>
      </div>
      {!satirSayisi ? <p>Bu ayda ders yılı içine düşen ziyaret günü yok.</p> : (
        <div className="kaydir">
          {/* Satırlar, beş haftalık aylar da tek sayfaya sığacak yükseklikte tutulur */}
          <table style={{ ['--satir' as string]: `${Math.min(6.4, 162 / satirSayisi).toFixed(2)}mm` }}>
            <colgroup>{[14, 22, 9.5, 9.5, 33, 12].map((g, i) => <col key={i} style={{ width: `${g}%` }} />)}</colgroup>
            <thead>
              <tr><th>İşletmeye Gittiği Tarih</th><th>İşletmenin Adı</th><th>Gittiği Saat</th><th>Döndüğü Saat</th><th>Yaptığı İş</th><th>Öğrt. İmza</th></tr>
            </thead>
            {bloklar.map(b => (
              <tbody key={b.anahtar}>
                {b.satirlar.map((s, i) => (
                  <tr key={s.tarih + s.ziyaret.id}>
                    <td className="tarih">{tarihMetni(s.tarih)}</td>
                    <td className="isletme">{s.ziyaret.isletme}</td>
                    <td>{s.ziyaret.bas}</td>
                    <td>{s.ziyaret.bit}</td>
                    {i === 0 && (
                      <td className="is" rowSpan={b.satirlar.length}>
                        <textarea className="yazdirma-disi" aria-label={`${tarihMetni(b.anahtar)} haftasında yapılan iş`} rows={Math.max(2, b.satirlar.length)}
                          value={b.yazi} onChange={e => yaziDegistir(b.anahtar, e.target.value === b.hazir ? undefined : e.target.value)} />
                        <div className="yalniz-yazdir">{b.yazi}</div>
                      </td>
                    )}
                    <td />
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
      <div className="form-imzalar">
        <div>{veri.koordinatorluk?.mudurYrd}<br />Koordinatör Mdr.Yrd.</div>
        <div>Olur<br />{mudur}<br />Okul Müdürü</div>
      </div>
      <p className="form-aciklama">{ACIKLAMA}</p>
    </div>
  )
}
