// Yazdırma ekranındaki formun Excel çıktısı: ekranda ne varsa (başlık, tablolar, açıklamalar, imzalar)
// tek sayfaya alt alta yazılır. Grafiklerin yerine değerleri yazılır.
import { sutunHarfi, xlsxYaz, type YazilacakSayfa } from './xlsxYaz'

export interface TabloHucresi { metin: string; baslik?: boolean; sol?: boolean }
export type Blok =
  | { tur: 'baslik' | 'altbaslik' | 'metin'; metin: string }
  | { tur: 'tablo'; satirlar: TabloHucresi[][] }
  /** Yan yana imza alanları; her kişi alt alta satırlardır, boş dizi boş yer tutar. */
  | { tur: 'imzalar'; kisiler: string[][] }

const yazi = (kalin: boolean) => `<font>${kalin ? '<b/>' : ''}<sz val="10"/><name val="Calibri"/><family val="2"/><charset val="162"/></font>`
const bicim = (kalin: boolean, yatay: string, cerceve = false, dolgu = false) =>
  `<xf numFmtId="0" fontId="${kalin ? 1 : 0}" fillId="${dolgu ? 2 : 0}" borderId="${cerceve ? 1 : 0}" xfId="0" applyFont="1" applyBorder="1" applyFill="1" applyAlignment="1">`
  + `<alignment horizontal="${yatay}" vertical="center" wrapText="1"/></xf>`
// Sıra, STIL numaralarıdır
const BICIMLER = [bicim(false, 'left'), bicim(true, 'center'), bicim(true, 'left'), bicim(true, 'center', true, true), bicim(false, 'center', true), bicim(false, 'left', true), bicim(false, 'center')]
const STIL = { metin: 0, baslik: 1, altbaslik: 2, sutunBasligi: 3, orta: 4, sol: 5, imza: 6 }
const kenar = ['left', 'right', 'top', 'bottom'].map(k => `<${k} style="thin"><color indexed="64"/></${k}>`).join('')
const STILLER = '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + `<fonts count="2">${yazi(false)}${yazi(true)}</fonts>`
  + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFEDEDF2"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${kenar}<diagonal/></border></borders>`
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + `<cellXfs count="${BICIMLER.length}">${BICIMLER.join('')}</cellXfs>`
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

/** Türkçe yazılmış sayılar Excel'de de sayı olur. */
const deger = (m: string) => (/^-?\d+(,\d+)?$/.test(m) && !/^-?0\d/.test(m) ? Number(m.replace(',', '.')) : m)

export function raporSayfasi(ad: string, bloklar: Blok[], yatay: boolean): YazilacakSayfa {
  const tablolar = bloklar.flatMap(b => (b.tur === 'tablo' ? [b.satirlar] : []))
  const adet = Math.max(4, ...tablolar.flatMap(t => t.map(s => s.length)), ...bloklar.map(b => (b.tur === 'imzalar' ? b.kisiler.length : 0)))
  // Genişlik en uzun hücreye göredir; uzun yazılar hücre içinde alt satıra geçer
  const sutunlar = Array.from({ length: adet }, (_, i) =>
    Math.min(34, Math.max(6, ...tablolar.flatMap(t => t.map(s => Math.max(0, ...(s[i]?.metin.split('\n').map(p => p.length + 2) ?? [])))))))
  const toplam = sutunlar.reduce((a, b) => a + b, 0)
  const satirlar: YazilacakSayfa['satirlar'] = []
  const birlesik: string[] = []

  /** Sütun aralığını birleştirip tek yazı koyar. */
  function parcali(parcalar: [number, number, string][], stil: number) {
    const satir = satirlar.length + 1
    const hucreler = Array.from({ length: adet }, () => ({ stil, deger: undefined as string | undefined }))
    let sira = 1
    for (const [bas, son, metin] of parcalar) {
      hucreler[bas].deger = metin
      if (son > bas) birlesik.push(`${sutunHarfi(bas)}${satir}:${sutunHarfi(son)}${satir}`)
      // Excel birleşik hücrenin yüksekliğini kendisi ayarlamaz
      const en = sutunlar.slice(bas, son + 1).reduce((a, b) => a + b, 0)
      sira = Math.max(sira, Math.ceil((metin.length * 1.05) / en))
    }
    satirlar.push({ hucreler, yukseklik: sira > 1 ? sira * 14 : undefined })
  }
  const bosluk = () => satirlar.push({ hucreler: [] })

  for (const blok of bloklar) {
    if (blok.tur === 'tablo') {
      for (const s of blok.satirlar) {
        satirlar.push({ hucreler: s.map(h => ({ deger: h.baslik ? h.metin : deger(h.metin), stil: h.baslik ? STIL.sutunBasligi : h.sol ? STIL.sol : STIL.orta })) })
      }
      bosluk()
    } else if (blok.tur === 'imzalar') {
      // Kişiler sayfa genişliğine eşit aralıklarla dağıtılır
      const gruplar: [number, number][] = []
      let bas = 0, gecen = 0
      blok.kisiler.forEach((_, k) => {
        let son = bas
        let en = sutunlar[son]
        gecen += en
        // Unvan tek satıra sığsın diye her kişiye en az 18 karakterlik yer verilir
        while (son < adet - (blok.kisiler.length - k) && (en < 18 || gecen < (toplam * (k + 1)) / blok.kisiler.length)) {
          en += sutunlar[++son]
          gecen += sutunlar[son]
        }
        gruplar.push([bas, k === blok.kisiler.length - 1 ? adet - 1 : son])
        bas = son + 1
      })
      bosluk()
      for (let i = 0; i < Math.max(...blok.kisiler.map(k => k.length)); i++) {
        parcali(gruplar.map(([b, s], k) => [b, s, blok.kisiler[k][i] ?? '']), STIL.imza)
      }
    } else {
      parcali([[0, adet - 1, blok.metin]], STIL[blok.tur])
    }
  }
  // Excel sayfa adında bu karakterler olmaz ve ad 31 karakteri geçemez
  return { ad: ad.replace(/[\\/?*[\]:']/g, ' ').slice(0, 31), sutunlar, satirlar, birlesik, stiller: STILLER, yatay, cokSayfa: true }
}

/** Ekrandaki formu bloklara ayırır. */
function oku(kok: Element, bloklar: Blok[] = []): Blok[] {
  const metni = (e: Element) => (e as HTMLElement).innerText.trim()
  for (const e of kok.children) {
    if (e.matches('.yazdirma-disi, style')) continue
    if (e.matches('svg')) {
      // Grafik çizilmez; sütunların açıklamaları yazılır
      for (const a of e.querySelectorAll('title')) bloklar.push({ tur: 'metin', metin: a.textContent! })
    } else if (e.matches('.rapor-baslik')) {
      for (const c of e.children) if (metni(c)) bloklar.push({ tur: 'baslik', metin: metni(c) })
    } else if (e instanceof HTMLTableElement) {
      bloklar.push({
        tur: 'tablo',
        satirlar: [...e.rows].map(s => [...s.cells].map(h => ({ metin: metni(h).replace(/\n+/g, '\n'), baslik: h.tagName === 'TH', sol: h.classList.contains('metin') }))),
      })
    } else if (e.matches('.imzalar')) {
      bloklar.push({ tur: 'imzalar', kisiler: [...e.children].map(k => (metni(k) ? (k as HTMLElement).innerText.split('\n') : [])) })
    } else if (e.matches('h3, h4')) {
      bloklar.push({ tur: e.matches('h3') ? 'baslik' : 'altbaslik', metin: metni(e) })
    } else if (e.matches('p')) {
      if (metni(e)) bloklar.push({ tur: 'metin', metin: metni(e).replace(/\s*\n\s*/g, ' · ') })
    } else {
      oku(e, bloklar)
    }
  }
  return bloklar
}

export function raporIndir(kok: Element, ad: string, yatay = false) {
  const dosya = ad.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  const adres = URL.createObjectURL(new Blob([xlsxYaz(raporSayfasi('Form', oku(kok), yatay))], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const bag = document.createElement('a')
  bag.href = adres
  bag.download = `${dosya}.xlsx`
  bag.click()
  // İndirme başlamadan adres geri alınmasın
  setTimeout(() => URL.revokeObjectURL(adres), 1000)
}
