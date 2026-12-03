import { useState } from 'react'
import { App } from './App'
import { cikisYap, oturum } from './depo'
import { Giris } from './Giris'
import { ayrilabilir } from './taslak'

export function Kok() {
  const [profil, setProfil] = useState(oturum)
  if (!profil) return <Giris gir={setProfil} />
  return <App key={profil} profil={profil} cikis={() => {
    if (!ayrilabilir()) return
    cikisYap()
    setProfil(undefined)
  }} />
}
