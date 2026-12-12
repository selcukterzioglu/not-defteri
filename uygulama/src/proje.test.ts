import { describe, expect, it } from 'vitest'
import { denemeVerisi } from './deneme'
import { kilitleriKoru } from './hesap'
import type { Proje, Veri } from './model'
import { durum, PUANLAR, projeDersleri, projeleriNotlara, toplam, turHatasi, VARSAYILAN_TURLER } from './proje'
import { ikinciDonemiAc } from './yil'

const proje = (ek: Partial<Proje> = {}): Proje => ({
  id: 'x', dersId: 'd1', ogrenciId: 'o0', tur: 'Uygulamalı', birim: 'B', konu: 'Trafik lambası', calisma: 'Devreyi kur', urun: 'Devre',
  verilis: '2026-12-12', kontrol1: { tarih: '2027-01-12' }, kontrol2: { tarih: '2027-03-12' }, sonTeslim: '2027-04-12', ...ek,
})

/** App'teki degistir ile aynı sıra. */
function degistir(eski: Veri, islem: (v: Veri) => void) {
  const yeni = structuredClone(eski)
  islem(yeni)
  projeleriNotlara(eski, yeni)
  return kilitleriKoru(eski, yeni)
}
const ikinci = (v: Veri) => v.dersler.find(d => d.donem === 2 && d.sinifId === 's1')!

describe('projeler', () => {
  it('ölçütlerin toplamı 100, her türde 12 ölçüt vardır', () => {
    expect(turHatasi(VARSAYILAN_TURLER)).toBe('')
    for (const t of VARSAYILAN_TURLER) expect(t.olcutler).toHaveLength(12)
  })

  it('bütün ölçütler girilmeden toplam oluşmaz', () => {
    expect(toplam(proje())).toBeNull()
    expect(toplam(proje({ puanlar: PUANLAR.slice(1) }))).toBeNull()
    expect(toplam(proje({ puanlar: PUANLAR }))).toBe(100)
  })

  it('proje kendi ölçütleriyle toplanır', () => {
    const olcutler = [{ ad: 'a', puan: 60 }, { ad: 'b', puan: 40 }]
    expect(toplam(proje({ olcutler, puanlar: [50] }))).toBeNull()
    expect(toplam(proje({ olcutler, puanlar: [50, 30] }))).toBe(80)
  })

  it('durum: kontrol, gecikme, teslim, not', () => {
    expect(durum(proje(), '2026-12-20')).toBe('suruyor')
    expect(durum(proje(), '2027-01-12')).toBe('kontrol')
    expect(durum(proje(), '2027-04-13')).toBe('gecikti')
    expect(durum(proje({ teslim: '2027-04-01' }), '2027-04-13')).toBe('teslim')
    expect(durum(proje({ puanlar: PUANLAR }), '2027-04-13')).toBe('notlu')
  })

  it('1. dönemde verilen proje 1. dönem notlarına yazılmaz, 2. dönem açılınca geçer', () => {
    let v = degistir(denemeVerisi(), x => void (x.projeler = [proje()]))
    expect(v.dersler.find(d => d.id === 'd1')!.notlar.o0.projeAldi).toBeUndefined()
    v = degistir(v, x => ikinciDonemiAc(x, '2026-2027'))
    expect(ikinci(v).notlar.o0).toMatchObject({ projeAldi: true, projeGorevi: 'Trafik lambası' })
    v = degistir(v, x => void (x.projeler![0].puanlar = PUANLAR.map(p => p - 1)))
    expect(ikinci(v).notlar.o0.proje).toBe(88)
    // Puan boşaltılınca not da kalkar
    v = degistir(v, x => void (x.projeler![0].puanlar![0] = null))
    expect(ikinci(v).notlar.o0.proje).toBeUndefined()
    v = degistir(v, x => void (x.projeler = []))
    expect(ikinci(v).notlar.o0).toBeUndefined()
  })

  it('puanlanmamış projede elle girilmiş not korunur', () => {
    let v = degistir(denemeVerisi(), x => ikinciDonemiAc(x, '2026-2027'))
    v = degistir(v, x => void (ikinci(x).notlar.o0 = { projeAldi: true, proje: 70 }))
    v = degistir(v, x => void (x.projeler = [proje()]))
    expect(ikinci(v).notlar.o0.proje).toBe(70)
  })

  it('"bu ders bende değil" işaretli derse yazılmaz', () => {
    let v = degistir(denemeVerisi(), x => ikinciDonemiAc(x, '2026-2027'))
    v = degistir(v, x => void (ikinci(x).bendeDegil = true))
    v = degistir(v, x => void (x.projeler = [proje({ puanlar: PUANLAR })]))
    expect(ikinci(v).notlar.o0).toBeUndefined()
  })

  it('silinen öğrencinin projesi atılır', () => {
    let v = degistir(denemeVerisi(), x => void (x.projeler = [proje()]))
    v = degistir(v, x => void (x.siniflar[0].ogrenciler = x.siniflar[0].ogrenciler.filter(o => o.id !== 'o0')))
    expect(v.projeler).toEqual([])
  })

  it('proje MESEM, arşiv ve kilitli derslerden verilmez', () => {
    expect(projeDersleri(denemeVerisi()).map(d => d.id)).toEqual(['d1', 'd2', 'd3'])
    const v = degistir(denemeVerisi(), x => ikinciDonemiAc(x, '2026-2027'))
    expect(projeDersleri(v).every(d => d.donem === 2 && !d.mesem)).toBe(true)
  })
})
