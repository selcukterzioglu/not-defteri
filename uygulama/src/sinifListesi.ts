// PDF'den sınıf listesi: masaüstü ve Android'de ortak okuma ve aktarma. Dosya cihazda okunur.
import { yeniId, type Ogrenci, type Sinif } from './model'

export interface BulunanSinif { ad: string; beklenen?: number; ogrenciler: { no: number; ad: string; foto?: string }[] }

/** Fotoğraflı liste ise fotoğraflarıyla, değilse düz liste olarak okur (yalnız tarayıcıda). */
export async function pdfSiniflari(veri: Uint8Array): Promise<BulunanSinif[]> {
  // PDF kitaplığı yalnız gerektiğinde yüklenir; pdfYukle arka plan işçisini de tanımlar
  const { pdfSatirlari } = await import('./pdfYukle')
  const { fotoListeCoz, pdfFotolari, pdfFotoSayfalari } = await import('./pdfFoto')
  // pdf.js verilen diziyi tüketir: her okumaya kopyası verilir
  const fotolu = fotoListeCoz(await pdfFotoSayfalari(veri.slice()))
  if (fotolu.some(s => s.ogrenciler.some(o => o.kutu))) {
    const fotolar = await pdfFotolari(veri.slice(), fotolu.flatMap(s => s.ogrenciler))
    let i = 0
    return fotolu.map(s => ({ ad: s.ad, ogrenciler: s.ogrenciler.map(o => ({ no: o.no, ad: o.ad, foto: fotolar[i++] })) }))
  }
  const { pdfListeCoz } = await import('./pdfListe')
  return pdfListeCoz(await pdfSatirlari(veri.slice())).filter(s => s.ogrenciler.length)
}

/**
 * Listeyi sınıfa işler: numarası eşleşenin adı güncellenir, olmayan eklenir, kimse silinmez.
 * Mevcut fotoğraf yalnız `fotoDegissin` ise listedekiyle değiştirilir.
 */
export function listeyiIsle(sinif: Sinif, liste: BulunanSinif['ogrenciler'], fotoDegissin: boolean) {
  for (const p of liste) {
    let o = sinif.ogrenciler.find(x => x.no === p.no)
    if (o) o.ad = p.ad
    else sinif.ogrenciler.push((o = { id: yeniId(), no: p.no, ad: p.ad }))
    if (p.foto && (!o.foto || fotoDegissin)) o.foto = p.foto
  }
  sinif.ogrenciler.sort((a, b) => a.no - b.no)
}

/**
 * Resimli listedeki fotoğrafları sınıftaki öğrencilerle okul numarasından eşler.
 * Öğrenci eklemez, ada dokunmaz.
 */
export function fotoEslestir(ogrenciler: Ogrenci[], liste: BulunanSinif['ogrenciler']) {
  const fotolar = new Map(liste.flatMap(p => (p.foto ? [[p.no, p.foto] as const] : [])))
  const eslesen = ogrenciler.filter(o => fotolar.has(o.no))
  return {
    fotolar,
    eklenecek: eslesen.filter(o => !o.foto),
    degisecek: eslesen.filter(o => o.foto && o.foto !== fotolar.get(o.no)),
    /** Sınıfta olup listede fotoğrafı bulunmayanlar (ayrılanlar sayılmaz). */
    bulunamayan: ogrenciler.filter(o => !o.ayrildi && !fotolar.has(o.no)),
    /** Listede olup sınıfta numarası olmayanlar. */
    fazla: liste.filter(p => !ogrenciler.some(o => o.no === p.no)),
  }
}
