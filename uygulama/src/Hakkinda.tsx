// Ayarlar'daki "Program Hakkında" bölümü.
import { useState } from 'react'
import logoAcik from './logo-acik.svg'
import logo from './logo.svg'
import { Pencere } from './Pencere'
import { SozlesmeMetni } from './Sozlesme'

export function Hakkinda() {
  const [sartlar, setSartlar] = useState(false)
  return (
    <section className="kart dolgu">
      <div className="satir ara">
        <div>
          <strong>Program Hakkında</strong>
          <p className="ipucu">Not Defteri · Sürüm {__SURUM__}<br />Yapım no: {__YAPIM__}</p>
        </div>
        {/* Temaya uyan sürüm görünür */}
        {([['acik', logoAcik], ['koyu', logo]] as const).map(([tema, kaynak]) => (
          <img key={tema} className={`hakkinda-logo ${tema}-logo`} src={kaynak} width={255} height={63} loading="lazy" alt="Selçuk Terzioğlu — Elektronik Öğretmeni" />
        ))}
      </div>
      <div className="satir cizgili"><button onClick={() => setSartlar(true)}>Kullanım şartları</button></div>
      {sartlar && <Pencere genis baslik="Kullanım şartları" altBaslik="" kapat={() => setSartlar(false)}><SozlesmeMetni /></Pencere>}
    </section>
  )
}
