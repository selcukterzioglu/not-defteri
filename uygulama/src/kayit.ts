// Değişiklikler sırayla yazılır; yazma sürerken gelenlerden yalnız sonuncusu yazılır.

export interface KayitDurumu { bekliyor: boolean; hata: boolean }

export function kaydedici<T>(yaz: (veri: T) => Promise<void>, bildir: (d: KayitDurumu) => void) {
  let sirada: { veri: T } | undefined
  let calisan: Promise<void> | undefined
  let hata = false
  async function bosalt() {
    while (sirada) {
      const { veri } = sirada
      sirada = undefined
      try {
        await yaz(veri)
        hata = false
      } catch (e) {
        console.error(e)
        hata = true
      }
    }
    calisan = undefined
    bildir({ bekliyor: false, hata })
  }
  return {
    ekle(veri: T) {
      sirada = { veri }
      bildir({ bekliyor: true, hata })
      calisan ??= Promise.resolve().then(bosalt)
    },
    /** Bekleyen yazmalar bitince döner; true ise son yazma başarılıdır. */
    async bitir() {
      await calisan
      return !hata
    },
  }
}
