// Tamamen uydurma deneme verisi.
import type { Veri } from './model'

export function denemeVerisi(): Veri {
  const ogrenciler = ['Ali Örnek', 'Ayşe Deneme', 'Can Sınama', 'Elif Taslak', 'Mert Numune'].map((ad, i) => ({
    id: `o${i}`, no: 101 + i, ad,
  }))
  const olcutler = ([['Önlük', 5], ['Malzeme', 5], ['Yazı ve çizim', 20], ['İş alışkanlığı', 20], ['Devrenin çalışması', 40], ['Süre', 10]] as const)
    .map(([ad, puan], i) => ({ id: `k${i}`, ad, puan }))
  return {
    ayarlar: { okul: 'Örnek Mesleki ve Teknik Anadolu Lisesi', ogretmen: 'Deneme Öğretmen', mudur: 'Deneme Müdür' },
    yillar: [{
      ad: '2026-2027', donem: 1,
      takvim: {
        d1: { bas: '2026-09-07', bit: '2027-01-22' }, d2: { bas: '2027-02-08', bit: '2027-06-25' },
        ara1: { bas: '2026-11-09', bit: '2026-11-13' }, ara2: { bas: '2027-03-29', bit: '2027-04-02' },
      },
    }],
    siniflar: [{ id: 's1', yil: '2026-2027', ad: '11-X', ogrenciler }],
    dersler: [{
      id: 'd1', yil: '2026-2027', donem: 1, sinifId: 's1', ad: 'Deneme Atölyesi', gun: 5,
      temrinler: [
        { id: 't1', ad: 'Temrin 1', tarih: '2026-10-02', grup: 1, olcutler },
        { id: 't2', ad: 'Lojik Kapılar', tarih: '2026-10-16', grup: 1, olcutler: [] },
      ],
      notlar: { o0: { y1: 54 }, o1: { y1: 72 } },
      kayitlar: { t2: { o0: { puan: 90 }, o1: { puan: 95 }, o2: { kod: 'R' }, o3: { kod: 'D' } } },
    }],
  }
}
