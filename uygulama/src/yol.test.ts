import { describe, expect, it } from 'vitest'
import { yolMetni, yolOku } from './yol'

const dersler = [{ id: 'd1' }, { id: 'd 2' }]

describe('adres yolları', () => {
  it('boş ya da bilinmeyen yolda başlangıç sayfasına döner', () => {
    expect(yolOku('', dersler)).toEqual({ sayfa: 'genel' })
    expect(yolOku('#/olmayan', dersler)).toEqual({ sayfa: 'genel' })
  })
  it('ana sayfaları okur', () => {
    expect(yolOku('#/siniflar', dersler)).toEqual({ sayfa: 'siniflar' })
  })
  it('ders ve sekmeyi okur; bilinmeyen sekmeyi notlara düşürür', () => {
    expect(yolOku('#/ders/d1/devam', dersler)).toEqual({ dersId: 'd1', sekme: 'devam' })
    expect(yolOku('#/ders/d1/bilinmeyen', dersler)).toEqual({ dersId: 'd1', sekme: 'notlar' })
    expect(yolOku('#/ders/yok/devam', dersler)).toEqual({ sayfa: 'genel' })
  })
  it('kodlanmış ders kimliğini çözer ve yeniden kodlar', () => {
    expect(yolOku('#/ders/d%202/temrinler', dersler)).toEqual({ dersId: 'd 2', sekme: 'temrinler' })
    expect(yolMetni({ dersId: 'd 2', sekme: 'temrinler' })).toBe('#/ders/d%202/temrinler')
  })
})
