import { describe, expect, it } from 'vitest'
import { aylikForm, eskiyenDuzeltmeler, planAnahtari, yilAylari, ziyaretHatasi } from './koordinator'
import { bosVeri, type Yil, type Ziyaret } from './model'

/** Uydurma plan: her haftanın işi kendi adını taşır. */
const PLAN: Record<string, string> = Object.fromEntries(
  ([[9, [3, 4, 5]], [10, [1, 2, 3, 4]], [11, [1, 2, 3, 4]], [1, [1, 2, 3, 4]], [2, [1, 2, 3, 4]], [3, [1, 2, 3, 4, 5]]] as const)
    .flatMap(([ay, haftalar]) => haftalar.map(h => [`${ay}-${h}`, `İş ${ay}-${h}`])))
Object.assign(PLAN, { '11-3': 'ARA TATİL', '1-4': 'YARIYIL TATİLİ', '2-1': 'YARIYIL TATİLİ', '3-2': 'ARA TATİL' })
const K = { plan: PLAN }

const z = (id: string, gun: number, bas: string, bit: string): Ziyaret => ({ id, isletme: `İşletme ${id}`, gun, bas, bit })
const yil: Yil = {
  ad: '2026-2027', donem: 1,
  takvim: { d1: { bas: '2026-09-14', bit: '2027-01-22' }, d2: { bas: '2027-02-08', bit: '2027-06-25' }, ara1: { bas: '2026-11-16', bit: '2026-11-20' } },
  ziyaretler: [z('b', 2, '11:00', '12:00'), z('a', 2, '09:00', '11:00'), z('c', 3, '09:00', '10:00')],
}

describe('yıllık plandaki hafta', () => {
  it('plan dosyasındaki ay ve hafta sırasını verir', () => {
    expect(['2026-09-15', '2026-09-29', '2026-11-03', '2026-11-30', '2027-01-26', '2027-03-09'].map(planAnahtari))
      .toEqual(['9-3', '9-5', '11-1', '12-1', '1-4', '3-2'])
  })
  it('aynı haftanın günleri aynı yeri gösterir', () => {
    expect(['2026-11-02', '2026-11-04', '2026-11-08'].map(planAnahtari)).toEqual(['11-1', '11-1', '11-1'])
  })
  it('eğitim yılı Eylülden Hazirana sürer', () => {
    const aylar = yilAylari('2026-2027')
    expect([aylar[0], aylar[3], aylar[4], aylar.at(-1)]).toEqual(['2026-09', '2026-12', '2027-01', '2027-06'])
  })
})

describe('aylık görev formu', () => {
  it('haftaları tarih ve saat sırasıyla, plandaki işle verir', () => {
    const form = aylikForm(yil, K, '2026-11')
    expect(form.map(b => b.anahtar)).toEqual(['2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24'])
    expect(form[0].satirlar.map(s => `${s.tarih} ${s.ziyaret.id}`)).toEqual(['2026-11-03 a', '2026-11-03 b', '2026-11-04 c'])
    expect(form[0].yazi).toBe(PLAN['11-1'])
    expect(form[2].yazi).toBe('ARA TATİL')
  })
  it('tatil günü haftanın bloğunu böler', () => {
    const form = aylikForm({ ...yil, idari: [{ tarih: '2026-11-04' }] }, K, '2026-11')
    expect(form.slice(0, 2).map(b => [b.anahtar, b.yazi])).toEqual([['2026-11-03', PLAN['11-1']], ['2026-11-04', 'İDARİ TATİL']])
  })
  it('ders yılı dışındaki günler yazılmaz, yarıyıl tatili belirtilir', () => {
    expect(aylikForm(yil, K, '2026-09')[0].anahtar).toBe('2026-09-15')
    expect(aylikForm(yil, K, '2027-01').at(-1)!.yazi).toBe('YARIYIL TATİLİ')
  })
  it('değiştirilen plan ve elle düzeltme kullanılır', () => {
    const form = aylikForm(yil, { plan: { '11-1': 'Yeni iş' }, duzeltmeler: { '2026-11-10': 'Elle' } }, '2026-11')
    expect(form.slice(0, 2).map(b => b.yazi)).toEqual(['Yeni iş', 'Elle'])
  })
})

describe('takvim değişince', () => {
  const tk = yil.takvim!
  const yazilar = (y: Yil, ay: string) => aylikForm(y, K, ay).map(b => b.yazi)
  const P = (a: string) => PLAN[a]

  it('ara tatil başka haftaya alınınca faaliyetler kayar', () => {
    const y = { ...yil, takvim: { ...tk, ara1: { bas: '2026-11-09', bit: '2026-11-13' } } }
    expect(yazilar(y, '2026-11')).toEqual([P('11-1'), 'ARA TATİL', P('11-2'), P('11-4')])
  })
  it('ders yılı geç başlarsa artan faaliyetler son haftada birleşir', () => {
    const y = { ...yil, takvim: { ...tk, d1: { ...tk.d1, bas: '2026-09-21' } } }
    expect(yazilar(y, '2026-09')).toEqual([P('9-3'), `${P('9-4')}\n${P('9-5')}`])
  })
  it('yarıyıl kısalırsa boşalan hafta faaliyet alır', () => {
    const y = { ...yil, takvim: { ...tk, d2: { ...tk.d2, bas: '2027-02-01' } } }
    expect(yazilar(y, '2027-02')).toEqual([P('2-2'), P('2-3'), P('2-4'), P('2-4')])
  })
  it('ara tatili girilmemiş dönemde plandaki ara tatil yerinde kalır', () => {
    // Pazartesi gidilir: o haftanın salı–perşembesi bayramdır
    expect(yazilar({ ...yil, ziyaretler: [z('m', 1, '09:00', '10:00')] }, '2027-03'))
      .toEqual([P('3-1'), 'ARA TATİL', P('3-3'), P('3-4'), P('3-5')])
  })
  it('yazısı değişen haftaların elle düzeltmesini bildirir', () => {
    const veri = { ...bosVeri(), yillar: [yil], koordinatorluk: { ...K, duzeltmeler: { '2026-11-03': 'a', '2026-11-10': 'b' } } }
    expect(eskiyenDuzeltmeler(veri, yil.ad, { ...tk, ara1: { bas: '2026-11-09', bit: '2026-11-13' } })).toEqual(['2026-11-10'])
    expect(eskiyenDuzeltmeler(veri, yil.ad, tk)).toEqual([])
  })
})

describe('ziyaret girişi', () => {
  it('eksik ve ters saati bildirir, boş satırı saymaz', () => {
    expect(ziyaretHatasi([{ id: 'x', isletme: '', gun: 1, bas: '', bit: '' }])).toBe('')
    expect(ziyaretHatasi([z('x', 1, '', '10:00')])).toContain('saatini')
    expect(ziyaretHatasi([z('x', 1, '11:00', '10:00')])).toContain('sonra')
  })
})
