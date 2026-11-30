/** Tek serili sütun grafiği; değerler sütunların üstünde yazar. */
export function SutunGrafigi({ baslik, veriler, enFazla, bicim = String }: {
  baslik: string
  veriler: { etiket: string; deger: number; aciklama: string }[]
  enFazla: number
  bicim?: (n: number) => string
}) {
  const G = 760, Y = 240, sol = 34, alt = 24, ust = 18
  const alan = Y - alt - ust
  const dilim = (G - sol) / Math.max(1, veriler.length)
  const en = Math.min(44, dilim - 6)
  // Eksen eşit aralıklı tam sayılardan oluşur
  const adim = Math.max(1, Math.ceil(enFazla / 4))
  const ustSinir = adim * Math.max(1, Math.ceil(enFazla / adim))
  const cizgiler = Array.from({ length: ustSinir / adim + 1 }, (_, i) => i * adim)
  const konum = (v: number) => ust + alan * (1 - v / ustSinir)
  return (
    <svg className="grafik" viewBox={`0 0 ${G} ${Y}`} role="img" aria-label={baslik}>
      {cizgiler.map(v => (
        <g key={v}>
          <line x1={sol} x2={G} y1={konum(v)} y2={konum(v)} className="kilavuz" />
          <text x={sol - 6} y={konum(v) + 4} textAnchor="end">{v}</text>
        </g>
      ))}
      {veriler.map((d, i) => {
        const x = sol + i * dilim + (dilim - en) / 2
        const h = (alan * d.deger) / ustSinir
        const r = Math.min(4, h)
        const taban = Y - alt
        return (
          <g key={i}>
            <title>{d.aciklama}</title>
            <rect x={sol + i * dilim} y={ust} width={dilim} height={alan} fill="transparent" />
            {h > 0 && (
              <path className="sutun" d={`M${x},${taban} v${-(h - r)} q0,${-r} ${r},${-r} h${en - 2 * r} q${r},0 ${r},${r} v${h - r} z`} />
            )}
            {d.deger > 0 && <text x={x + en / 2} y={taban - h - 5} textAnchor="middle" className="deger">{bicim(d.deger)}</text>}
            <text x={x + en / 2} y={Y - 8} textAnchor="middle">{d.etiket}</text>
          </g>
        )
      })}
    </svg>
  )
}
