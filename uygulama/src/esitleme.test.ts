import { expect, it } from 'vitest'
import { sifreleyici, yeniSir } from './esitleme'

it('aynı sırla açılır, başka sırla açılmaz', async () => {
  const sir = yeniSir()
  const bilgisayar = (await sifreleyici(sir))!, telefon = (await sifreleyici(sir))!
  const satir = await bilgisayar.kapa({ is: 'ver', yedek: 'Şişli '.repeat(20_000) })
  expect(satir).not.toContain('\n')
  expect(await telefon.ac(satir)).toMatchObject({ is: 'ver' })
  expect(await (await sifreleyici(yeniSir()))!.ac(satir)).toBeUndefined()
  expect(await telefon.ac('bozuk')).toBeUndefined()
})

it('başka QR kodları reddedilir', async () => {
  for (const qr of ['https://ornek.org', 'NDE1:kısa', 'NDE1:AAAA']) expect(await sifreleyici(qr)).toBeUndefined()
})
