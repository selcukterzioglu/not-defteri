import { useEffect, useRef } from 'react'

/** alt verilmezse altta yalnız "Tamam" bulunur; alt={false} alt bölümü kaldırır. kacis verilirse Esc tuşu pencereyi kendisi kapatmaz. */
export function Pencere({ baslik, altBaslik, kapat, kacis, alt, genis, children }: { baslik: string; altBaslik: string; kapat: () => void; kacis?: () => void; alt?: React.ReactNode; genis?: boolean; children: React.ReactNode }) {
  const pencere = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!pencere.current!.open) pencere.current!.showModal()
    // autoFocus pencere henüz kapalıyken çalıştığından imleç açıldıktan sonra konur
    pencere.current!.querySelector<HTMLElement>('[data-odak]')?.focus()
  }, [])
  return (
    // Alt düğmesi olmayan pencereyi dışına (arka plana) tıklamak da kapatır
    <dialog ref={pencere} className={genis ? 'pencere genis-pencere' : 'pencere'} aria-labelledby="pencere-basligi" onClose={kapat}
      onCancel={e => { if (kacis) { e.preventDefault(); kacis() } }}
      onClick={e => !alt && e.target === e.currentTarget && kapat()}>
      <div className="pencere-ic">
        <header>
          <div><h2 id="pencere-basligi">{baslik}</h2><small>{altBaslik}</small></div>
          <button aria-label="Pencereyi kapat" onClick={kapat}>✕</button>
        </header>
        <div className="pencere-govde">{children}</div>
        {alt !== false && <footer>{alt ?? <button className="koyu" onClick={kapat}>Tamam</button>}</footer>}
      </div>
    </dialog>
  )
}
