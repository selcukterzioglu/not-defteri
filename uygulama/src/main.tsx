import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Kok } from './Kok'
import '@fontsource-variable/inter'
import './stil.css'

createRoot(document.getElementById('root')!).render(<StrictMode><Kok /></StrictMode>)
