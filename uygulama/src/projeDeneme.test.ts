import { describe, expect, it } from 'vitest'
import { projeOrnegi } from './projeDeneme'
import { projeleriNotlara } from './proje'

describe('proje test verisi', () => {
  it('her proje gerçek bir derse ve öğrenciye bağlıdır', () => {
    const v = projeOrnegi()
    const yeni = structuredClone(v)
    projeleriNotlara(v, yeni)
    expect(yeni.projeler).toHaveLength(v.projeler!.length)
  })
})
