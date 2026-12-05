// TYMM uygulanmayan derslerin eski tip "Ders Bilgi Formu": süre tablosunda kazanım sayısı ve ders saati,
// içerik tablosunda birim | konular | kazanım ve açıklamaları, ayrıca birim | temrin tablosu vardır.
import { altCizgi, arada, ayri, baslikBul, birimlere, bosluk, cizgiYleri, duz, kimlikAlanlari, maddeler, paragraflar, satirAraligi, satirlar, tablo, type Satir } from './dbfOku'
import type { DersBilgi, Kazanim, OgrenmeBirimi } from './model'
import type { Parca, TabloSayfasi } from './pdfOku'

export const YONTEMLER = 'Anlatım (sunuş), soru-cevap, tartışma, problem çözme, gezi gözlem, laboratuvar, gösterip yaptırma, grup çalışması, bireysel çalışma'

const NUMARA = /^\d{1,2}\s*\.\s*(?=\D)/
const MADDE = /^[-•▪●◦*–-]\s*/
const sonNokta = /[.!?:]\s*$/

function kazanimCoz(s: Satir[]): Kazanim[] {
  const sonuc: Kazanim[] = []
  for (const x of s) {
    const metin = x.metin.replace(MADDE, '').trim()
    const k = sonuc.at(-1)
    if (!metin) continue
    if (NUMARA.test(x.metin)) sonuc.push({ ad: x.metin.replace(NUMARA, ''), alt: [] })
    else if (!k) continue
    else if (MADDE.test(x.metin) || sonNokta.test(k.alt.at(-1) ?? k.ad)) k.alt.push(metin)
    else if (k.alt.length) k.alt[k.alt.length - 1] += ` ${metin}`
    else k.ad += ` ${metin}`
  }
  return sonuc
}

function konuCoz(s: Satir[]) {
  const numarali = s.some(x => NUMARA.test(x.metin))
  const aralik = satirAraligi(s)
  return maddeler(s, numarali ? x => NUMARA.test(x.metin) : bosluk(aralik)).map(m => m.replace(NUMARA, '').trim()).filter(Boolean)
}

/** Süre tablosu: birim adı, kazanım sayısı, ders saati; ve formda yazılı toplam saat. */
function sureTablosu(sayfalar: TabloSayfasi[], etiketSagi: number) {
  const parcalar = sayfalar.flatMap((s, sayfa) => s.parcalar.filter(p => p.s.trim()).map(p => ({ ...p, sayfa })))
    .sort((a, b) => a.sayfa - b.sayfa || b.y - a.y)
  const sonra = (a: { sayfa: number; y: number }, b: { sayfa: number; y: number }) => b.sayfa > a.sayfa || (b.sayfa === a.sayfa && b.y < a.y)
  const orta = (p: Parca) => p.x + p.en / 2
  const saatBasi = parcalar.find(p => p.x > etiketSagi && /SAAT[İI]/.test(p.s))
  if (!saatBasi) return
  const sayisi = parcalar.find(p => p.x > etiketSagi && p.x < saatBasi.x && /SAYISI/.test(p.s) && p.sayfa === saatBasi.sayfa && Math.abs(p.y - saatBasi.y) < 30)
  const toplam = parcalar.find(p => sonra(saatBasi, p) && /^\s*TOPLAM/.test(p.s))
  if (!sayisi || !toplam) return
  const saatler = parcalar.filter(p => sonra(saatBasi, p) && sonra(p, toplam) && Math.abs(p.y - toplam.y) + Math.abs(p.sayfa - toplam.sayfa) > 3
    && /^\s*\d+\s*$/.test(p.s) && Math.abs(orta(p) - orta(saatBasi)) < 22)
  const satirListesi = saatler.map(p => {
    const s = sayfalar[p.sayfa]
    const ys = cizgiYleri(s, p.x + 1)
    const ust = Math.min(ys.filter(y => y > p.y).at(-1) ?? p.y + 8, p.sayfa === saatBasi.sayfa ? saatBasi.y - 4 : 10000)
    const alt = ys.find(y => y < p.y) ?? p.y - 8
    const adSagi = Math.min(orta(sayisi) - 22, etiketSagi + 260)
    const sayi = arada(s.parcalar, orta(sayisi) - 22, orta(sayisi) + 22, p.y + 4, p.y - 4).find(q => /^\s*\d+\s*$/.test(q.s))
    let ad = duz(satirlar(arada(s.parcalar, etiketSagi, adSagi, ust, alt), p.sayfa))
    // Birim adı sayfa sonunda bölünmüşse kalanı sonraki sayfanın başında, sayısız bir satırdadır
    const sonraki = sayfalar[p.sayfa + 1]
    if (sonraki && p.sayfa < toplam.sayfa && !saatler.some(q => q.sayfa === p.sayfa && q.y < p.y)) {
      const dip = cizgiYleri(sonraki, p.x + 1)[0]
      const ilk = saatler.find(q => q.sayfa > p.sayfa)
      if (dip !== undefined && (!ilk || ilk.y < dip)) ad = `${ad} ${duz(satirlar(arada(sonraki.parcalar, etiketSagi, adSagi, 10000, dip), p.sayfa + 1))}`.trim()
    }
    return { saat: Number(p.s), sayi: Number(sayi?.s ?? 0), ad }
  })
  return { satirlar: satirListesi, toplam: Number(parcalar.find(p => p.sayfa === toplam.sayfa && Math.abs(p.y - toplam.y) < 4 && /^\s*\d+\s*$/.test(p.s) && Math.abs(orta(p) - orta(saatBasi)) < 22)?.s ?? 0) }
}

export function klasikCoz(sayfalar: TabloSayfasi[], yazilar: Satir[][], etiketSagi: number): DersBilgi | undefined {
  const sure = sureTablosu(sayfalar, etiketSagi)
  const sureler = sure?.satirlar
  if (!sure || !sureler?.length) return
  const adlar = sureler.map((s, i) => s.ad || `${i + 1}. birim`)
  const sol = Math.min(...sayfalar[0].yatay.filter(c => c.x1 - c.x0 > 50).map(c => c.x0))
  // Süre tablosu ilk iki sayfadadır
  const alan = kimlikAlanlari(sayfalar, sol, etiketSagi, Math.min(1, sayfalar.length - 1))
  const genelKazanimlar = kazanimCoz(alan(/^(?!.*SAYISI).*KAZANIM/)).map(k => [k.ad, ...k.alt].join(' '))
  const birimler: OgrenmeBirimi[] = sureler.map((s, i) => ({
    ad: adlar[i], saat: s.saat, toplamSaat: s.saat,
    cikti: genelKazanimlar.length === sureler.length ? genelKazanimlar[i] : '',
    kazanimSayisi: s.sayi || undefined, kazanimlar: [], icerik: [], uygulama: '', temrinler: [], bilesenler: [],
  }))

  const icerikBasi = baslikBul(yazilar, 'KONULAR')
  const temrinBasligi = icerikBasi && baslikBul(yazilar, 'TEMRİNLER', icerikBasi)
  const bitis = (temrinBasligi && baslikBul(yazilar, 'UYGULANMASINA', temrinBasligi)) || { sayfa: sayfalar.length - 1, y: -10000 }
  const baslikSatiri = (metin: string) => /KONULAR|AÇIKLAMALARI|B[İI]R[İI]M[İI]$/.test(metin.trim())
  if (icerikBasi) {
    const s = sayfalar[icerikBasi.sayfa]
    const x = Math.min(...s.yatay.filter(c => c.x1 - c.x0 > 50).map(c => c.x0)) + 12
    const bas = altCizgi(sayfalar, icerikBasi, x)
    const satirlari = tablo(sayfalar, bas, temrinBasligi || bitis, 3, ayri(adlar)).filter(h => !baslikSatiri(duz(h[1])))
    for (const [no, [, konular, aciklama]] of birimlere(adlar, satirlari)) {
      Object.assign(birimler[no], { icerik: konuCoz(konular), kazanimlar: kazanimCoz(aciklama) })
    }
  }
  if (temrinBasligi) {
    // Başlığın altındaki açıklama kutusundan sonra, ortadaki dikey çizginin başladığı yer
    let bas: { sayfa: number; y: number } | undefined
    for (let n = temrinBasligi.sayfa; n < sayfalar.length && !bas; n++) {
      const s = sayfalar[n]
      const enSol = Math.min(...s.yatay.filter(c => c.x1 - c.x0 > 50).map(c => c.x0))
      const enSag = Math.max(...s.yatay.map(c => c.x1))
      const ustler = s.dikey.filter(d => d.x > enSol + 40 && d.x < enSag - 40 && d.y1 - d.y0 > 8 && (n > temrinBasligi.sayfa || d.y1 < temrinBasligi.y)).map(d => d.y1)
      if (ustler.length) bas = { sayfa: n, y: Math.max(...ustler) + 1 }
    }
    if (bas) {
      for (const [no, [, temrinler]] of birimlere(adlar, tablo(sayfalar, bas, bitis, 2, ayri(adlar)))) {
        birimler[no].temrinler = maddeler(temrinler, (x, o) => /\.\s*$/.test(o.metin) || /^[\p{Lu}\d]/u.test(x.metin.replace(MADDE, '')))
          .map(m => m.replace(MADDE, '').replace(NUMARA, '')).filter(m => !/TEMR[İI]NLER/.test(m))
      }
    }
  }

  const ortam = paragraflar(alan(/ORTAM|DONANIM/))
  const donanim = /Donan[ıi]m[ıi]?\s*:\s*([\s\S]*)/i.exec(ortam)?.[1].replace(/\s+/g, ' ').trim()
  return {
    klasik: true,
    formToplami: sure.toplam || undefined,
    ad: duz(alan(/DERSIN ADI/)),
    sinif: duz(alan(/DERSIN SINIFI/)),
    haftalikSaat: Number(/\d+/.exec(duz(alan(/DERSIN SURESI/)))?.[0] ?? 0),
    amac: duz(alan(/DERSIN AMACI/)),
    olcme: duz(alan(/DEGERLENDIRME/)),
    ortam,
    yontem: YONTEMLER,
    arac: `Ders kitabı, yardımcı kaynaklar, ${donanim ?? 'akıllı tahta'}`,
    egilimler: [], sdb: [], degerler: [], okuryazarlik: [], beceriler: [], disiplinler: '', kabuller: '', onDegerlendirme: '', kopru: '',
    birimler,
  }
}
