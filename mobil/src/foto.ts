// Öğrenci fotoğrafı: kullanıcının çerçeveye aldığı bölüm vesikalık oranında küçültülür; veri içinde saklanacak kadar ufaktır.
export const EN = 240
export const BOY = 310

/** Kaynak resimdeki bölüm, resmin kendi pikselleriyle (yön bilgisi uygulanmış hâlde). */
export interface Bolum { x: number; y: number; en: number; boy: number }

export async function fotoKes(dosya: Blob, b: Bolum): Promise<string> {
  // Telefon fotoğrafının yön bilgisi uygulanır; ekrandaki görüntüyle aynı yönde kesilir
  const resim = await createImageBitmap(dosya, { imageOrientation: 'from-image' })
  const tuval = document.createElement('canvas')
  tuval.width = EN
  tuval.height = BOY
  const cizim = tuval.getContext('2d')!
  cizim.imageSmoothingQuality = 'high'
  cizim.drawImage(resim, b.x, b.y, b.en, b.boy, 0, 0, EN, BOY)
  resim.close()
  return tuval.toDataURL('image/jpeg', 0.8)
}
