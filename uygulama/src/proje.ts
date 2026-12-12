// Öğrenci proje görevleri: ölçütler, yönergeler, durum ve 2. dönem proje notuna aktarım.
import { birinciDonemDersi, kilitliMi } from './hesap'
import type { Ders, Proje, ProjeOlcutu, ProjeTurTanimi, ProjeTuru, Veri } from './model'
import { arsivde } from './yil'

/** Excel'deki dört tür; öğretmen değiştirmediği sürece bunlar kullanılır. */
export const TURLER: ProjeTuru[] = ['Uygulamalı', 'Sözel', 'Bilgisayarla Uygulamalı', 'Çizim']

/** 12 ölçütün azami puanı; toplamı 100'dür. */
export const PUANLAR = [10, 5, 10, 15, 5, 10, 5, 10, 10, 10, 5, 5]

const SON_OLCUT = 'Projenin Zamanında Teslim Edilmesi'

export const OLCUTLER: Record<ProjeTuru, string[]> = {
  'Uygulamalı': [
    'Proje Hazırlama, Plana Yayma ve Gerekli Bilgi Doküman, Araç-Gereç Toplanması',
    'Kendisini Geliştirmek Amacı İle Projeyi Bizzat Yapması',
    'Öğretmen ve Kaynak Kişiler İle İletişim Kurması',
    'Baskı Devrenin Basılması / Temel Uygulama Adımlarının Gerçekleştirilmesi',
    'Devrenin Düzgün Montajı ve Düzgün Lehimleme',
    'Devrenin İstenilen Özellikte Çalışması',
    'Devrenin / Tasarımın Kutulanması veya Fiziksel Korunması',
    'Çizimlerin Teknik Resim ve Ders Kurallarına Uygun Yapılması',
    'Projenin Özenle Yapılması, Tertip, Temizlik ve Estetik Görüntüsü',
    'İş Sağlığı ve Güvenliği (İSG) Kurallarına Uygun Çalışılması',
    'Takım Çalışmasına Uyum Sağlanması ve Görev Paylaşımı',
    SON_OLCUT,
  ],
  'Sözel': [
    'Araştırma Planı Yapma, Kaynak Taraması ve Bilgi Toplama Başarısı',
    'Konuyu Özgün İfadelerle, Alıntı Sınırlarına Uyarak Bizzat Hazırlaması',
    'Öğretmen ve Kaynak Kişiler İle Yeterli İletişim Kurması',
    'Araştırma Kapsamının Yeterliliği ve Konunun Kavranması',
    'Raporun / Sunumun Akıcılığı ve Anlam Bütünlüğü',
    'Araştırma Sorularına Doğru ve Kapsamlı Cevap Verilmesi',
    'Dosya Kapak, Sayfa Düzeni ve Görsel Materyal Kullanımı',
    'Yazım Kuralları, Dil Bilgisi ve Teknik İfade Düzgünlüğü',
    'Dosyanın/Sunumun Özenle Hazırlanması ve Estetik Görünümü',
    'Bilimsel Etik Kurallarına ve Kaynakça Gösterimine Uyum (İntihal Yapmama)',
    'Bireysel Sorumluluk veya Takım Çalışmasına Uyum Sağlanması',
    SON_OLCUT,
  ],
  'Bilgisayarla Uygulamalı': [
    'Simülasyon/Yazılım Planı Yapma ve Gerekli Kütüphane/Araçların Toplanması',
    'Hazır Şablon Yerine Tasarımı ve Kodlamayı Bizzat Kendi Yapması',
    'Öğretmen ve Kaynak Kişiler İle Yeterli İletişim Kurması',
    'Devre Tasarımının/Algoritmanın Yazılımda Eksiksiz Kurulması',
    'Komponent, Kılıf (Footprint) veya Parametre Seçimlerinin Doğruluğu',
    'Simülasyonun/Yazılımın İstenilen Özellikte Hatasız Çalışması',
    'Dosya/Klasör Düzeni ve Dijital Verilerin Doğru Kaydedilmesi',
    'Çizim, Şema ve Tasarım Kurallarına (DRC/ERC vb.) Uygunluk',
    'Arayüzün/Şemanın Özenle Hazırlanması, Anlaşılırlık ve Estetik',
    'Bilgisayar/Laboratuvar Kurallarına ve Veri Güvenliğine Uygun Çalışılması',
    'Takım Çalışmasına Uyum Sağlanması ve Görev Paylaşımı',
    SON_OLCUT,
  ],
  'Çizim': [
    'Çizim Planı Yapma ve Gerekli Araç-Gereç (Kağıt, Kalem, Şablon) Hazırlığı',
    'Çizimi Fotokopi/Kopya Olmadan Bizzat Kendisinin Yapması',
    'Öğretmen ve Kaynak Kişiler İle İletişim Kurması',
    'Görünüş Çıkarma, Kesit Alma veya Temel Çizim İşleminin Başarısı',
    'Ölçülendirme, Çizgi Kalınlıkları ve Sembollerin Doğru Kullanımı',
    'Çizimin Teknik Olarak Doğruluğu ve İstenen Parçayı İfade Etmesi',
    'Antet (Yazı Alanı) Hazırlanması ve Dosyalama İşlemleri',
    'Teknik Resim Yazı Kurallarına ve Çizim Standartlarına Uygunluk',
    'Paftanın Özenle Hazırlanması, Kağıt Temizliği ve Estetik Görünümü',
    'Ergonomik Çizim Kuralları ve Çizim Aletlerini Güvenli/Doğru Kullanma',
    'Bireysel Sorumluluk ve Atölye Çalışma Kurallarına Uyum',
    SON_OLCUT,
  ],
}

/** Kılavuzda her ölçütün yanındaki öğrenci tavsiyesi. */
export const TAVSIYELER = [
  'İşe başlamadan önce mutlaka bir plan yapın ve gerekli tüm hazırlıkları/malzemeleri tamamlayın.',
  'Projeyi başkasından hazır almayın veya kopyalamayın, bizzat kendiniz tasarlayın/yazın.',
  'Projenin her aşamasında ders öğretmeninizle düzenli iletişim kurarak geri bildirim alın.',
  'Projenin ana gövdesini (tasarım, çizim, araştırma veya devre) eksiksiz ve kurallara uygun tamamlayın.',
  'İnce işçiliğe, montaja, anlatım akıcılığına veya detaylara özen gösterin.',
  'Projenin sizden beklenen temel işlevi yerine getirdiğinden veya sorunu çözdüğünden emin olun.',
  'Projenizi dış etkenlerden koruyacak kapak, kutu veya uygun dosyalama formatını hazırlayın.',
  'Çalışmanızın teknik standartlara, dil bilgisi kurallarına ve dersin özel şartlarına uygunluğunu kontrol edin.',
  'Temizliğe, genel düzene ve estetik görünüme (pafta, rapor veya ürün) maksimum dikkat edin.',
  'Çalışırken iş güvenliği, laboratuvar veya etik (intihal) kurallarını asla ihlal etmeyin.',
  'Size verilen sorumluluğu eksiksiz yapın, grup çalışmasıysa arkadaşlarınıza uyum sağlayın.',
  'Projenizi mutlaka ara kontrol tarihlerinde gösterin ve son teslim tarihini kesinlikle geçirmeyin.',
]

/** Excel'deki kriter havuzu: örnek şablon ve başlangıç değerleri. */
export const VARSAYILAN_TURLER: ProjeTurTanimi[] = TURLER.map(ad =>
  ({ ad, olcutler: OLCUTLER[ad].map((o, i) => ({ ad: o, puan: PUANLAR[i], tavsiye: TAVSIYELER[i] })) }))

/** Örnek türün ölçütleri; öğretmenin kendi türünde uygulamalı örneği kullanılır. */
export const varsayilanOlcutler = (tur: ProjeTuru) => (VARSAYILAN_TURLER.find(x => x.ad === tur) ?? VARSAYILAN_TURLER[0]).olcutler

export const turListesi = (veri: Pick<Veri, 'projeTurleri'>) => veri.projeTurleri ?? VARSAYILAN_TURLER

/** Yeni verilecek projede kullanılacak ölçütler. */
export const turOlcutleri = (veri: Pick<Veri, 'projeTurleri'>, tur: ProjeTuru) =>
  turListesi(veri).find(x => x.ad === tur)?.olcutler ?? varsayilanOlcutler(tur)

/** Verilmiş projenin ölçütleri. */
export const olcutleri = (p: Pick<Proje, 'tur' | 'olcutler'>) => p.olcutler ?? varsayilanOlcutler(p.tur)

export const puanToplami = (olcutler: ProjeOlcutu[]) => olcutler.reduce((t, o) => t + o.puan, 0)

/** Puanlar iki listede de aynı ölçütlere karşılık geliyor mu. */
export const ayniOlcutler = (a: ProjeOlcutu[], b: ProjeOlcutu[]) =>
  a.length === b.length && a.every((o, i) => o.ad === b[i].ad && o.puan === b[i].puan && (o.tavsiye ?? '') === (b[i].tavsiye ?? ''))

/** Proje notu 100 üzerinden olduğundan puanların toplamı 100 olmalıdır. */
export function olcutHatasi(olcutler: ProjeOlcutu[]) {
  if (!olcutler.length) return 'en az bir ölçüt olmalı'
  if (olcutler.some(o => !o.ad.trim())) return 'adı boş ölçüt var'
  if (olcutler.some(o => !Number.isInteger(o.puan) || o.puan < 1)) return 'puanlar 1 ya da daha büyük tam sayı olmalı'
  const t = puanToplami(olcutler)
  return t === 100 ? '' : `puanların toplamı ${t}; 100 olmalı`
}

export function turHatasi(turler: ProjeTurTanimi[]) {
  if (!turler.length) return 'en az bir proje türü olmalı'
  const adlar = turler.map(x => x.ad.trim().toLocaleLowerCase('tr'))
  if (adlar.some(a => !a)) return 'adı boş proje türü var'
  if (new Set(adlar).size !== adlar.length) return 'aynı adlı iki proje türü var'
  for (const x of turler) if (olcutHatasi(x.olcutler)) return `${x.ad}: ${olcutHatasi(x.olcutler)}`
  return ''
}

/** Kılavuzdaki dört adımlı hazırlama yönergesi. */
export function yonerge({ tur, konu, calisma, urun }: Pick<Proje, 'tur' | 'konu' | 'calisma' | 'urun'>): [string, string][] {
  if (tur === 'Sözel') return [
    ['Literatür taraması ve planlama', `"${konu}" konusu hakkında güvenilir kaynaklardan (kitap, makale, teknik dergiler) kapsamlı bir araştırma yapın. Topladığınız bilgileri not alın ve bir içindekiler planı oluşturun.`],
    ['İçerik oluşturma', `Göreviniz olan "${calisma}" çalışmasını kendi cümlelerinizle, kopyala-yapıştır yapmadan (intihal kurallarına dikkat ederek) ayrıntılı biçimde yazın.`],
    ['Düzenleme ve görselleştirme', 'Raporunuza konuyu destekleyen teknik görseller, şemalar ve tablolar ekleyin. Kapak sayfası, içindekiler ve kaynakça bölümlerini oluşturun.'],
    ['Teslim süreci', `Hazırladığınız araştırmayı teknik yazım kurallarına uygun olarak, sizden istenen "${urun}" biçiminde dosyalayıp teslim edin.`],
  ]
  if (tur === 'Bilgisayarla Uygulamalı') return [
    ['Yazılım / simülasyon hazırlığı', `"${konu}" konusu için kullanılacak bilgisayar programını (Proteus, AutoCAD, IDE vb.) açın, uygun bir proje dizini oluşturup dosyanızı kaydedin.`],
    ['Tasarım ve kodlama', `Sizden istenen "${calisma}" çalışmasında devrenizi / algoritmanızı bizzat kurun veya kodlayın. Hazır şablon kullanmayın.`],
    ['Hata ayıklama (test)', 'Simülasyonu veya yazılımı çalıştırın. Varsa DRC, ERC veya derleme hatalarını giderip sistemin kararlı çalıştığından emin olun.'],
    ['Çıktı ve teslim', `Projenin çalışan hallerini ekran görüntüsü, video veya proje dosyası olarak klasörleyin ve "${urun}" biçiminde dijital ya da basılı teslim edin.`],
  ]
  if (tur === 'Çizim') return [
    ['Araç gereç hazırlığı', `"${konu}" konusu için uygun resim kâğıdını masaya bağlayın. T cetveli, gönye, pergel ve uygun kalınlıktaki kalemlerinizi (ör. 0,5 ve 0,7) hazır edin.`],
    ['Çizim işlemi', `Sizden beklenen "${calisma}" çalışmasını teknik resim kurallarına, çizgi kalınlıklarına ve standartlara uyarak, kopya çekmeden bizzat çizin.`],
    ['Ölçülendirme ve antet', 'Çizimin üzerine standartlara uygun ölçülendirmeleri ekleyin. Kâğıdın antet kısmını teknik resim norm yazısıyla eksiksiz doldurun.'],
    ['Kontrol ve teslim', `Kâğıt temizliğine ve estetiğine dikkat edin. Çiziminizi buruşturmadan, katlama kurallarına uygun olarak "${urun}" biçiminde teslim edin.`],
  ]
  if (tur === 'Uygulamalı') return [
    ['Hazırlık ve güvenlik', `"${konu}" konusu için atölye önlüğünüzü giyin ve İSG kurallarına uygun çalışma ortamınızı hazırlayın. Gerekli avadanlık ve malzemeleri (havya, multimetre vb.) eksiksiz temin edin.`],
    ['İşlem basamakları', `Göreviniz olan "${calisma}" çalışmasını adım adım, teknik kurallara ve devrenin işleyişine uygun olarak gerçekleştirin.`],
    ['Test ve kontrol', 'Yaptığınız bağlantıları ve montajı öğretmeninize göstermeden önce son bir kez kendiniz test edin (kısa devre, soğuk lehim kontrolü vb.).'],
    ['Raporlama ve teslim', `Çalışmanızı hasar görmeyecek şekilde koruyun ve sizden istenen "${urun}" biçiminde zamanında teslim edin.`],
  ]
  // Öğretmenin eklediği türlerde genel yönerge
  return [
    ['Planlama', `"${konu}" konusu için ne yapacağınızı, hangi kaynak ve malzemelere ihtiyacınız olacağını planlayın.`],
    ['Çalışma', `Göreviniz olan "${calisma}" çalışmasını adım adım ve bizzat kendiniz yapın.`],
    ['Kontrol', 'Kontrol tarihlerinde çalışmanızı öğretmeninize gösterin, eksiklerinizi tamamlayın.'],
    ['Teslim', `Sizden istenen "${urun}" biçiminde zamanında teslim edin.`],
  ]
}

/** Konunun dersine göre önerilen proje türü; öğretmen değiştirebilir. */
export function turOnerisi(dersAdi: string, adlar: ProjeTuru[] = TURLER): ProjeTuru {
  const ad = dersAdi.toLocaleLowerCase('tr')
  const oneri = ad.includes('resim') || ad.includes('çizim') ? 'Çizim' : ad.includes('bilgisayar') ? 'Bilgisayarla Uygulamalı' : 'Uygulamalı'
  return adlar.includes(oneri) ? oneri : adlar[0]
}

/** Bütün ölçütler girilmeden proje notu oluşmaz. */
export function toplam(p: Pick<Proje, 'tur' | 'olcutler' | 'puanlar'>): number | null {
  const puanlar = olcutleri(p).map((_, i) => p.puanlar?.[i])
  return puanlar.every(x => typeof x === 'number') ? (puanlar as number[]).reduce((t, x) => t + x, 0) : null
}

export type ProjeDurumu = 'notlu' | 'teslim' | 'gecikti' | 'kontrol' | 'suruyor'
export const DURUMLAR: Record<ProjeDurumu, string> = {
  notlu: 'Notlandı', teslim: 'Teslim alındı', gecikti: 'Teslim gecikti', kontrol: 'Kontrol bekliyor', suruyor: 'Sürüyor',
}

export function durum(p: Proje, gun: string): ProjeDurumu {
  if (toplam(p) !== null) return 'notlu'
  if (p.teslim) return 'teslim'
  if (p.sonTeslim && p.sonTeslim < gun) return 'gecikti'
  return [p.kontrol1, p.kontrol2].some(k => k.tarih && k.tarih <= gun && !k.yapildi) ? 'kontrol' : 'suruyor'
}

/** Puanın yazılacağı 2. dönem dersi; 2. dönem henüz açılmadıysa yoktur. */
export function notDersi(dersler: Ders[], p: Pick<Proje, 'dersId'>): Ders | undefined {
  const d = dersler.find(x => x.id === p.dersId)
  if (!d || d.donem === 2) return d
  return dersler.find(x => birinciDonemDersi([d], x))
}

/** Projenin şu an bağlı olduğu ders: 2. dönem açıldıysa oradaki, yoksa verildiği ders. */
export const projeDersi = (dersler: Ders[], p: Pick<Proje, 'dersId'>) => notDersi(dersler, p) ?? dersler.find(x => x.id === p.dersId)

/** Proje verilebilecek dersler: güncel yılın, MESEM olmayan ve değiştirilebilen dersleri. */
export const projeDersleri = (veri: Veri) => veri.dersler.filter(d => !d.mesem && !arsivde(veri, d) && !kilitliMi(veri.dersler, d))

/** Notlar ekranında proje sütunları kilitlenecek öğrenciler. */
export const projeliOgrenciler = (veri: Veri, ders: Ders) =>
  new Set((veri.projeler ?? []).filter(p => notDersi(veri.dersler, p)?.id === ders.id).map(p => p.ogrenciId))

/**
 * Her değişiklikten sonra çalışır: silinen projenin izini kaldırır, sahipsiz kalanları atar,
 * kalanları 2. dönem dersinin proje alanlarına yazar.
 */
export function projeleriNotlara(eski: Veri, yeni: Veri) {
  const oncekiler = new Map((eski.projeler ?? []).map(p => [p.id, p]))
  if (!yeni.projeler && !oncekiler.size) return
  yeni.projeler = (yeni.projeler ?? []).filter(p => {
    const d = yeni.dersler.find(x => x.id === p.dersId)
    return !!d && !!yeni.siniflar.find(s => s.id === d.sinifId)?.ogrenciler.some(o => o.id === p.ogrenciId)
  })
  const kalanlar = new Set(yeni.projeler.map(p => p.id))
  for (const p of oncekiler.values()) {
    if (kalanlar.has(p.id)) continue
    const d = notDersi(yeni.dersler, p)
    const n = d?.notlar[p.ogrenciId]
    if (!d || !n) continue
    delete n.projeAldi
    delete n.projeGorevi
    delete n.proje
    if (!Object.keys(n).length) delete d.notlar[p.ogrenciId]
  }
  for (const p of yeni.projeler) {
    const d = notDersi(yeni.dersler, p)
    if (!d) continue
    const n = (d.notlar[p.ogrenciId] ??= {})
    n.projeAldi = true
    n.projeGorevi = p.konu
    const puan = toplam(p)
    const onceki = oncekiler.get(p.id)
    if (puan !== null) n.proje = puan
    // Puanlar silindiyse eski toplam kalmaz; hiç puanlanmamış projede elle girilen nota dokunulmaz
    else if (onceki && toplam(onceki) !== null) delete n.proje
  }
}
