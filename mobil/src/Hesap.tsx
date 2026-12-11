// Profil sekmesi: öğretmen kartı ve Sınıflar / Ayarlar bölümlerine giriş.
import type { Veri } from '@ortak/model'
import { Simge } from './ortak'

export function Hesap({ veri, git }: { veri: Veri; git: (s: 'siniflar' | 'ayarlar') => void }) {
  const { ogretmen, okul } = veri.ayarlar
  const bas = (ogretmen || '?').split(' ').filter(Boolean).slice(0, 2).map(k => k[0]).join('').toLocaleUpperCase('tr')
  return (
    <>
      <div className="profil-karti">
        <span className="hesap-avatar">{bas}</span>
        <div><strong>{ogretmen || 'Öğretmen'}</strong><small>{okul || 'Okul bilgisi girilmedi'}</small></div>
      </div>
      <h2>Yönetim</h2>
      <div className="menu-listesi">
        <button onClick={() => git('siniflar')}><Simge ad="sinif" /><span><strong>Sınıflar</strong><small>Öğrenci listeleri, PDF aktarma, öğrenci kaydı</small></span><Simge ad="sag" /></button>
        <button onClick={() => git('ayarlar')}><Simge ad="ayar" /><span><strong>Ayarlar</strong><small>Görünüm, okul bilgileri, eşitleme, yedek, güvenlik</small></span><Simge ad="sag" /></button>
      </div>
    </>
  )
}
