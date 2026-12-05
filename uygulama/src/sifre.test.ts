import { expect, test } from 'vitest'
import { sirDogruMu, yeniKilit } from './sifre'

test('silme onayı parola ya da dosya anahtarını doğrular', async () => {
  const { kilit, kurtarma } = await yeniKilit('Deneme-Parola1')
  expect(await sirDogruMu(kilit, 'Deneme-Parola1')).toBe(true)
  expect(await sirDogruMu(kilit, kurtarma.toLowerCase())).toBe(true)
  expect(await sirDogruMu(kilit, 'yanlış')).toBe(false)
  const parolasiz = await yeniKilit()
  expect(await sirDogruMu(parolasiz.kilit, parolasiz.kurtarma)).toBe(true)
  expect(await sirDogruMu(parolasiz.kilit, kurtarma)).toBe(false)
  expect(await sirDogruMu(parolasiz.kilit, '')).toBe(false)
}, 30_000)
