// "Deneme verisiyle gez": ortak deneme verisine profil ekranını dolduracak örnekler eklenir. Tümü uydurmadır.
import { denemeVerisi } from '@ortak/deneme'
import type { Veri } from '@ortak/model'
import { bugun } from '@ortak/yil'

const gunOnce = (n: number) => bugun(new Date(Date.now() - n * 86_400_000))

export function ornekVeri(): Veri {
  const veri = denemeVerisi()
  const atolye = veri.dersler[0]
  const sinif = veri.siniflar.find(s => s.id === atolye.sinifId)!

  // Aynı sınıfta ikinci bir ders: profilde ortalamalar yan yana görünsün
  veri.dersler.push({
    id: 'ornek-teknik-resim', yil: atolye.yil, donem: atolye.donem, sinifId: sinif.id, ad: 'Teknik Resim', temrinler: [], kayitlar: {},
    notlar: Object.fromEntries(sinif.ogrenciler.map((o, i) => [o.id, { y1: 55 + (i * 7) % 40, y2: 62 + (i * 11) % 36, p1: 70 + (i * 5) % 30 }])),
  })

  veri.etiketler = ['Proje', 'Atölye Tertibi']
  const notlar: [number, number, string[], string][] = [
    [0, 3, ['Deneme Atölyesi', 'Atölye Tertibi'], 'Tezgâhını toplayıp arkadaşlarına yardım etti.'],
    [0, 12, ['Disiplin'], 'Derse önlüksüz geldi, uyarıldı.'],
    [0, 20, ['Veli Görüşmesi'], 'Velisiyle devam durumu konuşuldu.'],
    [1, 5, ['Teknik Resim', 'Proje'], 'Proje çizimini erken teslim etti.'],
    [2, 8, ['Disiplin', 'Teknik Resim'], 'Ders sırasında telefonla ilgilendi.'],
  ]
  notlar.forEach(([sira, gun, etiketler, metin], i) => {
    const o = sinif.ogrenciler[sira]
    o.gozlemler = [...(o.gozlemler ?? []), { id: `ornek-not-${i}`, tarih: gunOnce(gun), metin, etiketler }]
  })
  return veri
}
