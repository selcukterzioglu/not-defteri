import { useEffect, useState } from 'react'
import { degerCoz } from './giris'
import type { Deger, Veri } from './model'

export type Degistir = (islem: (taslak: Veri) => void) => void

/** Kaydetme sonucu; soru sorulduysa yanıt sonradan gelir. */
type Onay = boolean | void | Promise<boolean | void>

/** Etiketten form alanı adı üretir. */
const alanAdi = (s: string) => s.toLocaleLowerCase('tr').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Puan hücresi: odaktan çıkınca ya da Enter ile kaydeder; geçersiz giriş kaydedilmez. */
export function Hucre(p: {
  deger: Deger | undefined
  /** false dönerse giriş uygulanmamıştır, eski değer geri gösterilir. */
  kaydet: (d: Deger | undefined) => Onay
  sutun: string
  etiket: string
  enFazla?: number
  kodlar?: boolean
  kapali?: boolean
  /** Yazılı soruları: hücreye G yazılınca öğrenci sınava girmemiş sayılır. */
  girmedi?: { isaretli: boolean; isaretle: () => Onay }
}) {
  const asil = p.girmedi?.isaretli ? 'G' : p.deger === undefined ? '' : String(p.deger).replace('.', ',')
  const [metin, setMetin] = useState(asil)
  const [hata, setHata] = useState('')
  useEffect(() => {
    setMetin(asil)
    setHata('')
  }, [asil])

  const geriAl = async (sonuc: Onay) => { if (await sonuc === false) setMetin(asil) }

  function bitir() {
    if (p.girmedi && /^g$/i.test(metin.trim())) {
      setHata('')
      setMetin('G')
      if (!p.girmedi.isaretli) void geriAl(p.girmedi.isaretle())
      return
    }
    // Değişmeyen değer yeniden denetlenmez: aktarımla gelen sınır aşımı kaydetmeyi engellemesin
    if (metin === asil) return setHata('')
    const c = degerCoz(metin, p.enFazla, p.kodlar ?? true)
    if (!c.tamam) return setHata(c.hata)
    setHata('')
    setMetin(c.deger === undefined ? '' : String(c.deger).replace('.', ','))
    if (c.deger !== p.deger || p.girmedi?.isaretli) void geriAl(p.kaydet(c.deger))
  }

  const asan = p.enFazla !== undefined && typeof p.deger === 'number' && p.deger > p.enFazla

  return (
    <>
      <input
        className={hata ? 'puan hatali' : asan ? 'puan asan' : 'puan'}
        title={asan ? `En fazla ${p.enFazla} puan olabilir` : undefined}
        value={metin}
        disabled={p.kapali}
        // Telefon klavyesi: kod harfleri büyük gelsin, tahmin araya girmesin, Enter "ileri" görünsün
        autoComplete="off"
        autoCapitalize="characters"
        enterKeyHint="next"
        data-sutun={p.sutun}
        name={`${p.sutun}-${alanAdi(p.etiket)}`}
        aria-label={p.etiket}
        aria-invalid={!!hata}
        onChange={e => setMetin(e.target.value)}
        onBlur={bitir}
        onKeyDown={e => {
          if (e.key !== 'Enter') return
          // Enter: aynı sütunda alttaki öğrenciye geç
          const hepsi = [...document.querySelectorAll<HTMLInputElement>(`input[data-sutun="${p.sutun}"]`)]
            .filter(x => !x.closest('tr[hidden]'))
          const sonraki = hepsi[hepsi.indexOf(e.currentTarget) + 1]
          if (sonraki) sonraki.focus()
          else e.currentTarget.blur()
        }}
      />
      {hata && <small className="uyari">{hata} (kaydedilmedi)</small>}
    </>
  )
}
