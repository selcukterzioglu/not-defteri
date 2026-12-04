import { describe, expect, it, vi } from 'vitest'
import { sekmeKilidi, type SekmeDurumu } from './tekSekme'

describe('tek sekme', () => {
  it('ikinci sekme açılmaz, ilki kapandıktan sonra yeniden denenince açılır', async () => {
    const a: SekmeDurumu[] = [], b: SekmeDurumu[] = [], c: SekmeDurumu[] = []
    const birakA = sekmeKilidi(navigator.locks, d => a.push(d))
    await vi.waitFor(() => expect(a).toEqual(['acik']))
    sekmeKilidi(navigator.locks, d => b.push(d))
    await vi.waitFor(() => expect(b).toEqual(['baska']))
    birakA()
    await vi.waitFor(async () => expect((await navigator.locks.query()).held).toEqual([]))
    expect(b).toEqual(['baska'])
    const birakC = sekmeKilidi(navigator.locks, d => c.push(d))
    await vi.waitFor(() => expect(c).toEqual(['acik']))
    birakC()
  })
  it('kilit desteği yoksa engellemez', () => {
    const d: SekmeDurumu[] = []
    sekmeKilidi(undefined, x => d.push(x))
    expect(d).toEqual(['acik'])
  })
})
