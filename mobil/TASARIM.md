# Not Defteri – Android (telefon ve tablet)

Durum (10.12.2026): yıllık plan, koordinatörlük ve çıktılar dışında masaüstündeki tüm bölümler telefonda da var.

## Kararlar
- Altyapı: Capacitor + React. Hesaplama, takvim ve veri modeli kopyalanmaz, `../uygulama/src`ten okunur (`@ortak/...`).
- Yıllık plan, koordinatörlük ve yazdırma şimdilik yalnız bilgisayarda (10.12.2026 kararı).
- Bilgisayarla veri alışverişi şifreli yedek zip'i ile; eşitleme yok.

## Kayıt ve yedek
- Telefonda tek kullanıcı. Veri her zaman şifreli (masaüstünün `sifre.ts` zarfı), uygulamanın özel klasöründe, yarım yazmaya karşı AtomicFile.
- Parolasız: dosya anahtarı Android Keystore ile saklanır, doğrudan açılır. Parolalı: yalnız açılışta (süreç başlarken) sorulur;
  arka plandan dönüşte sorulmaz. Unutulursa dosya anahtarı + yeni parola.
- İlk açılış: kullanıcı sözleşmesi → yeni kullanıcı (ad, okul, parolalı/parolasız; dosya anahtarı bir kez gösterilir), yedek yükle ya da QR ile aktar.
- Eşitleme (QR): bilgisayar QR gösterir, telefon okutup 47800 kapısında bekler, bağlantıyı bilgisayar açar (güvenlik duvarı izni gerekmez). Yön bilgisayarda seçilir, birleştirme yok. Satırlar QR'daki sırla şifreli (`esitleme.ts`, `EsitlePlugin.java`, `baslatici/telefon.go`).
- Yedek biçimi masaüstüyle aynı (`yedek.ts`). Yüklenen yedek telefondaki her şeyin yerine geçer; ilk açılışta ve aynı öğretmenin (ad eşleşmesi) yedeğinde yedeğin dosya anahtarı alınır; başkasının yedeğinde telefondaki anahtar korunur.
- Android bulut yedeği ve cihaz aktarımı kapalı (öğrenci verisi). Telefon değişirse ya da uygulama silinirse tek yol yedek dosyası.
- Yerel kod: `android/app/src/main/java/.../KasaPlugin.java` (dosya, Keystore, yedeği kaydetme).

## Sınıf listesi ve öğrenci profili (8.12.2026)
- Sınıflar: "PDF'den sınıf listesi aktar" hem fotoğraflı listeyi (`../uygulama/src/sinifListesi.ts`) hem düz listeyi okur; numaraya göre
  eşleşir, kimse silinmez, mevcut fotoğraf yalnız istenirse değişir. "+ Yeni sınıf", "+ Öğrenci ekle" elle.
- Profil: üstte kimlik kartı (fotoğraf, iki yanında önceki/sonraki öğrenci okları; fotoğrafa dokununca menü, ardından
  `../uygulama/src/Kirp.tsx` ile kırpma), ortalama kartı, etiketli not kartı ve etikete göre süzülen kayıtlar.
  Kartlar masaüstüyle ortaktır (`../uygulama/src/ProfilBolumleri.tsx`); etiket kuralları `../TASARIM.md` içinde.
  Sınıflar'dan ya da puan penceresinin başlığındaki ada dokununca açılır; kaydedilir kaydedilmez yazılır (taslak değil).
- Fotoğraf ve notlar öğrencinin üstünde (`Ogrenci.foto`, `Ogrenci.gozlemler`), yani şifreli verinin ve yedeğin içinde.
  Masaüstü bunları korur ama henüz göstermez. Kameranın şifresiz geçici dosyası hemen silinir.

## Ekran düzeni
- Alt gezinme: Derslerim, Sınıflar, Ayarlar (tablette solda).
- Ders: üstte sekmeler; derste kapalı sekmeler görünmez.
- Puan girişi telefonda tam ekran, 840dp ve üstünde sağda durur (düzen kullanıcının verdiği resim, 8.12.2026):
  başlık kartında önceki/sonraki, D R İ F -, toplam, "Tümü Tam" ve doluluk; en çok 5 puanlık ölçütte 0–5 düğmeleri,
  büyükte hazır değerler (0, %50, %75, tam), − / + ve kaydırma çubuğu; altta "Sonraki Öğrenci: no · ad".
  Seçili düğmeye yeniden dokunmak alanı boşaltır. Varsayılan ana renk indigo.
- Yazılıda kazanım bazlı giriş (8.12.2026): Notlar'da "Kazanım bazlı giriş kur" / "Soruları düzenle"; soru penceresi ölçüt
  penceresiyle aynı. Kurallar masaüstüyle aynı: toplam 100, her sorunun çıktısı yazılı, tek kod G (0 sayılır). Sınav analizi yok.
- Notlar: telefonda seçili yazılıya odaklı liste; tablette tüm sütunlu tablo.
- Temrin: tüm ölçütler alt alta ya da doğrudan puan. Performans: toplam seçilir, ağırlığa göre dağıtılır.
- Temrin ekleme/düzenleme/silme ("+ Yeni", "Düzenle") ve performans ölçütleri ("Ölçütleri düzenle") tam ekran pencerede;
  başka dersten kopyalanır. Kurallar masaüstüyle aynı: toplam 100, verilmiş puanın altına inilemez, silinen ölçütün puanı silinir.
  Bekleyen puan varken pencere açılırsa önce kaydedilmesi istenir; pencerenin "Kaydet"i doğrudan kayda yazar.
- Devamsızlık ve temizlik: tek hafta seçilir; öğrenci tek satırdır, ada dokununca açılan pencereden işaret seçilir (pencere kapanır;
  ikinci işaret için yeniden dokunulur). Her satırda tüm işaret düğmelerini gösteren ilk düzen karmaşık bulundu (8.12.2026).
- Değişiklikler "Kaydet"e basılana kadar taslaktır; Android geri tuşu sırayla panel, ekran kapatır ve kaydedilmemişse sorar.

## Prototipten (kullanıcının HTML'i) ayrılan yerler
- Not girişinde G yok, `-` var (programın kodları).
- Performans eşit değil ağırlıklı dağıtılır; dönem notu programın hesabıdır.

## Masaüstüyle eşitlenen bölümler (10.12.2026)
Yıllık plan ve koordinatörlük dışında masaüstündeki işler telefonda da var; kurallar ortak koddan (`@ortak/...`) gelir:
- Derslerim: yıl açma (dönem tarihleriyle), dönem tarihlerini düzeltme, 1. ve 2. dönemi açma, yeni ders (tür ve sekmeler),
  yılı silme (dersi yoksa), arşiv (önceki yılların dersleri, katlanır bölüm).
- Ders ekranında sağ üstte "Ders ayarları" (tam ekran): bu ders bende değil, MESEM/kültür, sekmeler, ders günü ve
  tarihten itibaren gün değişikliği, dersi silme. Bekleyen puan varsa önce kaydetmesi istenir.
- Sınıflar: sınıf adını değiştirme, sınıfı silme (dersi yoksa), ayrılan öğrenciler ayrı listede.
- Profil'in altında katlanır "Öğrenci kaydı": BEP / kaynaştırma, ayrıldı / geri geldi (tarihiyle), numara ve ad düzeltme,
  yanlış kaydı silme (notlarıyla; salt okunur dersi olan sınıfta kapalı).
- Notlar: 2. dönemde Proje (proje aldı, görev, puan) ve "1. Dönem" (kayıttan ya da elle) sekmeleri, satırlarda sene sonu.
  Kazanım sorularında BEP soruları (sınıfta BEP öğrencisi varsa; toplam 100). "Sınav analizi" telefon için kartlarla
  (sınıf analizi ve öğrenci raporu); yazdırma/Excel yok.
- Temrinler: "Dosyadan yükle" masaüstünün şablonunu Word (.docx) ya da PDF olarak okur; boş şablon telefondan kaydedilebilir (toplamı 100 olmayan burada düzeltilir).
- Kontrol: çizelge ekleme, ad / onay tipi değiştirme, silme.
- Ayarlar: okul, öğretmen, müdür adı; devamsızlık işaretleri ve temizlik görevleri; idari tatiller; kullanıcıyı silme (kayıt, saklı anahtar ve görünüm silinir, ilk kuruluma döner; parolalıda parola ya da anahtar istenir); tüm verileri silme
  (parola ya da dosya anahtarıyla).

## Temrin sekmeleri ve not paylaşımı (11.12.2026)
- 2. uygulama notu açıksa Temrinler'in üstünde Uygulama 1 / Uygulama 2 seçimi; şeritte yalnız o grubun temrinleri. Puan penceresinde önceki/sonraki temrin ve seçme listesi; öğrenci değişmez.
- Ders ayarları → Not paylaşımı: masaüstüyle aynı dosya (`@ortak/paylasim`). Dosya `kasa.dosyaKaydet` ile `application/json` türünde kaydedilir (eklentiye `tur` eklendi; APK yeniden üretilmeli).

## Henüz yok
- Çıktılar (yazdırma, PDF, Excel) yalnız bilgisayarda. İstisna (12.12.2026): sınav analizi "PDF olarak indir" ile Android'in yazdırma penceresine verilir (masaüstü raporunun aynısı).
- Performansta elle düzeltilmiş ölçütlerin üstüne yeni toplam yazınca masaüstü sorar; mobil henüz sormuyor.
- Taslak, Android uygulamayı arka planda kapatırsa kaybolur (yalnız "Kaydet" denenler kalıcıdır).

## Çalıştırma
`PATH=/usr/bin:$PATH JAVA_HOME=/opt/android-studio/jbr ANDROID_HOME=~/Android/Sdk npm run apk`
→ `android/app/build/outputs/apk/debug/app-debug.apk` (`adb install -r`). Tarayıcıda: `npm run dev`.

## Google Play (10.12.2026)
- Simge: masaüstündeki beyaz defter, mor (#5856D6) zemin; uyarlanabilir simge vektör (`drawable/ic_launcher_foreground.xml`), tek renkli
  (Android 13 temalı simge) aynı çizim. Açılış ekranı Android 12 SplashScreen ile aynı simge ve renk; eski splash.png'ler kaldırıldı.
- Sürüm `uygulama/package.json`'dan okunur; sürüm kodu = büyük·10000 + küçük·100 + yama (1.2.1 → 10201).
- Yükleme anahtarı depo dışında: `~/.android-anahtarlar/not-defteri-yukleme.jks` ve `not-defteri.properties`. Yoksa yayın paketi imzasız
  çıkar. Anahtar kaybolursa Play Console'dan yükleme anahtarı sıfırlanabilir (Play Uygulama İmzalama açıkken).
- Yayın paketi: `./gradlew bundleRelease` → `app/build/outputs/bundle/release/app-release.aab`. Yayında WebView hata ayıklaması kapalı
  (Capacitor yalnız debuggable pakette açar).
- Mağaza metinleri, görseller, gizlilik politikası ve Play Console form yanıtları: `mobil/play/`.
