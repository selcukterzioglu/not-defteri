// Yalnız geliştirme sunucusunda kullanılan proje test verisi: uydurma öğrenciler ve projeler.
import { denemeVerisi } from './deneme'
import { profilYukle } from './depo'
import type { Proje, ProjeKonusu, Veri } from './model'
import { PUANLAR, turOnerisi } from './proje'

/** Git'e girmeyen yerel dosya (projeHavuzu.deneme.json) varsa o, yoksa birkaç uydurma konu. */
const yerel = import.meta.glob<ProjeKonusu[]>('./projeHavuzu.deneme.json', { eager: true, import: 'default' })
const UYDURMA: ProjeKonusu[] = ['Trafik lambası', 'Dijital termometre', 'Otomatik sulama', 'Kapı zili', 'Gece lambası', 'Su seviye alarmı', 'Zaman rölesi', 'Hırsız alarmı']
  .map((konu, i) => ({ id: `u${i}`, ders: 'Deneme Atölyesi', birim: 'Devre uygulamaları', konu, calisma: `${konu} devresini kurup çalıştırmak.`, urun: 'Çalışan devre ve kısa rapor' }))

export const testKonulari = () => Object.values(yerel)[0] ?? UYDURMA

export function projeOrnegi(): Veri {
  const veri = denemeVerisi()
  const havuz = testKonulari()
  veri.ayarlar.ogretmen = 'Proje Testi'
  veri.projeHavuzu = havuz
  const tam = (eksik: number) => PUANLAR.map((p, i) => (i % 4 === 1 ? Math.max(0, p - eksik) : p))
  const ver = (i: number, dersId: string, ogrenciId: string, ek: Partial<Proje> = {}): Proje => {
    const k = havuz[(i * 37) % havuz.length]
    return {
      id: `proje${i}`, dersId, ogrenciId, tur: turOnerisi(k.ders), birim: k.birim, konu: k.konu, calisma: k.calisma, urun: k.urun,
      verilis: '2026-10-05', kontrol1: { tarih: '2026-11-02' }, kontrol2: { tarih: '2026-12-21' }, sonTeslim: '2027-01-15', ...ek,
    }
  }
  const yapildi = { tarih: '2026-11-02', yapildi: true, not: 'Malzemeler hazır, devre şeması çizildi.' }
  veri.projeler = [
    ver(0, 'd1', 'o0', { kontrol1: yapildi, kontrol2: { tarih: '2026-11-30', yapildi: true }, teslim: '2026-12-07', sonTeslim: '2026-12-08', puanlar: tam(1) }),
    ver(1, 'd1', 'o1', { kontrol1: yapildi, sonTeslim: '2027-01-15' }),
    ver(2, 'd1', 'o2'),
    ver(3, 'd1', 'o3', { kontrol1: yapildi, kontrol2: { tarih: '2026-11-23', yapildi: true }, sonTeslim: '2026-12-04' }),
    ver(4, 'd1', 'o4', { kontrol1: yapildi, kontrol2: { tarih: '2026-11-30', yapildi: true }, teslim: '2026-12-10', sonTeslim: '2026-12-11' }),
    ver(5, 'd2', 'b0', { verilis: '2026-12-07', kontrol1: { tarih: '2027-01-11' }, kontrol2: { tarih: '2027-03-12' }, sonTeslim: '2027-04-12' }),
    ver(6, 'd2', 'b1', { verilis: '2026-12-07', kontrol1: { tarih: '2027-01-11' }, kontrol2: { tarih: '2027-03-12' }, sonTeslim: '2027-04-12' }),
  ]
  return veri
}

/** Mevcut kullanıcılara dokunmadan parolasız yeni bir kullanıcı açar. */
export const ornekKullanici = () => profilYukle({ veri: projeOrnegi(), tarih: '', parolali: false })
