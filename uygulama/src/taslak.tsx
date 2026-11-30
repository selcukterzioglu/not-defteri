// Giriş ekranlarındaki değişiklikler "Kaydet"e basılana kadar taslakta durur.
import { useEffect, useId, useState } from 'react'

const kaydedilmemis = new Set<string>()

/** Ekrandan ayrılmadan önce çağrılır. */
export const ayrilabilir = () =>
  kaydedilmemis.size === 0 || confirm('Kaydedilmemiş değişiklikler var. Kaydetmeden devam edilsin mi?')

export function useTaslak<T>(kayitli: T, yaz: (taslak: T) => void) {
  const kimlik = useId()
  const asil = JSON.stringify(kayitli)
  const [durum, setDurum] = useState(() => ({ temel: asil, taslak: structuredClone(kayitli), surum: 0, kaydedildi: false }))
  // Kayıtlı veri dışarıdan değiştiyse taslak yenilenir
  if (durum.temel !== asil) setDurum(d => ({ ...d, temel: asil, taslak: structuredClone(kayitli) }))
  const degisti = JSON.stringify(durum.taslak) !== durum.temel

  useEffect(() => {
    if (!degisti) return
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault()
    kaydedilmemis.add(kimlik)
    window.addEventListener('beforeunload', uyar)
    return () => {
      kaydedilmemis.delete(kimlik)
      window.removeEventListener('beforeunload', uyar)
    }
  }, [degisti, kimlik])

  return {
    taslak: durum.taslak,
    degisti,
    kaydedildi: durum.kaydedildi && !degisti,
    /** Vazgeçince hücrelerin sıfırlanması için anahtar olarak kullanılır. */
    surum: durum.surum,
    degistir(islem: (t: T) => void) {
      setDurum(d => {
        const taslak = structuredClone(d.taslak)
        islem(taslak)
        return { ...d, taslak, kaydedildi: false }
      })
    },
    kaydet() {
      if (document.querySelector('input.hatali')) {
        alert('Kırmızı işaretli hatalı girişler var. Düzeltin ya da boşaltın, sonra kaydedin.')
        return
      }
      yaz(structuredClone(durum.taslak))
      setDurum(d => ({ ...d, kaydedildi: true }))
    },
    vazgec() {
      setDurum(d => ({ ...d, taslak: structuredClone(kayitli), surum: d.surum + 1, kaydedildi: false }))
    },
  }
}

export function KaydetCubugu(p: { degisti: boolean; kaydedildi: boolean; kaydet: () => void; vazgec: () => void }) {
  return (
    <div className="satir kaydet-cubugu">
      <button className="kaydet" onClick={p.kaydet}>Kaydet</button>
      <button onClick={p.vazgec} disabled={!p.degisti}>Değişiklikleri geri al</button>
      <span role="status" className={p.degisti ? 'uyari' : 'tamam'}>
        {p.degisti ? 'Kaydedilmemiş değişiklik var' : p.kaydedildi ? '✓ Kaydedildi' : ''}
      </span>
    </div>
  )
}
