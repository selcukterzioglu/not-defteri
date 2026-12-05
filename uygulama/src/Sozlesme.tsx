// Yeni kullanıcı açılmadan ve yedekten kurtarmadan önce kabul edilen kullanıcı sözleşmesi.
// Metin kullanıcıdan geldiği gibidir.
import { useState } from 'react'

/** Her paragraf yazı ya da [alt başlık, yazı]. */
const MADDELER: [string, (string | [string, string])[]][] = [
  ['Yazılımın Niteliği ve Kapsamı', [
    'Bu yazılım ("Not Defteri"), öğretmenlerin sınıf içi takip, temrin, performans ve not hesaplama süreçlerini kolaylaştırmak amacıyla kişisel çabayla geliştirilmiş, ücretsiz ve yardımcı bir araçtır. Herhangi bir resmî kurum, bakanlık veya resmî bilgi sisteminin parçası değildir; resmî bir belge, kayıt veya hukuki/idari geçerlilik niteliği taşımaz.',
  ]],
  ['Veri Saklama ve Gizlilik', [
    'Uygulama kişisel veri toplamaz; girilen veriler geliştiriciye, üçüncü taraflara veya internet üzerindeki herhangi bir sunucuya gönderilmez, aktarılmaz ve işlenmez. Tüm kayıtlar yalnızca kullanıcının kendi bilgisayarında (yerel tarayıcı/cihaz deposunda) veya kullanıcının tercih ettiği haricî/USB bellekte tutulur.',
  ]],
  ['Parola, Şifreleme ve Veri Kurtarma', [
    ['Geri Getirilemezlik', 'Geliştirici kullanıcı verilerine, parolalara veya şifreleme anahtarlarına erişemez. Unutulan parola, kaybolan şifreleme anahtarı veya silinen/bozulan veriler hiçbir şekilde geri getirilemez.'],
    ['Parolasız Giriş ve Şifresiz Çıktılar', 'Parolasız (şifresiz) giriş seçeneğinin kullanılması hâlinde cihaza veya USB belleğe erişen herkes kayıtlı verilere ulaşabilir. Aynı şekilde şifresiz olarak alınan dışa aktarım dosyalarının, yedeklerin ve çıktıların güvenliğinden doğabilecek tüm riskler kullanıcıya aittir.'],
  ]],
  ['Kullanıcının Sorumlulukları', [
    ['KVKK Uyumu', 'Öğrencilere ve üçüncü kişilere ait ad, soyad, okul numarası ve not gibi kişisel verilerin işlenmesinde, saklanmasında ve korunmasında 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) başta olmak üzere ilgili mevzuata uymak tamamen kullanıcının sorumluluğundadır.'],
    ['Yedekleme ve Muhafaza', 'Verilerin düzenli olarak yedeğini almak, kullanılan bilgisayarın veya USB belleğin fiziksel ve dijital güvenliğini sağlamak kullanıcıya aittir.'],
    ['Notların Denetimi', 'Yazılım tarafından yapılan tüm ortalama, temrin, performans ve sınav analizi hesaplamalarını resmî sistemlere aktarmadan önce tek tek kontrol edip doğrulamak kullanıcının sorumluluğundadır.'],
  ]],
  ['Sorumluluk Reddi ("Olduğu Gibi" Sunum)', [
    'Bu yazılım herhangi bir açık veya zımni garanti verilmeksizin "olduğu gibi" (as-is) sunulmaktadır. Yazılımda oluşabilecek hesaplama veya işleyiş hatalarından, veri kaybından, dosya bozulmasından, donanım veya USB bellek arızasından, cihazın ya da belleğin çalınmasından/kaybolmasından ve yazılımın kullanımından veya kullanılamamasından doğabilecek doğrudan ya da dolaylı hiçbir maddi veya manevi zarardan geliştirici sorumlu tutulamaz.',
  ]],
  ['Tersine Mühendislik ve Kod Değişiklikleri', [
    'Yazılımın özgün (orijinal) hâli geliştiricinin kendi bilgisayarında muhafaza edilmektedir. Yazılım üzerinde tersine mühendislik yapılması, kaynak kodlarının veya derlenmiş dosyalarının değiştirilmesi, çoğaltılması ya da değiştirilmiş sürümlerinin dağıtılması durumunda doğabilecek her türlü teknik, hukuki ve idari sorumluluk bu işlemleri gerçekleştirenlere ve değiştirilmiş sürümü kullananlara aittir; geliştirici bu sürümlerden sorumlu değildir.',
  ]],
  ['Yürürlük ve Kabul', [
    'Yazılımı çalıştıran, kullanan veya yeni kullanıcı profili oluşturan her kişi bu sözleşmedeki tüm şartları okumuş, anlamış ve kabul etmiş sayılır.',
  ]],
]

export function SozlesmeMetni() {
  return (
    <div className="sozlesme" tabIndex={0} role="region" aria-label="Kullanıcı sözleşmesi">
      <h3>Kullanıcı Sözleşmesi ve Sorumluluk Reddi</h3>
      {MADDELER.map(([baslik, paragraflar], i) => (
        <section key={baslik}>
          <h4>{i + 1}. {baslik}</h4>
          {paragraflar.map(p => (typeof p === 'string'
            ? <p key={p}>{p}</p>
            : <p key={p[0]}><strong>{p[0]}:</strong> {p[1]}</p>))}
        </section>
      ))}
    </div>
  )
}

/** Sözleşme kabul edilmeden altındaki form gösterilmez. */
export function SozlesmeOnayi({ children }: { children: React.ReactNode }) {
  const [okundu, setOkundu] = useState(false)
  const [kabul, setKabul] = useState(false)
  if (kabul) return children
  return (
    <div className="giris-formu">
      <SozlesmeMetni />
      <label className="secim-satiri"><input type="checkbox" checked={okundu} onChange={e => setOkundu(e.target.checked)} /> Sözleşmeyi okudum, tüm şartları kabul ediyorum.</label>
      <button className="kaydet" disabled={!okundu} onClick={() => setKabul(true)}>Kabul et ve devam et</button>
    </div>
  )
}
