// Planın çıktıları: yıllık planın Excel dosyası ve ders bilgi formundan hazırlanan planın günlük planı.
import { haftaNumaralari } from './dersPlani'
import { BELIRLI_GUN, haftaPayi, KLASIK, SUREC } from './planUret'
import { tarihMetni } from './yil'
import type { Veri, YillikPlan } from './model'
import { gunEkle } from './takvim'
import { sutunHarfi, xlsxYaz, type YazilacakSayfa } from './xlsxYaz'

const buyuk = (s: string) => s.toLocaleUpperCase('tr')
const ayAdi = (t: string) => new Date(`${t}T00:00:00Z`).toLocaleDateString('tr-TR', { month: 'long', timeZone: 'UTC' })
/** "02-06 Kasım"; ay değişen haftada "30 Kasım-04 Aralık". */
export function haftaGunleri(tarih: string) {
  const son = gunEkle(tarih, 4)
  const gun = (t: string) => t.slice(8)
  return tarih.slice(5, 7) === son.slice(5, 7) ? `${gun(tarih)}-${gun(son)} ${ayAdi(son)}` : `${gun(tarih)} ${ayAdi(tarih)}-${gun(son)} ${ayAdi(son)}`
}
/** Haftanın sayıldığı ay: perşembesinin ayı. */
export const haftaAyi = (tarih?: string) => (tarih ? buyuk(ayAdi(gunEkle(tarih, 3))) : '')

export function planBasligi(plan: YillikPlan) {
  const k = plan.kaynak
  if (!k) return buyuk(`${plan.yil} eğitim öğretim yılı ${plan.ad} ünitelendirilmiş yıllık planı`)
  const sinif = /\d+/.exec(k.bilgi.sinif)?.[0]
  return buyuk(`${plan.yil} eğitim öğretim yılı ${k.alan ? `${k.alan} alanı ` : ''}${sinif ? `${sinif}. sınıflar ` : ''}${k.bilgi.ad} dersi ünitelendirilmiş yıllık planı`)
}

/** Art arda aynı değeri taşıyan satır öbekleri: [ilk, son]. Anahtarı boş satır tek kalır. */
function obekler(anahtarlar: string[]): [number, number][] {
  const sonuc: [number, number][] = []
  anahtarlar.forEach((a, i) => {
    const son = sonuc.at(-1)
    if (son && a && anahtarlar[son[0]] === a) son[1] = i
    else sonuc.push([i, i])
  })
  return sonuc
}

/** Excel ve yazdırma aynı tabloyu kullanır: boş sütunlar atılır, yinelenen hücreler birleşir. */
export function planTablosu(plan: YillikPlan) {
  const dolu = plan.sutunlar.map((_, i) => i).filter(i => plan.satirlar.some(s => plan.metinler[s.h[i]]))
  const nolar = haftaNumaralari(plan.satirlar)
  const satirlar = plan.satirlar.map((s, i) => ({
    ay: haftaAyi(s.tarih),
    hafta: [nolar[i] ? `${nolar[i]}. Hafta` : '', s.tarih ? haftaGunleri(s.tarih) : ''].filter(Boolean).join('\n'),
    saat: s.saat ?? '',
    tatil: s.tatil,
    hucreler: s.tatil ? [] : dolu.map(n => plan.metinler[s.h[n]] ?? ''),
  }))
  // Uzun yazılı sütun geniş olur ki satırlar aşırı yükselmesin
  const agirlik = dolu.map((_, k) => Math.max(7, Math.sqrt(Math.max(...satirlar.map(s => s.hucreler[k]?.length ?? 0)))))
  const pay = 165 / Math.max(1, agirlik.reduce((a, b) => a + b, 0))
  return {
    sutunlar: dolu.map(i => plan.sutunlar[i]),
    /** Excel karakter birimiyle; ilk üçü ay, hafta, saat. */
    genislikler: [4.5, 11, 4.5, ...agirlik.map(a => Math.round(Math.max(15, Math.min(55, a * pay))))],
    satirlar,
    aylar: obekler(satirlar.map(s => (s.tatil ? '' : s.ay))),
    /** Sütun başına: aynı birimde yinelenen yazılar tek hücredir. */
    birlesikler: dolu.map((_, k) => obekler(satirlar.map((s, i) =>
      (s.tatil || !s.hucreler[k] ? '' : `${plan.satirlar[i].birim ?? i}\u0000${s.hucreler[k]}`)))),
  }
}

const kenar = ['left', 'right', 'top', 'bottom'].map(k => `<${k} style="thin"><color indexed="64"/></${k}>`).join('')
const yazi = (boy: number, kalin = false) => `<font>${kalin ? '<b/>' : ''}<sz val="${boy}"/><name val="Calibri"/><family val="2"/><charset val="162"/></font>`
const bicim = (font: number, yatay: string, dikey: string, cerceve = true, dolgu = 0) =>
  `<xf numFmtId="0" fontId="${font}" fillId="${dolgu}" borderId="${cerceve ? 1 : 0}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">`
  + `<alignment horizontal="${yatay}" vertical="${dikey}" wrapText="1"/></xf>`
// 0 boş · 1 başlık · 2 sütun başlığı · 3 ortalı · 4 metin · 5 tatil · 6 imza · 7 dik (ay)
const STILLER = '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + `<fonts count="4">${yazi(11)}${yazi(11, true)}${yazi(8, true)}${yazi(8)}</fonts>`
  + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9D9D9"/></patternFill></fill></fills>'
  + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${kenar}<diagonal/></border></borders>`
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + `<cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${bicim(1, 'center', 'center', false)}${bicim(2, 'center', 'center', true, 2)}${bicim(2, 'center', 'center')}${bicim(3, 'left', 'top')}${bicim(2, 'center', 'center', true, 2)}${bicim(3, 'center', 'center', false)}${bicim(2, 'center', 'center').replace('wrapText="1"', 'textRotation="90"')}</cellXfs>`
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

export function yillikPlanSayfasi(veri: Veri, plan: YillikPlan): YazilacakSayfa {
  const tablo = planTablosu(plan)
  const sutunlar = tablo.genislikler
  const sutunSayisi = sutunlar.length
  const genislikler = sutunlar.slice(3)
  const satirlar: YazilacakSayfa['satirlar'] = []
  const birlesik: string[] = []
  const birlestir = (s0: number, r0: number, s1: number, r1: number) => birlesik.push(`${sutunHarfi(s0)}${r0}:${sutunHarfi(s1)}${r1}`)
  const tamSatir = (deger: string, stil: number, yukseklik?: number) => {
    satirlar.push({ yukseklik, hucreler: Array.from({ length: sutunSayisi }, (_, i) => ({ deger: i ? undefined : deger, stil })) })
    birlestir(0, satirlar.length, sutunSayisi - 1, satirlar.length)
  }

  if (veri.ayarlar.okul) tamSatir(buyuk(veri.ayarlar.okul), 1)
  tamSatir(planBasligi(plan), 1, 32)
  satirlar.push({ yukseklik: 34, hucreler: ['AY', 'HAFTA', 'SAAT', ...tablo.sutunlar].map(deger => ({ deger, stil: 2 })) })
  const baslikSatiri = satirlar.length

  const { satirlar: haftalar, aylar, birlesikler: sutunObekleri } = tablo
  /** Bir yazının sütuna sığması için gereken satır yüksekliği (8 punto). */
  const gereken = (metin: string, g: number) => metin.split('\n').reduce((n, s) => n + Math.max(1, Math.ceil(s.length / (g * 1.15))), 0) * 11 + 4
  const yukseklikler = haftalar.map(h => (h.tatil ? 16 : 34))
  sutunObekleri.forEach((ob, k) => {
    // Tek satırlık hücreler önce; birleşik hücrenin eksiği öbeğin satırlarına dağıtılır
    for (const [a, b] of [...ob].sort((x, y) => x[1] - x[0] - (y[1] - y[0]))) {
      if (haftalar[a].tatil) continue
      const eksik = gereken(haftalar[a].hucreler[k], genislikler[k]) - yukseklikler.slice(a, b + 1).reduce((x, y) => x + y, 0)
      if (eksik > 0) for (let i = a; i <= b; i++) yukseklikler[i] += eksik / (b - a + 1)
    }
  })
  haftalar.forEach((h, i) => {
    const yukseklik = Math.min(409, Math.ceil(yukseklikler[i]))
    if (h.tatil) {
      tamSatir(`${buyuk(h.tatil)}${h.hafta ? ` (${h.hafta.replace(/\n/g, ' ')})` : ''}`, 5, yukseklik)
      return
    }
    satirlar.push({ yukseklik, hucreler: [{ deger: h.ay, stil: 7 }, { deger: h.hafta, stil: 3 }, { deger: Number(h.saat) || h.saat, stil: 3 }, ...h.hucreler.map(deger => ({ deger, stil: 4 }))] })
  })
  for (const [sutun, ob] of [[0, aylar] as const, ...sutunObekleri.map((o, k) => [k + 3, o] as const)]) {
    for (const [a, b] of ob) {
      if (b === a || haftalar[a].tatil) continue
      birlestir(sutun, baslikSatiri + 1 + a, sutun, baslikSatiri + 1 + b)
      for (let i = a + 1; i <= b; i++) satirlar[baslikSatiri + i].hucreler[sutun].deger = undefined
    }
  }

  satirlar.push({ hucreler: [] })
  const yari = Math.floor(sutunSayisi / 2)
  const imza = (sol: string, sag: string) => {
    satirlar.push({ hucreler: Array.from({ length: sutunSayisi }, (_, i) => ({ deger: i === 0 ? sol : i === yari ? sag : undefined, stil: 6 })) })
    birlestir(0, satirlar.length, yari - 1, satirlar.length)
    birlestir(yari, satirlar.length, sutunSayisi - 1, satirlar.length)
  }
  imza('', 'UYGUNDUR')
  imza(veri.ayarlar.ogretmen, veri.ayarlar.mudur)
  imza('Ders Öğretmeni', 'Okul Müdürü')
  return { ad: 'Yıllık Plan', sutunlar, satirlar, birlesik, stiller: STILLER, yatay: true, baslikSatiri }
}

export const yillikPlanXlsx = (veri: Veri, plan: YillikPlan) => xlsxYaz(yillikPlanSayfasi(veri, plan))

export interface Bolum { baslik: string; alanlar: [string, string][] }
export interface GunlukPlan { klasik?: boolean; basliklar: string[]; kimlik: [string, string][]; bolumler: Bolum[]; tarih: string }

/** Yalnız ders bilgi formundan hazırlanan planın ders haftaları için. */
export function gunlukPlan(veri: Veri, plan: YillikPlan, sira: number): GunlukPlan | undefined {
  const satir = plan.satirlar[sira]
  const k = plan.kaynak
  if (!k || !satir?.tarih || satir.birim === undefined) return
  const { bilgi } = k
  const birim = bilgi.birimler[satir.birim]
  const deger = (sutun: string) => plan.metinler[satir.h[plan.sutunlar.indexOf(sutun)]] ?? ''
  const sinif = /\d+/.exec(bilgi.sinif)?.[0]
  const liste = (l: string[]) => l.join('\n')
  const tek = (baslik: string, metin: string): Bolum => ({ baslik, alanlar: [['', metin]] })
  if (bilgi.klasik) return klasikGunluk(veri, plan, sira)
  return {
    tarih: satir.tarih,
    basliklar: [
      buyuk(`${plan.yil} eğitim-öğretim yılı ${veri.ayarlar.okul}`),
      buyuk(`${k.alan ? `${k.alan} alanı ` : ''}${sinif ? `${sinif}. sınıf ` : ''}${bilgi.ad} dersi günlük planı`),
    ],
    kimlik: [
      ['Ders', bilgi.ad],
      ['Sınıf', bilgi.sinif],
      ['Hafta / Tarih', `${haftaNumaralari(plan.satirlar)[sira]}. Hafta (${haftaGunleri(satir.tarih)})`],
      ['Ders Saati', satir.saat ? `${satir.saat} Saat` : ''],
      ['Ünite / Tema', birim.ad],
      ['Konu', birim.icerik.join('; ')],
    ],
    bolumler: [
      tek('ÖĞRENME ÇIKTILARI (KAZANIMLAR)', `${k.kod ? `${k.kod}.${satir.birim + 1} ` : ''}${birim.cikti}`),
      tek('SÜREÇ BİLEŞENLERİ', deger(SUREC)),
      tek('ÖLÇME DEĞERLENDİRME', bilgi.olcme),
      tek('YAPILACAK ETKİNLİKLER', deger(BELIRLI_GUN)),
      {
        baslik: 'PROGRAMLAR ARASI BİLEŞENLER',
        alanlar: [
          ['Sosyal Duygusal Öğrenme Becerileri', bilgi.sdb.join(', ')], ['Okuryazarlık Becerileri', bilgi.okuryazarlik.join(', ')],
          ['Değerler', bilgi.degerler.join(', ')], ['Disiplinler Arası İlişki', bilgi.disiplinler], ['Beceriler Arası İlişki', bilgi.beceriler.join(', ')],
        ],
      },
      { baslik: 'ÖĞRENME-ÖĞRETME YAŞANTILARI', alanlar: [['Temel Kabuller', bilgi.kabuller], ['Ön Değerlendirme Süreci', bilgi.onDegerlendirme], ['Köprü Kurma', bilgi.kopru]] },
      { baslik: 'UYGULAMA FAALİYETLERİ / TEMRİNLER', alanlar: [['', liste(birim.temrinler)], ['İlişkili Bileşenler', [...new Set(birim.bilesenler)].join(', ')]] },
      tek('ÖZET (İŞLENİŞ)', birim.uygulama),
    ],
  }
}

/** Dersin bölümlerine ayrılan dakikalar: giriş ve kapanış altıda bir, kalanı ana etkinlik. */
export function sureler(dersSaati: number) {
  const bes = (n: number) => Math.round(n / 5) * 5
  const toplam = dersSaati * 40
  const giris = bes(toplam / 6)
  const ana = toplam - 2 * giris
  const aciklama = bes(ana / 3)
  const tartisma = bes(ana / 6)
  return { toplam, giris, ana, aciklama, uygulama: ana - aciklama - tartisma, tartisma, kapanis: giris }
}

/**
 * TYMM uygulanmayan derslerin günlük planı. Dersin işlenişi, haftanın kazanım, açıklama ve
 * temrinlerinden kalıp cümlelerle kurulur; öğretmen yazdırmadan önce değiştirir.
 */
function klasikGunluk(veri: Veri, plan: YillikPlan, sira: number): GunlukPlan {
  const satir = plan.satirlar[sira]
  const k = plan.kaynak!
  const { bilgi } = k
  const birim = bilgi.birimler[satir.birim!]
  const deger = (sutun: string) => plan.metinler[satir.h[plan.sutunlar.indexOf(sutun)]] ?? ''
  const birimHaftalari = plan.satirlar.filter(s => s.birim === satir.birim)
  const temrinler = haftaPayi(birim.temrinler, birimHaftalari.indexOf(satir), birimHaftalari.length)
  const kazanimlar = deger(KLASIK.kazanim).split('\n').filter(Boolean)
  const adlar = kazanimlar.filter(x => !x.startsWith('- ')).map(x => x.replace(/^\d+\.\s*/, ''))
  const aciklamalar = kazanimlar.filter(x => x.startsWith('- ')).map(x => x.slice(2))
  const konular = deger(KLASIK.konu).split('\n').filter(x => /^\d+\./.test(x)).map(x => x.replace(/^\d+\.\s*/, ''))
  const konu = konular.join(', ') || birim.ad
  const saat = Number(satir.saat) || bilgi.haftalikSaat
  const d = sureler(saat)
  const gunler = deger(BELIRLI_GUN)
  const sinav = deger(KLASIK.degerlendirme)
  const sinif = /\d+/.exec(bilgi.sinif)?.[0]
  const tek = (baslik: string, satirlari: string[]): Bolum => ({ baslik, alanlar: [['', satirlari.filter(Boolean).join('\n')]] })
  return {
    klasik: true,
    tarih: satir.tarih!,
    basliklar: [
      buyuk(veri.ayarlar.okul),
      k.alan ? buyuk(`${k.alan} alanı`) : '',
      k.dal ? buyuk(`${k.dal} dalı`) : '',
    ].filter(Boolean),
    kimlik: [
      ['Dersin Adı', bilgi.ad],
      ['Sınıf', sinif ? `${sinif}. Sınıf` : bilgi.sinif],
      ['Süre', `${d.toplam} Dakika (${saat} Ders Saati)`],
      ['Tarih', `${tarihMetni(satir.tarih!)} - ${tarihMetni(gunEkle(satir.tarih!, 4))} (${haftaNumaralari(plan.satirlar)[sira]}. Hafta)`],
      ['Konu', konu],
    ],
    bolumler: [
      tek('Kazanımlar', adlar),
      { baslik: `Dersin İşlenişi (${d.toplam} Dakika)`, alanlar: [] },
      tek(`Giriş (${d.giris} Dakika)`, [
        `"Bugün ${bilgi.ad} dersinde ${konu} konusunu işleyeceğiz."`,
        `Soru: "${konu} denince aklınıza ne geliyor? Günlük hayatta ya da atölyede nerede karşılaştınız?" (Öğrencilerden kısa cevaplar alınır.)`,
        gunler && `Belirli gün ve haftalar: ${gunler.replace(/\n/g, ', ')}`,
      ]),
      tek(`Ana Etkinlik (${d.ana} Dakika)`, [
        `Açıklama (${d.aciklama} Dakika): Konu akıllı tahta, örnekler ve gösterimle anlatılır.`,
        ...(aciklamalar.length ? aciklamalar : adlar),
        `Grup Çalışması ve Uygulama (${d.uygulama} Dakika): Öğretmen uygulamayı gösterir, öğrenciler gruplar hâlinde iş güvenliği kurallarına uyarak yapar.`,
        ...temrinler.map(t => `Uygulama: ${t}`),
        `Tartışma (${d.tartisma} Dakika): "Uygulamada hangi güçlüklerle karşılaştınız? İş güvenliği açısından nelere dikkat ettiniz?"`,
      ]),
      tek(`Kapanış (${d.kapanis} Dakika)`, [
        `"Bugün ${konu} konusunu işledik." Konu kısaca özetlenir.`,
        'Soru: "Bugünden aklınızda ne kaldı? Gelecek derste nelere dikkat edeceksiniz?" (Öğrencilerden geri bildirim alınır.)',
      ]),
      tek('Kullanılan Eğitim Teknolojileri, Araç ve Gereçler', [deger(KLASIK.arac)]),
      tek('Değerlendirme', [sinav, bilgi.olcme]),
    ],
  }
}
