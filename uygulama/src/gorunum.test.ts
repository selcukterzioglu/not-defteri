import { describe, expect, it } from 'vitest'
import { gorunumCoz, VARSAYILAN } from './gorunum'

describe('görünüm kaydı', () => {
  it('seçilen temayı ve rengi okur', () => {
    expect(gorunumCoz('{"tema":"koyu","vurgu":"yesil"}')).toEqual({ tema: 'koyu', vurgu: 'yesil' })
  })
  it('kılavuzu gizleme seçimini korur, yoksa alanı eklemez', () => {
    expect(gorunumCoz('{"tema":"acik","vurgu":"mavi","kilavuzGizle":true}')).toEqual({ tema: 'acik', vurgu: 'mavi', kilavuzGizle: true })
    expect(gorunumCoz('{"tema":"acik","vurgu":"mavi","kilavuzGizle":"evet"}')).toEqual({ tema: 'acik', vurgu: 'mavi' })
  })
  it.each([null, '', 'bozuk', '{}', '{"tema":"x","vurgu":"x"}'])('geçersiz kayıtta varsayılana döner: %s', m => {
    expect(gorunumCoz(m)).toEqual(VARSAYILAN)
  })
})
