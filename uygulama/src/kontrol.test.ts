import { describe, expect, it } from 'vitest'
import { degerMetni, degerYaz, doluSayisi } from './kontrol'
import type { KontrolCizelgesi } from './model'

const c = (): KontrolCizelgesi => ({ id: 'c', ad: 'Defter', tur: 'onay', degerler: {} })

describe('kontrol çizelgesi', () => {
  it('onayı ve metni yazar; kaldırılanı siler', () => {
    const x = c()
    degerYaz(x, 'a', true)
    degerYaz(x, 'b', 'eksik sayfa')
    expect([degerMetni(x, 'a'), degerMetni(x, 'b'), degerMetni(x, 'z')]).toEqual(['✓', 'eksik sayfa', ''])
    degerYaz(x, 'a', false)
    degerYaz(x, 'b', '')
    expect(x.degerler).toEqual({})
  })
  it('yalnız verilen öğrencilerin dolu kayıtlarını sayar', () => {
    const x = { ...c(), degerler: { a: true as const, ayrilan: true as const } }
    expect(doluSayisi(x, [{ id: 'a', no: 1, ad: 'A' }, { id: 'b', no: 2, ad: 'B' }])).toBe(1)
  })
})
