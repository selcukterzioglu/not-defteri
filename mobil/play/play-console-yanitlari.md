# Play Console formları için hazır yanıtlar (taslak)

Uygulamanın gerçekte yaptıklarına göre yazıldı (10.12.2026). Uygulama değişirse burası da güncellenmeli.

## Uygulama içeriği

### Gizlilik politikası
Adres: https://selcukterzioglu.github.io/not-defteri/gizlilik/ (GitHub Pages, main dalı `docs/`). Metin: `gizlilik-politikasi.md`; değişirse `docs/gizlilik/index.html` de güncellenir.

### Uygulama erişimi
"Tüm işlevler özel erişim gerektirmeden kullanılabilir." Giriş/hesap yok. İnceleyici açılışta sözleşmeyi kabul edip
"Deneme verisiyle gez" ile tüm ekranları görebilir.

### Reklamlar
Uygulamada reklam yok.

### İçerik derecelendirmesi (IARC anketi)
Kategori: "Referans, Haber veya Eğitim" ya da "Araç / Verimlilik". Şiddet, cinsellik, küfür, kumar, uyuşturucu yok. Kullanıcılar
birbiriyle etkileşmez; içerik paylaşımı yok; konum paylaşımı yok; dijital satın alma yok. Beklenen sonuç: 3+ / Herkes.

### Hedef kitle ve içerik
Hedef yaş: 18 ve üzeri (öğretmenler). "Uygulama çocukların ilgisini çekebilir mi?" → Hayır. Böylece Aileler politikası kapsamına girmez.

### Haber uygulaması
Hayır.

### Kamu sağlığı / COVID, finans, sağlık uygulaması
Hayır.

### Hükümet uygulaması
Hayır (resmî kurum adına değil).

### Veri güvenliği (Data safety)
- Uygulama, gerekli kullanıcı verisi türlerinden herhangi birini topluyor veya paylaşıyor mu? → **Hayır.**
  Gerekçe: Veriler yalnız cihazda işlenir (Google'ın tanımında cihazda kalan veri "toplanmış" sayılmaz). Eşitleme, kullanıcının kendi
  isteğiyle kendi bilgisayarına yerel ağdan yapılır; geliştiriciye ya da üçüncü tarafa gitmez.
- Aktarılan veriler şifreleniyor mu? → Evet (eşitleme ve yedek şifreli).
- Kullanıcılar verilerinin silinmesini isteyebilir mi? → Veriler yalnız cihazda; uygulama içinden "Tüm verileri sil" ve uygulamayı
  kaldırmak siler. (Form "Hayır" yanıtında bu soru çıkmayabilir.)

### İzin açıklamaları
- CAMERA: QR kod okuma (bilgisayarla eşitleme) ve öğrenci fotoğrafı.
- INTERNET / ACCESS_LOCAL_NETWORK: yalnız aynı ağdaki kendi bilgisayarıyla eşitleme; internet sunucusu kullanılmaz.

## Mağaza ayarları
- Uygulama kategorisi: Eğitim
- İletişim e-postası: selcuk.terzioglu@gmail.com (mağazada herkese görünür)
- Web sitesi: isteğe bağlı

## Sürüm
- Paket adı: com.selcukterzioglu.notdefteri (değiştirilemez)
- İlk sürüm: 1.2.1 (sürüm kodu 10201); paket: `mobil/android/app/build/outputs/bundle/release/app-release.aab`
- Play Uygulama İmzalama: açık (önerilen). Yükleme anahtarı `~/.android-anahtarlar/` (depo dışında; yedeklenmeli).
- Ülkeler: Türkiye
