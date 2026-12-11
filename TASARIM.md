# Not Defteri – Tasarım Taslağı

Durum: `uygulama/` çalışıyor, veriler tarayıcıda (ayrıntı: INCELEME.md). Rehber: 2026-2027 1. dönem (güncel) ve 2025-2026 2. dönem ders dosyaları (Excel).

## 1. Yapı
- İnternetsiz çalışır; USB bellekten kullanılır (Windows ve Linux/Pardus).
- Dağıtım düzeni: ana klasörde `Not Defteri.exe` (Windows) ve `Not Defteri (Linux).com` (Linux/Pardus; içi ELF, USB'de yalnızca .com/.exe/.bat uzantılı dosya çalışır, bkz. usb.mjs), geri kalanı `app/` içinde; Edge ya da Chrome 111+ gerekir.
- USB'deki başlatıcı program (`uygulama/baslatici`, Go) uygulamayı yalnız o bilgisayara açık bir adreste (127.0.0.1) kendi penceresinde (kurulu Edge, Chrome, Chromium ya da Brave'in adres çubuksuz uygulama penceresi; yoksa tarayıcı sekmesi) sunar, son pencere kapanınca kapanır ve verileri kendi yanındaki gizli `.veri` klasörüne yazar (Windows'ta gizli niteliği de verilir; eski görünen `veri` klasörü ilk açılışta taşınır). İstekler her çalıştırmada değişen gizli anahtar ister.
- Her kullanıcının verisi ayrı dosyadadır; `.veri/yedekler` altında günlük kopyalar tutulur.
- Kullanıcı eklenirken kullanım sözleşmesi kabul edilir ve giriş biçimi seçilir: parolalı ya da parolasız. Tüm veri dosyaları AES-256-GCM ile şifrelidir; kullanıcıya bir dosya (kurtarma) anahtarı verilir. Parolasız kullanıcının anahtarı programa gömülü sözcükle şifreli ayrı dosyada tutulur (programı çalıştıran girebilir). Kullanıcı adı ve okul adı şifrelenmez.
- Bulut yedeği elle yapılır: Ayarlar'dan inen, parolası dosya anahtarı olan şifreli zip istenen yere yüklenir.
- Google girişi ve Drive eşitlemesi kullanılmayacak (4.12.2026 kararı).
- Teknik: TypeScript, React, Vite; başlatıcı Go.

## 2. Veriler (öğretmen girer)
- **Ayarlar:** okul adı, öğretmen adı, müdür adı, işaret listeleri.
- **Sınıf listesi:** sıra no, okul no, ad soyad. Elle, yapıştırarak toplu ekleme ya da istenirse e-Okul "Sınıf Listesi" PDF'inden aktarma (PDF tarayıcıda okunur; yalnız okul no ve ad soyad alınır).
- **Ders:** eğitim yılı, dönem, sınıf, ders adı. 2. dönemde aynı yılın 1. dönem dersleri seçenek olarak listelenir; "Diğer" ile sınıf ve ders adı elle girilir.
- **Temrin:** ad, tarih, grup (ders için 2. uygulama notu açılırsa Uygulama 1 / Uygulama 2; kapalıysa tek uygulama), ölçütler ve puanları. Ölçütsüz, doğrudan puanlı da olabilir; ikisi aynı grupta karışabilir. Başka derse kopyalanır. PDF'ten toplu aktarılabilir (toplamı 100 olmayan temrinin ölçütleri önizlemede düzeltilir; her temrin için "Temrin adı" ve "Ölçütler  AD:puan, …, TOPLAM:100"; "Temrin No" ayrı satır ya da birleşik sol sütun olabilir, ölçütler arasında virgül isteğe bağlı).
- **Notlar:** 1. ve 2. yazılı, proje (görev adıyla).

Her kullanıcı için tek JSON dosyası tutulur. Uygulama aynı anda tek sekmede çalışır; kayıt yazılamazsa uyarılır.

## 3. Hesaplama
| Durum | Sonuç |
|---|---|
| Temrine hiçbir şey girilmemiş ya da `-` | Ortalamaya katılmaz |
| 0 girilmiş | 0 olarak katılır |
| Ölçütlerden en az biri girilmiş | Girilenlerin toplamı |
| `D` devamsız, puan girilmemiş | 0 olarak katılır |
| `D` devamsız, puan girilmiş | Girilen puan geçerli |
| `R` raporlu, `İ` izinli, `F` faaliyet | Ortalamaya katılmaz |

Aynı kodlar yazılı, proje ve performans çizelgelerinde de geçerlidir.

- Uygulama ve Uygulama 2: kendi grubundaki temrinlerin ortalaması.
- Dönem notu: dolu olan 1. yazılı, 2. yazılı, 1. performans, 2. performans, uygulama, uygulama 2 ve (yalnız 2. dönemde) projenin düz ortalaması.
- Bir dersin 2. dönemi açılınca 1. dönem dersi salt okunur olur (görüntüleme, yazdırma, analiz açık); silinemez, sınıfından öğrenci çıkarılamaz.
- Sene sonu: iki dönem notunun ortalaması. 2. dönem Notlar ekranında 1. dönem notu, aynı yıl, sınıf ve ders adındaki 1. dönem dersinden gelir; yoksa elle girilebilir.
- Ara değerler yuvarlanmaz, ekranda iki basamak gösterilir.

## 4. Çizelgeler
- **100 puan kontrolü:** temrin ölçütleri, performans ölçütleri, sınav soruları ve PDF'ten aktarılan temrinler toplam 100 değilse kaydedilmez; toplam 100'e ulaşınca ekleme düğmesi pasif olur.
- **Kazanım bazlı yazılı (1. ve 2. ayrı ayrı, isteğe bağlı):** önce soru no, öğrenme çıktısı ve puanı; sonra öğrenci başına soru puanları. Kod sütunu yoktur; sınava girmeyene G yazılır (tüm sorular G olur, not 0, analize alınmaz). Yazılı notu buradan gelir.
- **Not çizelgesi:** yukarıdaki notlar; 50 altı vurgulanır.
- **Devamsızlık ve malzeme** (Notlar'dan önceki sekme; yapıldı): Excel düzeninde çizelge (öğrenci × dönemin tüm ders haftaları, dikey tarih başlıkları, tatil sütunları birleşik). Hücreye tıklanınca işaretler hücrenin üstünde açılır; birden çok seçilir. Tarih başlığından "Ders yapıldı" seçilir. Programda olmayan güne ek ders eklenmez. Değişiklikler Kaydet'e basılınca kalıcı olur. Ekranda toplam sütunu yoktur, yazdırılan çizelgede vardır. Standart işaretler `D` devamsız, `G` geç, `R` raporlu, `İ` izinli, `F` faaliyet; öğretmen kendi işaretlerini tanımlar (ör. `Ö` önlük, `M` malzeme), tanımlar tüm derslerinde ortaktır. Not hesabını etkilemez. Kullanılan işaret silinemez.
- **Performans (ders içi ve uygulama):** ölçütler ve puanları derse göre değişir. Ölçütler tek tek girilir ya da yalnız toplam yazılır; toplam, ağırlıklara göre dağıtılır (hiçbir ölçüt sınırını aşmaz), sonra elle düzeltilebilir. İki çizelge 1. ve 2. performans notunu verir (varsayılan: uygulama → 1., ders içi → 2.; yer değiştirilebilir). Performans notu yalnız çizelgeden girilir; Notlar ekranında uygulama gibi salt okunurdur. Çizelgede de D, R, İ, F kodları vardır.
- **Temizlik** (son sekme; yapıldı): devamsızlıkla aynı çizelge ve giriş biçimi (hafta sütunları, tatiller, hücreden çoklu işaretleme, Kaydet, yazdırmada sayılar). Görevler "Temizlik Görevleri" bölümünde tanımlanır; liste boşsa "Varsayılanları yükle" düğmesi `M` masa ve `S` süpürgeyi ekler. Devamsızlık işaretlerinden ayrıdır ve tüm derslerde ortaktır. Temizlik sekmesinde dönem haftaları özet kartı yoktur. Not hesabını etkilemez.
- **Kontrol Çizelgesi** (Temizlik'ten sonraki sekme; yapıldı): dönemlik hafta listesi değildir. Öğretmen çizelge ekler: ad ve onay tipi (onay kutusu ya da metin); sınıf listesi gelir. Eklenen çizelgeler kart olarak listelenir, yoksa "Çizelge yok" yazar. Çizelge yazdırılır ve silinir; 2. döneme aktarılmaz. Not hesabını etkilemez.
- **Sınav analizi** (kazanım bazlı yazılıdan, MEB "OYSS Analiz ve Raporlama Ekranları Kullanım Rehberi" düzeninde): sınav içeriği ve madde bilgileri, soru bazında erişim yüzdesi grafiği, öğrenme çıktısı bazlı başarı, ortalama/en düşük/en yüksek, puan dağılımı, öğrenci-soru puan tablosu ve madde güçlüğü, öğrenci raporları (durum ve öneri). Yazdırılır/PDF kaydedilir. Rehberde tanımlı olmayan kabuller: başarı düzeyi ≥75 Yüksek, ≥50 Orta; güçlük ≥0,70 kolay, ≥0,40 orta.

Ortak kurallar:
- Sınıf listesi tek yerdedir; eklenen öğrenci veya düzeltilen numara tüm çizelgelere yansır.
- Haftalık sütunlar dersin gününden üretilir; tatil haftası işaretlenebilir.
- Soru veya ölçüt üst sınırını aşan puan kabul edilmez.

## 5. Ekranlar
Akış: eğitim öğretim yılı açılır → o yılın sınıfları açılır → 1. dönem açılır ve dersler tanımlanır → "2. Dönemi aç" 1. dönem derslerini aktarır (temrin ve notlar boş; performans ölçütleri, 2. uygulama ayarı ve proje bilgisi taşınır); 2. dönemde yeni ders de eklenebilir. Derslerim "1. Dönem" ve "2. Dönem" diye gruplanır. Yeni yıl açılınca önceki yıl sol menüdeki Arşiv'e geçer (düzenlenebilir kalır). Her yılın sınıf listesi ayrıdır.
"Bu ders bende değil": ders öğretmenden alındıysa işaretlenir, tüm girişler kilitlenir, ders silinemez; işaret kaldırılınca açılır.
Öğrenciler okul numarasına göre sıralanır. Ayrılan öğrenci "Ayrıldı" ile tarihlenir: notları saklanır, girişi kapanır, çizelgelerde altta ayrı bölümde görünür, sınıf özetine girmez; "Geri geldi" ile döner.
Proje yalnız 2. dönemde görünür ve yalnız "Proje aldı" işaretli öğrenciye girilir; yalnız 2. dönem notuna katılır.
Takvim: yıl açılırken 1. ve 2. dönem başlangıç/bitiş tarihleri zorunlu, dönem ara tatilleri isteğe bağlıdır; sonradan düzeltilebilir. Ders açılırken haftalık günü seçilir; program değişirse Ders ayarları penceresindeki "Ders gününü değiştir" ile istenen tarihten itibaren yeni gün geçerli olur. Devamsızlık çizelgesi dönemin tüm ders haftalarını gösterir; ara tatil ve resmi tatile gelen günler kendiliğinden kapanır; idari tatil Ayarlar sayfasından gün ve isteğe bağlı açıklama ile eklenir (güncel yılın tüm derslerinde devamsızlık ve temizlik girişi kapanır; girilmiş işaretler saklanır ama sayılmaz). Dini bayramlar 2025-2028 için tanımlıdır; arife ve 28 Ekim yarım gün olduğundan kapatılmaz.
Giriş ekranı: solda kayıtlı kullanıcılar, sağda yeni kullanıcı (ad, okul, giriş biçimi) ya da parola girişi; oturum sekme kapanınca biter; sol menüde Çıkış ve (USB sürümünde) Uygulamayı kapat.
Giriş → Derslerim → Ders (sekmeler: Devamsızlık, Notlar, Temrinler, Performans, Temizlik; ileride Kontrol) ; Sınıflar ; Ayarlar. Kazanım girişi (yazılı başlığındaki çerçeveli "Kazanım Gir" düğmesi) ve sınav analizi Notlar sekmesinden açılır.
Temrinler sekmesi tüm temrin notlarını tek listede gösterir; sütun başındaki "Düzenle" ayrıntıyı, "Temrin ekle" boş giriş ekranını açar.
Giriş ekranlarında değişiklikler "Kaydet"e basılana kadar kalıcı olmaz; kaydetmeden ayrılırken uyarılır.
Telefonda tablo yerine öğrenci öğrenci veya hafta hafta giriş görünümü.

Ayarlar'da yedekle ve geri yükle: profilin tüm verisi şifreli zip dosyasına iner; geri yükleme onay ister ve mevcut verinin yerine geçer. Giriş ekranından yedekle oturum açılabilir. "Tüm verileri sil" parola ya da dosya anahtarı ister.

Ders ayarları (ders başlığının yanındaki düğmeyle açılan pencere): Devamsızlık, Temrinler, Temizlik ve Kontrol Çizelgesi sekmeleri derse göre açılıp kapatılır; Notlar ve Performans her derste vardır. Temrin kapalıysa uygulama notu yoktur (kayıtlar saklanır). MESEM seçeneği (yeni ders formunda da var): yalnız 1. ve 2. yazılı, 1. ve 2. performans; temrin ve proje yoktur. 1. yazılı, 2. yazılı ve 1. performans girilmeden dönem notu oluşmaz ("Eksik"); 2. performans girilirse 4'e, girilmezse 3'e bölünür. Ayarlar 2. döneme taşınır. Kültür dersi seçeneğinde Temrinler ve Temizlik kapalıdır. Ders türü (MESEM, kültür) ve kullanılacak sekmeler hem yeni ders formunda hem ders ayarlarında seçilir. MESEM'de henüz kaydedilmemiş "Ders içi" çizelgesi 1. performansa yazar.

Görünüm: Apple tarzı renk ve stiller. Aydınlık ve karanlık mod (Ayarlar'da ve sol menü altında), ana renk seçimi (mavi, indigo, mor, sarı, turuncu, yeşil, turkuaz). Seçim tarayıcıda saklanır; çıktılar her zaman açık renklidir. Ayar niteliğindeki seçenekler aç/kapa anahtarıdır ve açıkken ana rengi alır; öğrenci satırlarındaki işaretler onay kutusudur.

Öğrenci tablolarında başlık satırı üstte, No ve Ad Soyad solda sabittir; tablo yana sığmıyorsa ekranın altında kaydırma çubuğu durur. Giriş ekranında parolalı kullanıcı yalnız parolası ya da kurtarma anahtarıyla silinir.

**Öğrenci profili** (masaüstü ve Android): Sınıflar'daki **Profil** düğmesinden ya da ders çizelgesinde öğrencinin
adına tıklayınca açılır. Fotoğraf (kameradan ya da dosyadan; dörtgen çerçeveye kırpılır, 240×310), o sınıfta girilen
derslerin ortalaması (açılır kapanır kart; 2. dönemde 1. dönem, 2. dönem, yıl sonu), tarihli ve etiketli notlar.
Etiketler çoklu seçilir: Disiplin, Veli Görüşmesi, sınıfın ders adları ve öğretmenin eklediği/sildiği özel etiketler
(`Veri.etiketler`; silinen etiket eski notlarda kalır). Kayıtlar etikete göre süzülür.
Değişiklikler "Kaydet" beklemeden yazılır ve yedeğe girer. Sınıflar'daki PDF aktarımı fotoğraflı listeyi de okur (`sinifListesi.ts`): numaraya göre eşleşir, kimse silinmez,
mevcut fotoğraf yalnız istenirse değişir.

## Temrin sekmeleri ve not paylaşımı (11.12.2026)
- 2. uygulama notu açık derste temrin listesi "Uygulama 1 temrinleri" / "Uygulama 2 temrinleri" sekmelerine ayrılır; "Temrin ekle" ve başka dersten kopyalama açık sekmenin grubuna ekler. Yazdırılan temrin çizelgesi iki grubu birlikte gösterir.
- Temrin düzenleme ekranında Önceki / Sonraki ve temrin seçme listesi (tablonun "Tam ekran göster" düğmesinin yanında; tam ekranda da görünür) (Uygulama 1, sonra 2); kaydedilmemiş değişiklik varsa önce sorulur. Mobilde puan penceresinde aynı öğrencide kalarak temrin değiştirilir.
- Öğretmenler arası not paylaşımı (`paylasim.ts`, masaüstünde ders başlığındaki "Not paylaşımı", mobilde Ders ayarları): seçilen bölümler (1./2. yazılı, performans çizelgeleri, her temrin ayrı, proje) ve seçilen öğrenciler şifresiz `.json` dosyasına yazılır. Alan öğretmen öğrencileri okul numarasıyla (bulunmazsa adla) eşleştirir; ayrılan öğrenciye yazılmaz.
- Aktarırken: dosyada notu olan öğrencinin o bölümdeki kaydı gelenle değişir, diğer öğrencilere dokunulmaz. Temrin önce kimliğiyle (daha önce paylaşılmış), sonra aynı ad + grup + ölçütlerle eşleşir; yoksa eklenir. Ölçütler farklıysa gelen ölçütler kullanılır ve kaybolacak puanlar için uyarılır (uyarılı bölümler varsayılan seçili gelmez). Kilitli derse not alınmaz.

## Masaüstü simgesi (11.12.2026)
Android simgesinden (mor #5856D6, beyaz defter) türetildi: `uygulama/baslatici/simge/simge.svg`. Sekme/pencere simgesi `index.html`'deki favicon; Windows `.exe` simgesi `baslatici/rsrc_windows_amd64.syso` (Go kendiliğinden bağlar). Linux'ta tarayıcının uygulama penceresi kimliği (Wayland app_id) adresten gelir (`brave-127.0.0.1__-Default`; `--class` dikkate alınmaz, WAYLAND_DEBUG ile görüldü); başlatıcı pencereyi açmadan önce bu adla gizli bir `.desktop` (StartupWMClass) ve `~/.local/share/icons/hicolor/256x256/apps/not-defteri.png` yazar (`linux_simge.go`). SVG değişince `python3 uygulama/baslatici/simge/uret.py` (rsvg-convert gerekir) .ico ve .syso'yu yeniden üretir.

## Plan düğmesi (11.12.2026)
Ders ekranındaki "Bu hafta" plan şeridi kaldırıldı; araç çubuğunda aramanın solunda "Plan" düğmesi var (yalnız derse plan bağlıysa). Pencerede bu haftanın (yoksa sıradaki haftanın) konusu ve tüm sütunları görünür; "Yıllık planda aç" Yıllık Plan sayfasına gider.

## 6. Yazdırma
Yapıldı: not çizelgesi, temrin listesi, tek temrin, performans çizelgeleri, yazılı soru puanları, sınıf listesi, sınav analizi. Önizlemede dikey/yatay seçilir; kaydedilmemiş değişiklik varken yazdırılmaz.
Her çizelge A4 (dikey/yatay) çıktı verir veya PDF kaydedilir: okul adı başlığı, ders ve sınıf bilgisi. İmza alanları isteğe bağlıdır: önizlemedeki "Öğretmen adı ekle" ve "Müdür adı ekle" kutuları varsayılan kapalıdır.

## 7. Aşamalar
1. Yapıldı: sınıf, ders, temrin, performans, yazılı, hesaplama, sınav analizi, yazdırma.
2. Yapıldı: USB sürümü, klasöre kayıt, parolalı kullanıcılar.
3. Devam, temizlik, kontrol çizelgeleri.
4. Telefon görünümü.

## Kapsam dışı
Yıllık planlar, eski Excel verilerinin aktarımı.
