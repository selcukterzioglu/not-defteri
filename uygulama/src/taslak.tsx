// Giriş ekranlarındaki değişiklikler "Kaydet"e basılana kadar taslakta durur.
import { bilgiVer, onayIste } from './ileti'
import { useEffect, useId, useState } from 'react'

const kaydedilmemis = new Set<string>()

export const kaydedilmemisVar = () => kaydedilmemis.size > 0

/** Ekrandan ayrılmadan önce çağrılır. */
export const ayrilabilir = async () =>
  kaydedilmemis.size === 0 || onayIste('Kaydedilmemiş değişiklikler var. Kaydetmeden devam edilsin mi?', { evet: 'Kaydetmeden devam et', tehlike: true })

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
        bilgiVer('Kırmızı işaretli hatalı girişler var. Düzeltin ya da boşaltın, sonra kaydedin.')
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
