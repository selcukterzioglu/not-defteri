# Mobil arayüz güncellemesi (tasarım paketi v1.1) — plan

Kaynak: `ui tasarım/mobil-ui-paketi-v1.1.zip` (şartname, token, 11 ekran). Hedef sürüm 1.3.0 (tek sürüm, `android` dalı).

## Kararlar (12.12.2026)
1. Yoklama/devamsızlık: programın D R İ F - kodları kalır; yalnız görünüm tasarımdan.
2. Puan penceresi: kullanıcının 8.12 resmindeki düzen kalır (stepper/kaydırıcı alınmaz).
3. Ders saati alanı eklenmez; Ana Sayfa'da saat yok, ders sırası gösterilir.
4. Son İşlemler listesi ve bildirim zili yok.
5. Önce Aşama 0–3, sonra 4–5. Tek sürüm 1.3.0. Test: emülatör (Medium_Phone_API_37.0).
- Renkler mevcut palet/koyu moddan gelir (tasarım renklerinin kontrastı yetersiz). Tasarım PNG'lerindeki hatalar (bozuk alt sayfa, soluk etiket) kopyalanmaz; şartname esas.
- Yıllık plan/koordinatörlük Android'de yok. Sınıflar, eşitleme, yedek vb. Profil sekmesine taşınır.

## Aşamalar
0. Temel: ölçü tokenleri (yarıçap, gölge, boşluk), ortak bileşenler (Sayfa, Segment, Cip, Rozet, Ilerleme, BosDurum), ikonlar.
1. Gezinme: Ana Sayfa · Dersler · ⊕ · Takvim · Profil; Sınıflar/Ayarlar Profil'e; ders içinde üst çubuk + geri.
2. Dersler ve ders içi: ders kartı, segment, özet kartları, öğrenci satırı.
3. Yoklama ve Performans.
4. Ana Sayfa, Takvim, Öğrenci profili, Giriş.
5. Kalite (erişilebilirlik, boş durum, iskelet), emülatör denemesi, 1.3.0, AAB.

## Durum (12.12.2026)
- Aşama 0–2 yapıldı ve emülatörde denendi (Ana Sayfa, Takvim, Profil, ⊕ sayfası, ders kartı, segment sekmeler, özet kartları).
- Aşama 3: Yoklama (devamsızlık) görünümü yenilendi: kodlar aynı, satırda avatar, özet çipleri, işaret penceresi aynı. Performans: kullanıcının puan penceresi korunduğu için yalnız segment/kart stili.
- Aşama 4 yapıldı: Ana Sayfa kısayolları, öğrenci profili kartları (etiketli yapı korundu), açılış ekranı logosu.
- Aşama 5 yapıldı: 44 px dokunma alanları (puan penceresindeki D R İ F - düğmeleri hariç), odak halkası, azaltılmış hareket, yükleniyor iskeleti, boş durum, +%30 yazı denemesi. Sürüm 1.3.0 (versionCode 10300); AAB dagitim/not-defteri-1.3.0.aab. Play yüklemesi yapılmadı.
- Emülatör denemesi: `adb install -r` ile; ilk açılışta "Deneme verisiyle gez".
