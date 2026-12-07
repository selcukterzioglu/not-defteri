// Verilerin yazıldığı yer. USB sürümünde başlatıcı programın yanındaki gizli ".veri" klasörü,
// geliştirme sunucusunda tarayıcının deposu. Adlar: 'kullanicilar', 'gorunum' ya da profil kimliği.

export interface Kasa {
  /** Veriler programın klasöründeki dosyalarda mı. */
  dosyada: boolean
  /** Kayıt yoksa null; okunamıyorsa hata fırlatır (boş sanılıp üzerine yazılmasın). */
  oku(ad: string): Promise<string | null>
  yaz(ad: string, metin: string): Promise<void>
  sil(ad: string): Promise<void>
}

/** Girişten önceki sürümün tek veri anahtarı; o veri 'ilk' adlı profildir. */
const anahtar = (ad: string) =>
  ad === 'ilk' ? 'not-defteri-deneme'
    : ad === 'kullanicilar' ? 'not-defteri-profiller'
      : ad === 'gorunum' ? 'not-defteri-gorunum'
        : `not-defteri-veri-${ad}`

export const tarayiciKasasi: Kasa = {
  dosyada: false,
  oku: async ad => localStorage.getItem(anahtar(ad)),
  yaz: async (ad, metin) => localStorage.setItem(anahtar(ad), metin),
  sil: async ad => localStorage.removeItem(anahtar(ad)),
}

export function dosyaKasasi(gizli: string, getir: typeof fetch = (...a) => fetch(...a)) {
  async function istek(yol: string, secenek: RequestInit = {}) {
    const yanit = await getir(`/api/${yol}`, { ...secenek, headers: { 'X-Anahtar': gizli } })
    if (!yanit.ok) throw new Error(`Başlatıcı programa erişilemedi (${yanit.status}).`)
    return yanit
  }
  return {
    dosyada: true,
    async oku(ad: string) {
      const yanit = await istek(`dosya/${ad}`)
      return yanit.status === 204 ? null : yanit.text()
    },
    yaz: async (ad: string, metin: string) => void await istek(`dosya/${ad}`, { method: 'PUT', body: metin }),
    sil: async (ad: string) => void await istek(`dosya/${ad}`, { method: 'DELETE' }),
    /** Bağlantı kopana kadar bekler; program açık pencereleri bu bağlantıdan bilir. */
    async pencere() {
      const okuyucu = (await istek('pencere')).body!.getReader()
      while (!(await okuyucu.read()).done);
    },
    kapat: async () => void await istek('kapat', { method: 'POST' }),
    istek,
  } satisfies Kasa & Record<string, unknown>
}

/** Pencere açık olduğu sürece bağlantı sürer; kopunca yeniden kurulur. Pencere kapanınca program da kapanır. */
async function bagliKal(b: ReturnType<typeof dosyaKasasi>) {
  for (;;) {
    await b.pencere().catch(() => {})
    await new Promise(c => setTimeout(c, 2000))
  }
}

export let kasa: Kasa = tarayiciKasasi
let baslatici: ReturnType<typeof dosyaKasasi> | undefined

/**
 * Uygulama çizilmeden önce çağrılır. Başlatıcıdan açılan sayfada gizli anahtar adresle gelir.
 * false: sayfa başlatıcının ama anahtar yok; program yeniden çalıştırılmalı.
 */
export function kasaBaslat() {
  if (!document.querySelector('meta[name="nd-baslatici"]')) return true
  const adres = new URL(location.href)
  const gelen = adres.searchParams.get('k')
  if (gelen) {
    sessionStorage.setItem('not-defteri-anahtar', gelen)
    adres.searchParams.delete('k')
    history.replaceState(null, '', adres)
  }
  const gizli = sessionStorage.getItem('not-defteri-anahtar')
  if (!gizli) return false
  kasa = baslatici = dosyaKasasi(gizli)
  void bagliKal(baslatici)
  return true
}

/** Yalnız USB sürümünde vardır. */
export const baslaticiIstegi = () => baslatici?.istek

export const programiKapat = () => baslatici!.kapat()
