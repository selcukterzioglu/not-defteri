// Tamamen uydurma deneme verisi: uygulamanın her bölümü dolu görünsün.
import { VARSAYILAN_GOREVLER } from './devam'
import type { Ders, Ogrenci, Veri } from './model'
import { dagit } from './performans'
import { gunEkle } from './takvim'

const sinifListesi = (onEk: string, ilkNo: number, adlar: string[]): Ogrenci[] =>
  adlar.map((ad, i) => ({ id: `${onEk}${i}`, no: ilkNo + i, ad }))

const olcutListesi = (onEk: string, liste: [string, number][]) => liste.map(([ad, puan], i) => ({ id: `${onEk}${i}`, ad, puan }))

const TEMRIN_OLCUTLERI: [string, number][] = [['Önlük', 5], ['Malzeme', 5], ['Yazı ve çizim', 20], ['İş alışkanlığı', 20], ['Devrenin çalışması', 40], ['Süre', 10]]
const PERFORMANS_OLCUTLERI: [string, number][] = [['Derse hazırlık', 20], ['Derse katılım', 20], ['Araç gereç kullanımı', 20], ['İş güvenliği', 20], ['Ekip çalışması', 20]]

/** Ayın faaliyetleri; her satır bir haftadır. */
const PLAN: Record<number, string[]> = {
  9: ['İşletmelerle tanışma ve öğrenci listelerinin teslimi', 'Sözleşmelerin kontrol edilmesi', 'İş sağlığı ve güvenliği kurallarının hatırlatılması', 'Devam durumunun kontrol edilmesi'],
  10: ['Öğrencilerin iş dosyalarının incelenmesi', 'Usta öğretici ile görüşme', 'Eylül ayı devamsızlık ve rehberlik formlarının teslimi', 'Kılık kıyafet ve iş disiplini kontrolü'],
  11: ['İşyeri disiplinine uyumun kontrol edilmesi', 'İş dosyası incelemesi', 'ARA TATİL', 'Telafi eğitimi ihtiyacının belirlenmesi'],
  12: ['Devam durumunun kontrol edilmesi', 'İş güvenliği ekipmanlarının kontrolü', 'Usta öğretici ile görüşme', 'Dönem içi değerlendirme'],
  1: ['İş dosyalarının imzalatılması', 'Beceri notlarının istenmesi', 'Dönem sonu devamsızlık kontrolü', 'Birinci dönem değerlendirme raporu'],
  2: ['İkinci dönem planının işletmeye bildirilmesi', 'Devam durumunun kontrol edilmesi', 'Öğrenci sorunlarının dinlenmesi', 'İş dosyası incelemesi'],
  3: ['İş güvenliği kurallarının incelenmesi', 'Usta öğretici ile görüşme', 'Rehberlik formlarının teslimi', 'ARA TATİL'],
  4: ['İşyeri disiplinine uyumun kontrol edilmesi', 'İş dosyası incelemesi', 'Beceri sınavı hazırlıklarının görüşülmesi', 'Devam durumunun kontrol edilmesi'],
  5: ['Beceri sınavı konularının belirlenmesi', 'İş dosyalarının imzalatılması', 'Dönem içi değerlendirme', 'Beceri notlarının istenmesi'],
  6: ['Yıl sonu devamsızlık kontrolü', 'Yıl sonu değerlendirme raporu', 'İşletmelere teşekkür ziyareti'],
}

/** Eylül başından bugünkü deneme dönemine kadarki cumalar (ara tatil dışında). */
const CUMALAR = Array.from({ length: 12 }, (_, i) => gunEkle('2026-09-11', 7 * i)).filter(t => t !== '2026-11-13')

const bosDers = (d: Pick<Ders, 'id' | 'yil' | 'donem' | 'sinifId' | 'ad' | 'gun'> & Partial<Ders>): Ders =>
  ({ temrinler: [], notlar: {}, kayitlar: {}, ...d })

function atolye(ogrenciler: Ogrenci[]): Ders {
  const olcutler = olcutListesi('k', TEMRIN_OLCUTLERI)
  const performans = olcutListesi('p', PERFORMANS_OLCUTLERI)
  const sorular = olcutListesi('q', [['Temel devre elemanlarını tanır', 25], ['Lojik kapıların doğruluk tablosunu çıkarır', 25], ['Devre şemasını okur', 25], ['Ölçü aletini doğru kullanır', 25]])
  const kalanlar = ogrenciler.filter(o => !o.ayrildi)
  const puanTablosu = (olcut: typeof performans, taban: number) =>
    Object.fromEntries(kalanlar.map((o, i) => [o.id, dagit(taban + (i * 7) % 30, olcut)]))
  return bosDers({
    id: 'd1', yil: '2026-2027', donem: 1, sinifId: 's1', ad: 'Deneme Atölyesi', gun: 5,
    temrinler: [
      { id: 't1', ad: 'Temrin 1', tarih: '2026-10-02', grup: 1, olcutler },
      { id: 't2', ad: 'Lojik Kapılar', tarih: '2026-10-16', grup: 1, olcutler: [] },
    ],
    kayitlar: {
      t1: Object.fromEntries(kalanlar.map((o, i) => [o.id, { olcut: dagit(60 + (i * 9) % 40, olcutler) }])),
      t2: { o0: { puan: 90 }, o1: { puan: 95 }, o2: { kod: 'R' }, o3: { kod: 'D' }, ...Object.fromEntries(kalanlar.slice(4).map((o, i) => [o.id, { puan: 55 + (i * 11) % 45 }])) },
    },
    notlar: Object.fromEntries(kalanlar.map((o, i) => [o.id, { y1: [54, 72, 88, 'D' as const, 65, 91, 47, 78, 60, 83, 70][i % 11] }])),
    sinavlar: {
      y2: {
        olcutler: sorular,
        puanlar: Object.fromEntries(kalanlar.filter(o => o.id !== 'o3').map((o, i) => [o.id, dagit(45 + (i * 13) % 55, sorular)])),
        kodlar: { o3: 'G' },
      },
    },
    performans: {
      dersIci: { hedef: 'p1', olcutler: performans, puanlar: puanTablosu(performans, 70) },
      uygulama: { hedef: 'p2', olcutler: performans, puanlar: puanTablosu(performans, 65) },
    },
    devam: Object.fromEntries(CUMALAR.map((t, i) => [t, {
      [kalanlar[i % kalanlar.length].id]: ['D'],
      ...(i % 3 === 0 ? { [kalanlar[(i + 4) % kalanlar.length].id]: ['G'] } : {}),
      ...(i % 4 === 1 ? { [kalanlar[(i + 7) % kalanlar.length].id]: ['R'] } : {}),
    }])),
    temizlik: Object.fromEntries(CUMALAR.map((t, i) => [t, {
      [kalanlar[(2 * i) % kalanlar.length].id]: ['M'],
      [kalanlar[(2 * i + 1) % kalanlar.length].id]: ['S'],
    }])),
    kontroller: [
      { id: 'c1', ad: 'Atölye defteri', tur: 'onay', degerler: Object.fromEntries(kalanlar.filter((_, i) => i % 4 !== 3).map(o => [o.id, true as const])) },
      { id: 'c2', ad: 'Proje konusu', tur: 'metin', degerler: { o0: 'Trafik lambası', o1: 'Dijital termometre', o2: 'Otomatik sulama' } },
    ],
  })
}

const notlar = (ogrenciler: Ogrenci[], alanlar: ('y1' | 'y2' | 'proje')[] = ['y1']) =>
  Object.fromEntries(ogrenciler.map((o, i) => [o.id, Object.fromEntries(alanlar.map((a, j) => [a, 50 + (i * 17 + j * 11) % 50]))]))

export function denemeVerisi(): Veri {
  const onBir = sinifListesi('o', 101, ['Ali Örnek', 'Ayşe Deneme', 'Can Sınama', 'Elif Taslak', 'Mert Numune', 'Zeynep Prova',
    'Burak Kurgu', 'Selin Temsil', 'Emre Varsayım', 'Derya Maket', 'Kaan Model', 'İrem Karalama'])
  onBir[11].ayrildi = '2026-09-28'
  const onIki = sinifListesi('b', 201, ['Arda Misal', 'Büşra Tasarı', 'Cem Eskiz', 'Defne Sahte', 'Efe Kalıp', 'Gizem Nüsha'])
  const mesem = sinifListesi('m', 301, ['Hakan Farazi', 'Melis Örneklem', 'Onur Temsili', 'Pınar Denek'])
  const gecenYil = sinifListesi('a', 401, ['Sena Eski', 'Tolga Arşiv', 'Umut Geçmiş', 'Yasemin Anı'])
  return {
    ayarlar: { okul: 'Örnek Mesleki ve Teknik Anadolu Lisesi', ogretmen: 'Deneme Öğretmen', mudur: 'Deneme Müdür' },
    yillar: [
      {
        ad: '2025-2026', donem: 2,
        takvim: { d1: { bas: '2025-09-08', bit: '2026-01-16' }, d2: { bas: '2026-02-02', bit: '2026-06-26' } },
      },
      {
        ad: '2026-2027', donem: 1,
        takvim: {
          d1: { bas: '2026-09-07', bit: '2027-01-22' }, d2: { bas: '2027-02-08', bit: '2027-06-25' },
          ara1: { bas: '2026-11-09', bit: '2026-11-13' }, ara2: { bas: '2027-03-29', bit: '2027-04-02' },
        },
        idari: [{ tarih: '2027-01-08', aciklama: 'Örnek kar tatili' }],
        ziyaretler: [
          { id: 'z1', isletme: 'Örnek Otomasyon A.Ş.', gun: 1, bas: '09:00', bit: '11:00' },
          { id: 'z2', isletme: 'Deneme Klima Servisi', gun: 1, bas: '13:00', bit: '15:00' },
          { id: 'z3', isletme: 'Numune Elektrik Ltd.', gun: 2, bas: '10:00', bit: '12:00' },
        ],
      },
    ],
    siniflar: [
      { id: 's1', yil: '2026-2027', ad: '11-X', ogrenciler: onBir },
      { id: 's2', yil: '2026-2027', ad: '12-Y', ogrenciler: onIki },
      { id: 's3', yil: '2026-2027', ad: 'MESEM 11', ogrenciler: mesem },
      { id: 's0', yil: '2025-2026', ad: '10-X', ogrenciler: gecenYil },
    ],
    dersler: [
      atolye(onBir),
      bosDers({ id: 'd2', yil: '2026-2027', donem: 1, sinifId: 's2', ad: 'Mikrodenetleyiciler', gun: 3, notlar: notlar(onIki, ['y1', 'y2']) }),
      bosDers({ id: 'd3', yil: '2026-2027', donem: 1, sinifId: 's2', ad: 'Mesleki Matematik', gun: 2, kultur: true, notlar: notlar(onIki) }),
      bosDers({ id: 'd4', yil: '2026-2027', donem: 1, sinifId: 's3', ad: 'Elektrik Atölyesi', gun: 4, mesem: true, notlar: notlar(mesem) }),
      bosDers({ id: 'd5', yil: '2025-2026', donem: 1, sinifId: 's0', ad: 'Temel Elektronik', gun: 3, notlar: notlar(gecenYil, ['y1', 'y2']) }),
      bosDers({ id: 'd6', yil: '2025-2026', donem: 2, sinifId: 's0', ad: 'Temel Elektronik', gun: 3, notlar: notlar(gecenYil, ['y1', 'y2']) }),
    ],
    temizlikKodlari: structuredClone(VARSAYILAN_GOREVLER),
    koordinatorluk: {
      mudurYrd: 'Deneme Müdür Yardımcısı',
      plan: Object.fromEntries(Object.entries(PLAN).flatMap(([ay, isler]) => isler.map((is, i) => [`${ay}-${i + 1}`, is]))),
    },
  }
}
