import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Kok } from './Kok'
import { gorunumBaslat } from './gorunum'
import '@fontsource-variable/inter'
import './stil.css'

gorunumBaslat()
createRoot(document.getElementById('root')!).render(<StrictMode><Kok /></StrictMode>)
