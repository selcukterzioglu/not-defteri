const CIZIMLER = {
  panel: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  proje: 'M9 18h6M10 21h4M12 3a6 6 0 0 1 4 10.5c-.8.8-1 1.500-1 2.500H9c0-1-.2-1.700-1-2.500A6 6 0 0 1 12 3z',
  takvim: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M8 14h3M13 14h3M8 17h3',
  menu: 'M4 6h16M4 12h16M4 18h16',
  isletme: 'M4 21V8l6 3V8l6 3V4h4v17zM8 15v2M12 15v2M16 15v2',
  ay: 'M20 14A8.500 8.500 0 0 1 10 4a8.500 8.500 0 1 0 10 10z',
  gunes: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19',
  kontrol: 'M9 4h6v3H9zM9 5H6v16h12V5h-3M9 14l2 2 4-5',
  temizlik: 'M14 3l-3 9M7 12h9l2 9H4zM9 21v-4M13 21v-4',
  indir: 'M12 4v11M8 11l4 4 4-4M5 20h14',
  yukle: 'M12 16V5M8 9l4-4 4 4M5 20h14',
  arsiv: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
  cikis: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
  kapat: 'M12 3v9M7 6a8 8 0 1 0 10 0',
  sinif: 'M9 5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM3 20c0-4 2.500-6 6-6s6 2 6 6M16 5.500a3 3 0 0 1 0 6M17 14c2.500.500 4 2.500 4 6',
  ayar: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4',
  arti: 'M12 5v14M5 12h14',
  kilavuz: 'M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10M9 8h5',
  telefon: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  buyut: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  kucult: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  sil: 'M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  kalem: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  geri: 'M19 12H5M11 6l-6 6 6 6',
  ileri: 'M5 12h14M13 6l6 6-6 6',
  kamera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z',
  dosya: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6',
  kilit: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  kilitAcik: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 7.5-2',
  defter: 'M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2zM4 18a2 2 0 0 1 2-2h13M9 8h6M9 12h6',
  ders: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
  uyari: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 8v5M12 16v.5',
  tablo: 'M4 4h16v16H4zM4 10h16M10 10v10',
  temrin: 'M7 7h10v10H7zM10 10h4v4h-4zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  performans: 'M12 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM8.5 14L7 22l5-3 5 3-1.5-8',
  ara: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM16 16l4 4',
  gerial: 'M4 4v6h6M4.5 10a8 8 0 1 1-.4 4',
  yazdir: 'M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z',
  kaydet: 'M4 4h13l3 3v13H4zM8 4v5h7V4M8 20v-6h8v6',
  liste: 'M4 7l2 2 3-3M4 16l2 2 3-3M13 8h7M13 17h7',
  grafik: 'M5 20v-7M12 20V5M19 20v-10',
  paylas: 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4',
  goz: 'M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7-10-7-10-7zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  gozKapali: 'M3 3l18 18M10.500 6.200A9.500 9.500 0 0 1 12 6c6.500 0 10 6 10 6a17 17 0 0 1-3 3.600M6.500 7.600A17 17 0 0 0 2 12s3.500 6 10 6a9.700 9.700 0 0 0 4-.900M9.900 9.900a3 3 0 0 0 4.200 4.200',
  bilgi: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 11v5M12 8v.5',
}

export function Simge({ ad }: { ad: keyof typeof CIZIMLER }) {
  return (
    <svg className="simge" viewBox="0 0 24 24" aria-hidden="true">
      <path d={CIZIMLER[ad]} />
    </svg>
  )
}

/** Belge ve hedef: kazanım girişi (kullanıcının verdiği çizim). */
export function KazanimSimgesi() {
  return (
    <svg className="kazanim-simgesi" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 21H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7l4 4v3" />
      <path d="M13 2v4h4" />
      <path d="M8 10h5" />
      <path d="M8 14h2" />
      <circle cx="17" cy="17" r="5" />
      <circle cx="17" cy="17" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  )
}
