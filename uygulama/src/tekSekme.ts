// Uygulama aynı anda tek sekmede çalışır: iki sekme birbirinin kaydını ezmesin.
// Tarayıcının kilidi sekme kapanınca ya da çökünce kendiliğinden bırakılır.
const AD = 'not-defteri-tek-sekme'

export type SekmeDurumu = 'bakiliyor' | 'acik' | 'baska'

/**
 * Kilit boşsa alır, başkasındaysa 'baska' bildirir. Sırada beklemez: açık sekme yenilenince
 * yerini bekleyen sekmeye kaptırmasın. Dönen işlev kilidi bırakır.
 */
export function sekmeKilidi(kilitler: LockManager | undefined, bildir: (d: SekmeDurumu) => void) {
  let birak = () => {}
  // Kilit desteği yoksa (ör. şifresiz ağ adresi) uygulama engellenmez
  if (!kilitler) {
    bildir('acik')
    return () => birak()
  }
  const tut = () => {
    bildir('acik')
    return new Promise<void>(coz => void (birak = coz))
  }
  kilitler.request(AD, { ifAvailable: true }, kilit => {
    if (kilit) return tut()
    bildir('baska')
  }).catch(() => bildir('acik'))
  return () => birak()
}
