import { describe, expect, it } from 'vitest'
import { donemNotu, sekmeAcik, sekmeIsaretle, turEngeli, uygulama } from './hesap'
import { bosVeri, type Ders, type OgrenciNotu } from './model'
import { ikinciDonemiAc } from './yil'

const ders = (ek: Partial<Ders>, not: OgrenciNotu = {}, p: { p1?: number; p2?: number } = {}): Ders => ({
  id: 'x', yil: '2026-2027', donem: 1, sinifId: 's', ad: 'D', notlar: { a: not },
  temrinler: [{ id: 't', ad: 'T', tarih: '', grup: 1, olcutler: [] }], kayitlar: { t: { a: { puan: 10 } } },
  performans: {
    uygulama: { hedef: 'p1', olcutler: [{ id: 'k', ad: 'K', puan: 100 }], puanlar: p.p1 === undefined ? {} : { a: { k: p.p1 } } },
    dersIci: { hedef: 'p2', olcutler: [{ id: 'k', ad: 'K', puan: 100 }], puanlar: p.p2 === undefined ? {} : { a: { k: p.p2 } } },
  },
  ...ek,
})

describe('MESEM dersi', () => {
  const mesem = { mesem: true }
  it('2. performans yoksa üçe böler; temrin ve proje katılmaz', () => {
    expect(donemNotu(ders({ ...mesem, donem: 2 }, { y1: 60, y2: 70, proje: 0 }, { p1: 80 }), 'a')).toBe(70)
  })
  it('2. performans girilirse dörde böler', () => {
    expect(donemNotu(ders(mesem, { y1: 60, y2: 70 }, { p1: 80, p2: 90 }), 'a')).toBe(75)
  })
  it.each([
    [{ y2: 70 }, { p1: 80, p2: 90 }],
    [{ y1: 60 }, { p1: 80 }],
    [{ y1: 60, y2: 70 }, { p2: 90 }],
    [{ y1: 60, y2: 'R' as const }, { p1: 80 }],
  ])('zorunlu not eksikse dönem notu oluşmaz %o', (not, p) => {
    expect(donemNotu(ders(mesem, not, p), 'a')).toBeNull()
  })
  it('devamsız yazılı 0 olarak girilmiş sayılır', () => {
    expect(donemNotu(ders(mesem, { y1: 'D', y2: 70 }, { p1: 80 }), 'a')).toBe(50)
  })
  it('temrin sekmesi yoktur; devamsızlık ve temizlik açık olabilir', () => {
    expect(['devam', 'temrinler', 'temizlik'].map(s => sekmeAcik(ders(mesem), s as never))).toEqual([true, false, true])
  })
})

describe('ders sekmeleri', () => {
  it('temrin kapalıyken uygulama notu ortalamaya katılmaz, kayıt durur', () => {
    expect(donemNotu(ders({}, { y1: 50 }), 'a')).toBe(30)
    const kapali = ders({ kapali: ['temrinler'] }, { y1: 50 })
    expect([uygulama(kapali, 'a', 1), donemNotu(kapali, 'a')]).toEqual([null, 50])
    expect(kapali.kayitlar.t.a.puan).toBe(10)
  })
  it('ayarlar 2. döneme taşınır', () => {
    const v = { ...bosVeri(), yillar: [{ ad: '2026-2027', donem: 1 as const }], dersler: [ders({ mesem: true, kapali: ['temizlik'] })] }
    ikinciDonemiAc(v, '2026-2027')
    expect([v.dersler[1].mesem, v.dersler[1].kapali]).toEqual([true, ['temizlik']])
  })
})

describe('kültür dersi', () => {
  const sekmeler = ['devam', 'temrinler', 'temizlik', 'kontrol'] as const
  it('temrin ve temizlik kapalıdır; diğerleri seçilebilir', () => {
    expect(sekmeler.map(s => sekmeAcik({ kultur: true }, s))).toEqual([true, false, false, true])
    expect(turEngeli({ kultur: true }, 'temizlik')).toBe('Kültür derslerinde yok')
  })
  it('temrin notu ortalamaya katılmaz', () => {
    expect(donemNotu(ders({ kultur: true }, { y1: 50 }), 'a')).toBe(50)
  })
  it('tür kaldırılınca öğretmenin sekme seçimi geri gelir', () => {
    const d = { kultur: true, kapali: undefined as Ders['kapali'] }
    sekmeIsaretle(d, 'kontrol', false)
    d.kultur = false
    expect(sekmeler.map(s => sekmeAcik(d, s))).toEqual([true, true, true, false])
  })
  it('2. döneme taşınır', () => {
    const v = { ...bosVeri(), yillar: [{ ad: '2026-2027', donem: 1 as const }], dersler: [ders({ kultur: true })] }
    ikinciDonemiAc(v, '2026-2027')
    expect(v.dersler[1].kultur).toBe(true)
  })
})
