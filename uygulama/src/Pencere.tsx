import { useEffect, useId, useRef } from 'react'

/** alt verilmezse altta yalnız "Tamam" bulunur; alt={false} alt bölümü kaldırır. kacis verilirse Esc tuşu pencereyi kendisi kapatmaz. */
export function Pencere({ baslik, altBaslik, kapat, kacis, alt, genis, children }: { baslik: string; altBaslik: string; kapat: () => void; kacis?: () => void; alt?: React.ReactNode; genis?: boolean; children: React.ReactNode }) {
  const pencere = useRef<HTMLDialogElement>(null)
  const baslikId = useId()
  useEffect(() => {
    if (!pencere.current!.open) pencere.current!.showModal()
    // Metin alanlarına otomatik odak yalnız masaüstünde verilir; dokunmatikte klavye kendiliğinden açılmasın.
    const odak = pencere.current!.querySelector<HTMLElement>('[data-odak]')
    const metinAlani = !!odak?.matches('input:not([type=checkbox]):not([type=radio]), select, textarea')
    if (odak && (!metinAlani || window.matchMedia('(pointer: fine)').matches)) odak.focus()
  }, [])
  return (
    // Alt düğmesi olmayan pencereyi dışına (arka plana) tıklamak da kapatır
    <dialog ref={pencere} className={genis ? 'pencere genis-pencere' : 'pencere'} aria-labelledby={baslikId} onClose={kapat}
      onCancel={e => { if (kacis) { e.preventDefault(); kacis() } }}
      onClick={e => !alt && e.target === e.currentTarget && kapat()}>
      <div className="pencere-ic">
        <header>
          <div><h2 id={baslikId}>{baslik}</h2><small>{altBaslik}</small></div>
          <button aria-label="Pencereyi kapat" onClick={kapat}>✕</button>
        </header>
        <div className="pencere-govde">{children}</div>
        {alt !== false && <footer>{alt ?? <button className="koyu" onClick={kapat}>Tamam</button>}</footer>}
      </div>
    </dialog>
  )
}
