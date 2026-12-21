// Puan ve kod girişi: telefonda tam ekran, tablette sağda duran bölme.
import { useContext, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { bicimle } from '@ortak/hesap'
import { sifirSayilir } from '@ortak/deger'
import type { Kod, Ogrenci } from '@ortak/model'
import { Simge, useGeri, useGenis } from './ortak'
import { Avatar, ProfilAc } from './Profil'

export const KODLAR: [Kod, string][] = [['D', 'Devamsız'], ['R', 'Raporlu'], ['İ', 'İzinli'], ['F', 'Faaliyet'], ['-', 'Kod yok']]

export const kodRengi = (k: string | undefined) => (k === 'D' ? 'kirmizi' : k === 'DY' ? 'sari' : k === 'G' ? 'mavi' : k === '-' || !k ? '' : 'sari')

/**
 * Öğrenci penceresinin kabı. `ozet`: başlık kartının içinde duran kod ve toplam satırı.
 * `tam`: telefonda alttan yarım değil tüm ekran; altta sıradaki öğrenciye geçen düğme.
 */
export function Panel({ ogrenciler, sira, baslik, git, kapat, tam, ozet, children }: {
  ogrenciler: Ogrenci[]; sira: number; baslik: string
  git: (adim: 1 | -1) => void; kapat: () => void; tam?: boolean; ozet?: ReactNode; children: ReactNode
}) {
  const genis = useGenis()
  const profilAc = useContext(ProfilAc)
  const ogrenci = ogrenciler[sira]
  const sonraki = ogrenciler[sira + 1]
  useGeri(!!ogrenci && !genis, kapat)
  if (!ogrenci) return genis ? <aside className="panel yan"><p className="bos">Giriş için listeden öğrenci seçin.</p></aside> : null
  return (
    <>
      {!genis && !tam && <div className="perde" onClick={kapat} />}
      <aside className={genis ? 'panel yan' : tam ? 'panel tam' : 'panel alt'}>
        <header>
          <div className="kimlik">
            <button aria-label="Önceki öğrenci" disabled={sira <= 0} onClick={() => git(-1)}><Simge ad="sol" /></button>
            <button className="profil-ac" aria-label={`${ogrenci.ad} profili`} onClick={() => profilAc(ogrenci.id)}>
              <Avatar ogrenci={ogrenci} />
              <span>
                <small>{baslik} · {sira + 1}/{ogrenciler.length}</small>
                <strong>{ogrenci.no} · {ogrenci.ad}</strong>
              </span>
            </button>
            <button aria-label="Sonraki öğrenci" disabled={!sonraki} onClick={() => git(1)}><Simge ad="sag" /></button>
            <button className="kapat" aria-label="Kapat" onClick={kapat}><Simge ad="kapat" /></button>
          </div>
          {ozet}
        </header>
        {/* Öğrenci değişince en üstten başlar */}
        <div className="govde" key={ogrenci.id}>{children}</div>
        {tam && (
          <button className="ana ileri" onClick={() => (sonraki ? git(1) : kapat())}>
            <span>{sonraki ? `Sonraki Öğrenci: ${sonraki.no} · ${sonraki.ad}` : 'Bitir'}</span> <Simge ad="sag" />
          </button>
        )}
      </aside>
    </>
  )
}

/** Kod düğmeleri, toplam, "Tümü Tam" ve doluluk çubuğu. */
export function Ozet<K extends string = Kod>({ kod, kodSec, puan, enFazla, tumuTam, kodlar }: {
  kod: K | undefined; kodSec: (k: K | undefined) => void; puan: number | undefined; enFazla: number; tumuTam: () => void
  kodlar?: [K, string][]
}) {
  return (
    <>
      <div className="ozet-satiri">
        {(kodlar ?? (KODLAR as [string, string][] as [K, string][])).map(([k, ad]) => (
          <button key={k} className={`kod-dugmesi ${kodRengi(k)} ${kod === k ? 'secili' : ''}`} aria-label={ad} aria-pressed={kod === k}
            onClick={() => kodSec(kod === k ? undefined : k)}>{k}</button>
        ))}
        <b>{puan === undefined ? '—' : bicimle(puan)}/{bicimle(enFazla)}</b>
        <button className="tumu-tam" disabled={!!kod && !sifirSayilir(kod)} onClick={tumuTam}>Tümü Tam</button>
      </div>
      <div className="doluluk"><span style={{ width: `${((puan ?? 0) / enFazla) * 100}%` }} /></div>
    </>
  )
}

const sinirla = (n: number, enFazla: number) => Math.min(enFazla, Math.max(0, Math.round(n * 100) / 100))

/** Küçük ölçütte her puanın düğmesi vardır; büyükte hazır değerler ve çubuk. */
const KUCUK = 5

/**
 * Boş ile 0 farklıdır: seçili düğmeye yeniden dokunmak (ya da sayıyı silmek) alanı boşaltır,
 * boşken çubukta tutamak görünmez.
 */
export function PuanKarti({ etiket, puan, enFazla, yaz, kapali }: {
  etiket: string; puan: number | undefined; enFazla: number; yaz: (p: number | undefined) => void; kapali?: boolean
}) {
  // Elle yazarken "7," gibi ara hâller korunur
  const [yazilan, setYazilan] = useState<string>()
  const asan = puan !== undefined && puan > enFazla
  const adim = (n: number) => yaz(sinirla((puan ?? 0) + n, enFazla))
  const dugme = (p: number) => (
    <button key={p} disabled={kapali} aria-label={`${etiket}: ${bicimle(p)}`} aria-pressed={puan === p} onClick={() => yaz(puan === p ? undefined : p)}>{bicimle(p)}</button>
  )

  if (Number.isInteger(enFazla) && enFazla <= KUCUK) {
    return (
      <section className={`secici kucuk ${kapali ? 'kapali' : ''} ${asan ? 'asan' : ''}`}>
        {/* Uzun adlar dar sütuna sıkışmasın: rakamlar alta iner */}
        <div className={etiket.length > 24 ? 'secici-ad uzun' : 'secici-ad'}>
          <span>{etiket}</span>
          <small>{puan === undefined ? '—' : bicimle(puan)} / {enFazla} puan</small>
        </div>
        <div className="rakamlar">{Array.from({ length: enFazla + 1 }, (_, p) => dugme(p))}</div>
      </section>
    )
  }

  const hazir = [...new Set([0, Math.round(enFazla * 0.5), Math.round(enFazla * 0.75), enFazla])]
  return (
    <section className={`secici ${kapali ? 'kapali' : ''} ${asan ? 'asan' : ''}`}>
      <div className="secici-baslik">
        <span>{etiket}</span>
        <div className="hazir">{hazir.map(dugme)}</div>
        <label>
          <input type="text" inputMode="decimal" aria-label={`${etiket} puanı`} placeholder="—" disabled={kapali}
            value={yazilan ?? bicimle(puan ?? null)}
            onFocus={e => e.target.select()} onBlur={() => setYazilan(undefined)}
            onChange={e => {
              const metin = e.target.value.replace('.', ',')
              const sayi = Number(metin.replace(',', '.'))
              if (!/^\d{0,3}(,\d{0,2})?$/.test(metin) || sayi > enFazla) return
              setYazilan(metin)
              yaz(metin === '' ? undefined : sayi)
            }} />
          <small>/{bicimle(enFazla)}</small>
        </label>
      </div>
      <div className="secici-cubuk">
        <button aria-label={`${etiket} azalt`} disabled={kapali} onClick={() => adim(-1)}>−</button>
        <Cubuk etiket={etiket} puan={puan} enFazla={enFazla} yaz={yaz} kapali={kapali} />
        <button aria-label={`${etiket} artır`} disabled={kapali} onClick={() => adim(1)}>+</button>
      </div>
    </section>
  )
}

/**
 * Yana sürükleme ya da tek dokunuş değeri seçer. Sayfa dikey kaydırılırken değer değişmez:
 * tarayıcının kendi kaydırma çubuğu parmak değer değmez atladığı için kullanılmaz.
 */
function Cubuk({ etiket, puan, enFazla, yaz, kapali }: {
  etiket: string; puan: number | undefined; enFazla: number; yaz: (p: number) => void; kapali?: boolean
}) {
  const dokunus = useRef<{ x: number; surukleniyor: boolean }>(undefined)
  const sec = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const oran = Math.min(1, Math.max(0, (e.clientX - r.left - 10) / (r.width - 20)))
    const yeni = oran === 1 ? enFazla : sinirla(Math.round(oran * enFazla), enFazla)
    if (yeni !== puan) yaz(yeni)
  }
  const yuzde = puan === undefined ? 0 : (puan / enFazla) * 100
  return (
    <div className="cubuk" role="slider" aria-label={etiket} aria-valuemin={0} aria-valuemax={enFazla} aria-valuenow={puan} aria-disabled={kapali}
      onPointerDown={e => { if (!kapali) dokunus.current = { x: e.clientX, surukleniyor: false } }}
      onPointerMove={e => {
        const d = dokunus.current
        if (!d) return
        if (!d.surukleniyor && Math.abs(e.clientX - d.x) < 8) return
        d.surukleniyor = true
        e.currentTarget.setPointerCapture(e.pointerId)
        sec(e)
      }}
      onPointerUp={e => { if (dokunus.current) sec(e); dokunus.current = undefined }}
      onPointerCancel={() => (dokunus.current = undefined)}>
      <div className="iz"><div style={{ width: `${yuzde}%` }} /></div>
      {puan !== undefined && <span style={{ left: `calc(10px + (100% - 20px) * ${yuzde / 100})` }} />}
    </div>
  )
}
