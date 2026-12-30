/** D: devamsız (puan yoksa 0 sayılır) · R: raporlu · İ: izinli · F: faaliyette · -: not yok (son dördü ortalamaya katılmaz) */
export type Kod = 'D' | 'R' | 'İ' | 'F' | '-'
export type Deger = number | Kod

/** ayrildi: okuldan ya da sınıftan ayrılış tarihi (yyyy-aa-gg); doluysa öğrenciye giriş yapılmaz. */
/** Öğrenci profilindeki tarihli not. */
/** tur: etiketlerden önceki kayıtlarda notun türü. */
export interface Gozlem { id: string; tarih: string; metin: string; etiketler?: string[]; tur?: 'not' | 'ders' | 'disiplin' }
/** foto: küçültülmüş JPEG (data: adresi). */
export interface Ogrenci {
  id: string; no: number; ad: string; ayrildi?: string; foto?: string; gozlemler?: Gozlem[]
  /** BEP (kaynaştırma) öğrencisi: kazanım bazlı yazılılarda sınıftan ayrı sorular cevaplar. */
  bep?: boolean
}
export interface Sinif { id: string; yil: string; ad: string; ogrenciler: Ogrenci[] }
/** donem: açılmış son dönem; 0 ise yıl açılmış ama henüz dönem açılmamıştır. */
export interface Yil {
  ad: string
  donem: 0 | 1 | 2
  takvim?: Takvim
  /** İdari tatil günleri; tüm derslerde geçerlidir. */
  idari?: IdariTatil[]
  /** Koordinatörlükte haftalık işletme ziyaretleri. */
  ziyaretler?: Ziyaret[]
}
/** gun: 1 Pazartesi … 7 Pazar; saatler ss:dd. */
export interface Ziyaret { id: string; isletme: string; gun: number; bas: string; bit: string }
export interface Koordinatorluk {
  /** Öğretmenin koordinatörlük görevi yok: menü gizlenir, girilenler saklanır. */
  gorevYok?: boolean
  mudurYrd?: string
  /** "ay-hafta" (ör. "11-1") → yapılacak iş; okulun yıllık planından yüklenir. */
  plan?: Record<string, string>
  /** Aylık formda elle değiştirilen "Yaptığı İş" yazıları: bloğun ilk tarihi → yazı. */
  duzeltmeler?: Record<string, string>
}
export interface IdariTatil { tarih: string; aciklama?: string }
export interface Aralik { bas: string; bit: string }
/** Dönemlerin ve isteğe bağlı ara tatillerin tarihleri. */
export interface Takvim { d1: Aralik; d2: Aralik; ara1?: Aralik; ara2?: Aralik }
export interface Olcut { id: string; ad: string; puan: number }
export type Grup = 1 | 2
/** olcutler boşsa temrine doğrudan 100 üzerinden puan girilir. */
export interface Temrin {
  id: string; ad: string; tarih: string; grup: Grup; olcutler: Olcut[]
  /** Açıksa not ekranında toplam puan yazılır, ölçütlere ağırlıklarıyla dağıtılır (ölçütler sonradan elle değiştirilebilir). */
  toplamdanDagit?: boolean
}
/** Temrinde ayrıca DY: deney yapmadı (puan yoksa 0 sayılır). */
export type TemrinKodu = Kod | 'DY'
export interface TemrinKaydi { kod?: TemrinKodu; puan?: number; olcut?: Record<string, number> }

export interface OgrenciNotu {
  y1?: Deger
  y2?: Deger
  /** Bu dersten proje alan öğrenci; proje yalnız 2. dönemde görünür ve hesaba katılır. */
  projeAldi?: boolean
  proje?: Deger
  projeGorevi?: string
  /** 2. dönemde, 1. dönem kaydından not gelmiyorsa elle girilen 1. dönem notu. */
  birinciDonem?: number
}

/** Ölçüt ölçüt puan girilen çizelge. */
export interface Cizelge {
  olcutler: Olcut[]
  /** ogrenciId → olcutId → puan */
  puanlar: Record<string, Record<string, number>>
  /** ogrenciId → performansta D, R ya da İ; yazılı sorularında yalnız G (sınava girmedi) */
  kodlar?: Record<string, Kod | 'G'>
  /** Yalnız yazılıda: BEP öğrencilerinin soruları. Puanları da puanlar içindedir (soru kimlikleri ayrıdır). */
  bepOlcutler?: Olcut[]
}
export type PerfTuru = 'dersIci' | 'uygulama'
export interface PerfCizelge extends Cizelge {
  /** Toplamın yazılacağı performans notu. */
  hedef: 'p1' | 'p2'
  /** Açıksa Toplam sütununa puan yazılır, ölçütlere ağırlıklarıyla dağıtılır. */
  toplamdanDagit?: boolean
}
export type Yazili = 'y1' | 'y2'

/** Devamsızlık ve malzeme çizelgesinde kullanılan işaret. */
export interface DevamKodu { harf: string; ad: string }

/** Ders ayarlarından kapatılabilen sekmeler; Notlar ve Performans her derste vardır. */
export type SecmeliSekme = 'devam' | 'temrinler' | 'temizlik' | 'kontrol'

/** Öğretmenin eklediği kontrol çizelgesi: öğrenci başına tek onay ya da metin. */
export interface KontrolCizelgesi {
  id: string
  ad: string
  tur: 'onay' | 'metin'
  /** ogrenciId → onayda true, metinde yazılan */
  degerler: Record<string, true | string>
}

export interface Ders {
  id: string
  yil: string
  donem: 1 | 2
  sinifId: string
  ad: string
  temrinler: Temrin[]
  performans?: Partial<Record<PerfTuru, PerfCizelge>>
  /** Kazanım bazlı girilen yazılılar. Her ölçüt bir sorudur; adı öğrenme çıktısıdır. */
  sinavlar?: Partial<Record<Yazili, Cizelge>>
  /** Ders öğretmenden alınmış: geri verilene kadar tüm girişler kilitli. */
  bendeDegil?: boolean
  /** Bu derste izlenen yıllık plan. */
  planId?: string
  /** Dersin haftalık günü: 1 Pazartesi … 7 Pazar. */
  gun?: number
  /** Ders programı değişiklikleri: tarihten itibaren yeni gün. */
  gunDegisimleri?: { tarih: string; gun: number }[]
  /** tarih (yyyy-aa-gg) → ogrenciId → işaretler. Kaydı olan her tarih ders günüdür. */
  devam?: Record<string, Record<string, string[]>>
  /** Temizlik çizelgesi; yapısı devamsızlıkla aynıdır. */
  temizlik?: Record<string, Record<string, string[]>>
  /** Mesleki Eğitim Merkezi dersi: yalnız 2 yazılı ve 2 performans; temrin ve proje yoktur. */
  mesem?: boolean
  /** Kültür dersi: temrin ve temizlik yoktur. */
  kultur?: boolean
  /** Meslek dersine birlikte giren 2. ve 3. öğretmen; çıktıların imza alanında yer alır. */
  digerOgretmenler?: string[]
  /** Bu derste kullanılmayan sekmeler. */
  kapali?: SecmeliSekme[]
  kontroller?: KontrolCizelgesi[]
  /** Derste ikinci bir uygulama notu var mı. */
  ikiUygulama?: boolean
  /** ogrenciId → notlar */
  notlar: Record<string, OgrenciNotu>
  /** temrinId → ogrenciId → kayıt */
  kayitlar: Record<string, Record<string, TemrinKaydi>>
}

/** tarih: haftanın pazartesisi. h: her sütunun yazısı, planın metinler listesindeki sırasıyla. */
/** birim: ders bilgi formundan hazırlanan planda satırın öğrenme birimi. */
export interface PlanSatiri { tarih?: string; tatil?: string; saat?: string; h: number[]; birim?: number }
export interface Kazanim { ad: string; alt: string[] }
export interface OgrenmeBirimi {
  /** Süre tablosunda yazan kazanım sayısı (eski tip form). */
  kazanimSayisi?: number
  ad: string
  /** Ders saati (yüz yüze); haftalara bu dağıtılır. */
  saat: number
  /** Öğrencinin kendi çalışmasıyla birlikte toplam süre. */
  toplamSaat: number
  cikti: string
  /** Süreç bileşenleri ve altlarındaki açıklamalar. */
  kazanimlar: Kazanim[]
  icerik: string[]
  uygulama: string
  temrinler: string[]
  bilesenler: string[]
}
/** MEB ders bilgi formundan okunanlar. */
export interface DersBilgi {
  /** TYMM uygulanmayan derslerin eski tip formu: kazanım ve konu listesi. */
  klasik?: boolean
  /** Süre tablosunun TOPLAM satırında yazan ders saati. */
  formToplami?: number
  /** Eski tip formda planda ve günlük planda kullanılan öğretim yöntemleri ve araç gereç. */
  yontem?: string
  arac?: string
  ad: string
  sinif: string
  haftalikSaat: number
  amac: string
  egilimler: string[]
  sdb: string[]
  degerler: string[]
  okuryazarlik: string[]
  disiplinler: string
  beceriler: string[]
  olcme: string
  kabuller: string
  onDegerlendirme: string
  kopru: string
  ortam: string
  birimler: OgrenmeBirimi[]
}
/** Dosyadan yüklenen ünitelendirilmiş yıllık plan. */
export interface YillikPlan {
  id: string
  yil: string
  ad: string
  dosya: string
  /** Dosyadaki sütun başlıkları. */
  sutunlar: string[]
  /** Haftalarda yinelenen yazılar bir kez saklanır. */
  metinler: string[]
  satirlar: PlanSatiri[]
  /** Ders bilgi formundan hazırlanan planlarda; günlük plan bundan çıkar. */
  kaynak?: { bilgi: DersBilgi; alan: string; kod: string; dal?: string }
}

/** Proje türünün adı; türleri ve ölçütlerini öğretmen belirler. */
export type ProjeTuru = string
/** Konu havuzundaki bir proje konusu. */
export interface ProjeKonusu {
  id: string
  /** Konunun ait olduğu ders (havuzdaki adıyla). */
  ders: string
  birim: string
  konu: string
  /** Yapılacak çalışma. */
  calisma: string
  /** Teslim edilecek ürün. */
  urun: string
  zorluk?: string
}
/** Değerlendirme ölçütü; tavsiye kılavuzda öğrenciye yazılır. */
export interface ProjeOlcutu { ad: string; puan: number; tavsiye?: string }
export interface ProjeTurTanimi { ad: string; olcutler: ProjeOlcutu[] }
/** not: kontrolde görülenler. */
export interface ProjeKontrolu { tarih: string; yapildi?: boolean; not?: string }
/** Bir öğrenciye bir dersten verilen proje. Dönem kilidine takılmaması için derslerin dışında tutulur. */
export interface Proje {
  id: string
  /** Projenin verildiği ders; puan bu dersin 2. döneminin proje notuna yazılır. */
  dersId: string
  ogrenciId: string
  tur: ProjeTuru
  birim: string
  konu: string
  calisma: string
  urun: string
  verilis: string
  kontrol1: ProjeKontrolu
  kontrol2: ProjeKontrolu
  sonTeslim: string
  /** Teslim alındığı tarih. */
  teslim?: string
  /** Proje verildiğindeki ölçütler; havuz sonradan değişse de puanlar bunlara aittir. */
  olcutler?: ProjeOlcutu[]
  /** Ölçüt sırasıyla puanlar; hepsi girilince toplam proje notu olur. */
  puanlar?: (number | null)[]
}

export interface Ayarlar { okul: string; ogretmen: string; mudur: string }
export interface Veri { projeler?: Proje[]; projeHavuzu?: ProjeKonusu[]; /** Öğretmen değiştirdiyse proje türleri; yoksa örnek türler kullanılır. */ projeTurleri?: ProjeTurTanimi[]; /** Öğretmenin öğrenci notları için tanımladığı etiketler. */ etiketler?: string[]; planlar?: YillikPlan[]; koordinatorluk?: Koordinatorluk; temizlikKodlari?: DevamKodu[]; devamKodlari?: DevamKodu[]; ayarlar: Ayarlar; yillar: Yil[]; siniflar: Sinif[]; dersler: Ders[] }

export const bosVeri = (): Veri => ({ ayarlar: { okul: '', ogretmen: '', mudur: '' }, yillar: [], siniflar: [], dersler: [] })
export const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
